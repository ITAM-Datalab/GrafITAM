import { describe, it, expect } from 'vitest'
import { computeEnrollment } from './enrollment'
import type { ScheduleData, ScheduleGroup } from '../types/schedule'

const g = (courseId: string, crn: string): ScheduleGroup => ({
  courseId, crn, grupo: crn, nombre: courseId, profesor: '', horario: '08:00-09:00', dias: 'LU', salon: '', campus: '',
})
const groupsByCourse: ScheduleData = {
  A: [g('A', '001'), g('A', '002')],
  B: [g('B', '001')],
  OPT: [g('OPT', '001')],
  OLD: [g('OLD', '001')],
}
const planIds = new Set(['A', 'B', 'OLD'])

describe('computeEnrollment', () => {
  it('separa materias del plan de las agregadas por búsqueda', () => {
    const e = computeEnrollment({ A: '001', OPT: '001' }, planIds, groupsByCourse, {}, [])
    expect(e.planCourses).toEqual(['A'])
    expect(e.manualCourses).toEqual(['OPT'])
    expect(e.nextGroups).toEqual({ A: '001', OPT: '001' })
    expect(e.replaced).toEqual([])
  })

  it('conserva lo que Llevando ya tenía y reemplaza solo las que coinciden', () => {
    const e = computeEnrollment({ A: '002' }, planIds, groupsByCourse, { A: '001', OLD: '001' }, [])
    expect(e.nextGroups).toEqual({ A: '002', OLD: '001' })
    expect(e.replaced).toEqual(['A'])
  })

  it('no cuenta como reemplazo un grupo idéntico', () => {
    const e = computeEnrollment({ A: '001' }, planIds, groupsByCourse, { A: '001' }, [])
    expect(e.replaced).toEqual([])
  })

  it('ignora grupos elegidos que ya no existen en el periodo', () => {
    const e = computeEnrollment({ A: '999', B: '001' }, planIds, groupsByCourse, {}, [])
    expect(e.planCourses).toEqual(['B'])
    expect(e.nextGroups).toEqual({ B: '001' })
  })

  it('no vuelve a agregar a buscadas una materia que ya estaba ahí', () => {
    const e = computeEnrollment({ OPT: '001' }, planIds, groupsByCourse, {}, ['OPT'])
    expect(e.manualCourses).toEqual([])
  })
})
