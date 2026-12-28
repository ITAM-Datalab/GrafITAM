import type { Node } from '@xyflow/react'
import type { PlanData } from '../types/curriculum'

export const NODE_WIDTH = 188
export const NODE_HEIGHT = 112
export const COLUMN_GAP = 120
const NODE_GAP = 28

/** Altura (en coordenadas del grafo) del encabezado de cada columna, por encima de la primera tarjeta. */
export const SEMESTER_HEADER_Y = -120

/** Coordenada x de la columna de un semestre (misma fórmula que usa `computeGridLayout`). */
export function columnX(semestre: number): number {
  return (semestre - 1) * (NODE_WIDTH + COLUMN_GAP)
}

export interface SemesterSummary {
  semestre: number
  materias: number
  creditos: number
}

/**
 * Materias y créditos de cada columna del grafo, ordenado por semestre. Usa el semestre en el
 * que se dibuja cada materia (`userSemesters`, el mismo que recibe `computeGridLayout`), así
 * que el encabezado siempre cuenta lo que se ve debajo de él. Incluye optativas y slots de área.
 */
export function summarizeSemesters(planData: PlanData, userSemesters: Record<string, number>): SemesterSummary[] {
  const bySem = new Map<number, SemesterSummary>()
  for (const course of Object.values(planData)) {
    const semestre = userSemesters[course.id] ?? course.semestre
    const entry = bySem.get(semestre) ?? { semestre, materias: 0, creditos: 0 }
    entry.materias += 1
    entry.creditos += course.creditos
    bySem.set(semestre, entry)
  }
  return [...bySem.values()].sort((a, b) => a.semestre - b.semestre)
}

export function computeGridLayout(
  nodes: Node[],
  userSemesters: Record<string, number>,
): Node[] {
  const bySemestre: Record<number, Node[]> = {}
  for (const node of nodes) {
    const sem = userSemesters[node.id] ?? 1
    if (!bySemestre[sem]) bySemestre[sem] = []
    bySemestre[sem].push(node)
  }

  for (const group of Object.values(bySemestre)) {
    group.sort((a, b) => a.id.localeCompare(b.id))
  }

  return nodes.map((node) => {
    const sem = userSemesters[node.id] ?? 1
    const group = bySemestre[sem]
    const index = group.findIndex((n) => n.id === node.id)
    return {
      ...node,
      position: {
        x: columnX(sem),
        y: index * (NODE_HEIGHT + NODE_GAP),
      },
    }
  })
}
