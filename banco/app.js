import { api, DEMO, haySesion, guardarSesion, hayBanco, idBanco, idDeLiga, elegirBanco, olvidarBanco } from './api.js'
import { PLANTILLA } from './config.js'
import { proyectar, semanalPara, aCentavos } from './calculos.js'
import { MODULOS, LECCIONES, COSAS } from './lecciones.js'

const $ = (s, r = document) => r.querySelector(s)
const app = $('#app'), ventana = $('#ventana')
const S = { e: null, vista: 'inicio', cobro: null, listo: null, leccion: null, filtro: '', publico: null }

// ---------- Texto y formato ----------
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const pesos = (c, corto) => (c / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: corto || c % 100 === 0 ? 0 : 2, maximumFractionDigits: corto ? 0 : 2 })
const dia = (f) => new Date(f + 'T12:00:00Z')
const ZONA = 'America/Mexico_City'
const fechaLarga = (f) => dia(f).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: f.slice(0, 4) === S.e.hoy.slice(0, 4) ? undefined : 'numeric', timeZone: 'UTC' })
const sumaDias = (f, n) => new Date(dia(f).getTime() + n * 864e5).toISOString().slice(0, 10)
const diasEntre = (a, b) => Math.round((dia(b) - dia(a)) / 864e5)
const pct = (n) => Number(n).toLocaleString('es-MX', { maximumFractionDigits: 3 }) + '%'
const esAdmin = () => S.e?.yo.rol === 'admin'
const inputMonto = (nombre, extra = '') => `<input class="monto" name="${nombre}" inputmode="decimal" autocomplete="off" placeholder="$0" ${extra}>`

let relojAviso
function avisar(t) {
  const a = $('#aviso'); a.textContent = t; a.classList.add('ver')
  clearTimeout(relojAviso); relojAviso = setTimeout(() => a.classList.remove('ver'), 3800)
}

