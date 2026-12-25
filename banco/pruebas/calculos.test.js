import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { proyectar, semanalPara, aCentavos } from '../calculos.js'
import { LECCIONES } from '../lecciones.js'

test('cantidades escritas a mano', () => {
  for (const [t, c] of [['150', 15000], ['$1,250.50', 125050], ['0.1', 10], ['12,5', 1250], ['1,250', 125000], ['19.99', 1999]]) assert.equal(aCentavos(t), c, t)
  for (const t of ['', 'abc', '-5', '1.234', '1.2.3', '12,34,5', '1e5']) assert.equal(aCentavos(t), null, t)
})
test('la proyección coincide con lo que paga el banco', () => {
  const p = proyectar({ inicial: 90000, semanal: 0, tasa: 2, dias: 21 }).at(-1)
  assert.ok(Math.abs(p.puesto + p.interes - 91265) < 3)
})
test('el plan semanal alcanza la meta y no se pasa', () => {
  for (const o of [{ inicial: 0, meta: 300000, tasa: 2, dias: 150 }, { inicial: 50000, meta: 60000, tasa: 0, dias: 8 }]) {
    const s = semanalPara(o), fin = (w) => { const p = proyectar({ ...o, semanal: w }).at(-1); return p.puesto + p.interes }
    assert.ok(fin(s) >= o.meta); assert.ok(fin(s - 100) < o.meta)
  }
  assert.equal(semanalPara({ inicial: 100000, meta: 100001, tasa: 5, dias: 60 }), 0)
})
test('las lecciones y Codigo.js usan los mismos nombres', () => {
  const codigo = readFileSync(new URL('../Codigo.js', import.meta.url), 'utf8')
  const lista = codigo.match(/LECCIONES_VALIDAS = \[([^\]]+)\]/)[1].replace(/[' ]/g, '').split(',')
  assert.deepEqual(LECCIONES.map((l) => l.id).sort(), lista.sort())
  const misiones = codigo.slice(codigo.indexOf('misiones: {'), codigo.indexOf("if (yo.rol === 'admin') {"))
  for (const l of LECCIONES) {
    for (const q of l.preguntas) assert.ok(q.o[q.ok] && q.por)
    if (l.mision) assert.match(misiones, new RegExp('\\b' + l.mision.logro + ':'))
  }
})
