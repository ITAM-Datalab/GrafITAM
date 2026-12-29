import { describe, expect, it, vi } from 'vitest'
import { autoAssignSchedule, clashingCourses, completeSchedule } from './scheduleAssign'
import { prefsToScoring } from './schedulePrefs'
import type { ScheduleData, ScheduleGroup, SelectedGroups } from '../types/schedule'

function group(courseId: string, crn: string, dias: string, horario: string): ScheduleGroup {
  return { courseId, crn, grupo: crn, nombre: courseId, profesor: '', horario, dias, salon: '', campus: '' }
}

describe('autoAssignSchedule', () => {
  it('asigna un grupo a cada materia cuando todas caben sin traslape', () => {
    const data: ScheduleData = {
      'MAT-14101': [group('MAT-14101', '1', 'LU MI VI', '09:00-10:30')],
      'COM-11302': [group('COM-11302', '2', 'MA JU', '09:00-10:30')],
    }
    const result = autoAssignSchedule(data)
    expect(result).toEqual({ 'MAT-14101': '1', 'COM-11302': '2' })
  })

  it('deja fuera la materia que no tiene ningún grupo sin traslape', () => {
    const data: ScheduleData = {
      'MAT-14101': [group('MAT-14101', '1', 'LU MI VI', '09:00-10:30')],
      'COM-11302': [group('COM-11302', '2', 'LU', '09:30-10:30')], // se traslapa con MAT-14101 en LU
    }
    const result = autoAssignSchedule(data)
    expect(Object.keys(result)).toHaveLength(1)
    expect(result['MAT-14101']).toBe('1')
  })

  it('elige un grupo alternativo sin traslape si existe', () => {
    const data: ScheduleData = {
      'MAT-14101': [group('MAT-14101', '1', 'LU MI VI', '09:00-10:30')],
      'COM-11302': [
        group('COM-11302', '2', 'LU', '09:30-10:30'), // choca
        group('COM-11302', '3', 'MA JU', '09:00-10:30'), // no choca
      ],
    }
    const result = autoAssignSchedule(data)
    expect(result).toEqual({ 'MAT-14101': '1', 'COM-11302': '3' })
  })

  it('respeta los grupos fijos y solo busca para las materias restantes', () => {
    const data: ScheduleData = {
      'MAT-14101': [
        group('MAT-14101', '1', 'LU MI', '09:00-10:30'),
        group('MAT-14101', '2', 'MA JU', '09:00-10:30'),
      ],
      'COM-11302': [
        group('COM-11302', '3', 'MA JU', '09:00-10:30'), // choca con el fijo (2)
        group('COM-11302', '4', 'MA JU', '11:00-12:30'),
      ],
    }
    // Sin `fixed` el backtracking elegiría MAT=1 / COM=3; con MAT=2 fijo debe conservarlo.
    const result = autoAssignSchedule(data, { 'MAT-14101': '2' })
    expect(result).toEqual({ 'MAT-14101': '2', 'COM-11302': '4' })
  })

  it('conserva un grupo fijo aunque deje fuera otra materia', () => {
    const data: ScheduleData = {
      'MAT-14101': [group('MAT-14101', '1', 'LU', '09:00-10:30')],
      'COM-11302': [group('COM-11302', '2', 'LU', '09:00-10:30')],
    }
    const result = autoAssignSchedule(data, { 'COM-11302': '2' })
    expect(result).toEqual({ 'COM-11302': '2' })
  })

  it('ignora un CRN fijo que ya no existe en los datos', () => {
    const data: ScheduleData = {
      'MAT-14101': [group('MAT-14101', '1', 'LU', '09:00-10:30')],
    }
    const result = autoAssignSchedule(data, { 'MAT-14101': '999' })
    expect(result).toEqual({ 'MAT-14101': '1' })
  })

  it('trata teoría + laboratorio del mismo CRN como unidad (el laboratorio también debe caber)', () => {
    const data: ScheduleData = {
      'FIS-14101': [
        group('FIS-14101', '1', 'LU MI', '09:00-10:30'), // teoría
        group('FIS-14101', '1', 'VI', '12:00-14:00'), // laboratorio del mismo CRN
        group('FIS-14101', '2', 'LU MI', '11:00-12:30'),
      ],
      'MAT-14101': [group('MAT-14101', '3', 'VI', '12:00-13:30')], // choca solo con el lab del CRN 1
    }
    const result = autoAssignSchedule(data)
    expect(result).toEqual({ 'FIS-14101': '2', 'MAT-14101': '3' })
  })

  describe('con preferencias', () => {
    const none = { daysWeight: 0, gapsWeight: 0, rangeWeight: 0, rangeStart: 7 * 60, rangeEnd: 22 * 60 }

    it('"menos días" junta las materias en los mismos días', () => {
      const data: ScheduleData = {
        'MAT-14101': [group('MAT-14101', '1', 'MA JU', '09:00-10:30')],
        'COM-11302': [
          group('COM-11302', '2', 'LU MI', '09:00-10:30'), // sin preferencias se elige este (es el primero)
          group('COM-11302', '3', 'MA JU', '11:00-12:30'),
        ],
      }
      expect(autoAssignSchedule(data)).toEqual({ 'MAT-14101': '1', 'COM-11302': '2' })
      expect(autoAssignSchedule(data, {}, { ...none, daysWeight: 1 })).toEqual({ 'MAT-14101': '1', 'COM-11302': '3' })
    })

    it('"evitar horas muertas" pega las clases del mismo día', () => {
      const data: ScheduleData = {
        'MAT-14101': [group('MAT-14101', '1', 'LU', '09:00-10:30')],
        'COM-11302': [
          group('COM-11302', '2', 'LU', '15:00-16:30'), // deja 4.5 h libres
          group('COM-11302', '3', 'LU', '10:30-12:00'), // pegada
        ],
      }
      expect(autoAssignSchedule(data, {}, { ...none, gapsWeight: 1 })).toEqual({ 'MAT-14101': '1', 'COM-11302': '3' })
    })

    it('"rango de horario" evita clases fuera del rango', () => {
      const data: ScheduleData = {
        'MAT-14101': [
          group('MAT-14101', '1', 'LU MI', '07:00-08:30'),
          group('MAT-14101', '2', 'LU MI', '10:00-11:30'),
        ],
      }
      const scoring = { ...none, rangeWeight: 1, rangeStart: 9 * 60, rangeEnd: 14 * 60 }
      expect(autoAssignSchedule(data, {}, scoring)).toEqual({ 'MAT-14101': '2' })
    })

    it('nunca deja fuera una materia por mejorar las preferencias', () => {
      const data: ScheduleData = {
        'MAT-14101': [group('MAT-14101', '1', 'LU', '07:00-08:30')],
        'COM-11302': [group('COM-11302', '2', 'VI', '18:00-19:30')],
      }
      const scoring = { daysWeight: 2, gapsWeight: 2, rangeWeight: 2, rangeStart: 9 * 60, rangeEnd: 14 * 60 }
      expect(autoAssignSchedule(data, {}, scoring)).toEqual({ 'MAT-14101': '1', 'COM-11302': '2' })
    })

    it('respeta los grupos fijos también al optimizar', () => {
      const data: ScheduleData = {
        'MAT-14101': [
          group('MAT-14101', '1', 'LU MI', '09:00-10:30'),
          group('MAT-14101', '2', 'MA JU', '09:00-10:30'),
        ],
        'COM-11302': [group('COM-11302', '3', 'MA JU', '11:00-12:30')],
      }
      expect(autoAssignSchedule(data, { 'MAT-14101': '1' }, { ...none, daysWeight: 1 })).toEqual({
        'MAT-14101': '1',
        'COM-11302': '3',
      })
    })
  })

  it('si la búsqueda con preferencias se corta por tiempo, no deja fuera una materia que cabe', () => {
    const relleno = (id: string, dia: string) =>
      Array.from({ length: 14 }, (_, i) => group(id, `${id}-${i}`, dia, `${String(7 + i).padStart(2, '0')}:00-${String(8 + i).padStart(2, '0')}:00`))
    const data: ScheduleData = {
      A: [group('A', 'a1', 'LU', '09:00-10:00'), group('A', 'a2', 'VI', '18:00-19:00')],
      F1: relleno('F1', 'MA'),
      F2: relleno('F2', 'MI'),
      F3: relleno('F3', 'JU'),
      B: [group('B', 'b1', 'LU', '09:00-10:00')], // solo cabe si A usa a2
    }
    let now = 0
    const reloj = vi.spyOn(Date, 'now').mockImplementation(() => (now += 1000))
    try {
      const scoring = { daysWeight: 1, gapsWeight: 1, rangeWeight: 0, rangeStart: 0, rangeEnd: 1440 }
      expect(Object.keys(autoAssignSchedule(data, {}, scoring)).sort()).toEqual(['A', 'B', 'F1', 'F2', 'F3'])
    } finally {
      reloj.mockRestore()
    }
  })

  describe('jerarquía de las barras de importancia', () => {
    // Preferencias como las arma la UI (barras de 10 a 100).
    const prefs = (days: number, gaps: number, range: number | null) =>
      prefsToScoring({
        fewerDays: { enabled: days > 0, importance: days },
        noGaps: { enabled: gaps > 0, importance: gaps },
        timeRange: { enabled: range !== null, importance: range ?? 50, start: 9 * 60, end: 14 * 60 },
      })

    // Menos días vs. horas muertas: Y1 junta todo en lunes pero deja 3 h libres; Y2 usa otro día sin huecos.
    const daysVsGaps: ScheduleData = {
      'MAT-14101': [group('MAT-14101', '1', 'LU', '09:00-10:00')],
      'COM-11302': [
        group('COM-11302', 'Y1', 'LU', '13:00-14:00'),
        group('COM-11302', 'Y2', 'MA', '09:00-10:00'),
      ],
    }

    it('"menos días" alto y "horas muertas" bajo → junta en un día aunque deje hueco', () => {
      expect(autoAssignSchedule(daysVsGaps, {}, prefs(100, 10, null))['COM-11302']).toBe('Y1')
    })

    it('"horas muertas" alto y "menos días" bajo → prefiere otro día sin hueco', () => {
      expect(autoAssignSchedule(daysVsGaps, {}, prefs(10, 100, null))['COM-11302']).toBe('Y2')
    })

    // Rango vs. menos días: Y1 es el mismo lunes pero a las 15:00 (fuera de 9-14); Y2 es otro día dentro del rango.
    const rangeVsDays: ScheduleData = {
      'MAT-14101': [group('MAT-14101', '1', 'LU', '09:00-10:00')],
      'COM-11302': [
        group('COM-11302', 'Y1', 'LU', '15:00-16:00'),
        group('COM-11302', 'Y2', 'MA', '10:00-11:00'),
      ],
    }

    it('"rango" alto y "menos días" bajo → respeta el rango', () => {
      expect(autoAssignSchedule(rangeVsDays, {}, prefs(10, 0, 100))['COM-11302']).toBe('Y2')
    })

    it('"menos días" alto y "rango" bajo → junta en un día aunque se salga del rango', () => {
      expect(autoAssignSchedule(rangeVsDays, {}, prefs(100, 0, 10))['COM-11302']).toBe('Y1')
    })

    it('una preferencia apagada no cuenta aunque su barra esté al máximo', () => {
      const scoring = prefsToScoring({
        fewerDays: { enabled: false, importance: 100 },
        noGaps: { enabled: true, importance: 10 },
        timeRange: { enabled: false, importance: 100, start: 9 * 60, end: 14 * 60 },
      })
      expect(scoring.daysWeight).toBe(0)
      expect(scoring.rangeWeight).toBe(0)
      expect(autoAssignSchedule(daysVsGaps, {}, scoring)['COM-11302']).toBe('Y2')
    })
  })

  it('nunca asigna más de un grupo por materia', () => {
    const data: ScheduleData = {
      'MAT-14101': [
        group('MAT-14101', '1', 'LU', '09:00-10:30'),
        group('MAT-14101', '2', 'MA', '09:00-10:30'),
      ],
    }
    const result = autoAssignSchedule(data)
    expect(Object.keys(result)).toHaveLength(1)
  })

  it('trata las filas de un mismo CRN (teoría+lab) como una sola unidad atómica', () => {
    const data: ScheduleData = {
      'SDI-13760': [
        group('SDI-13760', '2753', 'LU MI', '10:00-12:00'), // teoría
        group('SDI-13760', '2753', 'JU', '07:00-09:00'), // laboratorio, mismo CRN
      ],
      'OTRA-1': [group('OTRA-1', '9', 'JU', '08:00-09:00')], // choca con la fila de lab del CRN 2753
    }
    const result = autoAssignSchedule(data)
    // Con la fila de lab bloqueada, el backtracking no debe "colar" el CRN 2753
    // asignando solo su fila de teoría e ignorando el traslape de la fila de lab.
    expect(Object.keys(result)).toHaveLength(1)
  })

  it('asigna un CRN con varias filas cuando ninguna choca', () => {
    const data: ScheduleData = {
      'SDI-13760': [
        group('SDI-13760', '2753', 'LU MI', '10:00-12:00'),
        group('SDI-13760', '2753', 'JU', '07:00-09:00'),
      ],
      'OTRA-1': [group('OTRA-1', '9', 'VI', '08:00-09:00')],
    }
    const result = autoAssignSchedule(data)
    expect(result).toEqual({ 'SDI-13760': '2753', 'OTRA-1': '9' })
  })
})

