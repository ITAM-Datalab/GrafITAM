import type { ScheduleData } from '../types/schedule'

export interface MateriaResult {
  courseId: string
  nombre: string
  /** Profesores que coincidieron con la búsqueda; vacío si coincidió por clave o nombre. */
  profesores: string[]
}

/** Sin acentos ni eñe, en mayúsculas: "Niño" → "NINO". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
}

/**
 * Busca materias del periodo por clave, nombre de materia o profesor.
 * Con profesor, todas las palabras de la búsqueda deben estar en el mismo nombre.
 * Un resultado por materia; excluye las ya agregadas.
 */
export function searchMaterias(
  query: string,
  groupsByCourse: ScheduleData,
  trackedIds: string[],
  max: number,
): MateriaResult[] {
  const q = fold(query.trim())
  if (!q) return []
  const tokens = q.split(/\s+/)
  const tracked = new Set(trackedIds)
  const results: MateriaResult[] = []

  for (const courseId of Object.keys(groupsByCourse)) {
    if (results.length >= max) break
    if (tracked.has(courseId)) continue
    const rows = groupsByCourse[courseId]
    const nombre = rows[0]?.nombre ?? ''

    const profesores = Array.from(
      new Set(rows.map((r) => r.profesor.trim()).filter((p) => p && tokens.every((t) => fold(p).includes(t)))),
    )
    const byCourse = fold(courseId).includes(q) || fold(nombre).includes(q)

    if (byCourse || profesores.length > 0) results.push({ courseId, nombre, profesores })
  }
  return results
}
