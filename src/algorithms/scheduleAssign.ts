import type { ScheduleData, ScheduleGroup, SelectedGroups } from '../types/schedule'
import { groupByCrn, groupsOverlap, parseDias, parseHorario } from './scheduleOverlap'

/**
 * Preferencias para desempatar entre combinaciones que asignan el mismo número de
 * materias. Cada peso es >= 0 (0 = no importa); `rangeStart`/`rangeEnd` en minutos
 * desde medianoche.
 */
export interface ScheduleScoring {
  /** Menos días con clase. */
  daysWeight: number
  /** Menos tiempo libre entre clases del mismo día ("horas muertas"). */
  gapsWeight: number
  /** Menos minutos de clase fuera de [rangeStart, rangeEnd]. */
  rangeWeight: number
  rangeStart: number
  rangeEnd: number
}

/** Un día de más "cuesta" lo mismo que hora y media de horas muertas o de clase fuera del rango. */
const MINUTES_PER_DAY_COST = 90

/**
 * Tope de tiempo del backtracking cuando hay preferencias: al optimizar ya no se puede
 * podar por "igual número de materias", así que con varias materias de 20-30 grupos la
 * búsqueda podría tardar segundos y congelar la página. Al llegar al tope se regresa la
 * mejor combinación encontrada (con el orden de exploración de abajo suele ser la óptima
 * o muy cercana).
 */
const TIME_BUDGET_MS = 250

interface CrnOption {
  crn: string
  rows: ScheduleGroup[]
  /** Días distintos que ocupa el CRN (todas sus sesiones). */
  days: string[]
  /** Minutos de clase fuera del rango preferido. */
  outside: number
}

/** Costo de un conjunto de filas según las preferencias (menor = mejor). */
export function scheduleCost(rows: ScheduleGroup[], scoring: ScheduleScoring): number {
  const byDay = new Map<string, Array<[number, number]>>()
  for (const row of rows) {
    const { inicio, fin } = parseHorario(row.horario)
    if (fin <= inicio) continue
    for (const dia of parseDias(row.dias)) {
      const list = byDay.get(dia) ?? []
      list.push([inicio, fin])
      byDay.set(dia, list)
    }
  }

  let gaps = 0
  let outside = 0
  for (const intervals of byDay.values()) {
    intervals.sort((a, b) => a[0] - b[0])
    let end = intervals[0][1]
    for (const [inicio, fin] of intervals.slice(1)) {
      if (inicio > end) gaps += inicio - end
      end = Math.max(end, fin)
    }
    for (const [inicio, fin] of intervals) {
      outside += Math.max(0, scoring.rangeStart - inicio) + Math.max(0, fin - scoring.rangeEnd)
    }
  }

  return (
    scoring.daysWeight * byDay.size * MINUTES_PER_DAY_COST +
    scoring.gapsWeight * gaps +
    scoring.rangeWeight * outside
  )
}

/**
 * Busca, por backtracking, la combinación de grupos que asigna la mayor cantidad
 * de materias sin traslapes. Con `scoring`, entre las combinaciones con ese mismo
 * máximo de materias elige la de menor `scheduleCost` (nunca deja fuera una
 * materia para mejorar el costo).
 *
 * `fixed` son selecciones que el alumno ya hizo a mano: se respetan tal cual
 * (entran al resultado y ocupan su horario desde el inicio) y solo se busca
 * grupo para las materias restantes. Un CRN fijo que ya no existe en
 * `groupsByCourse` se ignora.
 *
 * `prefer` son grupos que ya estaban puestos pero se pueden mover: entre las combinaciones
 * con más materias se elige la que conserva más de ellos, y solo después se mira el costo.
 *
 * Cada CRN se trata como unidad atómica (todas sus filas — teoría + laboratorio —
 * deben caber), no fila por fila.
 */
