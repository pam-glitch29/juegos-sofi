import { BANCO_ANTERIOR } from './config.js'

// Cada familia tiene su banco: un Apps Script en su propio Google Drive. Aquí solo se guarda cuál abrir.
const leer = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const escribir = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k) } catch { /* navegación privada */ } }

const ID = /^[A-Za-z0-9_-]{30,150}$/
// Acepta la dirección /exec de Google o la liga familiar (…?b=…).
export function idDeLiga(texto) {
  const t = String(texto).trim()
  const id = t.match(/^https:\/\/script\.google\.com\/(?:a\/)?(?:macros\/)?(?:[^/]+\/)?s\/([^/?#]+)\/exec/)?.[1] ?? t.match(/[?&]b=([^&#]+)/)?.[1]
  return id && ID.test(id) ? id : null
}

const previa = leer('banco.sesion') // sesión de cuando la página tenía un solo banco
if (previa) {
  if (!leer('banco.id')) { escribir('banco.id', BANCO_ANTERIOR); escribir('banco.sesion.' + BANCO_ANTERIOR, previa) }
  escribir('banco.sesion', null)
}

const q = new URLSearchParams(location.search)
export const DEMO = q.has('demo')
let id = DEMO ? null : idDeLiga(location.search) || leer('banco.id')
let token = null
export const hayBanco = () => DEMO || !!id
export const idBanco = () => id
export const haySesion = () => !!token
export function elegirBanco(nuevo) {
  id = nuevo
  // La llave de un banco nunca se manda a otro.
  token = id ? leer('banco.sesion.' + id) : null
  // El banco va en la dirección para que el icono de la pantalla de inicio abra el correcto.
  history.replaceState(null, '', location.pathname + (id ? '?b=' + id : '') + location.hash)
}
if (!DEMO) elegirBanco(id && ID.test(id) ? id : null)

export function guardarSesion(t) {
  token = t
  if (DEMO) return
  escribir('banco.sesion.' + id, t)
  if (t) escribir('banco.id', id) // se recuerda hasta que alguien logra entrar, no por abrir una liga
}
export const olvidarBanco = () => { escribir('banco.id', null); elegirBanco(null) }

export class ErrorBanco extends Error {}

let demo
async function llamar(accion, datos) {
  if (DEMO) {
    demo ??= import('./demo.js').then((m) => m.abrirDemo())
    try { await demo } catch (e) {
      console.error(e); demo = null
      throw new ErrorBanco('No se pudo abrir la demostración. Recarga la página.')
    }
    return (await demo).llamar(accion, token, datos)
  }
  try {
    // Va como texto simple y sin cookies: así lo acepta Google desde otra página.
    const r = await fetch(`https://script.google.com/macros/s/${id}/exec`, { method: 'POST', credentials: 'omit', body: JSON.stringify({ accion, token, datos }) })
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return await r.json()
  } catch (e) {
    console.error(e)
    throw new ErrorBanco('No pudimos comunicarnos con el banco. Revisa tu internet e intenta otra vez.')
  }
}

export async function api(accion, datos = {}) {
  const r = await llamar(accion, datos)
  if (r.sin_sesion) guardarSesion(null)
  if (r.error) throw Object.assign(new ErrorBanco(r.error), { sinSesion: !!r.sin_sesion })
  if (r.token) guardarSesion(r.token)
  return r
}
