import type { ScheduleData, SelectedGroups } from '../types/schedule'

/** Único periodo que se publicó sin CRN: sus horarios guardados usan el número de grupo. */
export const PERIODO_GUARDADO_POR_GRUPO = 'primavera_2027_licenciatura'

/** La fuente anterior publicaba algunos labs como materia X-LAB; la oficial los trae dentro de X. */
function materiaActual(courseId: string, data: ScheduleData): string {
  const base = courseId.replace(/-LAB$/, '')
  return !data[courseId] && data[base] ? base : courseId
}

/**
 * Cambia los grupos guardados por número de grupo a su NRC. Lo que ya es un NRC o no
 * se puede ubicar se deja igual, así que correrlo varias veces no cambia nada.
 */
export function remapToNrc(
  selected: SelectedGroups,
  manualIds: string[],
  data: ScheduleData,
): { selected: SelectedGroups; manualIds: string[] } {
  const next: SelectedGroups = {}
  // La teoría primero: si también había un lab elegido de la misma materia, no la pisa.
  const entries = Object.entries(selected).sort(([a], [b]) => Number(a.endsWith('-LAB')) - Number(b.endsWith('-LAB')))
  for (const [courseId, crn] of entries) {
    const id = materiaActual(courseId, data)
    if (next[id] !== undefined) continue
    const grupos = data[id] ?? []
    const numero = courseId.endsWith('-LAB') ? crn.replace(/L$/, '') : crn
    next[id] = grupos.some((g) => g.crn === crn) ? crn : (grupos.find((g) => g.grupo === numero)?.crn ?? crn)
  }
  return { selected: next, manualIds: [...new Set(manualIds.map((id) => materiaActual(id, data)))] }
}
