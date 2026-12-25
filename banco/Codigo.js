/**
 * Banco familiar: reglas del dinero y guardado en Google Sheets.
 * Pega este archivo completo en tu hoja de cálculo: Extensiones > Apps Script. Los pasos están en LEEME.md.
 *
 * La hoja es privada. Desde internet solo se puede llamar a doPost(), que revisa quién eres antes de hacer algo.
 * El dinero se maneja en centavos y los saldos siempre se calculan sumando los movimientos.
 *
 * @OnlyCurrentDoc
 */

// ==================== Guardado en la hoja ====================

const COLUMNAS = ['id', 'fecha', 'tipo', 'apartado', 'cambio_tarjeta', 'cambio_apartado', 'nota', 'hecho_por', 'apartado_id', 'promo_id', 'operacion']

// Vacío si el programa está pegado a la hoja (Extensiones > Apps Script). Si es un proyecto aparte, el id de la hoja.
const HOJA_ID = ''
const libro_ = () => (HOJA_ID ? SpreadsheetApp.openById(HOJA_ID) : SpreadsheetApp.getActiveSpreadsheet())

/** Prepara la hoja. Corre sola la primera vez que se abre la página; tu código de inicio queda en la hoja "Inicio". */
function instalar() {
  const hoja = libro_()
  if (!hoja.getSheetByName('Movimientos')) {
    const h = hoja.insertSheet('Movimientos')
    h.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS]).setFontWeight('bold')
    h.setFrozenRows(1)
  }
  if (!hoja.getSheetByName('Sistema')) hoja.insertSheet('Sistema').hideSheet()
  const p = PropertiesService.getScriptProperties()
  if (!p.getProperty('secreto')) p.setProperty('secreto', azar_())
  const db = leer_()
  if (!db.sistema.config) { db.sistema = sistemaNuevo(azar_().slice(0, 12)); guardar_(db) }
  if (!hoja.getSheetByName('Inicio')) hoja.insertSheet('Inicio').getRange(1, 1, 1, 2).setValues([['Código de inicio', "'" + db.sistema.config.codigo]])
  console.log(db.sistema.config.configurado ? 'El banco ya está configurado.' : 'Tu código de inicio es: ' + db.sistema.config.codigo)
}

function doGet() { return ContentService.createTextOutput('El banco está funcionando. Ábrelo desde su página.') }

function doPost(e) {
  const candado = LockService.getScriptLock()
  let r
  try {
    // Una operación a la vez: evita que dos cobros simultáneos gasten el mismo dinero.
    if (!candado.tryLock(20000)) return json_({ error: 'El banco está ocupado. Intenta otra vez.' })
    const q = JSON.parse(e.postData.contents)
    if (!libro_().getSheetByName('Inicio')) instalar()
    const db = leer_()
    r = bancoApi(db, q.accion, q.token, q.datos, { ahora: Date.now(), azar: azar_, hash: hash_ })
    guardar_(db)
  } catch (err) {
    console.error(err)
    r = { error: 'El banco tuvo un problema. Intenta otra vez en un momento.' }
  } finally {
    candado.releaseLock()
  }
  return json_(r)
}

const json_ = (r) => ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON)
const azar_ = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '')
// El secreto vive fuera de la hoja: aunque alguien viera la hoja, no podría adivinar las contraseñas.
function hash_(texto) {
  const secreto = PropertiesService.getScriptProperties().getProperty('secreto')
  if (!secreto) throw new Error('Falta el secreto: corre "instalar".')
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature(texto, secreto, Utilities.Charset.UTF_8))
}

function leer_() {
  const hoja = libro_()
  const s = hoja.getSheetByName('Sistema'), m = hoja.getSheetByName('Movimientos')
  if (!s || !m) throw new Error('Faltan hojas del banco.')
  const sistema = {}
  if (s.getLastRow()) for (const [k, v] of s.getRange(1, 1, s.getLastRow(), 2).getValues()) if (k) sistema[k] = JSON.parse(v)
  const n = m.getLastRow() - 1
  const filas = n > 0 ? m.getRange(2, 1, n, COLUMNAS.length).getValues() : []
  return { sistema, antes: JSON.stringify(sistema), movimientos: filas.filter((f) => f[0] !== '').map(deFila), nuevos: [] }
}

