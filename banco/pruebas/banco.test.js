// Corre Codigo.js completo, con una imitación de los servicios de Google, y prueba las reglas del banco.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { google } from './google.js'

let g, papa, hija, reloj

// Cada llamada pasa por doPost y por la hoja, como en la realidad.
const api = async (accion, token = null, datos = {}) => g.llamar({ accion, token, datos })
const bien = async (...a) => { const r = await api(...a); assert.equal(r.error, undefined, r.error); return r.estado }
const mal = async (patron, ...a) => assert.match((await api(...a)).error ?? 'sin error', patron)
const fecha = (f) => { reloj.ms = Date.parse(f + 'T12:00:00-06:00') }
const apartado = (e, nombre) => e.apartados.find((a) => a.nombre === nombre)

async function nuevoBanco() {
  reloj = { ms: 0 }
  fecha('2026-06-01') // lunes
  g = google(reloj)
  g.instalar()
  const codigo = g.registro.at(-1).split(': ')[1]
  const datos = { codigo, nombre: 'Banco Prueba',
    papa1: { nombre: 'Mamá', usuario: 'Mama', clave: 'secreta-1' },
    papa2: { nombre: 'Papá', usuario: 'papa', clave: 'secreta-2' },
    hija: { nombre: 'Hija', usuario: 'hija', clave: '123456' } }
  await mal(/código/, 'configurar', null, { ...datos, codigo: 'otro' })
  papa = (await api('configurar', null, datos)).token
  await mal(/ya está/, 'configurar', null, datos)
  hija = (await api('entrar', null, { usuario: 'HIJA ', clave: '123456' })).token
  assert.ok(papa && hija)
}
before(nuevoBanco)

test('depósitos, cobros y repetidos', async () => {
  await nuevoBanco()
  const op = randomUUID()
  await bien('depositar', papa, { monto: 50000, nota: 'Abuela', operacion: op })
  let e = await bien('depositar', papa, { monto: 50000, nota: 'Abuela', operacion: op })
  assert.equal(e.disponible, 50000)
  e = await bien('tarjeta_nueva', papa)
  const t = e.tarjeta
  e = await bien('cobrar', papa, { monto: 12050, tarjeta: t, operacion: randomUUID() })
  assert.equal(e.disponible, 37950)
  await mal(/No alcanza.*\$379\.50/, 'cobrar', papa, { monto: 37951, tarjeta: t })
  await bien('tarjeta_nueva', papa)
  await mal(/cancelada/, 'cobrar', papa, { monto: 100, tarjeta: t })
  for (const m of [0, -5, 1.5, 'x' , null, 99999999999]) await mal(/cantidad/, 'cobrar', papa, { monto: m })
  await mal(/motivo/, 'ajustar', papa, { monto: 100, quitar: true })
  e = await bien('ajustar', papa, { monto: 950, quitar: true, nota: 'error' })
  assert.equal(e.disponible, 37000)
})

test('la hija no puede hacer cosas de administrador', async () => {
  for (const a of ['depositar', 'cobrar', 'ajustar', 'reglas', 'promo_crear', 'promo_terminar', 'tarjeta_nueva', 'tarjeta_cancelar', 'apartado_tasa'])
    await mal(/solo lo pueden/, a, hija, { monto: 100, nota: 'x' })
  await mal(/solo lo pueden/, 'clave', hija, { miembro: 1, clave: 'secreta-9' })
  const e = await bien('estado', hija)
  assert.equal(e.tarjeta, undefined); assert.equal(e.miembros, undefined)
  await mal(/sesión/, 'estado', 'inventado')
  await mal(/sesión/, 'estado', null)
})

test('sin contraseña no se obtiene nada, y la hoja no guarda contraseñas', async () => {
  assert.deepEqual(await api('publico'), { configurado: true, banco: 'Banco Prueba' })
  const todo = JSON.stringify(g.hojas)
  for (const k of ['secreta-1', '123456', papa, hija]) assert.ok(!todo.includes(k))
  assert.match((await g.crudo('basura')).error, /problema/)
  await mal(/No conozco/, 'constructor', papa)
})

