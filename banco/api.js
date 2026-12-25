import { SUPABASE_URL, SUPABASE_LLAVE_PUBLICA } from './config.js'

export const DEMO = !SUPABASE_URL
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
      throw new ErrorBanco('No se pudo abrir la demostración. Revisa tu internet y recarga la página.')
    }
    return (await demo).llamar(accion, token, datos)
  }
  let r
  try {
    r = await fetch(SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/rpc/banco_api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_LLAVE_PUBLICA },
      body: JSON.stringify({ p_accion: accion, p_token: token, p_datos: datos }),
    })
  } catch {
    throw new ErrorBanco('No hay conexión con el banco. Revisa tu internet e intenta otra vez.')
  }
  if (!r.ok) {
    console.error('banco_api', r.status, await r.text())
    throw new ErrorBanco(`El banco no contestó bien (error ${r.status}). Intenta otra vez en un momento.`)
  }
  return r.json()
}

export async function api(accion, datos = {}) {
  const r = await llamar(accion, datos)
  if (r.sin_sesion) guardarSesion(null)
  if (r.error) throw Object.assign(new ErrorBanco(r.error), { sinSesion: !!r.sin_sesion })
  if (r.token) guardarSesion(r.token)
  return r
}
