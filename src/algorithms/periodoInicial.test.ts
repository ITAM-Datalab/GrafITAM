import { describe, it, expect } from 'vitest'
import { resolvePeriodoInicial } from './periodoInicial'

const OTONO = 'otono_2026_licenciatura'
const PRIMAVERA = 'primavera_2027_licenciatura'
const slugs = [OTONO, PRIMAVERA]

describe('resolvePeriodoInicial', () => {
  it('usa el default para un usuario nuevo', () => {
    expect(resolvePeriodoInicial(null, undefined, slugs)).toBe(PRIMAVERA)
  })

  it('pasa al default a quien guardó un periodo antes de que existiera este campo', () => {
    expect(resolvePeriodoInicial(OTONO, undefined, slugs)).toBe(PRIMAVERA)
  })

  it('pasa al default cuando se publicó un periodo nuevo desde la última visita', () => {
    expect(resolvePeriodoInicial(OTONO, OTONO, slugs)).toBe(PRIMAVERA)
  })

  it('respeta el periodo elegido si el default no ha cambiado', () => {
    expect(resolvePeriodoInicial(OTONO, PRIMAVERA, slugs)).toBe(OTONO)
  })

  it('cae al default si el periodo guardado ya no existe', () => {
    expect(resolvePeriodoInicial('verano_2025', PRIMAVERA, slugs)).toBe(PRIMAVERA)
  })

  it('devuelve null si no hay periodos', () => {
    expect(resolvePeriodoInicial(OTONO, OTONO, [])).toBeNull()
  })
})
