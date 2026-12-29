import { describe, it, expect } from 'vitest'
import { newestFirst, trackedCourseIds } from './trackedCourses'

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

describe('newestFirst', () => {
  const en: Record<string, number> = { P1: 10, P2: 30, P3: 20 }

  it('buscadas primero (la última arriba) y luego planeadas de la más reciente a la más vieja', () => {
    expect(newestFirst(['P1', 'P2', 'P3', 'M1', 'M2'], ['M1', 'M2'], (id) => en[id])).toEqual(['M2', 'M1', 'P2', 'P3', 'P1'])
  })

  it('sin fecha guardada (datos anteriores) conserva el orden del plan, después de las que sí tienen', () => {
    expect(newestFirst(['A', 'B', 'P1'], [], (id) => en[id])).toEqual(['P1', 'A', 'B'])
  })
})
