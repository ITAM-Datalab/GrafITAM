import { describe, expect, it } from 'vitest'
import type { Node } from '@xyflow/react'
import { columnX, computeGridLayout } from './dagreLayout'

describe('columnX', () => {
  it('el encabezado de cada semestre queda alineado con sus tarjetas', () => {
    const nodes: Node[] = ['A', 'B', 'C'].map((id) => ({ id, position: { x: 0, y: 0 }, data: {} }))
    const laid = computeGridLayout(nodes, { A: 1, B: 2, C: 3 })
    expect(laid.map((n) => n.position.x)).toEqual([columnX(1), columnX(2), columnX(3)])
  })
})
