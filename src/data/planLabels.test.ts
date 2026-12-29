import { describe, expect, it } from 'vitest'
import { areaDisplayName, shortGeneration } from './planLabels'
import { planGenerations } from './planGenerations'

describe('shortGeneration', () => {
  it('acorta "a partir de"', () => {
    expect(shortGeneration('Para Alumnos que Ingresan a Partir de Primavera 2021')).toBe('Desde Primavera 2021')
  })

  it('acorta rangos, incluida la variante sin "de" de ECO-F', () => {
    expect(shortGeneration('Para Alumnos que Ingresaron de Verano 2019 a Primavera 2021')).toBe(
      'Verano 2019 – Primavera 2021',
    )
    expect(shortGeneration('Para Alumnos que Ingresaron a Partir Verano 2015 a Primavera 2019')).toBe(
      'Verano 2015 – Primavera 2019',
    )
  })

  it('acorta "en ..." y la variante "Para los Alumnos"', () => {
    expect(shortGeneration('Para Alumnos que Ingresaron en Primavera y Otoño 2021')).toBe('Primavera y Otoño 2021')
    expect(shortGeneration('Para los Alumnos que Ingresaron de Verano 2015 a Primavera 2019')).toBe(
      'Verano 2015 – Primavera 2019',
    )
  })

  it('acorta todas las generaciones reales', () => {
    for (const [plan, text] of Object.entries(planGenerations)) {
      expect(shortGeneration(text), plan).not.toMatch(/^Para /i)
    }
  })
})

describe('areaDisplayName', () => {
  it('pone acentos y conectores en minúscula', () => {
    expect(areaDisplayName('Politica Economica')).toBe('Política Económica')
    expect(areaDisplayName('Economia Y Derecho')).toBe('Economía y Derecho')
    expect(areaDisplayName('Ciencia De Datos')).toBe('Ciencia de Datos')
    expect(areaDisplayName('Politicas Publicas')).toBe('Políticas Públicas')
  })

  it('no toca áreas que ya se ven bien', () => {
    expect(areaDisplayName('Riesgos Financieros')).toBe('Riesgos Financieros')
  })
})
