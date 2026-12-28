import type { ExcludedGroups, SavedSchedule, ScheduleData, ScheduleGroup, SelectedGroups } from '../types/schedule'

/**
 * Grupos sin CRN. Mientras la consulta pública del ITAM no esté disponible, un periodo puede
 * venir de una fuente provisional que no trae CRN (ver scripts/importar_horarios.mjs). Como
 * toda la app identifica un grupo por su `crn`, el importador pone ahí "SIN-CRN-{grupo}":
 * sirve de identificador interno, pero nunca se le enseña al alumno como si fuera un CRN.
 */
export const PROVISIONAL_CRN_PREFIX = 'SIN-CRN-'

export function isProvisionalCrn(crn: string): boolean {
  return crn.startsWith(PROVISIONAL_CRN_PREFIX)
}

/** "001" y "1" son el mismo grupo: no todas las fuentes rellenan con ceros. */
const sameGroup = (a: string, b: string) => a.replace(/^0+/, '') === b.replace(/^0+/, '')

/** El CRN vigente de un grupo guardado, o null si era provisional y ese grupo ya no existe. */
function currentCrn(crn: string, rows: ScheduleGroup[]): string | null {
  if (!isProvisionalCrn(crn) || rows.some((r) => r.crn === crn)) return crn
  const grupo = crn.slice(PROVISIONAL_CRN_PREFIX.length)
  return rows.find((r) => sameGroup(r.grupo, grupo))?.crn ?? null
}

/**
 * Cambia los identificadores provisionales por el CRN real en cuanto los datos oficiales ya lo
 * traen, buscando el mismo número de grupo de la misma materia. Si ese grupo ya no existe, la
 * materia vuelve a quedar sin grupo (mejor que darla por elegida sin que aparezca en el horario).
 * Los CRN reales no se tocan. Regresa el mismo objeto si no hubo nada que cambiar.
 */
export function reconcileSelectedGroups(selected: SelectedGroups, data: ScheduleData): SelectedGroups {
  let changed = false
  const next: SelectedGroups = {}
  for (const [courseId, crn] of Object.entries(selected)) {
    const current = currentCrn(crn, data[courseId] ?? [])
    if (current !== crn) changed = true
    if (current) next[courseId] = current
  }
  return changed ? next : selected
}

/** Igual que `reconcileSelectedGroups`, para los grupos que el alumno quitó. */
export function reconcileExcluded(excluded: ExcludedGroups, data: ScheduleData): ExcludedGroups {
  if (Object.keys(data).length === 0) return excluded
  return Object.fromEntries(
    Object.entries(excluded).map(([courseId, crns]) => [
      courseId,
      crns.map((crn) => currentCrn(crn, data[courseId] ?? [])).filter((crn): crn is string => crn !== null),
    ]),
  )
}

export function reconcileSchedules(schedules: SavedSchedule[], data: ScheduleData): SavedSchedule[] {
  // Periodo sin datos cargados: no hay contra qué comparar, no borrar nada.
  if (Object.keys(data).length === 0) return schedules
  return schedules.map((s) => {
    const selectedGroups = reconcileSelectedGroups(s.selectedGroups, data)
    const handPicked = s.handPicked && reconcileSelectedGroups(s.handPicked, data)
    return selectedGroups === s.selectedGroups && handPicked === s.handPicked ? s : { ...s, selectedGroups, handPicked }
  })
}

/**
 * Periodo con el que abre la página. `slugs` viene del más viejo al más nuevo. La primera vez
 * que aparece un periodo nuevo se abre ese, aunque el alumno tuviera guardado otro; después se
 * respeta el que elija (incluido volver al anterior). Un periodo que ya no está en la lista
 * nunca se abre: sin selector, el alumno no tendría cómo salir de él.
 */
export function resolvePeriodo(
  saved: string | null,
  latestSeen: string | null | undefined,
  slugs: string[],
): string | null {
  const newest = slugs[slugs.length - 1] ?? null
  if (!saved || !slugs.includes(saved)) return newest
  return latestSeen === newest ? saved : newest
}
