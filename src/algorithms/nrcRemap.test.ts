import { describe, expect, it } from 'vitest'
import type { ScheduleData } from '../types/schedule'
import { remapToNrc } from './nrcRemap'

const g = (courseId: string, crn: string, grupo: string) => ({
  courseId, crn, grupo, nombre: '', profesor: '', horario: '', dias: '', salon: '', campus: '',
})

const data: ScheduleData = {
  'COM-11114': [g('COM-11114', '1198', '001'), g('COM-11114', '1199', '002')],
  'DER-11110': [g('DER-11110', '2000', '001')],
}

describe('remapToNrc', () => {
  it('cambia el número de grupo guardado por su NRC', () => {
    expect(remapToNrc({ 'COM-11114': '002' }, ['COM-11114'], data)).toEqual({
      selected: { 'COM-11114': '1199' },
      manualIds: ['COM-11114'],
    })
  })

  it('pasa un lab independiente a su materia base', () => {
    expect(remapToNrc({ 'DER-11110-LAB': '001L' }, ['DER-11110-LAB', 'DER-11110'], data)).toEqual({
      selected: { 'DER-11110': '2000' },
      manualIds: ['DER-11110'],
    })
  })

  it('si teoría y lab estaban elegidos, gana la teoría', () => {
    const { selected } = remapToNrc({ 'COM-11114-LAB': '001L', 'COM-11114': '002' }, [], data)
    expect(selected).toEqual({ 'COM-11114': '1199' })
  })

  it('conserva lo que no puede convertir y es idempotente', () => {
    const una = remapToNrc({ 'COM-11114': '001', 'MAT-00000': '003' }, ['MAT-00000'], data)
    expect(una.selected).toEqual({ 'COM-11114': '1198', 'MAT-00000': '003' })
    expect(remapToNrc(una.selected, una.manualIds, data)).toEqual(una)
  })
})