// Primero los movimientos y luego lo demás. Cada parte se escribe de un solo golpe.
function guardar_(db) {
  const hoja = libro_()
  if (db.nuevos.length) {
    const h = hoja.getSheetByName('Movimientos'), fin = h.getLastRow(), faltan = fin + db.nuevos.length - h.getMaxRows()
    if (faltan > 0) h.insertRowsAfter(h.getMaxRows(), faltan + 200)
    h.getRange(fin + 1, 1, db.nuevos.length, COLUMNAS.length).setValues(db.nuevos.map((m) => aFila(m, db)))
  }
  if (JSON.stringify(db.sistema) !== db.antes) {
    const filas = Object.entries(db.sistema).map(([k, v]) => [k, JSON.stringify(v)])
    hoja.getSheetByName('Sistema').getRange(1, 1, filas.length, 2).setValues(filas)
  }
  SpreadsheetApp.flush()
}

// El apóstrofo hace que Sheets guarde texto tal cual: una nota como "=1+1" nunca se vuelve fórmula.
const texto_ = (t) => (t === null || t === undefined || t === '' ? '' : "'" + t)
function aFila(m, db) {
  const ap = db.sistema.apartados.find((a) => a.id === m.apartado_id), q = db.sistema.miembros.find((x) => x.id === m.hecho_por)
  return [m.id, texto_(m.fecha), texto_(m.tipo), texto_(ap && ap.nombre), m.disp / 100, m.apar / 100, texto_(m.nota),
    q ? texto_(m.hecho_por + ' ' + q.nombre) : '', m.apartado_id || '', m.promo_id || '', texto_(m.operacion)]
}
const deFila = (f) => ({
  id: Number(f[0]), fecha: String(f[1]), tipo: String(f[2]), disp: Math.round(Number(f[4]) * 100), apar: Math.round(Number(f[5]) * 100),
  nota: String(f[6]), hecho_por: parseInt(f[7], 10) || null, apartado_id: Number(f[8]) || null, promo_id: Number(f[9]) || null, operacion: String(f[10]) || null,
})

// ==================== Reglas del banco ====================
// De aquí para abajo no se usa nada de Google: la demostración y las pruebas corren este mismo código.

const DIA = 864e5
const LECCIONES_VALIDAS = ['origen', 'necesito', 'primero', 'interes', 'bolanieve', 'candado', 'meta', 'mediano', 'largo', 'tarjeta']
const SOLO_PAPAS = ['depositar', 'cobrar', 'ajustar', 'reglas', 'promo_crear', 'promo_terminar', 'tarjeta_nueva', 'tarjeta_cancelar', 'apartado_tasa']

function sistemaNuevo(codigo) {
  return {
    config: { nombre: 'Mi Banco', codigo, configurado: false, tasa_libre: 2, tasa_candado: 3, premio_leccion: 0 }, // tasas en % al mes
    miembros: [], sesiones: [], apartados: [], promos: [], tarjetas: [], lecciones: [],
  }
}

class Aviso extends Error {} // errores que la persona sí debe leer
const no = (t) => { throw new Aviso(t) }
const suma = (xs, f) => xs.reduce((n, x) => n + f(x), 0)
const fechaMx = (ms) => new Date(ms - 6 * 36e5).toISOString().slice(0, 10) // Ciudad de México: UTC-6 todo el año
const masDias = (f, n) => new Date(Date.parse(f) + n * DIA).toISOString().slice(0, 10)
const siguienteId = (xs) => xs.reduce((n, x) => Math.max(n, x.id), 0) + 1
const enPesos = (c) => '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',')

