import { describe, expect, it } from 'vitest'
import { isProvisionalCrn, reconcileSchedules, reconcileSelectedGroups, resolvePeriodo } from './provisionalCrn'
import { autoAssignSchedule } from './scheduleAssign'
import type { ScheduleData, ScheduleGroup } from '../types/schedule'

const group = (courseId: string, crn: string, grupo: string, horario = '09:00-10:30', dias = 'LU MI'): ScheduleGroup => ({
  courseId, crn, grupo, horario, dias, nombre: courseId, profesor: '', salon: '', campus: '',
})

const oficial: ScheduleData = {
  'MAT-14100': [group('MAT-14100', '2341', '001'), group('MAT-14100', '2342', '002')],
  'COM-11101': [group('COM-11101', '3001', '001')],
}

describe('reconcileSelectedGroups', () => {
  it('cambia el identificador provisional por el CRN real del mismo grupo', () => {
    expect(reconcileSelectedGroups({ 'MAT-14100': 'SIN-CRN-002' }, oficial)).toEqual({ 'MAT-14100': '2342' })
  })

  it('empareja aunque una fuente no rellene con ceros', () => {
    expect(reconcileSelectedGroups({ 'MAT-14100': 'SIN-CRN-02' }, oficial)).toEqual({ 'MAT-14100': '2342' })
  })

  it('si el grupo ya no existe, la materia queda sin grupo', () => {
    expect(reconcileSelectedGroups({ 'MAT-14100': 'SIN-CRN-009', 'COM-11101': '3001' }, oficial)).toEqual({
      'COM-11101': '3001',
    })
  })

  it('no toca CRN reales ni selecciones provisionales que siguen vigentes', () => {
    const provisional = { 'MAT-14100': [group('MAT-14100', 'SIN-CRN-001', '001')] }
    const selected = { 'MAT-14100': 'SIN-CRN-001', 'ECO-11101': '9999' }
    expect(reconcileSelectedGroups(selected, provisional)).toBe(selected)
  })

  it('sin datos del periodo no borra lo guardado', () => {
    const schedules = [{ id: 'a', name: 'Opción A', selectedGroups: { 'MAT-14100': 'SIN-CRN-001' } }]
    expect(reconcileSchedules(schedules, {})).toBe(schedules)
  })
})

describe('auto-completar sin CRN', () => {
  it('teoría y laboratorio comparten identificador y se tratan como un solo grupo', () => {
    const data: ScheduleData = {
      'COM-11101': [
        group('COM-11101', 'SIN-CRN-001', '001', '09:00-10:30', 'LU MI'),
        group('COM-11101', 'SIN-CRN-001', '001', '11:00-12:00', 'VI'),
        group('COM-11101', 'SIN-CRN-002', '002', '13:00-14:30', 'LU MI'),
      ],
      // Choca con el laboratorio del grupo 001, no con su teoría.
      'MAT-14100': [group('MAT-14100', 'SIN-CRN-001', '001', '11:00-12:30', 'VI')],
    }
    const result = autoAssignSchedule(data)
    expect(result).toEqual({ 'COM-11101': 'SIN-CRN-002', 'MAT-14100': 'SIN-CRN-001' })
    expect(Object.values(result).every(isProvisionalCrn)).toBe(true)
  })
})

describe('resolvePeriodo', () => {
  const slugs = ['otono_2026', 'primavera_2027']

  it('alumno nuevo: abre el más reciente', () => {
    expect(resolvePeriodo(null, null, slugs)).toBe('primavera_2027')
  })

  it('alumno que regresa: se pasa una vez al periodo nuevo', () => {
    expect(resolvePeriodo('otono_2026', undefined, slugs)).toBe('primavera_2027')
    expect(resolvePeriodo('otono_2026', 'otono_2026', slugs)).toBe('primavera_2027')
  })

  it('si después vuelve a elegir el anterior, se respeta', () => {
    expect(resolvePeriodo('otono_2026', 'primavera_2027', slugs)).toBe('otono_2026')
  })

  it('un periodo que ya no está en la lista no deja atorado al alumno', () => {
    expect(resolvePeriodo('otono_2026', 'primavera_2027', ['primavera_2027'])).toBe('primavera_2027')
  })

  it('sin periodos no truena', () => {
    expect(resolvePeriodo('otono_2026', null, [])).toBeNull()
  })
})
