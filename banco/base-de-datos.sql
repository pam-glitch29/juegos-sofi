-- Banco familiar: tablas, reglas y permisos.
-- Pégalo completo en Supabase > SQL Editor y presiona Run. Se puede volver a correr sin perder datos.
--
-- Todo vive en el esquema privado "banco". Desde internet solo se puede llamar a
-- public.banco_api(), que revisa quién eres antes de hacer cualquier cosa.
-- El dinero se guarda en centavos y los saldos siempre se calculan sumando los movimientos.

create schema if not exists banco;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists banco.config (
  id int primary key default 1 check (id = 1),
  nombre text not null default 'Mi Banco',
  codigo_inicio text not null default encode(extensions.gen_random_bytes(6), 'hex'),
  configurado boolean not null default false,
  tasa_libre numeric(6,3) not null default 2 check (tasa_libre between 0 and 50),     -- % al mes
  tasa_candado numeric(6,3) not null default 3 check (tasa_candado between 0 and 50), -- % al mes
  premio_leccion bigint not null default 0 check (premio_leccion between 0 and 100000)
);
insert into banco.config (id) values (1) on conflict do nothing;

create table if not exists banco.miembros (
  id int generated always as identity primary key,
  nombre text not null check (length(nombre) between 1 and 40),
  usuario text not null unique check (usuario ~ '^[a-z0-9._-]{3,30}$'),
  rol text not null check (rol in ('admin', 'hija')),
  clave text not null,
  fallos int not null default 0,
  bloqueado_hasta timestamptz
);

create table if not exists banco.sesiones (
  token_hash text primary key,
  miembro_id int not null references banco.miembros(id),
  vence timestamptz not null
);

create table if not exists banco.apartados (
  id int generated always as identity primary key,
  nombre text not null check (length(nombre) between 1 and 40),
  icono text not null check (length(icono) between 1 and 12),
  meta bigint check (meta between 1 and 100000000),
  fecha_meta date,
  candado boolean not null default false,
  tasa numeric(6,3) check (tasa between 0 and 50),   -- especial; null = la general
  creado date not null,
  cerrado date,
  interes_hasta date not null,                       -- primer día que todavía no se calcula
  interes_acum numeric not null default 0,           -- centavos ganados que aún no se pagan
  check (not candado or fecha_meta is not null)
);

create table if not exists banco.promos (
  id int generated always as identity primary key,
  tipo text not null check (tipo in ('interes', 'aporte')),
  nombre text not null check (length(nombre) between 1 and 60),
  valor numeric(6,3) not null check (valor > 0 and valor <= 200),
  tope bigint check (tope between 1 and 10000000),
  inicio date not null,
  fin date not null check (fin >= inicio),
  activa boolean not null default true,
  creada timestamptz not null,
  check (tipo <> 'aporte' or tope is not null),
  check (tipo <> 'interes' or valor <= 50)
);

-- disp = cambio en el dinero disponible (la tarjeta); apar = cambio en el apartado.
create table if not exists banco.movimientos (
  id bigint generated always as identity primary key,
  fecha timestamptz not null,
  tipo text not null check (tipo in
    ('deposito','compra','ajuste','apartar','retirar','interes','promocion','premio')),
  disp bigint not null default 0,
  apar bigint not null default 0,
  apartado_id int references banco.apartados(id),
  promo_id int references banco.promos(id),
  nota text not null default '' check (length(nota) <= 80),
  hecho_por int references banco.miembros(id),
  operacion uuid unique,
  check (apar = 0 or apartado_id is not null)
);
create index if not exists movimientos_apartado on banco.movimientos (apartado_id);

create table if not exists banco.tarjetas (
  token text primary key,
  activa boolean not null default true,
  creada timestamptz not null
);

create table if not exists banco.lecciones (
  leccion text primary key,
  fecha timestamptz not null
);

alter table banco.config enable row level security;
alter table banco.miembros enable row level security;
alter table banco.sesiones enable row level security;
alter table banco.apartados enable row level security;
alter table banco.promos enable row level security;
alter table banco.movimientos enable row level security;
alter table banco.tarjetas enable row level security;
alter table banco.lecciones enable row level security;