function limpio(t, max, vacio, largo) {
  const s = typeof t === 'string' ? t.trim() : ''
  if (!s) no(vacio)
  if (s.length > max) no(largo || 'Ese texto es muy largo (máximo ' + max + ' letras).')
  return s
}
function leerFecha(f) {
  if (f === undefined || f === null || f === '') return null
  if (!/^\d{4}-\d\d-\d\d$/.test(f) || isNaN(Date.parse(f)) || new Date(Date.parse(f)).toISOString().slice(0, 10) !== f) no('Revisa la fecha.')
  return f
}
function numero(v, min, max, t) {
  const n = v === '' || v === null || typeof v === 'boolean' ? NaN : Number(v)
  if (!(n >= min && n <= max)) no(t)
  return Math.round(n * 1000) / 1000
}
function monto(v) {
  if (!Number.isInteger(v)) no('Escribe una cantidad válida.')
  if (v <= 0) no('La cantidad debe ser mayor a cero.')
  if (v > 10000000) no('La cantidad es demasiado grande.')
  return v
}

const disponible = (db) => suma(db.movimientos, (m) => m.disp)
const saldo = (db, id) => suma(db.movimientos, (m) => (m.apartado_id === id ? m.apar : 0))

function mover(db, m) {
  const x = { id: siguienteId(db.movimientos), disp: 0, apar: 0, nota: '', apartado_id: null, promo_id: null, hecho_por: null, operacion: null, ...m }
  db.movimientos.push(x); db.nuevos.push(x)
}

// Tasa mensual de un apartado en un día, con promociones.
function tasaDia(s, a, d) {
  const base = a.tasa !== null ? a.tasa : a.candado && d < a.fecha_meta ? s.config.tasa_candado : s.config.tasa_libre
  return base + suma(s.promos, (p) => (p.tipo === 'interes' && p.activa && d >= p.inicio && d <= p.fin ? p.valor : 0))
}

// Calcula los intereses de los días completos que faltan. Cada día gana tasa/30 sobre el saldo con que
// cerró, y lo ganado se paga cada lunes. Se llama antes de cualquier cambio, así que el saldo actual
// es el de cierre de los días pendientes.
function alDia(db, hoy) {
  for (const a of db.sistema.apartados) {
    if (a.cerrado || a.interes_hasta >= hoy) continue
    let s = saldo(db, a.id), ac = a.interes_acum, d = a.interes_hasta
    while (d < hoy) {
      ac += s * tasaDia(db.sistema, a, d) / 3000
      d = masDias(d, 1)
      const pago = Math.floor(ac + 1e-6)
      if (new Date(Date.parse(d)).getUTCDay() === 1 && pago >= 1) {
        // Si una escritura se cortó a la mitad, este pago ya existe y no se repite.
        const operacion = 'interes-' + a.id + '-' + d
        if (!db.movimientos.some((m) => m.operacion === operacion)) {
          mover(db, { fecha: d + 'T06:00:00.000Z', tipo: 'interes', apar: pago, apartado_id: a.id, operacion })
          s += pago
        }
        ac = Math.max(0, ac - pago)
      }
    }
    a.interes_hasta = d; a.interes_acum = ac
  }
}

// Aportación de los papás: un % de lo que ella aparte durante la promoción, hasta un tope.
// Cuenta el ahorro neto, para que sacar y volver a meter el mismo dinero no dé premio doble.
function darAportes(db, apartado, hoy, ahora) {
  for (const p of db.sistema.promos) {
    if (p.tipo !== 'aporte' || !p.activa || hoy < p.inicio || hoy > p.fin) continue
    const neto = suma(db.movimientos, (m) => (['apartar', 'retirar'].includes(m.tipo) && m.id > p.desde && fechaMx(Date.parse(m.fecha)) >= p.inicio ? -m.disp : 0))
    const dado = suma(db.movimientos, (m) => (m.promo_id === p.id ? m.apar : 0))
    const toca = Math.min(Math.floor(neto * p.valor / 100 + 1e-6), p.tope) - dado
    if (toca > 0) mover(db, { fecha: ahora, tipo: 'promocion', apar: toca, apartado_id: apartado, promo_id: p.id, nota: p.nombre })
  }
}

