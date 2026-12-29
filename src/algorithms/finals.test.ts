import { describe, expect, it } from 'vitest'
import { TEMPORADAS_FINALES } from '../data/finales'
import {
  ahoraEnMexico,
  diasPara,
  promptCalendario,
  proximoFinal,
  temporadaVigente,
  yaPaso,
} from './finals'

const ex = (fecha: string, hora: string, courseId = 'A', salon = '101') => ({
  courseId, grupo: '001', fecha, hora, salon, choque: false,
})

describe('temporadaVigente', () => {
  const slug = (ahora: string) => temporadaVigente(TEMPORADAS_FINALES, ahora)?.slug ?? null

  it('va del primer día de finales a 2 días después del último', () => {
    expect(slug('2026-12-06T23:59')).toBeNull()
    expect(slug('2026-12-07T00:00')).toBe('otono_2026_licenciatura')
    expect(slug('2026-12-21T23:59')).toBe('otono_2026_licenciatura')
    expect(slug('2026-12-22T00:00')).toBeNull()
  })

  it('el margen cruza fin de mes', () => {
    expect(slug('2026-06-01T12:00')).toBe('primavera_2026_licenciatura')
    expect(slug('2026-06-02T12:00')).toBeNull()
  })
})

describe('ahoraEnMexico', () => {
  it('convierte a hora de Ciudad de México', () => {
    expect(ahoraEnMexico(new Date('2026-12-22T05:30:00Z'))).toBe('2026-12-21T23:30')
    expect(ahoraEnMexico(new Date('2026-12-07T06:00:00Z'))).toBe('2026-12-07T00:00')
  })
})

describe('próximo final', () => {
  const lista = [ex('2026-12-09', '07:00'), ex('2026-12-11', '16:00', 'B')]

  it('un examen pasa 3 h después de empezar', () => {
    expect(yaPaso(lista[0], '2026-12-09T09:59')).toBe(false)
    expect(yaPaso(lista[0], '2026-12-09T10:00')).toBe(true)
    expect(proximoFinal(lista, '2026-12-09T10:00')?.courseId).toBe('B')
    expect(proximoFinal(lista, '2026-12-11T19:00')).toBeNull()
  })

  it('cuenta días de calendario, no bloques de 24 h', () => {
    expect(diasPara('2026-12-09', '2026-12-08T23:00')).toBe(1)
    expect(diasPara('2026-12-09', '2026-12-09T06:00')).toBe(0)
  })
})

describe('promptCalendario', () => {
  it('lista cada examen con fecha, horas y salón', () => {
    const p = promptCalendario([ex('2026-12-09', '07:00', 'A', ''), ex('2026-12-11', '22:00', 'B')], {
      A: 'Cálculo',
    })
    expect(p).toContain('America/Mexico_City')
    expect(p).toContain('Final: Cálculo | 2026-12-09 | 07:00 a 10:00 | Salón por confirmar')
    expect(p).toContain('Final: B | 2026-12-11 | 22:00 a 23:59 | Salón 101')
  })
})
