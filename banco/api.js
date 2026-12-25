import { URL_BANCO } from './config.js'

export const DEMO = !URL_BANCO
const GUARDADO = 'banco.sesion'
let token = null
try { token = DEMO ? null : localStorage.getItem(GUARDADO) } catch { /* navegación privada */ }

export const haySesion = () => !!token
export function guardarSesion(t) {
  token = t
  if (DEMO) return
  try { t ? localStorage.setItem(GUARDADO, t) : localStorage.removeItem(GUARDADO) } catch { /* sin almacenamiento */ }
}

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
    const r = await fetch(URL_BANCO, { method: 'POST', credentials: 'omit', body: JSON.stringify({ accion, token, datos }) })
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
