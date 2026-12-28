import { describe, expect, it } from 'vitest'
import { approveLlevandoMessage, computeCreditProgress } from './creditProgress'
import type { PlanData } from '../types/curriculum'
import type { UserStateMap } from '../types/store'

function course(id: string, creditos: number) {
  return { id, nombre: id, creditos, semestre: 1, prerreqs: [], danglingPrerreqs: [], coreqGroup: [] }
}

const plan: PlanData = {
  A: course('A', 8),
  B: course('B', 6),
  C: course('C', 6),
}

function state(overrides: Record<string, Partial<UserStateMap[string]>>): UserStateMap {
  const base: UserStateMap = {}
  for (const id of Object.keys(plan)) base[id] = { aprobada: false, planeada: false, semestrePlaneado: 1 }
  for (const [id, o] of Object.entries(overrides)) base[id] = { ...base[id], ...o }
  return base
}

describe('computeCreditProgress', () => {
  it('suma los créditos aprobados contra el total y redondea el porcentaje', () => {
    // 8 / 20 = 40%
    expect(computeCreditProgress(plan, state({ A: { aprobada: true } }))).toEqual({
      total: 20,
      approved: 8,
      pct: 40,
      llevando: 0,
      materiasLlevando: 0,
    })
    // 6 / 20 = 30%; 14 / 20 = 70%
    expect(computeCreditProgress(plan, state({ B: { aprobada: true } })).pct).toBe(30)
    expect(computeCreditProgress(plan, state({ A: { aprobada: true }, B: { aprobada: true } })).pct).toBe(70)
  })

  it('redondea al entero más cercano', () => {
    // 6 / 20 = 30% exacto; con un plan de 3 materias de 1 crédito, 1 / 3 = 33.3% → 33
    const chico: PlanData = { X: course('X', 1), Y: course('Y', 1), Z: course('Z', 1) }
    const st: UserStateMap = { X: { aprobada: true, planeada: false, semestrePlaneado: 1 } }
    expect(computeCreditProgress(chico, st).pct).toBe(33)
  })

  it('los créditos Llevando se cuentan aparte y no suman al porcentaje', () => {
    const p = computeCreditProgress(plan, state({ A: { aprobada: true }, B: { llevando: true }, C: { llevando: true } }))
    expect(p.approved).toBe(8)
    expect(p.pct).toBe(40)
    expect(p.llevando).toBe(12)
    expect(p.materiasLlevando).toBe(2)
  })

  it('un plan sin créditos da 0% y no divide entre cero', () => {
    expect(computeCreditProgress({}, {})).toEqual({ total: 0, approved: 0, pct: 0, llevando: 0, materiasLlevando: 0 })
  })

  it('una materia sin estado guardado cuenta como pendiente', () => {
    expect(computeCreditProgress(plan, {}).approved).toBe(0)
  })
})

describe('approveLlevandoMessage', () => {
  it('usa singular para una materia y plural con el número para varias', () => {
    expect(approveLlevandoMessage(1)).toContain('la materia que estás llevando')
    expect(approveLlevandoMessage(3)).toContain('las 3 materias que estás llevando')
  })
})
