import { describe, expect, it } from 'vitest'
import { SINGLE_PROGRAMS, planKind } from './planKinds'
import { programNames } from './programNames'
import { programIndex } from './loader'

describe('planKind', () => {
  it('todas las licenciaturas individuales existen en los datos', () => {
    for (const program of SINGLE_PROGRAMS) {
      expect(programNames[program], program).toBeDefined()
      expect(programIndex[program], program).toBeDefined()
    }
  })

  it('separa carreras individuales que llevan "y" en el nombre de los planes conjuntos', () => {
    expect(planKind('CEF')).toBe('individual') // Contaduría Pública y Estrategia Financiera
    expect(planKind('ISI')).toBe('individual') // Ingeniería Industrial y en Sistemas Inteligentes
    expect(planKind('ICC')).toBe('individual') // Ingeniería y Ciencias de la Computación
    expect(planKind('EPL')).toBe('conjunto') // Economía y Ciencia Política
    expect(planKind('EDF')).toBe('conjunto') // Economía y Dirección Financiera
    expect(planKind('CDI')).toBe('conjunto') // Ingeniería en Inteligencia Artificial y Ciencia de Datos
  })

  it('cada programa de los datos cae en exactamente un grupo', () => {
    const programs = Object.keys(programIndex)
    const individuales = programs.filter((p) => planKind(p) === 'individual')
    expect(individuales).toHaveLength(SINGLE_PROGRAMS.size)
    expect(programs.length - individuales.length).toBeGreaterThan(0)
  })
})
