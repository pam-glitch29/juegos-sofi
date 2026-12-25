// Mismas cuentas que hace la base de datos: interés diario de tasa/30, pagado cada semana.

// Devuelve, día por día, lo que hay: { puesto, interes } en centavos.
export function proyectar({ inicial, semanal, tasa, dias }) {
  let puesto = inicial, interes = 0, acum = 0
  const puntos = [{ dia: 0, puesto, interes }]
  for (let d = 1; d <= dias; d++) {
    acum += (puesto + interes) * tasa / 3000
    if (d % 7 === 0) { interes += acum; acum = 0; puesto += semanal }
    puntos.push({ dia: d, puesto, interes: interes + acum })
  }
  return puntos
}

const total = (o) => { const p = proyectar(o).at(-1); return p.puesto + p.interes }

// Cuánto hay que apartar por semana para llegar a la meta en esos días (centavos, redondeado a peso).
export function semanalPara({ inicial, meta, tasa, dias }) {
  if (dias < 7) return Math.max(0, meta - inicial)
  const sinAportar = total({ inicial, semanal: 0, tasa, dias })
  if (sinAportar >= meta) return 0
  const porPeso = total({ inicial: 0, semanal: 100, tasa, dias })
  return Math.ceil((meta - sinAportar) / porPeso) * 100
}

// "1,250.50" -> 125050. Devuelve null si no es una cantidad.
export function aCentavos(texto) {
  let t = String(texto).replace(/[$\s]/g, '')
  if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.')
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replaceAll(',', '')
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null
}
