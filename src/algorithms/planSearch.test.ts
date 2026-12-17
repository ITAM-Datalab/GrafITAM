import { describe, it, expect } from 'vitest'
import { searchPlans } from './planSearch'
import type { PlanMeta } from '../types/curriculum'

const m = (program: string, letter: string, area?: string): PlanMeta => ({ program, letter, ...(area ? { area } : {}) }) as PlanMeta

const metas: PlanMeta[] = [
  m('ACT', 'D', 'Seguros'),
  m('ACT', 'D', 'Estadística'),
  m('ACT', 'D', 'Riesgos Financieros'),
  m('CDA', 'A'),
  m('CDA', 'B'),
  m('CDA', 'C'),
  m('ECO', 'I', 'Finanzas'),
  m('RI', 'F'),
  m('LEN', 'B'),
]
const names = { ACT: 'Actuaría', CDA: 'Ciencia de Datos', ECO: 'Economía', RI: 'Relaciones Internacionales', LEN: 'Lenguas Modernas' }
const generations = {
  'ACT-D': 'Para Alumnos que Ingresaron de Verano 2015 a Primavera 2019',
  'CDA-A': 'Para Alumnos que Ingresaron de Verano 2019 a Primavera 2021',
  'CDA-B': 'Para Alumnos que Ingresan a Partir de Primavera 2021',
  'CDA-C': 'Para Alumnos que Ingresaron a Partir de Verano 2024',
  'ECO-I': 'Para Alumnos que Ingresaron a Partir de Verano 2024',
  'RI-F': 'Para Alumnos que Ingresaron en Primavera y Otoño 2021',
  'LEN-B': 'Para Alumnos que Ingresaron en Otoño 2019',
}
const find = (q: string) => searchPlans(q, metas, names, generations).map((x) => `${x.program}-${x.letter}${x.area ? ':' + x.area : ''}`)

describe('searchPlans', () => {
  it('query vacía no devuelve nada', () => {
    expect(find('  ')).toEqual([])
  })

  it('encuentra por código con guion, con espacio y pegado', () => {
    expect(find('CDA-B')).toEqual(['CDA-B'])
    expect(find('cda-b')).toEqual(['CDA-B'])
    expect(find('cda b')).toEqual(['CDA-B'])
    expect(find('cdab')).toEqual(['CDA-B'])
  })

  it('un código de programa solo trae todas sus generaciones en orden', () => {
    expect(find('CDA')).toEqual(['CDA-A', 'CDA-B', 'CDA-C'])
  })

  it('un código con áreas trae todas las áreas', () => {
    expect(find('ACT-D')).toHaveLength(3)
    expect(find('ACT-D')[0]).toBe('ACT-D:Seguros')
  })

  it('encuentra por nombre de carrera y generación, sin acentos', () => {
    expect(find('ciencia de datos 2021')).toEqual(['CDA-A', 'CDA-B'])
    expect(find('actuaria')).toHaveLength(3)
    expect(find('otono 2019')).toEqual(['LEN-B'])
  })

  it('una letra suelta solo coincide con la letra del plan, no con cualquier texto', () => {
    expect(find('cda b')).not.toContain('CDA-A')
    expect(find('lenguas b')).toEqual(['LEN-B'])
    expect(find('lenguas a')).toEqual([])
  })

  it('una query compuesta pone primero a los que cumplen todos los grupos', () => {
    expect(find('economía y relaciones internacionales')).toEqual(['ECO-I:Finanzas', 'RI-F'])
    expect(find('cda-b y lenguas')).toEqual(['CDA-B', 'LEN-B'])
  })

  it('los que cumplen todos los grupos van antes que los parciales', () => {
    // CDA-A/B cumplen ambos grupos; CDA-C solo el primero y RI-F solo el segundo (parciales, por código).
    expect(find('ciencia datos y 2021')).toEqual(['CDA-A', 'CDA-B', 'CDA-C', 'RI-F'])
  })

  it('sin coincidencias devuelve vacío', () => {
    expect(find('zzzz')).toEqual([])
  })
})