// ---------- Dibujos ----------
const ICONO = {
  inicio: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  apartados: '<path d="M7 3h10M8 3v3c-2 1-3 2.5-3 5v7a3 3 0 003 3h8a3 3 0 003-3v-7c0-2.5-1-4-3-5V3M5 13h14"/>',
  aprender: '<path d="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14"/>',
  movimientos: '<path d="M4 8h13l-3-4M20 16H7l3 4"/>',
  tarjeta: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18"/>',
  reglas: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
}
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONO[n]}</svg>`

// Frasco: azul lo que se puso, naranja lo que ganó, hasta donde llega la meta.
let nFrasco = 0
function frasco(a) {
  const id = 'f' + ++nFrasco, alto = 84
  const lleno = a.meta ? Math.min(1, a.saldo / a.meta) : a.saldo > 0 ? 0.55 : 0
  const h = a.saldo > 0 ? Math.max(5, lleno * alto) : 0
  const gan = Math.min(a.saldo, a.interes)
  const hn = gan > 0 ? Math.max(3, h * gan / a.saldo) : 0
  return `<svg viewBox="0 0 92 112" aria-hidden="true">
    <clipPath id="${id}"><path d="M20 20h52c8 6 11 11 11 20v52a12 12 0 01-12 12H21A12 12 0 019 92V40c0-9 3-14 11-20z"/></clipPath>
    <path d="M20 20h52c8 6 11 11 11 20v52a12 12 0 01-12 12H21A12 12 0 019 92V40c0-9 3-14 11-20z" fill="#EDF2FB"/>
    <g clip-path="url(#${id})"><g class="liquido">
      <rect x="0" y="${104 - h}" width="92" height="${h}" fill="#2F5FD0"/>
      <rect x="0" y="${104 - h}" width="92" height="${hn}" fill="#E08A00"/></g></g>
    <path d="M20 20h52c8 6 11 11 11 20v52a12 12 0 01-12 12H21A12 12 0 019 92V40c0-9 3-14 11-20z" fill="none" stroke="#A9BCE6" stroke-width="2.5"/>
    <rect x="17" y="8" width="58" height="12" rx="5" fill="${a.cerrado_con_llave ? '#16224A' : '#A9BCE6'}"/>
    <circle cx="46" cy="64" r="19" fill="#fff"/><text x="46" y="72" text-anchor="middle" font-size="22">${esc(a.icono)}</text></svg>`
}
const leyenda = (a = 'Lo que pones', b = 'Lo que gana solo') => `<div class="leyenda"><span><i></i>${a}</span><span><i class="n"></i>${b}</span></div>`

function plastico(titulo, cifra, pie) {
  return `<div class="tarjeta"><svg class="ondas" viewBox="0 0 200 200" aria-hidden="true"><circle cx="110" cy="110" r="90" fill="#2F5FD0"/><circle cx="125" cy="125" r="58" fill="#E08A00"/><circle cx="138" cy="138" r="30" fill="#FFF0D2"/></svg>
    <div class="fila"><span class="nombre">${esc(S.e.banco)}</span></div>
    <div><small>${titulo}</small><div class="cifra">${cifra}</div></div>
    <div class="nombre">${pie}</div></div>`
}

// ---------- Pantallas ----------
function render() {
  let h
  if (!hayBanco()) h = S.crear ? vCrear() : vBienvenida()
  else if (!S.e) h = S.publico && !S.publico.configurado ? vConfigurar() : vEntrar()
  else if (S.listo) h = vListo()
  else if (S.cobro) h = vCobro()
  else if (S.leccion) h = vLeccion()
  else h = encabezado() + `<main>${({ inicio: esAdmin() ? vInicioAdmin : vInicio, apartados: vApartados, aprender: vAprender, movimientos: vMovimientos, tarjeta: vTarjeta, reglas: vReglas })[S.vista]()}</main>` + navegacion()
  app.innerHTML = (DEMO ? barraDemo() : '') + h
  document.title = S.e?.banco || S.publico?.banco || 'Banco familiar'
  $('[data-foco]', app)?.focus()
  for (const s of app.querySelectorAll('[data-calc]')) calcular(s)
}
const ir = (v) => { S.vista = v; S.leccion = S.cobro = S.listo = null; render(); scrollTo(0, 0) }

const barraDemo = () => `<div class="demo"><span>Esto es una demostración con datos inventados. Al recargar, todo vuelve a empezar.</span>
  <div class="botones"><button class="boton" data-a="demo" data-u="luna">Ver como Luna</button><button class="boton" data-a="demo" data-u="mama">Ver como mamá</button><button class="boton" data-a="demo-tarjeta">Acercar tarjeta</button></div>
  <a href="./" style="color:inherit">Salir de la demostración</a></div>`

function encabezado() {
  return `<header class="arriba fila"><h1>${S.vista === 'inicio' ? 'Hola, ' + esc(S.e.yo.nombre) : { apartados: 'Apartados', aprender: 'Aprender', movimientos: 'Movimientos', tarjeta: 'Tarjeta', reglas: 'Reglas del banco' }[S.vista]}</h1>
    <button class="liga" data-a="${esAdmin() ? 'salir' : 'mi-cuenta'}">${esAdmin() ? 'Salir' : 'Mi cuenta'}</button></header>`
}
function navegacion() {
  const v = esAdmin() ? ['inicio', 'apartados', 'movimientos', 'tarjeta', 'reglas'] : ['inicio', 'apartados', 'aprender', 'movimientos']
  return `<nav aria-label="Secciones">${v.map((x) => `<button data-a="ir" data-v="${x}" ${S.vista === x ? 'aria-current="page"' : ''}>${svg(x)}${x[0].toUpperCase() + x.slice(1)}</button>`).join('')}</nav>`
}
const ahorrado = () => S.e.apartados.reduce((n, a) => n + a.saldo, 0)

function vEntrar() {
  return `<form class="papel" data-forma="entrar" style="margin-top:8vh;padding:26px 20px">
    <h1>${esc(S.publico?.banco || 'Banco familiar')}</h1>
    <p class="suave">${S.tarjetaPendiente ? 'Leímos una tarjeta. Entra con tu cuenta para continuar.' : 'Entra con tu usuario.'}</p>
    <label>Usuario<input name="usuario" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
    <label>Contraseña o PIN<input name="clave" type="password" autocomplete="current-password" required></label>
    <p class="error" role="alert"></p><button class="boton">Entrar</button>
    <button type="button" class="liga" data-a="otro-banco">Este no es mi banco</button></form>`
}

function vBienvenida() {
  return `<main style="padding-top:5vh"><section><h1 style="font-size:2.2rem">Un banco para enseñar a ahorrar</h1>
    <p>Ustedes guardan el efectivo. Su hija o hijo ve su saldo, hace apartados que ganan interés, paga con una tarjeta NFC y aprende con 10 lecciones.</p></section>
    <section><button class="boton" data-a="crear">Crear el banco de mi familia</button><a class="boton claro" href="?demo">Probar la demostración</a></section>
    <form class="papel" data-forma="liga"><h2>Ya tenemos banco</h2><label>Pega la liga de tu familia<input name="liga" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" required></label>
    <p class="error" role="alert"></p><button class="boton claro">Abrir mi banco</button></form>
    <p class="suave chico">Cada banco vive en el Google Drive de su familia. Esta página no guarda ni ve los datos de nadie.</p></main>`
}

function vCrear() {
  return `<header class="arriba fila"><h1>Crea tu banco</h1><button class="liga" data-a="bienvenida">Volver</button></header>
    <p class="suave" style="margin-bottom:18px">Son unos 5 minutos en una computadora, con tu cuenta personal de Google. Es gratis y se hace una sola vez.</p>
    <main style="gap:14px"><section class="papel"><h2>1. Copia la hoja</h2><p>Se guarda en tu Drive, con el programa del banco adentro. No la compartas con nadie.</p>
      <a class="boton" href="https://docs.google.com/spreadsheets/d/${PLANTILLA}/copy" target="_blank" rel="noopener">Copiar la hoja</a></section>
    <section class="papel"><h2>2. Enciende tu banco</h2><ol>
      <li>En tu copia, abre <b>Extensiones</b> y luego <b>Apps Script</b>.</li>
      <li>Presiona <b>Implementar</b> y luego <b>Nueva implementación</b>.</li>
      <li>En el engrane elige <b>Aplicación web</b>.</li>
      <li>En “Quién tiene acceso” elige <b>Cualquier persona</b>. Así la página puede hablar con tu banco; tu hoja sigue siendo privada.</li>
      <li>Presiona <b>Implementar</b> y autoriza. Si Google avisa que no está verificado, entra a <b>Configuración avanzada</b> y continúa: es tu propia copia y solo pide permiso para esa hoja.</li></ol></section>
    <form class="papel" data-forma="liga"><h2>3. Pega la dirección</h2><label>La que termina en /exec<input name="liga" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://script.google.com/…/exec" required></label>
      <p class="error" role="alert"></p><button class="boton">Conectar mi banco</button></form></main>`
}

function vConfigurar() {
  const persona = (k, t, nota, opcional) => `<fieldset class="forma"><legend><h2>${t}</h2></legend><p class="suave chico">${nota}</p>
    <div class="dos"><label>Nombre<input name="${k}.nombre" maxlength="40" ${opcional ? '' : 'required'}></label>
    <label>Usuario<input name="${k}.usuario" autocapitalize="none" autocorrect="off" spellcheck="false" ${opcional ? '' : 'required'}></label></div>
    <label>${k === 'hija' ? 'PIN de 6 números' : 'Contraseña'}<input name="${k}.clave" type="password" autocomplete="new-password" ${k === 'hija' ? 'inputmode="numeric" maxlength="6"' : ''} ${opcional ? '' : 'required'}></label></fieldset>`
  return `<form class="papel" data-forma="configurar" style="gap:26px"><div class="forma"><h1>Vamos a abrir el banco</h1>
    <label>Código de inicio<span class="suave chico">Está en tu hoja de Google, en la pestaña “Inicio”. No lo compartas.</span><input name="codigo" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
    <label>Nombre del banco<input name="nombre" maxlength="40" placeholder="Banco de…" required></label></div>
    ${persona('papa1', 'Tú', 'Administras el banco. Contraseña de 8 caracteres o más.')}
    ${persona('papa2', 'La otra persona que administra', 'Opcional. Tiene los mismos permisos que tú.', true)}
    ${persona('hija', 'Tu hija o hijo', 'Ve su dinero, maneja sus apartados y toma las lecciones.')}
    <p class="error" role="alert"></p><button class="boton">Abrir el banco</button></form>`
}

function promos() {
  return S.e.promos.filter((p) => p.vigente).map((p) => `<div class="promo"><h3>${esc(p.nombre)}</h3><p>${p.tipo === 'interes'
    ? `Tus apartados ganan ${pct(p.valor)} extra al mes, hasta el ${fechaLarga(p.fin)}.`
    : `Por cada $100 que apartes, tus papás ponen ${pesos(p.valor * 100)}. Quedan ${pesos(p.tope - p.dado)} hasta el ${fechaLarga(p.fin)}.`}</p></div>`).join('')
}

function siguienteLeccion() { return LECCIONES.find((l) => !S.e.lecciones.includes(l.id)) }

function vInicio() {
  const e = S.e, sig = siguienteLeccion()
  return `<section>${plastico('Disponible en tu tarjeta', pesos(e.disponible), esc(e.yo.nombre))}
    <div class="botones"><button class="boton" data-a="apartar">Apartar dinero</button><button class="boton claro" data-a="calculadora">¿Y si ahorro…?</button></div></section>
    ${promos()}
    <section><div class="fila"><h2>Tu ahorro</h2><span class="cifra" style="font-size:1.3rem">${pesos(ahorrado())}</span></div>${frascos()}
    <p class="suave">${e.interes_ganado > 0 ? `Tu dinero ya ganó ${pesos(e.interes_ganado)} de interés. Los intereses se pagan los lunes.` : 'El dinero de tus apartados gana interés cada día. Se paga los lunes.'}</p></section>
    ${sig ? `<section><h2>Sigue aprendiendo</h2>${filaLeccion(sig)}${e.premio_leccion ? `<p class="suave">Al terminar una lección nueva ganas ${pesos(e.premio_leccion)}.</p>` : ''}</section>` : ''}
    <section><h2>Lo último</h2>${listaMovs(e.movimientos.slice(0, 4))}</section>`
}

function frascos() {
  return `<div class="frascos">${S.e.apartados.map((a) => `<button class="frasco" data-a="apartado" data-id="${a.id}">${frasco(a)}
    <h3>${esc(a.nombre)}</h3><span class="cifra">${pesos(a.saldo)}</span>
    <span class="suave chico">${a.meta ? (a.saldo >= a.meta ? '¡Meta cumplida!' : `${Math.floor(a.saldo / a.meta * 100)}% de ${pesos(a.meta)}`) : 'Sin meta'}${a.cerrado_con_llave ? '<br>Con candado' : ''}</span></button>`).join('')}
    ${!esAdmin() || !S.e.apartados.length ? `<button class="frasco nuevo" data-a="apartado-nuevo"><span class="mas" aria-hidden="true">+</span>Nuevo apartado</button>` : ''}</div>
    ${S.e.apartados.length ? leyenda(esAdmin() ? 'Lo que pone' : 'Lo que pones') : ''}`
}

function vApartados() {
  const e = S.e
  return `${esAdmin() ? '' : promos()}<section><div class="fila"><h2>Ahorrado</h2><span class="cifra" style="font-size:1.6rem">${pesos(ahorrado())}</span></div>${frascos()}</section>
    <section><h2>Cuánto pagan los apartados</h2><ul class="lista">
    <li><span><b>Libre</b><br><span class="suave chico">Puedes sacar el dinero cuando quieras.</span></span><span class="cifra">${pct(e.tasa_libre)} al mes</span></li>
    <li><span><b>Con candado</b><br><span class="suave chico">Se abre en la fecha que eliges.</span></span><span class="cifra">${pct(e.tasa_candado)} al mes</span></li></ul></section>
    <section><h2>Calculadora de ahorro</h2><div class="papel">${simulador()}</div></section>`
}

const SIGNO = { deposito: 'Entró dinero', compra: 'Compra con tarjeta', ajuste: 'Corrección', premio: 'Premio' }
function listaMovs(ms) {
  if (!ms.length) return '<p class="suave">Todavía no hay movimientos.</p>'
  return `<ul class="lista">${ms.map((m) => {
    const t = { apartar: `Apartado en ${m.apartado}`, retirar: `Sacado de ${m.apartado}`, interes: `Interés de ${m.apartado}`, promocion: `Aportación de tus papás a ${m.apartado}` }[m.tipo] || m.nota || SIGNO[m.tipo]
    const sub = [m.nota && SIGNO[m.tipo], m.tipo === 'promocion' && m.nota, new Date(m.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: ZONA }), esAdmin() && m.por].filter(Boolean).join(', ')
    const n = m.disp && m.apar ? Math.abs(m.apar) : m.disp + m.apar
    return `<li><span><b>${esc(t)}</b><br><span class="suave chico">${esc(sub)}</span></span><span class="cifra">${m.disp && m.apar ? '' : n < 0 ? '−' : '+'}${pesos(Math.abs(n))}</span></li>`
  }).join('')}</ul>`
}
const FILTROS = { '': 'Todo', entra: 'Dinero que entró', sale: 'Compras', ahorro: 'Ahorro', interes: 'Intereses y premios' }
function vMovimientos() {
  const f = S.filtro, ms = S.e.movimientos.filter((m) => !f || { entra: m.tipo === 'deposito', sale: m.tipo === 'compra', ahorro: ['apartar', 'retirar'].includes(m.tipo), interes: ['interes', 'promocion', 'premio'].includes(m.tipo) }[f])
  const mes = new Date().toLocaleDateString('sv', { timeZone: ZONA }).slice(0, 7)
  const deEsteMes = S.e.movimientos.filter((m) => new Date(m.fecha).toLocaleDateString('sv', { timeZone: ZONA }).startsWith(mes))
  const suma = (q) => deEsteMes.filter(q).reduce((n, m) => n + m.disp + m.apar, 0)
  return `<section><h2>Este mes</h2><ul class="lista"><li><span>Entró</span><span class="cifra">${pesos(suma((m) => ['deposito', 'interes', 'promocion', 'premio'].includes(m.tipo)))}</span></li>
    <li><span>Se gastó</span><span class="cifra">${pesos(-suma((m) => m.tipo === 'compra'))}</span></li></ul></section>
    <section><label>Mostrar<select data-filtro>${Object.entries(FILTROS).map(([k, v]) => `<option value="${k}" ${k === f ? 'selected' : ''}>${v}</option>`).join('')}</select></label>${listaMovs(ms)}
    ${S.e.movimientos.length >= 300 ? '<p class="suave chico">Se muestran los 300 más recientes.</p>' : ''}</section>`
}

// ---------- Administración ----------
function vInicioAdmin() {
  const e = S.e
  return `<section>${plastico('Disponible en la tarjeta', pesos(e.disponible), esc(e.hija))}
    <div class="botones"><button class="boton" data-a="depositar">Agregar dinero</button><button class="boton claro" data-a="cobrar">Cobrar</button></div>
    <button class="liga" data-a="ajustar">Corregir el saldo</button></section>
    <section><div class="fila"><h2>Ahorrado</h2><span class="cifra" style="font-size:1.3rem">${pesos(ahorrado())}</span></div>${frascos()}</section>
    <section><h2>En total</h2><ul class="lista"><li><span>Dinero de ${esc(e.hija)} que ustedes guardan</span><span class="cifra">${pesos(e.disponible + ahorrado())}</span></li>
    <li><span>Intereses pagados hasta hoy</span><span class="cifra">${pesos(e.interes_ganado)}</span></li>
    <li><span>Lecciones terminadas</span><span class="cifra">${e.lecciones.length} de ${LECCIONES.length}</span></li></ul>
    <button class="liga" data-a="ir" data-v="aprender">Ver el programa de lecciones</button></section>
    <section><h2>Lo último</h2>${listaMovs(e.movimientos.slice(0, 4))}</section>`
}

const pagina = () => location.origin + location.pathname.replace(/index\.html$/, '')
const ligaFamiliar = () => pagina() + '?b=' + idBanco()
// Sin el banco, para que quepa en una NTAG213: el teléfono de los papás ya sabe cuál es.
const ligaTarjeta = () => pagina() + '#t=' + S.e.tarjeta
function vTarjeta() {
  const e = S.e
  if (!e.tarjeta) return `<section class="papel"><h2>Crear la tarjeta de ${esc(e.hija)}</h2><p>El banco crea una dirección secreta que vas a grabar en la tarjeta NFC.</p><button class="boton" data-a="tarjeta-nueva">Crear tarjeta</button></section>`
  const web = 'NDEFReader' in window
  return `<section class="papel"><h2>Cómo cobrar</h2><p>Con el teléfono desbloqueado, acerca la tarjeta a la parte de atrás. Toca el aviso que aparece, escribe la cantidad y cobra.</p>
    <p class="suave">¿Olvidó la tarjeta? Usa “Cobrar” en Inicio.</p></section>
    <section class="papel"><h2>Grabar la tarjeta</h2>
    ${web ? `<p>Este teléfono puede grabarla directamente.</p><button class="boton" data-a="grabar">Grabar ahora</button>` : ''}
    <details ${web ? '' : 'open'}><summary>${web ? 'Grabarla con otra aplicación' : 'Paso a paso'}</summary><ol>
      <li>Consigue una tarjeta NFC tipo NTAG213, NTAG215 o NTAG216.</li>
      <li>Descarga la aplicación gratuita NFC Tools.</li>
      <li>Copia la dirección de aquí abajo.</li>
      <li>En NFC Tools elige Escribir, Agregar un registro, URL. Pega la dirección.</li>
      <li>Toca Escribir y acerca la tarjeta al teléfono.</li></ol></details>
    <div class="codigo" id="liga">${esc(ligaTarjeta())}</div><button class="boton claro" data-a="copiar">Copiar dirección</button></section>
    <section class="papel"><h2>Si se pierde</h2><p>Cancélala o crea otra. La tarjeta anterior deja de servir y el dinero no se mueve.</p>
    <div class="botones"><button class="boton claro" data-a="tarjeta-nueva">Reemplazar</button><button class="boton peligro" data-a="tarjeta-cancelar">Cancelar tarjeta</button></div></section>`
}

function vReglas() {
  const e = S.e
  return `<form class="papel" data-forma="reglas"><h2>Intereses y premios</h2>
    <div class="dos"><label>Apartado libre<span class="suave chico">% al mes</span><input name="tasa_libre" inputmode="decimal" value="${e.tasa_libre}" required></label>
    <label>Con candado<span class="suave chico">% al mes</span><input name="tasa_candado" inputmode="decimal" value="${e.tasa_candado}" required></label></div>
    <p class="suave chico">Con 2% al mes, $500 ganan unos $10 en un mes. Un cambio cuenta desde hoy; lo ya ganado no se modifica.</p>
    <label>Premio por lección terminada<span class="suave chico">Se deposita solo, una vez por lección. Pon 0 para no dar premio.</span><input name="premio_leccion" inputmode="decimal" value="${e.premio_leccion / 100}" required></label>
    <label>Nombre del banco<input name="nombre" maxlength="40" value="${esc(e.banco)}" required></label>
    <p class="error" role="alert"></p><button class="boton">Guardar cambios</button></form>
    <section><h2>Promociones</h2>${e.promos.length ? `<ul class="lista">${e.promos.map((p) => `<li><span><b>${esc(p.nombre)}</b><br><span class="suave chico">${p.tipo === 'interes' ? `${pct(p.valor)} extra al mes` : `Ponen ${pct(p.valor)} de lo que aparte. Van ${pesos(p.dado)} de ${pesos(p.tope)}`}. Del ${fechaLarga(p.inicio)} al ${fechaLarga(p.fin)}.</span></span><button class="liga" data-a="promo-terminar" data-id="${p.id}">Terminar</button></li>`).join('')}</ul>` : '<p class="suave">No hay promociones activas.</p>'}
    <button class="boton claro" data-a="promo">Crear promoción</button></section>
    <section><h2>Cuentas</h2><ul class="lista">${e.miembros.map((m) => `<li><span><b>${esc(m.nombre)}</b><br><span class="suave chico">Usuario: ${esc(m.usuario)}</span></span><button class="liga" data-a="clave" data-id="${m.id}">Cambiar ${m.rol === 'hija' ? 'PIN' : 'contraseña'}</button></li>`).join('')}</ul></section>
    ${DEMO ? '' : `<section class="papel"><h2>Abrirlo en otro teléfono</h2><p>Manda esta liga a tu familia. Cada quien entra con su usuario.</p><div class="codigo" id="liga">${esc(ligaFamiliar())}</div><button class="boton claro" data-a="copiar">Copiar liga</button></section>`}`
}

function vCobro() {
  return `<header class="arriba fila"><h1>Cobrar a ${esc(S.e.hija)}</h1><button class="liga" data-a="ir" data-v="inicio">Cancelar</button></header>
    <form class="papel" data-forma="cobro"><div class="fila"><span>Tiene disponible</span><span class="cifra" style="font-size:1.4rem">${pesos(S.e.disponible)}</span></div>
    <label>¿Cuánto va a pagar?${inputMonto('monto', 'data-foco data-quedan required')}</label><p class="suave" id="quedan" style="text-align:center">&nbsp;</p>
    <label>¿En qué?<input name="nota" maxlength="80" placeholder="Opcional" autocomplete="off"></label>
    <p class="error" role="alert"></p><button class="boton">Cobrar</button></form>`
}
const vListo = () => `<section class="listo"><div class="palomita"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></div>
  <h1>Pago hecho</h1><div class="cifra">${pesos(S.listo.monto)}</div><p>${S.listo.nota ? esc(S.listo.nota) + '. ' : ''}A ${esc(S.e.hija)} le quedan ${pesos(S.e.disponible)}.</p>
  <button class="boton" data-a="ir" data-v="inicio">Terminar</button></section>`

// ---------- Aprender ----------
function filaLeccion(l) {
  const n = LECCIONES.indexOf(l) + 1, hecha = S.e.lecciones.includes(l.id)
  const mision = hecha && l.mision && !esAdmin() ? (S.e.misiones[l.mision.logro] ? 'Misión cumplida' : 'Te falta la misión') : hecha ? 'Terminada' : ''
  return `<button class="leccion" data-a="leccion" data-id="${l.id}"><span class="sello ${hecha ? 'hecho' : ''}">${hecha ? '✓' : n}</span><span><b>${l.titulo}</b>${mision ? `<br><span class="suave chico">${mision}</span>` : ''}</span></button>`
}
function vAprender() {
  const n = S.e.lecciones.length
  return `<section><p>${n} de ${LECCIONES.length} lecciones terminadas${S.e.premio_leccion && n < LECCIONES.length ? `. Cada lección nueva da ${pesos(S.e.premio_leccion)}` : ''}.</p><div class="avance"><i style="width:${n / LECCIONES.length * 100}%"></i></div></section>
    ${MODULOS.map((m) => `<section><h2>${m.nombre}</h2>${m.lecciones.map(filaLeccion).join('')}</section>`).join('')}`
}

function vLeccion() {
  const { l, i, mal, bien } = S.leccion, total = l.pasos.length + l.preguntas.length + 1
  const cab = `<header class="arriba fila"><h2>${l.titulo}</h2><button class="liga" data-a="ir" data-v="aprender">Salir</button></header><div class="avance" style="margin-bottom:16px"><i style="width:${(i + 1) / total * 100}%"></i></div>`
  const atras = i > 0 ? '<button class="boton claro" data-a="paso" data-n="-1">Atrás</button>' : ''
  if (i < l.pasos.length) {
    const p = l.pasos[i]
    return cab + `<div class="paso"><h1>${p.t}</h1>${p.p.map((x) => `<p>${x}</p>`).join('')}${p.juego ? JUEGOS[p.juego]() : ''}<div class="botones">${atras}<button class="boton" data-a="paso" data-n="1">Seguir</button></div></div>`
  }
  const k = i - l.pasos.length
  if (k < l.preguntas.length) {
    const q = l.preguntas[k]
    return cab + `<div class="paso"><h2>${q.q}</h2><div class="opciones">${q.o.map((o, j) => `<button class="opcion ${bien && j === q.ok ? 'bien' : mal.includes(j) ? 'no' : ''}" data-a="responder" data-j="${j}" ${bien || mal.includes(j) ? 'disabled' : ''}>${o}</button>`).join('')}</div>
      <p role="status">${bien ? '<b>¡Eso es!</b> ' + q.por : mal.length ? 'Todavía no. Piénsalo otra vez y prueba con otra.' : ''}</p>
      <div class="botones">${atras}<button class="boton" data-a="paso" data-n="1" ${bien ? '' : 'disabled'}>Seguir</button></div></div>`
  }
  const m = l.mision, cumplida = m && S.e.misiones[m.logro]
  return cab + `<div class="paso"><h1>Lección terminada</h1>${S.leccion.premio ? `<p>Ganaste <b>${pesos(S.leccion.premio)}</b>. Ya están en tu tarjeta.</p>` : ''}
    ${esAdmin() ? '<p class="suave">Estás viendo las lecciones como administrador: no se guarda avance.</p>' : ''}
    ${m ? `<div class="promo"><h3>${cumplida ? 'Misión cumplida' : 'Tu misión'}</h3><p>${m.t}</p></div>` : '<p>Cuéntale a alguien de tu casa lo que aprendiste. Explicarlo es la mejor forma de recordarlo.</p>'}
    <div class="botones">${m && !cumplida ? `<button class="boton claro" data-a="ir" data-v="${m.ir}">${m.boton}</button>` : ''}<button class="boton" data-a="ir" data-v="aprender">Más lecciones</button></div></div>`
}

const JUEGOS = {
  clasificar() {
    const c = S.leccion.cosa ?? 0, r = S.leccion.resp
    if (c >= COSAS.length) return '<div class="promo"><h3>Listo</h3><p>Ya sabes distinguirlos. A veces la respuesta cambia según tu situación.</p></div>'
    const x = COSAS[c]
    return `<div class="promo forma"><h2>${x.t}</h2>${r === undefined ? '<div class="botones"><button class="boton" data-a="clasificar" data-r="1">Lo necesito</button><button class="boton" data-a="clasificar" data-r="0">Lo quiero</button></div>'
      : `<p role="status"><b>${r === x.necesito ? 'Así es.' : 'Mmm, piénsalo.'}</b> ${x.por}</p><button class="boton claro" data-a="otra-cosa">${c + 1 < COSAS.length ? 'La que sigue' : 'Terminar'}</button>`}</div>`
  },
  repartir: () => `<div class="forma" data-calc="repartir"><div class="reparto"><div></div><div></div></div><label><span data-sale role="status"></span><input type="range" name="parte" min="0" max="100" step="5" value="20" aria-label="Cuánto apartas de cada $100"></label></div>`,
  simulador: () => simulador(),
  planear: () => `<div class="forma" data-calc="planear"><div class="dos"><label>¿Cuánto cuesta?<input name="precio" inputmode="decimal" value="600"></label><label>¿En cuántas semanas?<input name="semanas" inputmode="numeric" value="12"></label></div><div class="promo" data-sale role="status"></div></div>`,
}
function simulador() {
  const r = (n, t, min, max, paso, v) => `<label><span class="fila"><span>${t}</span><output class="cifra" data-o="${n}"></output></span><input type="range" name="${n}" min="${min}" max="${max}" step="${paso}" value="${v}"></label>`
  return `<div class="forma" data-calc="simulador">${r('inicial', 'Empiezo con', 0, 5000, 100, 500)}${r('semanal', 'Cada semana aparto', 0, 300, 10, 50)}${r('meses', 'Durante', 3, 36, 3, 12)}
    <p data-sale role="status"></p>${leyenda(undefined, `Lo que gana solo (${pct(S.e.tasa_libre)} al mes)`)}<div class="grafica"></div>
    <p class="chico suave" data-detalle>Toca una barra para ver sus números.</p><details><summary>Ver como tabla</summary><div data-tabla></div></details></div>`
}

function calcular(c) {
  const v = (n) => $(`[name=${n}]`, c)?.value
  const sale = $('[data-sale]', c)
  if (c.dataset.calc === 'repartir') {
    const n = +v('parte'), [a, b] = c.querySelectorAll('.reparto div')
    a.style.flex = n; b.style.flex = 100 - n; a.hidden = !n; b.hidden = n === 100
    sale.innerHTML = `Apartas <b>$${n}</b> y te quedan <b>$${100 - n}</b> para gastar. Si te dan $100 cada semana, en un año juntas <b>${pesos(n * 5200)}</b>.`
  } else if (c.dataset.calc === 'planear') {
    const m = aCentavos(v('precio')), s = +v('semanas')
    if (!m || !(s >= 1 && s <= 520) || s % 1) { sale.textContent = 'Escribe el precio y las semanas.'; return }
    const con = semanalPara({ inicial: 0, meta: m, tasa: +S.e.tasa_libre, dias: s * 7 })
    sale.innerHTML = `<h2>${pesos(Math.ceil(m / s / 100) * 100)} por semana</h2><p>${con < Math.ceil(m / s / 100) * 100 ? `Con el interés de tu banco bastan ${pesos(con)}.` : 'Con tan poco tiempo, el interés casi no alcanza a ayudar.'}</p>`
  } else if (c.dataset.calc === 'simulador') {
    const inicial = +v('inicial') * 100, semanal = +v('semanal') * 100, meses = +v('meses')
    $('[data-o=inicial]', c).textContent = pesos(inicial); $('[data-o=semanal]', c).textContent = pesos(semanal); $('[data-o=meses]', c).textContent = meses + ' meses'
    const puntos = proyectar({ inicial, semanal, tasa: +S.e.tasa_libre, dias: Math.round(meses * 365 / 12) })
    const paso = meses / (meses <= 12 ? meses : 12), filas = []
    for (let m = paso; m <= meses; m += paso) filas.push({ m, ...puntos[Math.round(m * 365 / 12)] })
    const fin = filas.at(-1)
    sale.innerHTML = `En ${meses} meses tendrías <b>${pesos(fin.puesto + fin.interes, true)}</b>. De eso, <b>${pesos(fin.interes, true)}</b> los ganó tu dinero solo.`
    $('.grafica', c).innerHTML = barras(filas)
    $('[data-tabla]', c).innerHTML = `<table><tr><th>Mes</th><th>Pusiste</th><th>Ganó</th><th>Total</th></tr>${filas.map((f) => `<tr><td>${f.m}</td><td>${pesos(f.puesto, true)}</td><td>${pesos(f.interes, true)}</td><td>${pesos(f.puesto + f.interes, true)}</td></tr>`).join('')}</table>`
  }
}

function barras(filas) {
  const W = 480, H = 220, izq = 52, base = H - 24, arriba = 24
  const max = Math.max(1, ...filas.map((f) => f.puesto + f.interes))
  const paso = [1, 2, 5, 10].map((k) => k * 10 ** Math.floor(Math.log10(max / 3))).find((k) => max / k <= 4) || max
  const y = (v) => base - v / max * (base - arriba), an = (W - izq) / filas.length, w = Math.min(24, an * .66)
  let s = ''
  for (let t = 0; t <= max; t += paso) s += `<line x1="${izq}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="#D5DEF0"/><text x="${izq - 8}" y="${y(t) + 4}" text-anchor="end">${pesos(t, true)}</text>`
  filas.forEach((f, i) => {
    const cx = izq + an * (i + .5), x = cx - w / 2, yt = y(f.puesto + f.interes), yp = y(f.puesto)
    const hn = yp - yt, sep = hn > 3 && f.puesto > 0 ? 2 : 0
    const tapa = (yy, h, color) => { const r = Math.min(4, h); return h > 0 ? `<path fill="${color}" d="M${x} ${yy + h}V${yy + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${yy + h}z"/>` : '' }
    s += hn > 1 ? `<rect x="${x}" y="${yp}" width="${w}" height="${base - yp}" fill="#2F5FD0"/>` + tapa(yt, hn - sep, '#E08A00') : tapa(yp, base - yp, '#2F5FD0')
    s += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${f.m}</text>`
    if (i === filas.length - 1) s += `<text class="fuerte" x="${Math.min(cx + w / 2, W)}" y="${yt - 8}" text-anchor="end">${pesos(f.puesto + f.interes, true)}</text>`
    const d = `Mes ${f.m}: pusiste ${pesos(f.puesto, true)} y ganó ${pesos(f.interes, true)}. Total: ${pesos(f.puesto + f.interes, true)}.`
    s += `<rect class="banda" tabindex="0" role="img" aria-label="${d}" data-d="${d}" x="${izq + an * i}" y="${arriba - 10}" width="${an}" height="${base - arriba + 10}"/>`
  })
  return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Ahorro por mes">${s}</svg>`
}

// ---------- Ventanas ----------
function abrir(html, alEnviar) {
  const op = crypto.randomUUID() // el mismo envío nunca se cobra dos veces
  ventana.innerHTML = html
  ventana._enviar = alEnviar && ((f) => alEnviar(f, op))
  if (!ventana.open) ventana.showModal()
}
const cerrar = () => { if (ventana.open) ventana.close() }
const forma = (titulo, cuerpo, boton, peligro) => `<form data-forma="ventana"><h2>${titulo}</h2>${cuerpo}<p class="error" role="alert"></p>
  <div class="botones"><button type="button" class="boton claro" data-a="cerrar">Cancelar</button><button class="boton ${peligro ? 'peligro' : ''}">${boton}</button></div></form>`

async function mandar(accion, datos, mensaje) {
  const r = await api(accion, datos)
  S.e = r.estado; cerrar(); render()
  if (mensaje) avisar(typeof mensaje === 'function' ? mensaje(S.e) : mensaje)
  return S.e
}
const leerMonto = (t, campo = 'la cantidad') => { const m = aCentavos(t); if (m === null) throw new Error(`Revisa ${campo}. Ejemplo: 150 o 150.50`); return m }
const buscar = (id) => S.e.apartados.find((a) => a.id === +id)
const ICONOS = ['🚲', '⛸️', '🎁', '✈️', '📚', '🎮', '🎨', '🎸', '⚽', '👟', '🐶', '🏕️', '💻', '📷', '🎧', '⭐']

function formaApartado(a) {
  const hoy = S.e.hoy, bloqueada = a?.candado && (!esAdmin() || !a.cerrado_con_llave)
  abrir(forma(a ? 'Editar apartado' : 'Nuevo apartado', `
    <label>¿Para qué es?<input name="nombre" maxlength="40" value="${esc(a?.nombre)}" required placeholder="Mis patines" autocomplete="off"></label>
    <fieldset><legend>Dibujo</legend><div class="iconos">${ICONOS.map((i) => `<label><input type="radio" name="icono" value="${i}" ${i === (a?.icono || ICONOS[0]) ? 'checked' : ''} aria-label="${i}">${i}</label>`).join('')}</div></fieldset>
    <div class="dos"><label>¿Cuánto necesitas?<input name="meta" inputmode="decimal" value="${a?.meta ? a.meta / 100 : ''}" placeholder="Opcional" autocomplete="off"></label>
    <label>¿Para cuándo?<input name="fecha_meta" type="date" min="${sumaDias(hoy, 1)}" value="${a?.fecha_meta || ''}" ${bloqueada ? 'readonly' : ''}></label></div>
    ${a ? '' : `<div class="botones">${[['1 mes', 30], ['3 meses', 91], ['6 meses', 183], ['1 año', 365]].map(([t, n]) => `<button type="button" class="boton claro" style="flex-basis:70px;padding:8px" data-a="plazo" data-f="${sumaDias(hoy, n)}">${t}</button>`).join('')}</div>
    <label class="casilla"><input type="checkbox" name="candado"><span>Ponerle candado<br><span class="suave chico">Gana ${pct(S.e.tasa_candado)} al mes en lugar de ${pct(S.e.tasa_libre)}, pero no podrás sacar el dinero hasta esa fecha.</span></span></label>`}
    <p class="promo" data-plan hidden></p>`, a ? 'Guardar' : 'Crear apartado'),
  (f) => mandar(a ? 'apartado_editar' : 'apartado_crear', {
    ...(a && { apartado: a.id }), nombre: f.get('nombre'), icono: f.get('icono'), fecha_meta: f.get('fecha_meta') || '',
    meta: f.get('meta')?.trim() ? leerMonto(f.get('meta'), 'cuánto necesitas') : '', ...(!a && { candado: f.has('candado') }),
  }, a ? 'Guardado' : 'Apartado creado'))
  ventana._saldo = a?.saldo || 0; planear()
}
const PLAZO = (d) => (d < 30 ? 'corto' : d < 180 ? 'mediano' : 'largo')
function planear() {
  const p = $('[data-plan]', ventana); if (!p) return
  const m = aCentavos($('[name=meta]', ventana).value), f = $('[name=fecha_meta]', ventana).value, d = f ? diasEntre(S.e.hoy, f) : 0
  p.hidden = !(m > 0 && d > 0); if (p.hidden) return
  const tasa = +($('[name=candado]', ventana)?.checked ? S.e.tasa_candado : S.e.tasa_libre)
  const s = semanalPara({ inicial: ventana._saldo, meta: m, tasa, dias: d })
  p.innerHTML = `Es una meta a ${PLAZO(d)} plazo. ${d < 7 ? `Te faltan <b>${pesos(s)}</b>.` : s ? `Para llegar, aparta <b>${pesos(s)} por semana</b>.` : 'Con lo que ya tienes, llegas solo con el interés.'}`
}

function verApartado(a) {
  const d = a.fecha_meta ? diasEntre(S.e.hoy, a.fecha_meta) : 0
  let plan = ''
  if (a.meta && a.saldo >= a.meta) plan = '¡Llegaste a tu meta! Ya puedes usar este dinero para lo que planeaste, o ponerte una meta nueva.'
  else if (a.meta && d > 0) { const s = semanalPara({ inicial: a.saldo, meta: a.meta, tasa: +a.tasa, dias: d }); plan = s ? (d < 7 ? `Faltan ${pesos(s)} para el ${fechaLarga(a.fecha_meta)}.` : `Aparta ${pesos(s)} por semana para llegar el ${fechaLarga(a.fecha_meta)}.`) : `Vas muy bien: solo con el interés llegas antes del ${fechaLarga(a.fecha_meta)}.` }
  else if (a.meta && a.fecha_meta) plan = 'La fecha ya pasó. Edita el apartado y ponle una fecha nueva.'
  const cerrado = a.cerrado_con_llave && !esAdmin()
  abrir(`<div class="forma"><div style="text-align:center" class="frasco">${frasco(a)}<h2>${esc(a.nombre)}</h2><span class="cifra" style="font-size:2.2rem">${pesos(a.saldo)}</span>${a.meta ? `<span class="suave">de ${pesos(a.meta)}</span>` : ''}</div>
    ${plan ? `<p class="promo">${plan}</p>` : ''}
    <ul class="lista" style="padding:0"><li><span>Interés</span><span class="cifra">${pct(a.tasa)} al mes</span></li>
      <li><span>Ha ganado</span><span class="cifra">${pesos(a.interes)}</span></li>
      <li><span>Se pagará el lunes</span><span class="cifra">${pesos(a.por_pagar)} hasta hoy</span></li>
      ${a.candado ? `<li><span>${a.cerrado_con_llave ? 'El candado se abre' : 'El candado se abrió'}</span><span class="cifra">${fechaLarga(a.fecha_meta)}</span></li>` : ''}</ul>
    <div class="botones"><button class="boton" data-a="apartar" data-id="${a.id}">Meter dinero</button>${cerrado ? '' : `<button class="boton claro" data-a="retirar" data-id="${a.id}">Sacar dinero</button>`}</div>
    ${cerrado ? '<p class="suave chico">Si tienes una emergencia, tus papás pueden abrir el candado.</p>' : ''}
    <div class="fila" style="flex-wrap:wrap"><button class="liga" data-a="apartado-editar" data-id="${a.id}">Editar</button>${esAdmin() ? `<button class="liga" data-a="tasa" data-id="${a.id}">Interés especial</button>` : ''}${cerrado ? '' : `<button class="liga" data-a="apartado-cerrar" data-id="${a.id}">Cerrar apartado</button>`}<button class="liga" data-a="cerrar">Volver</button></div></div>`)
}

function mover(sacar, a) {
  const as = S.e.apartados.filter((x) => !sacar || !x.cerrado_con_llave || esAdmin())
  if (!as.length) return formaApartado()
  abrir(forma(sacar ? 'Sacar dinero' : 'Apartar dinero', `<label>${sacar ? 'De' : 'En'}<select name="apartado">${as.map((x) => `<option value="${x.id}" ${x.id === a?.id ? 'selected' : ''}>${esc(x.nombre)} (${pesos(x.saldo)})</option>`).join('')}</select></label>
    <label>¿Cuánto?${inputMonto('monto', 'required autofocus')}</label><p class="suave">${sacar ? 'Pasa a tu tarjeta y deja de ganar interés.' : `Hay ${pesos(S.e.disponible)} disponibles en la tarjeta.`}</p>`, sacar ? 'Sacar' : 'Apartar'),
  (f, operacion) => mandar(sacar ? 'retirar' : 'apartar', { apartado: +f.get('apartado'), monto: leerMonto(f.get('monto')), operacion }, sacar ? 'El dinero ya está en la tarjeta' : 'Dinero apartado'))
}

// ---------- Botones ----------
const A = {
  ir: (d) => ir(d.v),
  cerrar,
  async salir() { cerrar(); try { await api('salir') } catch { /* igual se cierra aquí */ } guardarSesion(null); S.e = null; S.vista = 'inicio'; S.leccion = S.cobro = S.listo = null; render() },
  'mi-cuenta': () => abrir(`<div class="forma"><h2>Mi cuenta</h2><button class="boton claro" data-a="clave" data-id="${S.e.yo.id}">Cambiar mi PIN</button><button class="boton claro" data-a="salir">Salir</button><button class="liga" data-a="cerrar">Volver</button></div>`),
  async demo(d) { const r = await api('entrar', { usuario: d.u, clave: d.u === 'luna' ? '123456' : 'demostracion' }); cerrar(); S.e = r.estado; ir('inicio') },
  async 'demo-tarjeta'() { const r = await api('entrar', { usuario: 'mama', clave: 'demostracion' }); S.e = r.estado; S.vista = 'inicio'; S.leccion = S.listo = null; if (!S.e.tarjeta) S.e = (await api('tarjeta_nueva')).estado; usarTarjeta(S.e.tarjeta) },
  depositar: () => abrir(forma('Agregar dinero', `<label>¿Cuánto recibieron?${inputMonto('monto', 'required autofocus')}</label><label>¿De dónde viene?<input name="nota" maxlength="80" placeholder="Regalo de la abuela" autocomplete="off"></label>`, 'Agregar'),
    (f, operacion) => mandar('depositar', { monto: leerMonto(f.get('monto')), nota: f.get('nota'), operacion }, (e) => `Listo. Ahora hay ${pesos(e.disponible)} disponibles`)),
  ajustar: () => abrir(forma('Corregir el saldo', `<label>Quiero<select name="quitar"><option value="1">Quitar dinero</option><option value="">Agregar dinero</option></select></label><label>¿Cuánto?${inputMonto('monto', 'required')}</label><label>Motivo<input name="nota" maxlength="80" required placeholder="Cobré de más" autocomplete="off"></label>`, 'Corregir'),
    (f, operacion) => mandar('ajustar', { monto: leerMonto(f.get('monto')), quitar: !!f.get('quitar'), nota: f.get('nota'), operacion }, 'Saldo corregido')),
  cobrar() { S.cobro = { op: crypto.randomUUID() }; render(); scrollTo(0, 0) },
  calculadora() { ir('apartados'); $('[data-calc]', app).scrollIntoView({ block: 'center' }) },
  apartado: (d) => verApartado(buscar(d.id)),
  'apartado-nuevo': () => formaApartado(),
  'apartado-editar': (d) => formaApartado(buscar(d.id)),
  plazo(d) { $('[name=fecha_meta]', ventana).value = d.f; planear() },
  apartar: (d) => mover(false, buscar(d.id)),
  retirar: (d) => mover(true, buscar(d.id)),
  'apartado-cerrar'(d) { const a = buscar(d.id); abrir(forma(`¿Cerrar ${esc(a.nombre)}?`, `<p>Sus ${pesos(a.saldo + a.por_pagar)} pasan a la tarjeta y dejan de ganar interés.</p>`, 'Cerrar apartado', true), () => mandar('apartado_cerrar', { apartado: a.id }, 'Apartado cerrado')) },
  tasa(d) { const a = buscar(d.id); abrir(forma(`Interés de ${esc(a.nombre)}`, `<label>% al mes<span class="suave chico">Déjalo vacío para usar el interés general.</span><input name="tasa" inputmode="decimal" value="${a.tasa_especial ?? ''}"></label>`, 'Guardar'), (f) => mandar('apartado_tasa', { apartado: a.id, tasa: f.get('tasa').trim().replace(',', '.') }, 'Interés actualizado')) },
  promo() {
    const h = S.e.hoy
    abrir(forma('Crear promoción', `<label>Tipo<select name="tipo" data-tipo><option value="aporte">Ponemos dinero cuando ahorre</option><option value="interes">Interés extra por unos días</option></select></label>
      <label>Nombre<input name="nombre" maxlength="60" required placeholder="Mes del ahorro" autocomplete="off"></label>
      <div class="dos"><label><span data-et>Por cada $100, ponemos $</span><input name="valor" inputmode="decimal" value="20" required></label><label data-tope>Máximo en total<input name="tope" inputmode="decimal" value="200"></label></div>
      <div class="dos"><label>Empieza<input type="date" name="inicio" min="${h}" value="${h}" required></label><label>Termina<input type="date" name="fin" min="${h}" value="${sumaDias(h, 30)}" required></label></div>`, 'Crear'),
    (f) => mandar('promo_crear', { tipo: f.get('tipo'), nombre: f.get('nombre'), valor: f.get('valor').replace(',', '.'), inicio: f.get('inicio'), fin: f.get('fin'), ...(f.get('tipo') === 'aporte' && { tope: leerMonto(f.get('tope'), 'el máximo') }) }, 'Promoción creada'))
  },
  'promo-terminar'(d) { const p = S.e.promos.find((x) => x.id === +d.id); abrir(forma(`¿Terminar “${esc(p.nombre)}”?`, '<p>Lo que ya se dio se queda en su cuenta.</p>', 'Terminar', true), () => mandar('promo_terminar', { promo: p.id }, 'Promoción terminada')) },
  'tarjeta-nueva'() { if (!S.e.tarjeta) return mandar('tarjeta_nueva', {}, 'Tarjeta creada. Falta grabarla'); abrir(forma('¿Reemplazar la tarjeta?', '<p>La tarjeta actual deja de servir. Tendrás que grabar la nueva dirección.</p>', 'Reemplazar', true), () => mandar('tarjeta_nueva', {}, 'Tarjeta nueva lista para grabar')) },
  'tarjeta-cancelar': () => abrir(forma('¿Cancelar la tarjeta?', '<p>Nadie podrá usarla para pagar. El dinero sigue en la cuenta.</p>', 'Cancelar tarjeta', true), () => mandar('tarjeta_cancelar', {}, 'Tarjeta cancelada')),
  async copiar() { try { await navigator.clipboard.writeText($('#liga').textContent); avisar('Copiado') } catch { getSelection().selectAllChildren($('#liga')); avisar('Mantén presionado el texto para copiarlo') } },
  async grabar() {
    const c = new AbortController()
    abrir('<div class="forma"><h2>Acerca la tarjeta</h2><p>Ponla en la parte de atrás del teléfono y no la muevas.</p><button class="boton claro" data-a="cerrar">Cancelar</button></div>')
    ventana.addEventListener('close', () => c.abort(), { once: true })
    try { await new window.NDEFReader().write({ records: [{ recordType: 'url', data: ligaTarjeta() }] }, { signal: c.signal }); cerrar(); avisar('Tarjeta grabada. Pruébala acercándola otra vez') }
    catch (e) { if (e.name !== 'AbortError') { cerrar(); avisar('No se pudo grabar. Revisa que el NFC esté encendido') } }
  },
  clave(d) {
    const id = +d.id, mio = id === S.e.yo.id, pin = !esAdmin() || S.e.miembros.find((m) => m.id === id).rol === 'hija', t = pin ? 'PIN' : 'contraseña'
    abrir(forma(`Cambiar ${t}`, `${mio ? `<label>${pin ? 'PIN' : 'Contraseña'} actual<input type="password" name="actual" autocomplete="current-password" required></label>` : ''}<label>${pin ? 'PIN nuevo de 6 números' : 'Contraseña nueva, de 8 caracteres o más'}<input type="password" name="clave" autocomplete="new-password" ${pin ? 'inputmode="numeric" maxlength="6"' : ''} required></label>`, 'Cambiar'),
      (f) => mandar('clave', { miembro: id, clave: f.get('clave'), ...(mio && { actual: f.get('actual') }) }, pin ? 'PIN cambiado' : 'Contraseña cambiada'))
  },
  leccion(d) { S.leccion = { l: LECCIONES.find((l) => l.id === d.id), i: 0, mal: [], bien: false }; render(); scrollTo(0, 0) },
  async paso(d) {
    const x = S.leccion, i = x.i + +d.n, fin = x.l.pasos.length + x.l.preguntas.length
    if (i === fin && !esAdmin() && !S.e.lecciones.includes(x.l.id)) { S.e = (await api('leccion', { leccion: x.l.id })).estado; x.premio = S.e.premio_leccion }
    Object.assign(x, { i, mal: [], bien: false, cosa: 0, resp: undefined }); render(); scrollTo(0, 0)
  },
  responder(d) { const x = S.leccion, q = x.l.preguntas[x.i - x.l.pasos.length]; if (+d.j === q.ok) x.bien = true; else x.mal.push(+d.j); render() },
  clasificar(d) { S.leccion.resp = d.r === '1'; render() },
  'otra-cosa'() { S.leccion.cosa = (S.leccion.cosa ?? 0) + 1; S.leccion.resp = undefined; render() },
}

Object.assign(A, {
  crear() { S.crear = true; render(); scrollTo(0, 0) },
  bienvenida() { S.crear = false; render(); scrollTo(0, 0) },
  'otro-banco'() { if (DEMO) { location.href = './'; return } olvidarBanco(); S.publico = S.e = null; S.crear = false; render() },
})

const FORMAS = {
  async liga(f) {
    const id = idDeLiga(f.get('liga'))
    if (!id) throw new Error('Esa dirección no es de un banco. Debe terminar en /exec, o ser la liga que te mandó tu familia.')
    elegirBanco(id)
    try { S.publico = await api('publico') } catch {
      elegirBanco(null)
      throw new Error('Ese banco no contesta. Revisa que en “Quién tiene acceso” diga “Cualquier persona” y que copiaste la dirección completa.')
    }
    S.crear = false
    if (haySesion()) await refrescar()
    continuarTarjeta(); scrollTo(0, 0)
  },
  async entrar(f) { S.e = (await api('entrar', { usuario: f.get('usuario'), clave: f.get('clave') })).estado; S.vista = 'inicio'; continuarTarjeta() },
  async configurar(f) {
    const p = (k) => ({ nombre: f.get(k + '.nombre'), usuario: f.get(k + '.usuario'), clave: f.get(k + '.clave') })
    const p2 = p('papa2'), hay = Object.values(p2).some((x) => x.trim())
    S.e = (await api('configurar', { codigo: f.get('codigo'), nombre: f.get('nombre'), papa1: p('papa1'), ...(hay && { papa2: p2 }), hija: p('hija') })).estado
    ir('inicio')
  },
  reglas: (f) => { const n = (k) => f.get(k).trim().replace(',', '.').replace('%', ''); return mandar('reglas', { nombre: f.get('nombre'), tasa_libre: n('tasa_libre'), tasa_candado: n('tasa_candado'), premio_leccion: leerMonto(f.get('premio_leccion'), 'el premio') }, 'Reglas guardadas') },
  async cobro(f) {
    const monto = leerMonto(f.get('monto')), nota = f.get('nota').trim()
    S.e = (await api('cobrar', { monto, nota, operacion: S.cobro.op, ...(S.cobro.tarjeta && { tarjeta: S.cobro.tarjeta }) })).estado
    S.cobro = null; S.listo = { monto, nota }; render(); scrollTo(0, 0)
  },
  ventana: (f) => ventana._enviar(f),
}

function fallo(e, donde) {
  if (e.sinSesion) { cerrar(); S.e = null; S.cobro = S.listo = S.leccion = null; render(); avisar(e.message); return }
  if (!(e instanceof Error)) e = new Error('Algo salió mal.')
  if (e.name === 'TypeError') console.error(e)
  const p = donde && $('.error', donde)
  if (p) p.textContent = e.message; else avisar(e.message)
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-a]')
  if (!b) { if (ev.target === ventana) cerrar(); return }
  if (b.dataset.ocupado) return
  b.dataset.ocupado = 1
  const lento = setTimeout(() => b.classList.add('espera'), 150)
  try { await A[b.dataset.a](b.dataset) } catch (e) { fallo(e) } finally { clearTimeout(lento); b.classList.remove('espera'); delete b.dataset.ocupado }
})
document.addEventListener('submit', async (ev) => {
  const f = ev.target.closest('[data-forma]'); if (!f) return
  ev.preventDefault()
  const b = $('button:not([type=button])', f); if (b.disabled) return
  const dice = b.textContent
  b.disabled = true; b.textContent = 'Un momento…'; $('.error', f).textContent = ''
  try { await FORMAS[f.dataset.forma](new FormData(f)) } catch (e) { fallo(e, f) } finally { b.disabled = false; b.textContent = dice }
})
document.addEventListener('input', (ev) => {
  const t = ev.target, c = t.closest('[data-calc]')
  if (c) calcular(c)
  if ('quedan' in t.dataset) { const m = aCentavos(t.value); $('#quedan').textContent = m ? (m > S.e.disponible ? `No alcanza: faltan ${pesos(m - S.e.disponible)}` : `Le quedarían ${pesos(S.e.disponible - m)}`) : '\u00a0' }
  if (t.closest('dialog')) planear()
  if ('filtro' in t.dataset) { S.filtro = t.value; render() }
  if ('tipo' in t.dataset) { const i = t.value === 'interes'; $('[data-tope]', ventana).hidden = i; $('[data-et]', ventana).textContent = i ? '% extra al mes' : 'Por cada $100, ponemos $'; $('[name=valor]', ventana).value = i ? 2 : 20 }
})
for (const e of ['pointerover', 'focusin', 'click']) document.addEventListener(e, (ev) => {
  const d = ev.target.dataset?.d; if (d) $('[data-detalle]', ev.target.closest('[data-calc]')).textContent = d
})

