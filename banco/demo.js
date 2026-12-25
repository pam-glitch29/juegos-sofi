// Demostración: las mismas reglas de Codigo.js, corriendo en el navegador con datos inventados.
export async function abrirDemo() {
  await new Promise((bien, mal) => {
    const e = document.createElement('script')
    e.src = 'Codigo.js'; e.onload = bien; e.onerror = mal; document.head.append(e)
  })
  const db = { sistema: window.sistemaNuevo('demo'), movimientos: [], nuevos: [] }
  let corrido = 0
  const x = {
    get ahora() { return Date.now() + corrido * 864e5 },
    azar: () => (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, ''),
    hash: (t) => t, // aquí no hay nada que proteger
  }
  // Copia de ida y vuelta, como si viajara por internet.
  const llamar = async (accion, token, datos) => JSON.parse(JSON.stringify(window.bancoApi(db, accion, token, datos, x)))
  const dia = (n) => new Date(Date.now() + n * 864e5)
  const irA = (n) => { corrido = n || 0 }
  const f = (n) => dia(n).toISOString().slice(0, 10)

  irA(-75)
  const inicio = await llamar('configurar', null, {
    codigo: 'demo', nombre: 'Banco Luna',
    papa1: { nombre: 'Mamá', usuario: 'mama', clave: 'demostracion' },
    papa2: { nombre: 'Papá', usuario: 'papa', clave: 'demostracion' },
    hija: { nombre: 'Luna', usuario: 'luna', clave: '123456' },
  })
  const P = inicio.token
  const H = (await llamar('entrar', null, { usuario: 'luna', clave: '123456' })).token
  const haz = async (t, accion, datos = {}) => {
    const r = await llamar(accion, t, datos)
    if (r.error) throw new Error(accion + ': ' + r.error)
    return r.estado
  }
  await haz(P, 'reglas', { nombre: 'Banco Luna', tasa_libre: 2, tasa_candado: 3, premio_leccion: 1000 })
  await haz(P, 'depositar', { monto: 120000, nota: 'Regalo de la abuela' })
  await haz(P, 'tarjeta_nueva')
  let e = await haz(H, 'apartado_crear', { nombre: 'Bici nueva', icono: '🚲', meta: 280000, fecha_meta: f(150) })
  const bici = e.apartados[0].id
  await haz(H, 'apartar', { apartado: bici, monto: 60000 })
  e = await haz(H, 'apartado_crear', { nombre: 'Viaje a la playa', icono: '✈️', candado: true, fecha_meta: f(200) })
  await haz(H, 'apartar', { apartado: e.apartados[1].id, monto: 30000 })
  irA(-50)
  await haz(P, 'depositar', { monto: 45000, nota: 'Domingo del abuelo' })
  await haz(H, 'apartar', { apartado: bici, monto: 30000 })
  await haz(H, 'leccion', { leccion: 'origen' })
  irA(-33)
  await haz(P, 'cobrar', { monto: 18500, nota: 'Libro' })
  await haz(H, 'leccion', { leccion: 'necesito' })
  irA(-20)
  await haz(P, 'depositar', { monto: 30000, nota: 'Venta de pulseras' })
  await haz(H, 'apartar', { apartado: bici, monto: 20000 })
  irA(-4)
  await haz(P, 'cobrar', { monto: 6500, nota: 'Helado con amigas' })
  irA(null)
  e = await haz(P, 'estado')
  await haz(P, 'promo_crear', { tipo: 'aporte', nombre: 'Mes del ahorro', valor: 20, tope: 20000, inicio: e.hoy, fin: f(20) })
  return { llamar }
}
