import { describe, it, expect } from 'vitest'
import { fold, searchMaterias } from './materiaSearch'
import type { ScheduleData, ScheduleGroup } from '../types/schedule'

const g = (courseId: string, nombre: string, profesor: string, crn = '001'): ScheduleGroup => ({
  courseId, crn, grupo: crn, nombre, profesor, horario: '08:00-09:00', dias: 'LU', salon: '', campus: '',
})

const data: ScheduleData = {
  'EST-24124': [g('EST-24124', 'ESTADISTICA I', 'JOSE DAVID SANTOS SALAZAR'), g('EST-24124', 'ESTADISTICA I', 'ANA LOPEZ', '002')],
  'ACT-15353': [g('ACT-15353', 'SEGUROS', 'JOSE DAVID SANTOS SALAZAR')],
  'MAT-14100': [g('MAT-14100', 'CALCULO I', 'JOSE DEL NIÑO JESUS CAMPERO PARDO')],
  'ADM-11007': [g('ADM-11007', 'FINANZAS', 'MARIA CRUZ MERINO SANZ'), g('ADM-11007', 'FINANZAS', 'DAVID PEREZ SALAZAR', '002')],
  'SDI-13760': [g('SDI-13760', 'SANTOS DE LA ESTADISTICA', '')],
}
const search = (q: string, tracked: string[] = [], max = 30) => searchMaterias(q, data, tracked, max)
const ids = (q: string, tracked: string[] = [], max = 30) => search(q, tracked, max).map((r) => r.courseId)

describe('fold', () => {
  it('quita acentos y la eñe, y pasa a mayúsculas', () => {
    expect(fold('Niño Árbol')).toBe('NINO ARBOL')
  })
})

describe('searchMaterias', () => {
  it('query vacía no devuelve nada', () => {
    expect(search('   ')).toEqual([])
  })

  it('encuentra por clave y por nombre de materia, sin línea de profesor', () => {
    expect(search('est-24124')).toEqual([{ courseId: 'EST-24124', nombre: 'ESTADISTICA I', profesores: [] }])
    expect(ids('calculo')).toEqual(['MAT-14100'])
  })

  it('encuentra por profesor y devuelve todas sus materias', () => {
    const r = search('santos')
    expect(r.map((x) => x.courseId)).toEqual(['EST-24124', 'ACT-15353', 'SDI-13760'])
    expect(r[0].profesores).toEqual(['JOSE DAVID SANTOS SALAZAR'])
  })

  it('una materia que coincide por nombre y no por profesor no lleva profesores', () => {
    expect(search('santos').find((x) => x.courseId === 'SDI-13760')?.profesores).toEqual([])
  })

  it('ignora acentos, eñes y mayúsculas', () => {
    expect(ids('nino')).toEqual(['MAT-14100'])
    expect(ids('NIÑO')).toEqual(['MAT-14100'])
  })

  it('varias palabras deben estar en el mismo nombre de profesor', () => {
    expect(ids('david santos')).toEqual(['EST-24124', 'ACT-15353'])
    expect(ids('maria perez')).toEqual([])
  })

  it('una materia con varios profesores coincidentes sale una vez, con ambos', () => {
    const r = search('salazar')
    expect(r.filter((x) => x.courseId === 'ADM-11007')).toHaveLength(1)
    expect(r.find((x) => x.courseId === 'ADM-11007')?.profesores).toEqual(['DAVID PEREZ SALAZAR'])
    expect(r.find((x) => x.courseId === 'EST-24124')?.profesores).toEqual(['JOSE DAVID SANTOS SALAZAR'])
  })

  it('no repite un profesor que da varios grupos de la misma materia', () => {
    const dup: ScheduleData = { A: [g('A', 'X', 'LUIS PEREZ', '001'), g('A', 'X', 'LUIS PEREZ', '002')] }
    expect(searchMaterias('luis', dup, [], 30)[0].profesores).toEqual(['LUIS PEREZ'])
  })

  it('excluye materias ya agregadas', () => {
    expect(ids('santos', ['EST-24124'])).toEqual(['ACT-15353', 'SDI-13760'])
  })

  it('respeta el tope de resultados', () => {
    expect(ids('santos', [], 2)).toHaveLength(2)
  })

  it('las filas sin profesor no rompen la búsqueda por profesor', () => {
    expect(() => search('zzz')).not.toThrow()
    expect(search('zzz')).toEqual([])
  })
})