-- ---------- Ayudantes ----------

create or replace function banco.ahora() returns timestamptz language sql stable as
$$ select now() $$;

create or replace function banco.hoy() returns date language sql stable as
$$ select (banco.ahora() at time zone 'America/Mexico_City')::date $$;

create or replace function banco.disponible() returns bigint language sql stable as
$$ select coalesce(sum(disp), 0)::bigint from banco.movimientos $$;

create or replace function banco.saldo(p_apartado int) returns bigint language sql stable as
$$ select coalesce(sum(apar), 0)::bigint from banco.movimientos where apartado_id = p_apartado $$;

create or replace function banco.pesos(c bigint) returns text language sql immutable as
$$ select '$' || trim(to_char(c / 100.0, 'FM999,999,990.00')) $$;

-- Tasa mensual de un apartado en un día, con promociones.
create or replace function banco.tasa_dia(a banco.apartados, d date) returns numeric language sql stable as $$
  select coalesce(a.tasa,
           case when a.candado and d < a.fecha_meta then c.tasa_candado else c.tasa_libre end)
       + coalesce((select sum(p.valor) from banco.promos p
                   where p.tipo = 'interes' and p.activa and d between p.inicio and p.fin), 0)
  from banco.config c where c.id = 1
$$;

create or replace function banco.monto(d jsonb, campo text) returns bigint language plpgsql immutable as $$
declare m bigint;
begin
  if coalesce(d->>campo, '') !~ '^[0-9]{1,9}$' then raise exception 'Escribe una cantidad válida.'; end if;
  m := (d->>campo)::bigint;
  if m <= 0 then raise exception 'La cantidad debe ser mayor a cero.'; end if;
  if m > 10000000 then raise exception 'La cantidad es demasiado grande.'; end if;
  return m;
end $$;

-- Calcula los intereses de todos los días completos que faltan. Cada día gana tasa/30
-- sobre el saldo con que cerró, y lo ganado se paga cada lunes. Se llama antes de
-- cualquier cambio, así que el saldo actual es el de cierre de los días pendientes.
create or replace function banco.al_dia() returns void language plpgsql as $$
declare
  a banco.apartados; d date; s bigint; ac numeric; pago bigint; v_hoy date := banco.hoy();
begin
  for a in select * from banco.apartados where cerrado is null and interes_hasta < v_hoy order by id loop
    s := banco.saldo(a.id); ac := a.interes_acum; d := a.interes_hasta;
    while d < v_hoy loop
      ac := ac + s * banco.tasa_dia(a, d) / 3000;
      d := d + 1;
      if extract(isodow from d) = 1 and ac >= 1 then
        pago := floor(ac);
        insert into banco.movimientos (fecha, tipo, apar, apartado_id)
        values (d::timestamp at time zone 'America/Mexico_City', 'interes', pago, a.id);
        s := s + pago; ac := ac - pago;
      end if;
    end loop;
    update banco.apartados set interes_hasta = d, interes_acum = ac where id = a.id;
  end loop;
end $$;

-- Aportación de los papás: un % de lo que ella aparte durante la promoción, hasta un tope.
-- Cuenta el ahorro neto, para que sacar y volver a meter el mismo dinero no dé premio doble.
create or replace function banco.dar_aportes(p_apartado int) returns void language plpgsql as $$
declare p banco.promos; neto bigint; dado bigint; toca bigint;
begin
  for p in select * from banco.promos
           where tipo = 'aporte' and activa and banco.hoy() between inicio and fin order by id loop
    select coalesce(sum(-disp), 0) into neto from banco.movimientos
      where tipo in ('apartar', 'retirar') and fecha >= p.creada
        and (fecha at time zone 'America/Mexico_City')::date >= p.inicio;
    select coalesce(sum(apar), 0) into dado from banco.movimientos where promo_id = p.id;
    toca := least(floor(neto * p.valor / 100)::bigint, p.tope) - dado;
    if toca > 0 then
      insert into banco.movimientos (fecha, tipo, apar, apartado_id, promo_id, nota)
      values (banco.ahora(), 'promocion', toca, p_apartado, p.id, p.nombre);
    end if;
  end loop;