// ---------- Tarjeta NFC: abre esta misma página con #t=… ----------
function leerDireccion() {
  const t = new URLSearchParams(location.hash.slice(1)).get('t')
  if (location.hash) history.replaceState(null, '', location.pathname + location.search) // que la clave no se quede a la vista
  return t
}
function usarTarjeta(t) {
  cerrar(); S.tarjetaPendiente = null
  if (!esAdmin()) { ir('inicio'); avisar('Para pagar, acerca la tarjeta al teléfono de tus papás'); return }
  if (t !== S.e.tarjeta) { ir('inicio'); avisar('Esta tarjeta está cancelada o no es de este banco'); return }
  S.leccion = S.listo = null; S.cobro = { op: crypto.randomUUID(), tarjeta: t }; render(); scrollTo(0, 0)
}
const continuarTarjeta = () => (S.e && S.tarjetaPendiente ? usarTarjeta(S.tarjetaPendiente) : render())
async function refrescar() {
  if (!haySesion()) return
  try { S.e = (await api('estado')).estado; return true } catch (e) { fallo(e) }
}
addEventListener('hashchange', async () => { const t = leerDireccion(); if (!t) return; S.tarjetaPendiente = t; if (await refrescar()) continuarTarjeta(); else render() })
document.addEventListener('visibilitychange', async () => {
  // Al volver a la app se actualiza, si no hay algo a medias.
  if (document.hidden || !S.e || ventana.open || S.cobro || S.listo || S.leccion || S.vista === 'reglas') return
  if (await refrescar() && !ventana.open && !S.cobro && !S.leccion) render()
})

async function empezar() {
  S.tarjetaPendiente = leerDireccion()
  try {
    if (DEMO) return void (S.tarjetaPendiente ? await A['demo-tarjeta']() : await A.demo({ u: 'luna' }))
    if (!hayBanco()) return render()
    if (haySesion()) { try { S.e = (await api('estado')).estado; return continuarTarjeta() } catch (e) { if (!e.sinSesion) throw e } }
    S.publico = await api('publico'); render()
  } catch (e) {
    app.innerHTML = `<div class="papel forma" style="margin-top:20vh"><h1>No pudimos abrir el banco</h1><p>${esc(e.message)}</p><button class="boton" data-a="recargar">Intentar otra vez</button></div>`
  }
}
A.recargar = () => location.reload()
empezar()
