import { describe, it, expect } from 'vitest'
import { buildImageModel } from './scheduleImage'
import type { ScheduleGroup } from '../types/schedule'

const row = (courseId: string, horario: string, dias: string, extra: Partial<ScheduleGroup> = {}): ScheduleGroup => ({
  courseId,
  crn: `${courseId}-1`,
  grupo: '001',
  nombre: courseId,
  profesor: 'X',
  horario,
  dias,
  salon: 'RH1',
  campus: 'RIO HONDO',
  ...extra,
})

describe('buildImageModel', () => {
  it('termina en la hora en punto siguiente a la última clase', () => {
    expect(buildImageModel([row('A', '15:30-17:00', 'LU')]).endHour).toBe(18)
    expect(buildImageModel([row('A', '18:00-19:30', 'LU')]).endHour).toBe(20)
  })

  it('empieza en la hora de la primera clase', () => {
    expect(buildImageModel([row('A', '08:30-10:00', 'LU'), row('B', '15:00-16:00', 'MA')]).startHour).toBe(8)
  })

  it('muestra lunes a viernes, y sábado solo si hay clase', () => {
    expect(buildImageModel([row('A', '07:00-08:30', 'LU')]).dias).toEqual(['LU', 'MA', 'MI', 'JU', 'VI'])
    expect(buildImageModel([row('A', '07:00-08:30', 'SA')]).dias).toContain('SA')
  })

  it('un bloque por sesión y día, sin repetir por varios profesores', () => {
    const { blocks } = buildImageModel([
      row('A', '07:00-08:30', 'LU MI'),
      row('A', '07:00-08:30', 'LU MI', { profesor: 'Y' }),
    ])
    expect(blocks.map((b) => b.dia)).toEqual(['LU', 'MI'])
  })

  it('las materias encimadas se reparten el ancho', () => {
    const { blocks } = buildImageModel([row('A', '07:00-08:30', 'LU'), row('B', '08:00-09:00', 'LU')])
    expect(blocks.map((b) => [b.left, b.width])).toEqual([
      [0, 0.5],
      [0.5, 0.5],
    ])
  })

  it('sin clases no hay imagen que armar', () => {
    expect(buildImageModel([]).blocks).toEqual([])
  })
})
