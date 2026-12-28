import { describe, expect, it } from 'vitest'
import { countExcluded, withoutExcluded } from './excludedGroups'
import { reconcileExcluded } from './provisionalCrn'
import { autoAssignSchedule } from './scheduleAssign'
import type { ScheduleData, ScheduleGroup } from '../types/schedule'

const group = (courseId: string, crn: string, grupo: string, horario: string, dias = 'LU MI'): ScheduleGroup => ({
  courseId, crn, grupo, horario, dias, nombre: courseId, profesor: '', salon: '', campus: '',
})

const data: ScheduleData = {
  A: [
    group('A', '1', '001', '09:00-10:30'),
    group('A', '1', '001', '12:00-13:00', 'VI'), // laboratorio del mismo grupo
    group('A', '2', '002', '11:00-12:30'),
  ],
  B: [group('B', '3', '001', '11:00-12:30'), group('B', '4', '002', '16:00-17:30')],
}

describe('grupos que el alumno no quiere', () => {
  it('quita el grupo completo, con su laboratorio, y deja igual lo demás', () => {
    const result = withoutExcluded(data, { A: ['1'] })
    expect(result.A.map((r) => r.crn)).toEqual(['2'])
    expect(result.B).toBe(data.B)
  })

  it('el generador nunca usa un grupo quitado, aunque sea el que mejor acomoda', () => {
    expect(autoAssignSchedule(data)).toEqual({ A: '1', B: '3' })
    expect(autoAssignSchedule(withoutExcluded(data, { A: ['1'] }))).toEqual({ A: '2', B: '4' })
  })

  it('si se quitan todos los grupos de una materia, esa queda sin grupo y las demás se arman', () => {
    expect(autoAssignSchedule(withoutExcluded(data, { A: ['1', '2'] }))).toEqual({ B: '3' })
  })

  it('cuenta solo grupos que existen, de las materias del horario', () => {
    expect(countExcluded(data, { A: ['1', '99'], B: ['3'] }, ['A'])).toBe(1)
  })

  it('al llegar los CRN reales, lo quitado sigue quitado', () => {
    const oficial = { A: [group('A', '7001', '001', '09:00-10:30'), group('A', '7002', '002', '11:00-12:30')] }
    expect(reconcileExcluded({ A: ['SIN-CRN-001', 'SIN-CRN-009'] }, oficial)).toEqual({ A: ['7001'] })
  })
})
