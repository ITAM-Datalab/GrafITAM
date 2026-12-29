import { describe, expect, it } from 'vitest'
import { TEMPORADAS_FINALES } from '../data/finales'
import type { ScheduleData, ScheduleGroup } from '../types/schedule'
import { promptSemestre } from './semestre'

const primavera = TEMPORADAS_FINALES.find((t) => t.slug === 'primavera_2027_licenciatura')!
const g = (dias: string, horario: string, profesor = 'ANA', salon = 'RH101'): ScheduleGroup => ({
  courseId: 'A', crn: '1', grupo: '001', nombre: 'CALCULO', profesor, horario, dias, salon, campus: '',
})
const prompt = (rows: ScheduleGroup[], periodo = primavera, exams = {}) =>
  promptSemestre({ periodo, selected: { A: '1' }, data: { A: rows } as ScheduleData, exams, names: { A: 'Cálculo' } })

describe('promptSemestre', () => {
  it('un evento por día, con las fechas excluidas de ese día de la semana', () => {
    const p = prompt([g('LU MI', '09:00-10:30')])
    expect(p).toContain(
      '- Cálculo | cada lunes | 09:00 a 10:30 | del 2027-01-11 al 2027-05-10 | Salón RH101 | ANA | excluir: 2027-02-01, 2027-03-15, 2027-03-22',
    )
    expect(p).toContain('| cada miércoles | 09:00 a 10:30 | del 2027-01-13 al 2027-05-12 |')
    expect(p).toContain('excluir: 2027-03-24')
  })

  it('une a los profesores de una misma sesión', () => {
    const p = prompt([g('SA', '07:00-09:00'), g('SA', '07:00-09:00', 'LUIS')])
    expect(p).toContain('| cada sábado | 07:00 a 09:00 | del 2027-01-16 al 2027-05-08 | Salón RH101 | ANA / LUIS |')
    // 1 de mayo (sábado) y 27 de marzo (Semana Santa).
    expect(p).toContain('excluir: 2027-03-27, 2027-05-01')
    expect(p!.match(/cada sábado/g)).toHaveLength(1)
  })

  it('incluye el último día de baja y avisa si no hay finales publicados', () => {
    const p = prompt([g('LU', '09:00-10:30')])
    expect(p).toContain('Último día para dar de baja materias | 2027-04-28 | todo el día')
    expect(p).toContain('todavía no está publicado')
  })

  it('incluye los finales del grupo elegido cuando ya están publicados', () => {
    const p = prompt([g('LU', '09:00-10:30')], primavera, {
      A: [{ grupo: '001', fecha: '2027-05-18', hora: '10:00', salon: '104' }],
    })
    expect(p).toContain('- Final: Cálculo | 2027-05-18 | 10:00 a 13:00 | Salón 104')
    expect(p).not.toContain('todavía no está publicado')
  })

  it('no hay prompt sin calendario de clases o sin grupos elegidos', () => {
    const sinCalendario = TEMPORADAS_FINALES.find((t) => t.slug === 'otono_2026_licenciatura')!
    expect(prompt([g('LU', '09:00-10:30')], sinCalendario)).toBeNull()
    expect(prompt([])).toBeNull()
  })
})