// ---------- Cuentas ----------
function cifrar(clave, sal, x) {
  let h = sal + ':' + clave
  for (let i = 0; i < 50; i++) h = x.hash(sal + h)
  return h
}
function revisarClave(k, rol) {
  if (typeof k !== 'string') no('Falta la contraseña.')
  if (rol === 'admin' && k.length < 8) no('Las contraseñas de los papás necesitan 8 caracteres o más.')
  if (rol === 'hija' && !/^\d{6}$/.test(k)) no('El PIN debe tener 6 números.')
  if (k.length > 100) no('Esa contraseña es demasiado larga.')
}
function crearMiembro(s, d, rol, x) {
  const nombre = limpio(d && d.nombre, 40, 'Falta un nombre (máximo 40 letras).'), usuario = String(d.usuario || '').trim().toLowerCase()
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) no('El usuario de ' + nombre + ' debe tener de 3 a 30 letras o números, sin espacios ni acentos.')
  if (s.miembros.some((m) => m.usuario === usuario)) no('El usuario "' + usuario + '" está repetido.')
  revisarClave(d.clave, rol)
  const sal = x.azar()
  s.miembros.push({ id: siguienteId(s.miembros), nombre, usuario, rol, sal, clave: cifrar(d.clave, sal, x), fallos: 0, bloqueado: 0 })
}
function abrirSesion(s, miembro, x) {
  const t = x.azar()
  s.sesiones = s.sesiones.filter((z) => z.vence > x.ahora).slice(-60)
  s.sesiones.push({ h: x.hash(t), miembro, vence: x.ahora + 90 * DIA })
  return t
}

// ---------- Lo que ve la aplicación ----------
function verEstado(db, yo, hoy) {
  const s = db.sistema, c = s.config, ms = db.movimientos, hay = (f) => ms.some(f)
  const semana = (f) => { const t = Date.parse(fechaMx(Date.parse(f))) / DIA; return Math.floor((t + 3) / 7) }
  const conMeta = (n) => s.apartados.some((a) => a.meta && a.fecha_meta && a.fecha_meta >= masDias(a.creado, n))
  const activa = s.tarjetas.find((t) => t.activa)
  const r = {
    banco: c.nombre, hoy, yo: { id: yo.id, nombre: yo.nombre, rol: yo.rol }, hija: s.miembros.find((m) => m.rol === 'hija').nombre,
    disponible: disponible(db), tasa_libre: c.tasa_libre, tasa_candado: c.tasa_candado, premio_leccion: c.premio_leccion,
    interes_ganado: suma(ms, (m) => (m.tipo === 'interes' ? m.apar : 0)),
    apartados: s.apartados.filter((a) => !a.cerrado).map((a) => ({
      id: a.id, nombre: a.nombre, icono: a.icono, meta: a.meta, fecha_meta: a.fecha_meta, candado: a.candado,
      cerrado_con_llave: a.candado && hoy < a.fecha_meta, tasa_especial: a.tasa, tasa: tasaDia(s, a, hoy), creado: a.creado,
      saldo: saldo(db, a.id), por_pagar: Math.floor(a.interes_acum + 1e-6),
      interes: suma(ms, (m) => (m.apartado_id === a.id && m.tipo === 'interes' ? m.apar : 0)),
    })),
    promos: s.promos.filter((p) => p.activa && p.fin >= hoy).sort((a, b) => (a.fin < b.fin ? -1 : 1)).map((p) => ({
      id: p.id, tipo: p.tipo, nombre: p.nombre, valor: p.valor, tope: p.tope, inicio: p.inicio, fin: p.fin, vigente: hoy >= p.inicio,
      dado: suma(ms, (m) => (m.promo_id === p.id ? m.apar : 0)),
    })),
    movimientos: ms.slice().sort((a, b) => (a.fecha === b.fecha ? b.id - a.id : a.fecha < b.fecha ? 1 : -1)).slice(0, 300).map((m) => {
      const a = s.apartados.find((z) => z.id === m.apartado_id), q = s.miembros.find((z) => z.id === m.hecho_por)
      return { id: m.id, fecha: m.fecha, tipo: m.tipo, disp: m.disp, apar: m.apar, apartado_id: m.apartado_id, apartado: a ? a.nombre : null, nota: m.nota, por: q ? q.nombre : null }
    }),
    lecciones: s.lecciones,
    misiones: {
      semanas: new Set(ms.filter((m) => m.tipo === 'apartar').map((m) => semana(m.fecha))).size >= 3,
      interes: hay((m) => m.tipo === 'interes'), candado: s.apartados.some((a) => a.candado),
      meta: conMeta(0), mediano: conMeta(30), largo: conMeta(180), compra: hay((m) => m.tipo === 'compra'),
    },
  }
  if (yo.rol === 'admin') {
    r.tarjeta = activa ? activa.token : null
    r.miembros = s.miembros.map((m) => ({ id: m.id, nombre: m.nombre, usuario: m.usuario, rol: m.rol }))
  }
  return r
}

