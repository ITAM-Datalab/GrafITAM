import type { ScheduleData, SeenGroups } from '../types/schedule'

type Selections = Array<[string, string]>
type Rows = SeenGroups[string]

export interface ScheduleChange {
  courseId: string
  crn: string
  grupo: string
  gone: boolean
  changed: string[]
  before: string[]
  after: string[]
}

const key = (courseId: string, crn: string) => `${courseId}|${crn}`

function currentRows(data: ScheduleData, courseId: string, crn: string): Rows {
  return (data[courseId] ?? [])
    .filter((g) => g.crn === crn)
    .map(({ grupo, dias, horario, salon, profesor }) => ({ grupo, dias, horario, salon, profesor }))
}

const unique = (values: string[]) => [...new Set(values)].sort()
const cuando = (r: Rows[number]) => `${r.dias} ${r.horario}`
const describe = (rows: Rows) =>
  unique(rows.map(cuando)).map((c) => {
    const sesion = rows.filter((r) => cuando(r) === c)
    const salon = unique(sesion.map((r) => r.salon).filter(Boolean)).join(', ')
    return [c, salon, unique(sesion.map((r) => r.profesor).filter(Boolean)).join(' / ')].filter(Boolean).join(' · ')
  })

function diff(before: Rows, after: Rows): string[] {
  const same = (a: string[], b: string[]) => a.join('|') === b.join('|')
  const changed: string[] = []
  if (!same(unique(before.map(cuando)), unique(after.map(cuando)))) changed.push('horario')
  // Un salón que antes no estaba publicado no cuenta como cambio.
  const salonCambio = before.some(
    (b) => b.salon && !after.some((a) => a.salon === b.salon && (cuando(a) === cuando(b) || changed.length > 0)),
  )
  if (salonCambio) changed.push('salón')
  if (!same(unique(before.map((r) => r.profesor)), unique(after.map((r) => r.profesor)))) changed.push('profesor')
  return changed
}

/** Agrega referencia a lo recién elegido, conserva la que ya había y descarta lo que ya no está elegido. */
export function syncSeen(seen: SeenGroups, selections: Selections, data: ScheduleData): SeenGroups {
  if (Object.keys(data).length === 0) return seen
  const next: SeenGroups = {}
  for (const [courseId, crn] of selections) {
    const k = key(courseId, crn)
    const current = currentRows(data, courseId, crn)
    // Una referencia vacía es un "ya no aparece" aceptado: si el grupo regresa, se toma de nuevo.
    if (seen[k] && (seen[k].length > 0 || current.length === 0)) next[k] = seen[k]
    else if (current.length > 0) next[k] = current
  }
  return next
}

export function detectChanges(seen: SeenGroups, selections: Selections, data: ScheduleData): ScheduleChange[] {
  if (Object.keys(data).length === 0) return []
  const changes = new Map<string, ScheduleChange>()
  for (const [courseId, crn] of selections) {
    const k = key(courseId, crn)
    const before = seen[k]
    const after = currentRows(data, courseId, crn)
    const gone = after.length === 0
    if (gone ? before?.length === 0 : !before?.length) continue
    const changed = gone ? [] : diff(before!, after)
    if (!gone && changed.length === 0) continue
    changes.set(k, {
      courseId,
      crn,
      grupo: before?.[0]?.grupo ?? after[0]?.grupo ?? crn,
      gone,
      changed,
      before: describe(before ?? []),
      after: describe(after),
    })
  }
  return [...changes.values()]
}

/** "Entendido": lo actual pasa a ser la referencia; un grupo que desapareció queda como visto. */
export function acceptChanges(seen: SeenGroups, selections: Selections, data: ScheduleData): SeenGroups {
  if (Object.keys(data).length === 0) return seen
  const next = { ...seen }
  for (const [courseId, crn] of selections) next[key(courseId, crn)] = currentRows(data, courseId, crn)
  return next
}
