import { describe, expect, it } from 'vitest'
import type { Node } from '@xyflow/react'
import { columnX, computeGridLayout, summarizeSemesters } from './dagreLayout'
import type { PlanData } from '../types/curriculum'

function course(id: string, semestre: number, creditos: number): PlanData[string] {
  return { id, nombre: id, creditos, semestre, prerreqs: [], danglingPrerreqs: [], coreqGroup: [] }
}

const planData: PlanData = {
  A: course('A', 1, 8),
  B: course('B', 1, 6),
  C: course('C', 2, 9),
  OPTATIVA_1: course('OPTATIVA_1', 3, 6),
}

describe('summarizeSemesters', () => {
  it('cuenta materias y suma créditos por semestre, en orden', () => {
    const sems = { A: 1, B: 1, C: 2, OPTATIVA_1: 3 }
    expect(summarizeSemesters(planData, sems)).toEqual([
      { semestre: 1, materias: 2, creditos: 14 },
      { semestre: 2, materias: 1, creditos: 9 },
      { semestre: 3, materias: 1, creditos: 6 },
    ])
  })

  it('cuenta cada materia en la columna donde se dibuja, no en la del PDF', () => {
    const sems = { A: 1, B: 2, C: 2, OPTATIVA_1: 3 }
    expect(summarizeSemesters(planData, sems)[1]).toEqual({ semestre: 2, materias: 2, creditos: 15 })
  })

  it('el encabezado queda alineado con las tarjetas de su columna', () => {
    const nodes: Node[] = Object.keys(planData).map((id) => ({ id, position: { x: 0, y: 0 }, data: {} }))
    const laid = computeGridLayout(nodes, { A: 1, B: 1, C: 2, OPTATIVA_1: 3 })
    expect(laid.find((n) => n.id === 'C')!.position.x).toBe(columnX(2))
    expect(laid.find((n) => n.id === 'OPTATIVA_1')!.position.x).toBe(columnX(3))
  })
})