// ---------- Acciones ----------
function hacer(db, yo, accion, d, x, hoy, sesion) {
  if (accion === 'estado') return
  const s = db.sistema, c = s.config, admin = yo.rol === 'admin', fecha = new Date(x.ahora).toISOString()
  if (SOLO_PAPAS.includes(accion) && !admin) no('Eso solo lo pueden hacer tus papás.')

  const operacion = typeof d.operacion === 'string' && /^[0-9a-f-]{36}$/.test(d.operacion) ? d.operacion : null
  // Si se repite el mismo envío (doble toque, mala señal), no se hace dos veces.
  if (operacion && db.movimientos.some((m) => m.operacion === operacion)) return

  const nota = typeof d.nota === 'string' ? d.nota.trim() : ''
  if (nota.length > 80) no('La nota es muy larga (máximo 80 letras).')
  const base = { fecha, nota, hecho_por: yo.id, operacion }
  const alcanza = (n) => { if (n > disponible(db)) no('No alcanza: hay ' + enPesos(disponible(db)) + ' disponibles.') }
  let a
  if ('apartado' in d || ['apartar', 'retirar', 'apartado_cerrar', 'apartado_editar', 'apartado_tasa'].includes(accion)) {
    a = s.apartados.find((z) => z.id === d.apartado && !z.cerrado)
    if (!a) no('Ese apartado ya no existe.')
  }
  const conLlave = a && a.candado && hoy < a.fecha_meta

  switch (accion) {
    case 'depositar': mover(db, { ...base, tipo: 'deposito', disp: monto(d.monto) }); break

    case 'cobrar': {
      const n = monto(d.monto)
      if ('tarjeta' in d && !s.tarjetas.some((t) => t.activa && t.token === d.tarjeta)) no('Esta tarjeta está cancelada o no es de este banco.')
      alcanza(n)
      mover(db, { ...base, tipo: 'compra', disp: -n }); break
    }
    case 'ajustar': {
      const n = monto(d.monto)
      if (!nota) no('Escribe el motivo de la corrección.')
      if (d.quitar) alcanza(n)
      mover(db, { ...base, tipo: 'ajuste', disp: d.quitar ? -n : n }); break
    }
    case 'apartado_crear':
    case 'apartado_editar': {
      const nombre = limpio(d.nombre, 40, 'Ponle nombre a tu apartado.'), icono = limpio(d.icono, 12, 'Elige un dibujo.')
      const meta = d.meta === undefined || d.meta === null || d.meta === '' ? null : monto(d.meta), fecha_meta = leerFecha(d.fecha_meta)
      if (fecha_meta && fecha_meta > masDias(hoy, 3660)) no('Elige una fecha dentro de los próximos 10 años.')
      if (accion === 'apartado_crear') {
        if (fecha_meta && fecha_meta <= hoy) no('La fecha debe ser después de hoy.')
        if (d.candado && !fecha_meta) no('Para poner candado, elige la fecha en que se abre.')
        if (s.apartados.filter((z) => !z.cerrado).length >= 12) no('Ya tienes 12 apartados. Cierra uno para abrir otro.')
        s.apartados.push({ id: siguienteId(s.apartados), nombre, icono, meta, fecha_meta, candado: !!d.candado, tasa: null, creado: hoy, cerrado: null, interes_hasta: hoy, interes_acum: 0 })
      } else {
        if (fecha_meta !== a.fecha_meta) {
          if (conLlave && !admin) no('Este apartado tiene candado: su fecha solo la cambian tus papás.')
          if (a.candado && !fecha_meta) no('Un apartado con candado necesita fecha.')
          if (a.candado && !conLlave) no('El candado ya se abrió; su fecha no cambia.')
          if (fecha_meta && fecha_meta < hoy) no('La fecha no puede ser en el pasado.')
        }
        Object.assign(a, { nombre, icono, meta, fecha_meta })
      }
      break
    }
    case 'apartado_tasa': a.tasa = d.tasa === '' || d.tasa === null ? null : numero(d.tasa, 0, 50, 'El interés debe estar entre 0 y 50.'); break

    case 'apartar': {
      const n = monto(d.monto)
      alcanza(n)
      mover(db, { ...base, tipo: 'apartar', disp: -n, apar: n, apartado_id: a.id })
      darAportes(db, a.id, hoy, fecha); break
    }
    case 'retirar':
    case 'apartado_cerrar': {
      if (conLlave && !admin) no('Tiene candado hasta el ' + a.fecha_meta.split('-').reverse().join('/') + '. Si es una emergencia, habla con tus papás.')
      let n
      if (accion === 'retirar') {
        n = monto(d.monto)
        if (n > saldo(db, a.id)) no('En este apartado hay ' + enPesos(saldo(db, a.id)) + '.')
      } else {
        const falta = Math.floor(a.interes_acum + 1e-6)
        if (falta > 0) mover(db, { fecha, tipo: 'interes', apar: falta, apartado_id: a.id })
        n = saldo(db, a.id); a.cerrado = hoy; a.interes_acum = 0
      }
      if (n > 0) mover(db, { ...base, tipo: 'retirar', disp: n, apar: -n, apartado_id: a.id })
      break
    }
    case 'leccion':
      if (admin) no('Las lecciones solo cuentan desde la cuenta de quien ahorra.')
      if (!LECCIONES_VALIDAS.includes(d.leccion)) no('Esa lección no existe.')
      if (s.lecciones.includes(d.leccion)) break
      s.lecciones.push(d.leccion)
      if (c.premio_leccion > 0) mover(db, { fecha, tipo: 'premio', disp: c.premio_leccion, nota: 'Lección terminada', operacion: 'leccion-' + d.leccion })
      break

    case 'reglas':
      s.config = {
        ...c, nombre: limpio(d.nombre, 40, 'Escribe el nombre del banco (máximo 40 letras).'),
        tasa_libre: numero(d.tasa_libre, 0, 50, 'El interés debe estar entre 0 y 50.'), tasa_candado: numero(d.tasa_candado, 0, 50, 'El interés debe estar entre 0 y 50.'),
        premio_leccion: Math.round(numero(d.premio_leccion, 0, 100000, 'El premio puede ser de $0 a $1,000.')),
      }
      break

    case 'promo_crear': {
      const nombre = limpio(d.nombre, 60, 'Ponle nombre a la promoción.'), inicio = leerFecha(d.inicio), fin = leerFecha(d.fin)
      if (!['interes', 'aporte'].includes(d.tipo)) no('Elige el tipo de promoción.')
      if (!inicio || !fin) no('Faltan las fechas.')
      if (inicio < hoy) no('La promoción no puede empezar en el pasado.')
      if (fin < inicio) no('La promoción debe terminar después de empezar.')
      const tope = d.tipo === 'aporte' ? monto(d.tope) : null
      const valor = d.tipo === 'aporte' ? numero(d.valor, 1, 200, 'Pongan entre $1 y $200 por cada $100.') : numero(d.valor, 0.1, 50, 'El interés extra debe estar entre 0.1 y 50.')
      s.promos.push({ id: siguienteId(s.promos), tipo: d.tipo, nombre, valor, tope, inicio, fin, activa: true, desde: siguienteId(db.movimientos) - 1 })
      break
    }
    case 'promo_terminar': for (const p of s.promos) if (p.id === d.promo) p.activa = false; break

    case 'tarjeta_nueva':
    case 'tarjeta_cancelar':
      s.tarjetas = accion === 'tarjeta_nueva' ? [{ token: x.azar().slice(0, 24), activa: true }] : []
      break

    case 'clave': {
      const m = s.miembros.find((z) => z.id === d.miembro)
      if (!m) no('Esa persona no existe.')
      if (m.id === yo.id) { if (cifrar(String(d.actual || ''), yo.sal, x) !== yo.clave) no('Tu contraseña actual no coincide.') }
      else if (!admin) no('Eso solo lo pueden hacer tus papás.')
      revisarClave(d.clave, m.rol)
      const sal = x.azar()
      Object.assign(m, { sal, clave: cifrar(d.clave, sal, x), fallos: 0, bloqueado: 0 })
      // Cierra las sesiones abiertas de esa persona en otros aparatos.
      s.sesiones = s.sesiones.filter((z) => z.miembro !== m.id || z.h === sesion)
      break
    }
    default: no('No conozco esa acción.')
  }
}

