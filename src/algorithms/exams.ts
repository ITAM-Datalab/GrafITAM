import type { ExamData, ScheduleData, SelectedGroups } from '../types/schedule'

export interface SelectedExam {
  courseId: string
  grupo: string
  fecha: string
  hora: string
  salon: string
  /** Otra materia elegida tiene examen el mismo día a la misma hora. */
  choque: boolean
}

export function selectedExams(selected: SelectedGroups, data: ScheduleData, exams: ExamData): SelectedExam[] {
  const list = Object.entries(selected).flatMap(([courseId, crn]) => {
    const grupo = data[courseId]?.find((g) => g.crn === crn)?.grupo
    return (exams[courseId] ?? []).filter((e) => e.grupo === grupo).map((e) => ({ ...e, courseId }))
  })
  return list
    .map((e) => ({
      ...e,
      choque: list.some((o) => o.courseId !== e.courseId && o.fecha === e.fecha && o.hora === e.hora),
    }))
    .sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`))
}
