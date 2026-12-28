import { describe, it, expect } from 'vitest'
import { horarioPeriodos, periodoConGruposDe } from './horariosLoader'

describe('periodoConGruposDe', () => {
  const [primero, ...resto] = horarioPeriodos
  const ultimo = horarioPeriodos[horarioPeriodos.length - 1]

  it('devuelve null si ninguna materia tiene grupos en otro periodo', () => {
    expect(periodoConGruposDe(['ZZZ-00000'], ultimo.slug)).toBeNull()
    expect(periodoConGruposDe([], ultimo.slug)).toBeNull()
  })

  it('nunca devuelve el periodo excluido', () => {
    for (const p of horarioPeriodos) {
      expect(periodoConGruposDe(['SDI-13760', 'COM-11114'], p.slug)?.slug).not.toBe(p.slug)
    }
  })

  it('devuelve el otro periodo cuando ahí sí hay grupos', () => {
    expect(resto.length).toBeGreaterThan(0)
    const found = periodoConGruposDe(['SDI-13760', 'COM-11114'], ultimo.slug)
    expect(found?.slug).toBe(primero.slug)
  })
})
