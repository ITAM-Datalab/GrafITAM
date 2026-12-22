import type { ExamData } from '../types/schedule'

const modules = import.meta.glob('/jsonExamenes/*.json', { eager: true, import: 'default' }) as Record<
  string,
  ExamData
>

/** Vacío si Dirección Escolar no ha publicado exámenes de ese periodo. */
export function loadExamenesForPeriodo(slug: string): ExamData {
  return modules[`/jsonExamenes/${slug}.json`] ?? {}
}
