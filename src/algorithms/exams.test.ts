import { describe, expect, it } from 'vitest'
import type { ScheduleData, ScheduleGroup } from '../types/schedule'
import { selectedExams } from './exams'

const g = (courseId: string, crn: string, grupo: string): ScheduleGroup => ({
  courseId, crn, grupo, nombre: '', profesor: '', horario: '', dias: '', salon: '', campus: '',
})
const data: ScheduleData = { A: [g('A', '10', '001')], B: [g('B', '20', '002')], C: [g('C', '30', '001')] }
const ex = (grupo: string, fecha: string, hora = '07:00') => ({ grupo, fecha, hora, salon: '' })

describe('selectedExams', () => {
  const exams = {
    A: [ex('001', '2026-12-09'), ex('002', '2026-12-07')],
    B: [ex('002', '2026-12-09')],
    C: [ex('001', '2026-12-08')],
  }

  it('lista por fecha los exámenes del grupo elegido y marca los choques', () => {
    const r = selectedExams({ A: '10', B: '20', C: '30' }, data, exams)
    expect(r.map((e) => [e.courseId, e.fecha, e.choque])).toEqual([
      ['C', '2026-12-08', false],
      ['A', '2026-12-09', true],
      ['B', '2026-12-09', true],
    ])
  })

  it('ignora selecciones sin grupo o sin examen', () => {
    expect(selectedExams({ A: '99', Z: '1' }, data, exams)).toEqual([])
  })
})