test('la hoja guarda pesos legibles y las notas nunca son fórmulas', async () => {
  await nuevoBanco()
  await bien('depositar', papa, { monto: 12345, nota: '=1+1' })
  const e = await bien('estado', papa)
  assert.equal(e.movimientos[0].nota, '=1+1'); assert.equal(e.disponible, 12345)
  assert.equal(g.hojas.Movimientos[1][4], 123.45)
  g.max.Movimientos = 2 // la hoja se llena y crece
  await bien('depositar', papa, { monto: 1 })
  assert.equal((await bien('estado', papa)).disponible, 12346)
})

test('si la escritura se corta, el interés no se paga dos veces', async () => {
  await nuevoBanco()
  await bien('depositar', papa, { monto: 100000 })
  const id = (await bien('apartado_crear', hija, { nombre: 'A', icono: '🎁' })).apartados[0].id
  await bien('apartar', hija, { apartado: id, monto: 100000 })
  await fecha('2026-06-08')
  g.fallarSistema = true
  await mal(/problema/, 'estado', hija)
  g.fallarSistema = false
  const e = await bien('estado', hija)
  assert.equal(e.movimientos.filter((m) => m.tipo === 'interes').length, 1)
})

test('interés: se calcula por día y se paga los lunes', async () => {
  await nuevoBanco()
  await bien('depositar', papa, { monto: 100000 })
  await bien('apartado_crear', hija, { nombre: 'Bici', icono: '🚲', meta: 200000, fecha_meta: '2026-12-01' })
  let e = await bien('estado', hija)
  const id = apartado(e, 'Bici').id
  await bien('apartar', hija, { apartado: id, monto: 90000 })
  await fecha('2026-06-07') // 6 días: 90000*2%/30*6 = 360, aún sin pagar
  e = await bien('estado', hija)
  assert.equal(apartado(e, 'Bici').saldo, 90000); assert.equal(apartado(e, 'Bici').por_pagar, 360)
  await fecha('2026-06-08')
  e = await bien('estado', hija)
  assert.equal(apartado(e, 'Bici').saldo, 90420); assert.equal(e.movimientos[0].tipo, 'interes')
  await bien('estado', hija)
  // Varias semanas sin entrar dan lo mismo que entrar a diario, y capitaliza.
  await fecha('2026-06-22')
  e = await bien('estado', papa)
  assert.equal(apartado(e, 'Bici').saldo, 91265)
  // Cambiar la tasa no toca el pasado.
  await fecha('2026-06-25')
  await bien('reglas', papa, { nombre: 'B', tasa_libre: 0, tasa_candado: 3, premio_leccion: 0 })
  await fecha('2026-06-29')
  e = await bien('estado', papa)
  assert.equal(apartado(e, 'Bici').saldo, 91265 + 183)
  await mal(/entre 0 y 50/, 'reglas', papa, { nombre: 'B', tasa_libre: 90, tasa_candado: 3, premio_leccion: 0 })
  // Todo el dinero cuadra al cerrar.
  e = await bien('apartado_cerrar', hija, { apartado: id })
  assert.equal(e.disponible, 10000 + 91448); assert.equal(e.apartados.length, 0)
  await mal(/ya no existe/, 'apartar', hija, { apartado: id, monto: 1 })
})

test('candado: no se abre antes, y paga su tasa hasta la fecha', async () => {
  await nuevoBanco()
  await bien('depositar', papa, { monto: 60000 })
  await mal(/fecha/, 'apartado_crear', hija, { nombre: 'X', icono: '🔒', candado: true })
  let e = await bien('apartado_crear', hija, { nombre: 'Viaje', icono: '✈️', candado: true, fecha_meta: '2026-06-15' })
  const id = e.apartados[0].id
  assert.equal(Number(e.apartados[0].tasa), 3)
  await bien('apartar', hija, { apartado: id, monto: 60000 })
  await mal(/candado/, 'retirar', hija, { apartado: id, monto: 1 })
  await mal(/candado/, 'apartado_cerrar', hija, { apartado: id })
  await mal(/candado/, 'apartado_editar', hija, { apartado: id, nombre: 'V', icono: '✈️', fecha_meta: '2026-06-02' })
  await bien('retirar', papa, { apartado: id, monto: 30000 })
  await fecha('2026-06-15')
  e = await bien('retirar', hija, { apartado: id, monto: 100 })
  assert.equal(Number(e.apartados[0].tasa), 2)
  await mal(/hay/, 'retirar', hija, { apartado: id, monto: 9999999 })
})

