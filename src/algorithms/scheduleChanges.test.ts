import { describe, expect, it } from 'vitest'
import type { ScheduleData, ScheduleGroup } from '../types/schedule'
import { acceptChanges, detectChanges, syncSeen } from './scheduleChanges'

const row = (extra: Partial<ScheduleGroup> = {}): ScheduleGroup => ({
  courseId: 'COM-11114', crn: '1198', grupo: '001', nombre: '', profesor: 'Lopez Ana',
  horario: '08:30-10:00', dias: 'MA JU', salon: '311', campus: '', ...extra,
})
const data = (...rows: ScheduleGroup[]): ScheduleData => ({ 'COM-11114': rows })
const sel: Array<[string, string]> = [['COM-11114', '1198']]

describe('cambios de horario', () => {
  const seen = syncSeen({}, sel, data(row()))

  it('sin cambios no avisa', () => {
    expect(detectChanges(seen, sel, data(row()))).toEqual([])
  })

  it('avisa hora, salón y profesor con el antes y el después', () => {
    const [c] = detectChanges(seen, sel, data(row({ horario: '10:00-11:30', salon: '312', profesor: 'Ruiz Luis' })))
    expect(c).toMatchObject({ courseId: 'COM-11114', crn: '1198', grupo: '001', gone: false })
    expect(c.changed).toEqual(['horario', 'salón', 'profesor'])
    expect(c.before).toEqual(['MA JU 08:30-10:00 · 311 · Lopez Ana'])
    expect(c.after).toEqual(['MA JU 10:00-11:30 · 312 · Ruiz Luis'])
  })

  it('un salón que antes estaba vacío no genera aviso', () => {
    const vacio = syncSeen({}, sel, data(row({ salon: '' })))
    expect(detectChanges(vacio, sel, data(row()))).toEqual([])
  })

  it('avisa si el grupo ya no aparece, aunque no hubiera referencia', () => {
    expect(detectChanges(seen, sel, data(row({ crn: '9999' })))[0]).toMatchObject({ gone: true, grupo: '001' })
    expect(detectChanges({}, sel, data(row({ crn: '9999' })))[0]).toMatchObject({ gone: true })
  })

  it('sin datos del periodo no avisa nada', () => {
    expect(detectChanges(seen, sel, {})).toEqual([])
  })

  it('syncSeen conserva la referencia vieja y descarta lo que ya no está elegido', () => {
    const nuevo = data(row({ salon: '312' }))
    expect(syncSeen(seen, sel, nuevo)).toEqual(seen)
    expect(syncSeen(seen, [], nuevo)).toEqual({})
  })

  it('al aceptar deja de avisar, también si el grupo desapareció', () => {
    for (const actual of [data(row({ salon: '312' })), data(row({ crn: '9999' }))]) {
      const visto = acceptChanges(seen, sel, actual)
      expect(detectChanges(syncSeen(visto, sel, actual), sel, actual)).toEqual([])
    }
  })
})