// ---------- Única puerta de entrada ----------
// x trae la hora, los números al azar y el cifrado. Cambia db y devuelve la respuesta.
function bancoApi(db, accion, token, datos, x) {
  const s = db.sistema, d = datos && typeof datos === 'object' ? datos : {}, hoy = fechaMx(x.ahora)

  // Si la acción falla a la mitad, no queda nada a medias.
  const intentar = (f) => {
    const copia = JSON.stringify(s), n = db.movimientos.length, k = db.nuevos.length
    try { return f() } catch (e) {
      Object.assign(s, JSON.parse(copia)); db.movimientos.length = n; db.nuevos.length = k
      if (e instanceof Aviso) return { error: e.message }
      throw e
    }
  }

  if (accion === 'publico') return { configurado: s.config.configurado, banco: s.config.nombre }

  if (accion === 'entrar') {
    const yo = s.miembros.find((m) => m.usuario === String(d.usuario || '').trim().toLowerCase())
    if (yo && yo.bloqueado > x.ahora) return { error: 'Demasiados intentos. Espera 15 minutos y vuelve a probar.' }
    if (!yo || cifrar(String(d.clave || ''), yo.sal, x) !== yo.clave) {
      if (yo && ++yo.fallos >= 5) { yo.fallos = 0; yo.bloqueado = x.ahora + 15 * 6e4 }
      return { error: 'El usuario o la contraseña no coinciden.' }
    }
    yo.fallos = 0; yo.bloqueado = 0
    const t = abrirSesion(s, yo.id, x)
    alDia(db, hoy)
    return { token: t, estado: verEstado(db, yo, hoy) }
  }

  if (accion === 'configurar') {
    return intentar(() => {
      if (s.config.configurado) no('El banco ya está configurado.')
      if (String(d.codigo || '').trim() !== s.config.codigo) no('El código de inicio no coincide.')
      const nombre = limpio(d.nombre, 40, 'Escribe el nombre del banco (máximo 40 letras).')
      crearMiembro(s, d.papa1, 'admin', x)
      if (d.papa2) crearMiembro(s, d.papa2, 'admin', x)
      crearMiembro(s, d.hija, 'hija', x)
      Object.assign(s.config, { nombre, configurado: true })
      return { token: abrirSesion(s, s.miembros[0].id, x), estado: verEstado(db, s.miembros[0], hoy) }
    })
  }

  const h = x.hash(String(token || '')), ses = s.sesiones.find((z) => z.h === h && z.vence > x.ahora)
  if (!ses) return { error: 'Tu sesión terminó. Vuelve a entrar.', sin_sesion: true }
  if (accion === 'salir') { s.sesiones = s.sesiones.filter((z) => z !== ses); return {} }
  if (ses.vence < x.ahora + 60 * DIA) ses.vence = x.ahora + 90 * DIA

  alDia(db, hoy)
  return intentar(() => {
    hacer(db, s.miembros.find((m) => m.id === ses.miembro), accion, d, x, hoy, h)
    return { estado: verEstado(db, s.miembros.find((m) => m.id === ses.miembro), hoy) }
  })
}