export function autoAssignSchedule(
  groupsByCourse: ScheduleData,
  fixed: SelectedGroups = {},
  scoring?: ScheduleScoring,
  prefer: SelectedGroups = {},
): SelectedGroups {
  const fixedResult: SelectedGroups = {}
  const fixedRows: ScheduleGroup[] = []
  for (const [courseId, crn] of Object.entries(fixed)) {
    const rows = (groupsByCourse[courseId] ?? []).filter((g) => g.crn === crn)
    if (rows.length === 0) continue
    fixedResult[courseId] = crn
    fixedRows.push(...rows)
  }

  const courseIds = Object.keys(groupsByCourse).filter((id) => !(id in fixedResult))
  const optimize = Boolean(scoring && (scoring.daysWeight > 0 || scoring.gapsWeight > 0 || scoring.rangeWeight > 0))
  const s = scoring ?? { daysWeight: 0, gapsWeight: 0, rangeWeight: 0, rangeStart: 0, rangeEnd: 24 * 60 }

  const outsideOf = (rows: ScheduleGroup[]) =>
    rows.reduce((total, row) => {
      const { inicio, fin } = parseHorario(row.horario)
      const perDay = Math.max(0, s.rangeStart - inicio) + Math.max(0, fin - s.rangeEnd)
      return total + perDay * parseDias(row.dias).length
    }, 0)
  const optionsByCourse: CrnOption[][] = courseIds.map((id) =>
    Array.from(groupByCrn(groupsByCourse[id] ?? []).entries()).map(([crn, rows]) => ({
      crn,
      rows,
      days: Array.from(new Set(rows.flatMap((r) => parseDias(r.dias)))),
      outside: outsideOf(rows),
    })),
  )

  // keepable[i]: cuántas materias de i en adelante todavía podrían conservar su grupo.
  const keepable = new Array<number>(courseIds.length + 1).fill(0)
  for (let i = courseIds.length - 1; i >= 0; i--) {
    const kept = optionsByCourse[i].some((o) => o.crn === prefer[courseIds[i]])
    keepable[i] = keepable[i + 1] + (kept ? 1 : 0)
  }
  const timed = optimize || keepable[0] > 0

  // Cota inferior incremental del costo: días usados y minutos fuera del rango solo
  // pueden crecer al agregar grupos (las horas muertas no, por eso no entran en la cota).
  const dayUse = new Map<string, number>()
  let daysUsed = 0
  let outsideTotal = 0
  const addOption = (o: { days: string[]; outside: number }, sign: 1 | -1) => {
    for (const d of o.days) {
      const n = (dayUse.get(d) ?? 0) + sign
      dayUse.set(d, n)
      if (sign === 1 && n === 1) daysUsed++
      if (sign === -1 && n === 0) daysUsed--
    }
    outsideTotal += sign * o.outside
  }
  addOption({ days: Array.from(new Set(fixedRows.flatMap((r) => parseDias(r.dias)))), outside: outsideOf(fixedRows) }, 1)
  const lowerBound = () => s.daysWeight * daysUsed * MINUTES_PER_DAY_COST + s.rangeWeight * outsideTotal
  const deltaOf = (o: CrnOption) =>
    s.daysWeight * o.days.filter((d) => !dayUse.get(d)).length * MINUTES_PER_DAY_COST + s.rangeWeight * o.outside

  let best: SelectedGroups = {}
  let bestCount = 0
  let bestKept = 0
  let bestCost = optimize ? scheduleCost(fixedRows, s) : 0
  // La búsqueda de abajo puede cortarse por tiempo. Se parte del máximo de materias, calculado
  // sin preferencias (rápido: poda por cantidad), para que el corte nunca deje fuera una que cabe.
  if (timed) {
    const base = autoAssignSchedule(groupsByCourse, fixed)
    best = Object.fromEntries(courseIds.filter((id) => base[id]).map((id) => [id, base[id]]))
    bestCount = Object.keys(best).length
    bestKept = Object.keys(best).filter((id) => best[id] === prefer[id]).length
    if (optimize) {
      const rows = Object.entries(best).flatMap(([id, crn]) => groupsByCourse[id].filter((g) => g.crn === crn))
      bestCost = scheduleCost([...fixedRows, ...rows], s)
    }
  }
  let nodes = 0
  let timedOut = false
  const deadline = Date.now() + TIME_BUDGET_MS

  function backtrack(
    index: number,
    current: SelectedGroups,
    currentCount: number,
    currentKept: number,
    selected: ScheduleGroup[],
  ) {
    nodes++
    if (timed && (nodes & 1023) === 0 && Date.now() > deadline) timedOut = true
    if (timedOut) return

    if (currentCount > bestCount || (currentCount === bestCount && currentKept > bestKept)) {
      best = { ...current }
      bestCount = currentCount
      bestKept = currentKept
      if (optimize) bestCost = scheduleCost(selected, s)
    } else if (optimize && currentCount === bestCount && currentKept === bestKept) {
      const cost = scheduleCost(selected, s)
      if (cost < bestCost) {
        best = { ...current }
        bestCost = cost
      }
    }
    if (index >= courseIds.length) return
    const remaining = courseIds.length - index
    // Una rama se descarta si ya no puede ganar en materias, luego en grupos conservados y,
    // con preferencias, en costo (comparando contra su cota inferior).
    if (currentCount + remaining < bestCount) return
    if (currentCount + remaining === bestCount) {
      const maxKept = currentKept + keepable[index]
      if (maxKept < bestKept) return
      if (maxKept === bestKept && (!optimize || lowerBound() >= bestCost)) return
    }

    const courseId = courseIds[index]
    // Con preferencias se prueban primero los grupos que menos empeoran el costo, para
    // encontrar pronto una buena combinación y podar más.
    // El que ya estaba puesto va antes que todos.
    const kept = (o: CrnOption) => (o.crn === prefer[courseId] ? 1 : 0)
    const options = timed
      ? [...optionsByCourse[index]].sort((a, b) => kept(b) - kept(a) || (optimize ? deltaOf(a) - deltaOf(b) : 0))
      : optionsByCourse[index]

    for (const option of options) {
      if (option.rows.every((row) => selected.every((g) => !groupsOverlap(g, row)))) {
        current[courseId] = option.crn
        selected.push(...option.rows)
        addOption(option, 1)
        backtrack(index + 1, current, currentCount + 1, currentKept + kept(option), selected)
        addOption(option, -1)
        selected.splice(selected.length - option.rows.length, option.rows.length)
        delete current[courseId]
      }
    }

    backtrack(index + 1, current, currentCount, currentKept, selected)
  }

  backtrack(0, {}, 0, 0, [...fixedRows])
  return { ...fixedResult, ...best }
}

