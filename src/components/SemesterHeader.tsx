import { memo } from 'react'
import type { NodeProps } from '@xyflow/react'
import { NODE_WIDTH } from '../algorithms/dagreLayout'

export interface SemesterHeaderData extends Record<string, unknown> {
  semestre: number
  materias: number
  creditos: number
}

/**
 * Encabezado de una columna del grafo: "Semestre 3 · 7 materias · 41 cr.". Vive dentro del
 * lienzo de ReactFlow (como nodo) para moverse y hacer zoom junto con las tarjetas. Los
 * tamaños son grandes a propósito: con el plan completo a la vista el zoom ronda 0.4, y el
 * encabezado debe seguir leyéndose aunque las tarjetas no.
 */
function SemesterHeader({ data }: NodeProps) {
  const { semestre, materias, creditos } = data as SemesterHeaderData
  return (
    <div className="select-none pb-3 border-b-2 border-primary" style={{ width: NODE_WIDTH }}>
      <div className="font-serif font-medium text-[34px] leading-none text-ink">Semestre {semestre}</div>
      <div className="mt-2 text-[16px] text-muted whitespace-nowrap">
        {materias} {materias === 1 ? 'materia' : 'materias'} · {creditos} cr.
      </div>
    </div>
  )
}

export default memo(SemesterHeader)