test('promociones', async () => {
  await nuevoBanco()
  await bien('depositar', papa, { monto: 100000 })
  let e = await bien('apartado_crear', hija, { nombre: 'A', icono: '🎁' })
  const id = e.apartados[0].id
  await bien('promo_crear', papa, { tipo: 'aporte', nombre: 'Doble', valor: 50, tope: 10000, inicio: '2026-06-01', fin: '2026-06-10' })
  await bien('apartar', hija, { apartado: id, monto: 10000 })
  await bien('retirar', hija, { apartado: id, monto: 10000 })
  e = await bien('apartar', hija, { apartado: id, monto: 10000 })
  assert.equal(e.apartados[0].saldo, 15000) // sacar y meter no da doble premio
  e = await bien('apartar', hija, { apartado: id, monto: 50000 })
  assert.equal(e.apartados[0].saldo, 70000) // tope
  e = await bien('promo_crear', papa, { tipo: 'interes', nombre: 'Más', valor: 4, inicio: '2026-06-02', fin: '2026-06-03' })
  await fecha('2026-06-08') // 7 días a 2% + 2 días a 4% extra
  e = await bien('estado', hija)
  assert.equal(e.movimientos[0].apar, Math.floor(70000 * (7 * 2 + 2 * 4) / 3000))
  await mal(/pasado/, 'promo_crear', papa, { tipo: 'interes', nombre: 'P', valor: 4, inicio: '2026-06-01', fin: '2026-06-30' })
})

test('lecciones: el premio se paga una sola vez', async () => {
  await nuevoBanco()
  await bien('reglas', papa, { nombre: 'B', tasa_libre: 2, tasa_candado: 3, premio_leccion: 500 })
  await bien('leccion', hija, { leccion: 'interes' })
  const e = await bien('leccion', hija, { leccion: 'interes' })
  assert.equal(e.disponible, 500)
  await mal(/no existe/, 'leccion', hija, { leccion: 'inventada' })
})

test('contraseñas: bloqueo, cambio y cierre de sesiones', async () => {
  await nuevoBanco()
  for (let i = 0; i < 5; i++) await mal(/no coinciden/, 'entrar', null, { usuario: 'hija', clave: '000000' })
  await mal(/Demasiados/, 'entrar', null, { usuario: 'hija', clave: '123456' })
  await mal(/no coinciden/, 'entrar', null, { usuario: 'nadie', clave: '1' })
  await mal(/6 números/, 'clave', papa, { miembro: 3, clave: 'abc' })
  await bien('clave', papa, { miembro: 3, clave: '654321' })
  await mal(/sesión/, 'estado', hija)
  hija = (await api('entrar', null, { usuario: 'hija', clave: '654321' })).token
  await mal(/actual/, 'clave', hija, { miembro: 3, clave: '111222', actual: 'no' })
  await bien('clave', hija, { miembro: 3, clave: '111222', actual: '654321' })
  await bien('estado', hija)
  await api('salir', hija)
  await mal(/sesión/, 'estado', hija)
})

test('se instala sola con la primera visita', async () => {
  g = google(reloj)
  assert.equal((await api('publico')).configurado, false)
  assert.match(g.hojas.Inicio[0][1], /^[0-9a-f]{12}$/)
})

test('instalar otra vez no borra nada', async () => {
  await nuevoBanco()
  await bien('depositar', papa, { monto: 777 })
  g.instalar()
  assert.match(g.registro.at(-1), /ya está/)
  assert.equal((await bien('estado', papa)).disponible, 777)
})
