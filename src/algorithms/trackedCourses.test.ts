import { describe, it, expect } from 'vitest'
import { trackedCourseIds } from './trackedCourses'

const base = { planeadas: ['P1', 'P2'], llevando: ['L1', 'L2'], manual: ['M1'], selectedGroups: {} }

describe('trackedCourseIds', () => {
  it('una Opción lista planeadas y buscadas, no las que están en Llevando', () => {
    expect(trackedCourseIds({ ...base, kind: 'opcion' })).toEqual(['P1', 'P2', 'M1'])
  })

  it('Llevando lista las que están en Llevando y sus buscadas, no las planeadas', () => {
    expect(trackedCourseIds({ ...base, kind: 'llevando' })).toEqual(['L1', 'L2', 'M1'])
  })

  it('una Opción también lista lo que tiene elegido aunque la materia ya no esté planeada', () => {
    const ids = trackedCourseIds({ ...base, kind: 'opcion', selectedGroups: { L1: '001', P1: '002', X9: '001' } })
    expect(ids).toEqual(['P1', 'P2', 'M1', 'L1', 'X9'])
  })

  it('Llevando ignora grupos elegidos de materias que ya no están en Llevando', () => {
    const ids = trackedCourseIds({ ...base, kind: 'llevando', selectedGroups: { L1: '001', P1: '002' } })
    expect(ids).toEqual(['L1', 'L2', 'M1'])
  })

  it('no repite materias', () => {
    expect(trackedCourseIds({ ...base, kind: 'opcion', manual: ['P1', 'M1'] })).toEqual(['P1', 'P2', 'M1'])
  })
})
