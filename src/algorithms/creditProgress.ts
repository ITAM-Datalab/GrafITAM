import type { PlanData } from '../types/curriculum'
import type { UserStateMap } from '../types/store'

export interface CreditProgress {
  /** Créditos totales del plan. */
  total: number
  /** Créditos de materias Aprobadas. */
  approved: number
  /** `approved / total` en porcentaje entero (0 si el plan no tiene créditos). */
  pct: number
  /** Créditos de materias Llevando: se muestran aparte, no suman al porcentaje. */
  llevando: number
  materiasLlevando: number
}

/** Progreso de créditos del plan activo (encabezado de escritorio y de móvil). */
export function computeCreditProgress(planData: PlanData, userState: UserStateMap): CreditProgress {
  let total = 0
  let approved = 0
  let llevando = 0
  let materiasLlevando = 0

  for (const [id, course] of Object.entries(planData)) {
    total += course.creditos
    if (userState[id]?.aprobada) approved += course.creditos
    if (userState[id]?.llevando) {
      llevando += course.creditos
      materiasLlevando++
    }
  }

  const pct = total > 0 ? Math.round((approved / total) * 100) : 0
  return { total, approved, pct, llevando, materiasLlevando }
}

/** Texto del `confirm` de "Aprobar las que llevo" (acción difícil de deshacer). */
export function approveLlevandoMessage(n: number): string {
  return n === 1
    ? 'Se marcará como Aprobada la materia que estás llevando. Si no la pasaste, cancela y cámbiala primero.'
    : `Se marcarán como Aprobadas las ${n} materias que estás llevando. Si no pasaste alguna, cancela y cámbiala primero.`
}