describe('completeSchedule', () => {
  // Caso real (Primavera 2027, DFI-E): Auto-completar dejaba encimadas ECO-11011-001 y EST-11101-005.
  const g = (courseId: string, grupo: string, dias: string, horario: string): ScheduleGroup => ({
    courseId, crn: `${courseId}/${grupo}`, grupo, dias, horario, nombre: courseId, profesor: '', salon: '', campus: '',
  })
  const data: ScheduleData = {
    'EST-11101': [g('EST-11101', '003', 'MA JU', '12:00-14:00'), g('EST-11101', '005', 'LU MI', '12:00-14:00')],
    'ECO-11011': [
      g('ECO-11011', '001', 'LU MI', '11:30-13:00'),
      g('ECO-11011', '002', 'LU MI', '16:00-17:30'),
      g('ECO-11011', '003', 'LU MI', '08:30-10:00'),
    ],
    'ADM-14413': [g('ADM-14413', '003', 'MA JU', '10:00-11:30'), g('ADM-14413', '004', 'MA JU', '11:30-13:00')],
    'EGN-17122': [g('EGN-17122', '001', 'LU MI VI', '07:00-08:00'), g('EGN-17122', '004', 'LU MI VI', '09:00-10:00')],
  }
  const pick = (map: Record<string, string>) =>
    Object.fromEntries(Object.entries(map).map(([id, grupo]) => [id, `${id}/${grupo}`]))
  const chocado = pick({ 'EST-11101': '005', 'ECO-11011': '001', 'ADM-14413': '004', 'EGN-17122': '004' })
  const rowsOf = (sel: SelectedGroups) =>
    Object.entries(sel).flatMap(([id, crn]) => data[id].filter((row) => row.crn === crn))

  it('arregla el choque moviendo una sola materia', () => {
    expect(clashingCourses(rowsOf(chocado))).toEqual(new Set(['EST-11101', 'ECO-11011']))
    const result = completeSchedule(data, chocado, {})
    expect(clashingCourses(rowsOf(result)).size).toBe(0)
    expect(result).toEqual({ ...chocado, ...pick({ 'ECO-11011': '002' }) })
  })

  it('lo elegido a mano se queda y se mueve lo demás', () => {
    const result = completeSchedule(data, chocado, pick({ 'ECO-11011': '001' }))
    expect(result['ECO-11011']).toBe('ECO-11011/001')
    expect(result).toEqual(pick({ 'EST-11101': '003', 'ECO-11011': '001', 'ADM-14413': '003', 'EGN-17122': '004' }))
  })

  it('si chocan dos elegidas a mano, gana la más reciente', () => {
    const manual = pick({ 'ECO-11011': '001', 'EST-11101': '005' })
    expect(completeSchedule(data, chocado, manual)['EST-11101']).toBe('EST-11101/005')
    const alReves = pick({ 'EST-11101': '005', 'ECO-11011': '001' })
    expect(completeSchedule(data, chocado, alReves)['ECO-11011']).toBe('ECO-11011/001')
  })

  it('sin choques no mueve nada, aunque las preferencias tuvieran algo mejor', () => {
    const bien = pick({ 'EST-11101': '005', 'ECO-11011': '002', 'ADM-14413': '004', 'EGN-17122': '001' })
    const scoring = { daysWeight: 1, gapsWeight: 2, rangeWeight: 0, rangeStart: 0, rangeEnd: 1440 }
    expect(completeSchedule(data, bien, {}, scoring)).toEqual(bien)
  })

  it('si no hay forma de que quepa, la deja sin grupo en vez de encimarla', () => {
    const chico = { 'EST-11101': [data['EST-11101'][1]], 'ECO-11011': [data['ECO-11011'][0]] }
    const manual = pick({ 'EST-11101': '005' })
    expect(completeSchedule(chico, pick({ 'EST-11101': '005', 'ECO-11011': '001' }), manual)).toEqual(manual)
  })
})