end $$;

create or replace function banco.crear_miembro(d jsonb, p_rol text) returns void language plpgsql as $$
declare u text := lower(trim(coalesce(d->>'usuario', ''))); n text := trim(coalesce(d->>'nombre', ''));
begin
  if n = '' or length(n) > 40 then raise exception 'Falta un nombre (máximo 40 letras).'; end if;
  if u !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'El usuario de % debe tener de 3 a 30 letras o números, sin espacios ni acentos.', n;
  end if;
  if exists (select 1 from banco.miembros where usuario = u) then
    raise exception 'El usuario "%" está repetido.', u;
  end if;
  perform banco.revisar_clave(d->>'clave', p_rol);
  insert into banco.miembros (nombre, usuario, rol, clave)
  values (n, u, p_rol, extensions.crypt(d->>'clave', extensions.gen_salt('bf', 10)));
end $$;

create or replace function banco.revisar_clave(k text, p_rol text) returns void language plpgsql immutable as $$
begin
  if p_rol = 'admin' and length(coalesce(k, '')) < 8 then
    raise exception 'Las contraseñas de los papás necesitan 8 caracteres o más.';
  end if;
  if p_rol = 'hija' and coalesce(k, '') !~ '^[0-9]{6}$' then
    raise exception 'El PIN debe tener 6 números.';
  end if;
  if octet_length(k) > 72 then raise exception 'Esa contraseña es demasiado larga.'; end if;
end $$;

create or replace function banco.abrir_sesion(p_miembro int) returns text language plpgsql as $$
declare t text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  delete from banco.sesiones where vence < now();
  insert into banco.sesiones values (encode(extensions.digest(t, 'sha256'), 'hex'), p_miembro, now() + interval '90 days');
  return t;
end $$;

-- ---------- Lo que ve la aplicación ----------

create or replace function banco.estado(yo banco.miembros) returns jsonb language plpgsql as $$
declare c banco.config; r jsonb;
begin
  select * into c from banco.config where id = 1;
  r := jsonb_build_object(
    'banco', c.nombre,
    'hoy', banco.hoy(),
    'yo', jsonb_build_object('id', yo.id, 'nombre', yo.nombre, 'rol', yo.rol),
    'hija', (select nombre from banco.miembros where rol = 'hija' order by id limit 1),
    'disponible', banco.disponible(),
    'tasa_libre', c.tasa_libre,
    'tasa_candado', c.tasa_candado,
    'premio_leccion', c.premio_leccion,
    'tarjeta_activa', exists (select 1 from banco.tarjetas where activa),
    'interes_ganado', (select coalesce(sum(apar), 0) from banco.movimientos where tipo = 'interes'),
    'apartados', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'nombre', a.nombre, 'icono', a.icono, 'meta', a.meta, 'fecha_meta', a.fecha_meta,
        'candado', a.candado, 'cerrado_con_llave', a.candado and banco.hoy() < a.fecha_meta,
        'tasa_especial', a.tasa, 'tasa', banco.tasa_dia(a, banco.hoy()), 'creado', a.creado,
        'saldo', banco.saldo(a.id), 'por_pagar', floor(a.interes_acum),
        'interes', (select coalesce(sum(m.apar), 0) from banco.movimientos m
                    where m.apartado_id = a.id and m.tipo = 'interes')) order by a.id), '[]')
      from banco.apartados a where a.cerrado is null),
    'promos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'tipo', p.tipo, 'nombre', p.nombre, 'valor', p.valor, 'tope', p.tope,
        'inicio', p.inicio, 'fin', p.fin, 'vigente', banco.hoy() >= p.inicio,
        'dado', (select coalesce(sum(m.apar), 0) from banco.movimientos m where m.promo_id = p.id)) order by p.fin), '[]')
      from banco.promos p where p.activa and p.fin >= banco.hoy()),
    'movimientos', (select coalesce(jsonb_agg(x.j order by x.fecha desc, x.id desc), '[]') from (
        select m.id, m.fecha, jsonb_build_object('id', m.id, 'fecha', m.fecha, 'tipo', m.tipo,
          'disp', m.disp, 'apar', m.apar, 'apartado_id', m.apartado_id, 'apartado', a.nombre,
          'nota', m.nota, 'por', q.nombre) j
        from banco.movimientos m
        left join banco.apartados a on a.id = m.apartado_id
        left join banco.miembros q on q.id = m.hecho_por
        order by m.fecha desc, m.id desc limit 300) x),
    'lecciones', (select coalesce(jsonb_agg(leccion), '[]') from banco.lecciones),
    'misiones', jsonb_build_object(
      'apartado', exists (select 1 from banco.apartados),
      'semanas', (select count(distinct date_trunc('week', fecha at time zone 'America/Mexico_City')) >= 3
                  from banco.movimientos where tipo = 'apartar'),
      'interes', exists (select 1 from banco.movimientos where tipo = 'interes'),
      'candado', exists (select 1 from banco.apartados where candado),
      'meta', exists (select 1 from banco.apartados where meta is not null and fecha_meta is not null),
      'mediano', exists (select 1 from banco.apartados where meta is not null and fecha_meta >= creado + 30),
      'largo', exists (select 1 from banco.apartados where meta is not null and fecha_meta >= creado + 180),
      'compra', exists (select 1 from banco.movimientos where tipo = 'compra')));
  if yo.rol = 'admin' then
    r := r || jsonb_build_object(
      'tarjeta', (select token from banco.tarjetas where activa limit 1),
      'miembros', (select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'usuario', usuario, 'rol', rol) order by id)
                   from banco.miembros));
  end if;
  return r;
