import { describe, expect, it } from 'vitest'
import { computeCourseState, courseStateFlags, type CourseStateFlags } from './courseStatus'
import { courseRelations } from './courseRelations'
import { firstPendingSemester, groupBySemester } from './semesterGroups'
import type { Course, PlanData } from '../types/curriculum'
import type { UserStateMap } from '../types/store'

function course(id: string, semestre: number, prerreqs: string[] = [], coreqGroup: string[] = [], creditos = 8): Course {
  return { id, nombre: `Nombre ${id}`, creditos, semestre, prerreqs, danglingPrerreqs: [], coreqGroup }
}

const base: CourseStateFlags = {
  hasError: false,
  aprobada: false,
  llevando: false,
  planeada: false,
  showAvailable: false,
  allPrereqsApproved: false,
  allPrereqsApprovedOrLlevando: false,
}

describe('computeCourseState', () => {
  it('respeta la prioridad error > aprobada > llevando > planeada', () => {
    const todo = { ...base, aprobada: true, llevando: true, planeada: true }
    expect(computeCourseState({ ...todo, hasError: true })).toBe('error')
    expect(computeCourseState(todo)).toBe('aprobada')
    expect(computeCourseState({ ...todo, aprobada: false })).toBe('llevando')
    expect(computeCourseState({ ...todo, aprobada: false, llevando: false })).toBe('planeada')
  })

  it('"disponible" requiere el toggle, ninguna marca y todos los prerreqs aprobados', () => {
    const f = { ...base, showAvailable: true, allPrereqsApproved: true, allPrereqsApprovedOrLlevando: true }
    expect(computeCourseState(f)).toBe('disponible')
    expect(computeCourseState({ ...f, showAvailable: false })).toBe('normal')
    expect(computeCourseState({ ...f, planeada: true })).toBe('planeada')
  })

  it('"disponible si pasas" cuando faltan solo prerreqs que se están llevando', () => {
    const f = { ...base, showAvailable: true, allPrereqsApproved: false, allPrereqsApprovedOrLlevando: true }
    expect(computeCourseState(f)).toBe('disponibleSiPasas')
    expect(computeCourseState({ ...f, allPrereqsApprovedOrLlevando: false })).toBe('normal')
  })

  it('una materia sin prerreqs es disponible (every sobre lista vacía)', () => {
    const c = course('A', 1)
    const flags = courseStateFlags(c, {}, [], true)
    expect(computeCourseState(flags)).toBe('disponible')
  })
})

describe('courseStateFlags', () => {
  const b = course('B', 2, ['A'])
  it('lee aprobada/llevando de los prerreqs y los errores de la materia', () => {
    const userState: UserStateMap = { A: { aprobada: false, llevando: true, planeada: false, semestrePlaneado: 1 } }
    const flags = courseStateFlags(b, userState, [{ courseId: 'B', prereqId: 'A' }], true)
    expect(flags.hasError).toBe(true)
    expect(flags.allPrereqsApproved).toBe(false)
    expect(flags.allPrereqsApprovedOrLlevando).toBe(true)
    expect(flags.llevando).toBe(false)
  })
})

describe('courseRelations', () => {
  const plan: PlanData = {
    A: course('A', 1),
    B: course('B', 2, ['A', 'FANTASMA'], ['C']),
    C: course('C', 2, [], ['B']),
    D: course('D', 3, ['B']),
  }
  const userState: UserStateMap = {
    A: { aprobada: true, planeada: false, semestrePlaneado: 1 },
  }

  it('devuelve prerreqs con estado, coreqs y lo que desbloquea (directo)', () => {
    const r = courseRelations('B', plan, userState)
    expect(r.prereqs).toEqual([
      { id: 'A', nombre: 'Nombre A', aprobada: true, llevando: false },
      { id: 'FANTASMA', nombre: 'FANTASMA', aprobada: false, llevando: false },
    ])
    expect(r.coreqs).toEqual([{ id: 'C', nombre: 'Nombre C' }])
    expect(r.unlocks).toEqual([{ id: 'D', nombre: 'Nombre D' }])
  })

  it('no incluye desbloqueos transitivos', () => {
    expect(courseRelations('A', plan, userState).unlocks).toEqual([{ id: 'B', nombre: 'Nombre B' }])
  })

  it('una clave que no existe da listas vacías', () => {
    expect(courseRelations('X', plan, userState)).toEqual({ prereqs: [], coreqs: [], unlocks: [] })
  })
})

describe('groupBySemester / firstPendingSemester', () => {
  const plan: PlanData = {
    B2: course('B2', 2, [], [], 6),
    A1: course('A1', 1),
    B1: course('B1', 1, [], [], 4),
    C3: course('C3', 3),
  }

  it('ordena semestres y claves, y suma créditos por semestre', () => {
    const g = groupBySemester(plan, {})
    expect(g.map((x) => x.semestre)).toEqual([1, 2, 3])
    expect(g[0].courses.map((c) => c.id)).toEqual(['A1', 'B1'])
    expect(g[0].creditos).toBe(12) // 8 + 4
    expect(g[1].creditos).toBe(6)
  })

  it('usa semestrePlaneado cuando existe', () => {
    const g = groupBySemester(plan, { A1: { aprobada: false, planeada: true, semestrePlaneado: 3 } })
    expect(g.find((x) => x.semestre === 3)!.courses.map((c) => c.id)).toEqual(['A1', 'C3'])
    expect(g.find((x) => x.semestre === 1)!.courses.map((c) => c.id)).toEqual(['B1'])
  })

  it('el primer semestre pendiente es el primero con una materia sin aprobar', () => {
    const ok = (): UserStateMap[string] => ({ aprobada: true, planeada: false, semestrePlaneado: 1 })
    const userState: UserStateMap = { A1: ok(), B1: ok() }
    expect(firstPendingSemester(groupBySemester(plan, userState), userState)).toBe(2)
  })

  it('si todo está aprobado devuelve el último; plan vacío devuelve null', () => {
    const ok = (sem: number): UserStateMap[string] => ({ aprobada: true, planeada: false, semestrePlaneado: sem })
    const all: UserStateMap = { A1: ok(1), B1: ok(1), B2: ok(2), C3: ok(3) }
    expect(firstPendingSemester(groupBySemester(plan, all), all)).toBe(3)
    expect(firstPendingSemester([], {})).toBeNull()
  })

  it('sin nada aprobado, el primero es el semestre 1', () => {
    expect(firstPendingSemester(groupBySemester(plan, {}), {})).toBe(1)
  })
})
