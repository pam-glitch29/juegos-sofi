// Imitación mínima de los servicios de Google que usa Codigo.js.
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { createHmac, randomUUID } from 'node:crypto'

export function google(reloj) {
  const g = { hojas: {}, max: {}, registro: [], fallarSistema: false }, props = {}
  const celda = (v) => {
    if (typeof v === 'string' && v[0] === "'") return v.slice(1)
    if (typeof v === 'string' && /^[=+]/.test(v)) throw new Error('fórmula en la hoja: ' + v)
    return v
  }
  const hoja = (n) => ({
    getLastRow: () => g.hojas[n].length, getMaxRows: () => g.max[n], insertRowsAfter: (_, k) => { g.max[n] += k },
    hideSheet() {}, setFrozenRows() {},
    getRange: (f, c, nf, nc) => ({
      getValues: () => g.hojas[n].slice(f - 1, f - 1 + nf).map((r) => r.slice(c - 1, c - 1 + nc)),
      setValues(v) {
        if (n === 'Sistema' && g.fallarSistema) throw new Error('corte simulado')
        if (v.length !== nf || v.some((r) => r.length !== nc) || f - 1 + nf > g.max[n]) throw new Error('rango incorrecto')
        v.forEach((r, i) => { if (JSON.stringify(r).length > 50000) throw new Error('celda muy grande'); g.hojas[n][f - 1 + i] = r.map(celda) })
        return { setFontWeight() {} }
      },
    }),
  })
  const libro = { getSheetByName: (n) => (g.hojas[n] ? hoja(n) : null), insertSheet: (n) => { g.hojas[n] = []; g.max[n] = 1000; return hoja(n) } }
  class Fecha extends Date { constructor(...a) { super(...(a.length ? a : [reloj ? reloj.ms : Date.now()])) } static now() { return reloj ? reloj.ms : Date.now() } }
  const c = vm.createContext({
    Date: Fecha, console: { log: (t) => g.registro.push(t), error: () => {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => libro, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: randomUUID, Charset: { UTF_8: 'utf8' }, base64Encode: (b) => b.toString('base64'), computeHmacSha256Signature: (t, k) => createHmac('sha256', k).update(t).digest() },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this } }) },
  })
  vm.runInContext(readFileSync(new URL('../Codigo.js', import.meta.url), 'utf8'), c)
  g.instalar = () => c.instalar()
  g.crudo = (texto) => JSON.parse(c.doPost({ postData: { contents: texto } }).t)
  g.llamar = (q) => g.crudo(JSON.stringify(q))
  return g
}