end $$;

-- ---------- Acciones ----------

create or replace function banco.hacer(yo banco.miembros, accion text, d jsonb) returns void language plpgsql as $$
declare
  c banco.config; a banco.apartados; p banco.promos; mi banco.miembros;
  m bigint; op uuid := (d->>'operacion')::uuid; v_hoy date := banco.hoy();
  v_meta bigint; v_fecha date; v_nota text := trim(coalesce(d->>'nota', ''));
  es_admin boolean := yo.rol = 'admin';
begin
  if accion = 'estado' then return; end if;
  select * into c from banco.config where id = 1;

  -- Si se repite el mismo envío (doble toque, mala señal), no se hace dos veces.
  if op is not null and exists (select 1 from banco.movimientos where operacion = op) then return; end if;

  if accion in ('depositar','cobrar','ajustar','reglas','promo_crear','promo_terminar',
                'tarjeta_nueva','tarjeta_cancelar','apartado_tasa') and not es_admin then
    raise exception 'Eso solo lo pueden hacer tus papás.';
  end if;
  if length(v_nota) > 80 then raise exception 'La nota es muy larga (máximo 80 letras).'; end if;

  if d ? 'apartado' then
    select * into a from banco.apartados where id = (d->>'apartado')::int and cerrado is null;
    if a.id is null then raise exception 'Ese apartado ya no existe.'; end if;
  end if;

  if accion = 'depositar' then
    insert into banco.movimientos (fecha, tipo, disp, nota, hecho_por, operacion)
    values (banco.ahora(), 'deposito', banco.monto(d, 'monto'), v_nota, yo.id, op);

  elsif accion = 'cobrar' then
    m := banco.monto(d, 'monto');
    if d ? 'tarjeta' and not exists (select 1 from banco.tarjetas where token = d->>'tarjeta' and activa) then
      raise exception 'Esta tarjeta está cancelada o no es de este banco.';
    end if;
    if m > banco.disponible() then
      raise exception 'No alcanza: tiene % disponibles.', banco.pesos(banco.disponible());
    end if;
    insert into banco.movimientos (fecha, tipo, disp, nota, hecho_por, operacion)
    values (banco.ahora(), 'compra', -m, v_nota, yo.id, op);

  elsif accion = 'ajustar' then
    m := banco.monto(d, 'monto') * case when (d->>'quitar')::boolean then -1 else 1 end;
    if v_nota = '' then raise exception 'Escribe el motivo de la corrección.'; end if;
    if banco.disponible() + m < 0 then
      raise exception 'Solo hay % disponibles.', banco.pesos(banco.disponible());
    end if;
    insert into banco.movimientos (fecha, tipo, disp, nota, hecho_por, operacion)
    values (banco.ahora(), 'ajuste', m, v_nota, yo.id, op);

  elsif accion in ('apartado_crear', 'apartado_editar') then
    v_meta := case when coalesce(d->>'meta', '') <> '' then banco.monto(d, 'meta') end;
    v_fecha := nullif(d->>'fecha_meta', '')::date;
    if coalesce(trim(d->>'nombre'), '') = '' then raise exception 'Ponle nombre a tu apartado.'; end if;
    if length(trim(d->>'nombre')) > 40 then raise exception 'El nombre es muy largo (máximo 40 letras).'; end if;
    if v_fecha > v_hoy + 3660 then raise exception 'Elige una fecha dentro de los próximos 10 años.'; end if;
    if accion = 'apartado_crear' then
      if v_fecha <= v_hoy then raise exception 'La fecha debe ser después de hoy.'; end if;
      if (d->>'candado')::boolean and v_fecha is null then
        raise exception 'Para poner candado, elige la fecha en que se abre.';
      end if;
      if (select count(*) from banco.apartados where cerrado is null) >= 12 then
        raise exception 'Ya tienes 12 apartados. Cierra uno para abrir otro.';
      end if;
      insert into banco.apartados (nombre, icono, meta, fecha_meta, candado, creado, interes_hasta)
      values (trim(d->>'nombre'), d->>'icono', v_meta, v_fecha, coalesce((d->>'candado')::boolean, false), v_hoy, v_hoy);
    else
      if a.id is null then raise exception 'Falta el apartado.'; end if;
      if v_fecha is distinct from a.fecha_meta then
        if a.candado and v_hoy < a.fecha_meta and not es_admin then
          raise exception 'Este apartado tiene candado: su fecha solo la cambian tus papás.';
        end if;
        if a.candado and v_fecha is null then raise exception 'Un apartado con candado necesita fecha.'; end if;
        if a.candado and v_hoy >= a.fecha_meta then raise exception 'El candado ya se abrió; su fecha no cambia.'; end if;
        if v_fecha < v_hoy then raise exception 'La fecha no puede ser en el pasado.'; end if;
      end if;
      update banco.apartados set nombre = trim(d->>'nombre'), icono = d->>'icono', meta = v_meta, fecha_meta = v_fecha
      where id = a.id;
    end if;

  elsif accion = 'apartado_tasa' then
    if a.id is null then raise exception 'Falta el apartado.'; end if;
    update banco.apartados set tasa = nullif(d->>'tasa', '')::numeric where id = a.id;

  elsif accion = 'apartar' then
    if a.id is null then raise exception 'Falta el apartado.'; end if;
    m := banco.monto(d, 'monto');
    if m > banco.disponible() then
      raise exception 'No alcanza: hay % disponibles.', banco.pesos(banco.disponible());
    end if;
    insert into banco.movimientos (fecha, tipo, disp, apar, apartado_id, hecho_por, operacion)
    values (banco.ahora(), 'apartar', -m, m, a.id, yo.id, op);
    perform banco.dar_aportes(a.id);

  elsif accion in ('retirar', 'apartado_cerrar') then
    if a.id is null then raise exception 'Falta el apartado.'; end if;
    if a.candado and v_hoy < a.fecha_meta and not es_admin then
      raise exception 'Tiene candado hasta el %. Si es una emergencia, habla con tus papás.', to_char(a.fecha_meta, 'DD/MM/YYYY');
    end if;
    if accion = 'retirar' then
      m := banco.monto(d, 'monto');
      if m > banco.saldo(a.id) then raise exception 'En este apartado hay %.', banco.pesos(banco.saldo(a.id)); end if;
    else
      if floor(a.interes_acum) > 0 then
        insert into banco.movimientos (fecha, tipo, apar, apartado_id)
        values (banco.ahora(), 'interes', floor(a.interes_acum), a.id);
      end if;
      m := banco.saldo(a.id);
      update banco.apartados set cerrado = v_hoy, interes_acum = 0 where id = a.id;
    end if;
    if m > 0 then
      insert into banco.movimientos (fecha, tipo, disp, apar, apartado_id, hecho_por, operacion)
      values (banco.ahora(), 'retirar', m, -m, a.id, yo.id, op);
    end if;

  elsif accion = 'leccion' then
    if yo.rol <> 'hija' then raise exception 'Las lecciones solo cuentan desde la cuenta de tu hija.'; end if;
    if coalesce(d->>'leccion', '') not in ('origen','necesito','primero','interes','bolanieve','candado','meta','mediano','largo','tarjeta') then
      raise exception 'Esa lección no existe.';
    end if;
    insert into banco.lecciones values (d->>'leccion', banco.ahora()) on conflict do nothing;
    if found and c.premio_leccion > 0 then
      insert into banco.movimientos (fecha, tipo, disp, nota)
      values (banco.ahora(), 'premio', c.premio_leccion, 'Lección terminada');
    end if;

  elsif accion = 'reglas' then
    if coalesce(trim(d->>'nombre'), '') = '' or length(d->>'nombre') > 40 then
      raise exception 'Escribe el nombre del banco (máximo 40 letras).';
    end if;
    update banco.config set nombre = trim(d->>'nombre'), tasa_libre = (d->>'tasa_libre')::numeric,
      tasa_candado = (d->>'tasa_candado')::numeric, premio_leccion = (d->>'premio_leccion')::bigint where id = 1;

  elsif accion = 'promo_crear' then
    if coalesce(trim(d->>'nombre'), '') = '' then raise exception 'Ponle nombre a la promoción.'; end if;
    if (d->>'inicio')::date < v_hoy then raise exception 'La promoción no puede empezar en el pasado.'; end if;
    if (d->>'fin')::date < (d->>'inicio')::date then raise exception 'La promoción debe terminar después de empezar.'; end if;
    insert into banco.promos (tipo, nombre, valor, tope, inicio, fin, creada)
    values (d->>'tipo', trim(d->>'nombre'), (d->>'valor')::numeric,
      case when d->>'tipo' = 'aporte' then banco.monto(d, 'tope') end,
      (d->>'inicio')::date, (d->>'fin')::date, banco.ahora());

  elsif accion = 'promo_terminar' then
    update banco.promos set activa = false where id = (d->>'promo')::int;

  elsif accion in ('tarjeta_nueva', 'tarjeta_cancelar') then
    update banco.tarjetas set activa = false where activa;
    if accion = 'tarjeta_nueva' then
      insert into banco.tarjetas (token, creada) values (encode(extensions.gen_random_bytes(12), 'hex'), banco.ahora());
    end if;

  elsif accion = 'clave' then
    select * into mi from banco.miembros where id = (d->>'miembro')::int;
    if mi.id is null then raise exception 'Esa persona no existe.'; end if;
    if mi.id = yo.id then
      if extensions.crypt(coalesce(d->>'actual', ''), yo.clave) <> yo.clave then
        raise exception 'Tu contraseña actual no coincide.';
      end if;
    elsif not es_admin then
      raise exception 'Eso solo lo pueden hacer tus papás.';
    end if;
    perform banco.revisar_clave(d->>'clave', mi.rol);
    update banco.miembros set clave = extensions.crypt(d->>'clave', extensions.gen_salt('bf', 10)),
      fallos = 0, bloqueado_hasta = null where id = mi.id;
    -- Cierra las sesiones abiertas de esa persona en otros aparatos.
    delete from banco.sesiones where miembro_id = mi.id and token_hash <> coalesce(d->>'_sesion', '');

  else
    raise exception 'No conozco esa acción.';
  end if;
