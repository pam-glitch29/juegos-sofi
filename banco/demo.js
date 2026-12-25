// Demostración: la misma base de datos, corriendo dentro del navegador con datos inventados.
const CDN = 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.4/dist/'

export async function abrirDemo() {
  const [{ PGlite }, { pgcrypto }, sql] = await Promise.all([
    import(CDN + 'index.js'), import(CDN + 'contrib/pgcrypto.js'),
    fetch('./base-de-datos.sql').then((r) => r.text()),
  ])
  const db = new PGlite({ extensions: { pgcrypto } })
  const res = await db.exec(sql)
  await db.exec(`create or replace function banco.ahora() returns timestamptz language sql stable as
    $$ select coalesce(nullif(current_setting('demo.ahora', true), '')::timestamptz, now()) $$`)

  const llamar = async (accion, token, datos) =>
    (await db.query('select public.banco_api($1,$2,$3) r', [accion, token, JSON.stringify(datos)])).rows[0].r
  const dia = (n) => new Date(Date.now() + n * 864e5)
  const irA = (n) => db.query("select set_config('demo.ahora', $1, false)", [n === null ? '' : dia(n).toISOString()])
  const f = (n) => dia(n).toISOString().slice(0, 10)

  await irA(-75)
  const inicio = await llamar('configurar', null, {
    codigo: res.at(-1).rows[0].codigo_de_inicio, nombre: 'Banco Sofi',
    papa1: { nombre: 'Mamá', usuario: 'mama', clave: 'demostracion' },
    papa2: { nombre: 'Papá', usuario: 'papa', clave: 'demostracion' },
    hija: { nombre: 'Sofi', usuario: 'sofi', clave: '123456' },
  })
  const P = inicio.token
  const H = (await llamar('entrar', null, { usuario: 'sofi', clave: '123456' })).token
  const haz = async (t, accion, datos = {}) => {
    const r = await llamar(accion, t, datos)
    if (r.error) throw new Error(accion + ': ' + r.error)
    return r.estado
  }
  await haz(P, 'reglas', { nombre: 'Banco Sofi', tasa_libre: 2, tasa_candado: 3, premio_leccion: 1000 })
  await haz(P, 'depositar', { monto: 120000, nota: 'Regalo de la abuela' })
  await haz(P, 'tarjeta_nueva')
  let e = await haz(H, 'apartado_crear', { nombre: 'Bici nueva', icono: '🚲', meta: 280000, fecha_meta: f(150) })
  const bici = e.apartados[0].id
  await haz(H, 'apartar', { apartado: bici, monto: 60000 })
  e = await haz(H, 'apartado_crear', { nombre: 'Viaje a la playa', icono: '✈️', candado: true, fecha_meta: f(200) })
  await haz(H, 'apartar', { apartado: e.apartados[1].id, monto: 30000 })
  await irA(-50)
  await haz(P, 'depositar', { monto: 45000, nota: 'Domingo del abuelo' })
  await haz(H, 'apartar', { apartado: bici, monto: 30000 })
  await haz(H, 'leccion', { leccion: 'origen' })
  await irA(-33)
  await haz(P, 'cobrar', { monto: 18500, nota: 'Libro' })
  await haz(H, 'leccion', { leccion: 'necesito' })
  await irA(-20)
  await haz(P, 'depositar', { monto: 30000, nota: 'Venta de pulseras' })
  await haz(H, 'apartar', { apartado: bici, monto: 20000 })
  await irA(-4)
  await haz(P, 'cobrar', { monto: 6500, nota: 'Helado con amigas' })
  await irA(null)
  e = await haz(P, 'estado')
  await haz(P, 'promo_crear', { tipo: 'aporte', nombre: 'Mes del ahorro', valor: 20, tope: 20000, inicio: e.hoy, fin: f(20) })
  return { llamar }
}