/**
 * Completa un horario ya empezado sin dejar nunca dos materias encimadas:
 * - Lo que el alumno eligió a mano (`handPicked`, de la más vieja a la más reciente) no se
 *   mueve, salvo que choque con otra elección suya más reciente.
 * - Lo que puso el generador se conserva si se puede, y se mueve si estorba.
 */
export function completeSchedule(
  groupsByCourse: ScheduleData,
  selected: SelectedGroups,
  handPicked: SelectedGroups,
  scoring?: ScheduleScoring,
): SelectedGroups {
  const fixed: SelectedGroups = {}
  const fixedRows: ScheduleGroup[] = []
  for (const [courseId, crn] of Object.entries(handPicked).reverse()) {
    if (selected[courseId] !== crn) continue
    const rows = (groupsByCourse[courseId] ?? []).filter((g) => g.crn === crn)
    if (rows.length === 0 || rows.some((row) => fixedRows.some((g) => groupsOverlap(g, row)))) continue
    fixed[courseId] = crn
    fixedRows.push(...rows)
  }
  return autoAssignSchedule(groupsByCourse, fixed, scoring, selected)
}

/** Materias elegidas que se enciman con otra. */
export function clashingCourses(rows: ScheduleGroup[]): Set<string> {
  const clashing = new Set<string>()
  for (const a of rows) {
    for (const b of rows) if (a.courseId !== b.courseId && groupsOverlap(a, b)) clashing.add(a.courseId)
  }
  return clashing
}