end $$;

-- ---------- Única puerta de entrada ----------

create or replace function public.banco_api(p_accion text, p_token text default null, p_datos jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c banco.config; yo banco.miembros; h text; r jsonb; t text; d jsonb := coalesce(p_datos, '{}');
begin
  -- Una operación a la vez: evita que dos cobros simultáneos gasten el mismo dinero.
  select * into c from banco.config where id = 1 for update;

  if p_accion = 'publico' then
    return jsonb_build_object('configurado', c.configurado, 'banco', c.nombre);
  end if;

  if p_accion = 'entrar' then
    select * into yo from banco.miembros where usuario = lower(trim(coalesce(d->>'usuario', '')));
    if yo.bloqueado_hasta > now() then
      return jsonb_build_object('error', 'Demasiados intentos. Espera 15 minutos y vuelve a probar.');
    end if;
    if yo.id is null or extensions.crypt(coalesce(d->>'clave', ''), yo.clave) <> yo.clave then
      update banco.miembros set
        bloqueado_hasta = case when fallos >= 4 then now() + interval '15 minutes' end,
        fallos = case when fallos >= 4 then 0 else fallos + 1 end
      where id = yo.id;
      return jsonb_build_object('error', 'El usuario o la contraseña no coinciden.');
    end if;
    update banco.miembros set fallos = 0, bloqueado_hasta = null where id = yo.id;
    t := banco.abrir_sesion(yo.id);
    perform banco.al_dia();
    return jsonb_build_object('token', t, 'estado', banco.estado(yo));
  end if;

  if p_accion = 'configurar' then
    begin
      if c.configurado then raise exception 'El banco ya está configurado.'; end if;
      if trim(coalesce(d->>'codigo', '')) <> c.codigo_inicio then raise exception 'El código de inicio no coincide.'; end if;
      if coalesce(trim(d->>'nombre'), '') = '' or length(d->>'nombre') > 40 then raise exception 'Escribe el nombre del banco (máximo 40 letras).'; end if;
      perform banco.crear_miembro(d->'papa1', 'admin');
      if d ? 'papa2' then perform banco.crear_miembro(d->'papa2', 'admin'); end if;
      perform banco.crear_miembro(d->'hija', 'hija');
      update banco.config set nombre = trim(d->>'nombre'), configurado = true where id = 1;
      select * into yo from banco.miembros where rol = 'admin' order by id limit 1;
      return jsonb_build_object('token', banco.abrir_sesion(yo.id), 'estado', banco.estado(yo));
    exception when raise_exception then
      return jsonb_build_object('error', sqlerrm);
    end;
  end if;

  h := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  select m.* into yo from banco.sesiones s join banco.miembros m on m.id = s.miembro_id
    where s.token_hash = h and s.vence > now();
  if yo.id is null then
    return jsonb_build_object('error', 'Tu sesión terminó. Vuelve a entrar.', 'sin_sesion', true);
  end if;
  if p_accion = 'salir' then
    delete from banco.sesiones where token_hash = h;
    return '{}';
  end if;
  update banco.sesiones set vence = now() + interval '90 days' where token_hash = h;

  perform banco.al_dia();
  begin
    perform banco.hacer(yo, p_accion, d || jsonb_build_object('_sesion', h));
  exception
    when raise_exception then
      return jsonb_build_object('error', sqlerrm);
    when check_violation or not_null_violation or data_exception then
      return jsonb_build_object('error', 'Algún dato no es válido. Revísalo e intenta otra vez.');
  end;
  return jsonb_build_object('estado', banco.estado(yo));
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on schema banco from anon;
    grant execute on function public.banco_api(text, text, jsonb) to anon;
  end if;
end $$;

notify pgrst, 'reload schema';

-- Este es el código que te pide la aplicación la primera vez:
select case when configurado then 'El banco ya está configurado' else codigo_inicio end as codigo_de_inicio
from banco.config;
