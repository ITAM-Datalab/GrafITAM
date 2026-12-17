import { describe, it, expect, beforeEach } from 'vitest'
import { useScheduleStore, ensureSchedules } from './scheduleStore'
import type { SavedSchedule } from '../types/schedule'

const PERIODO = 'primavera_2027_licenciatura'
const store = () => useScheduleStore.getState()
const opcion = (id: string, name: string): SavedSchedule => ({ id, name, selectedGroups: {} })
const schedules = () => store().schedulesByPeriodo[PERIODO]
const llevando = () => schedules().find((s) => s.kind === 'llevando')!
const opciones = () => schedules().filter((s) => s.kind !== 'llevando')
const activate = (id: string) => store().setActiveSchedule(id)

describe('ensureSchedules (migración de estados guardados)', () => {
  it('agrega Llevando al inicio sin tocar las Opciones guardadas', () => {
    const { schedules: out, activeId } = ensureSchedules({ p: [opcion('a', 'Opción A'), opcion('b', 'Mi plan')] }, { p: 'b' }, 'p')
    expect(out.map((s) => s.name)).toEqual(['Llevando', 'Opción A', 'Mi plan'])
    expect(out[0].kind).toBe('llevando')
    expect(activeId).toBe('b')
  })

  it('un periodo sin nada queda con Llevando y una Opción A activa', () => {
    const { schedules: out, activeId } = ensureSchedules({}, {}, 'p')
    expect(out.map((s) => s.name)).toEqual(['Llevando', 'Opción A'])
    expect(activeId).toBe(out[1].id)
  })

  it('no duplica Llevando si ya existe', () => {
    const first = ensureSchedules({}, {}, 'p').schedules
    expect(ensureSchedules({ p: first }, {}, 'p').schedules).toHaveLength(2)
  })
})

describe('horarios guardados con pestaña Llevando', () => {
  beforeEach(() => {
    useScheduleStore.setState({
      selectedPeriodo: null, groupsByCourse: {}, selectedGroups: {}, schedulesByPeriodo: {},
      activeScheduleIdByPeriodo: {}, manualCourseIdsByPeriodo: {}, manualLlevandoIdsByPeriodo: {},
    })
    store().setPeriodo(PERIODO)
  })

  it('abre en la primera Opción y Llevando es la primera pestaña', () => {
    expect(schedules()[0].kind).toBe('llevando')
    expect(store().activeScheduleIdByPeriodo[PERIODO]).toBe(opciones()[0].id)
  })

  it('"Nueva opción" cuenta solo Opciones', () => {
    store().createSchedule()
    expect(opciones().map((s) => s.name)).toEqual(['Opción A', 'Opción 2'])
  })

  it('Llevando no se renombra, borra ni duplica', () => {
    const id = llevando().id
    store().renameSchedule(id, 'Otra cosa')
    store().deleteSchedule(id)
    store().duplicateSchedule(id)
    expect(schedules().filter((s) => s.kind === 'llevando')).toHaveLength(1)
    expect(llevando().name).toBe('Llevando')
    expect(schedules()).toHaveLength(2)
  })

  it('no se puede borrar la última Opción aunque exista Llevando', () => {
    store().deleteSchedule(opciones()[0].id)
    expect(opciones()).toHaveLength(1)
  })

  it('al borrar la Opción activa se pasa a otra Opción, no a Llevando', () => {
    store().createSchedule('B')
    const activa = store().activeScheduleIdByPeriodo[PERIODO]
    store().deleteSchedule(activa)
    expect(store().activeScheduleIdByPeriodo[PERIODO]).toBe(opciones()[0].id)
  })

  it('el buscador escribe en la lista de la pestaña activa', () => {
    store().addManualCourse('COM-11114')
    activate(llevando().id)
    store().addManualCourse('SDI-13760')
    expect(store().manualCourseIdsByPeriodo[PERIODO]).toEqual(['COM-11114'])
    expect(store().manualLlevandoIdsByPeriodo[PERIODO]).toEqual(['SDI-13760'])
  })

  it('quitar una buscada de Llevando no toca la lista de las Opciones', () => {
    store().addManualCourse('COM-11114')
    activate(llevando().id)
    store().addManualCourse('COM-11114')
    store().selectGroup('COM-11114', '001')
    store().removeManualCourse('COM-11114')
    expect(store().manualLlevandoIdsByPeriodo[PERIODO]).toEqual([])
    expect(store().manualCourseIdsByPeriodo[PERIODO]).toEqual(['COM-11114'])
    expect(llevando().selectedGroups).toEqual({})
  })

  it('"Limpiar horario" reinicia las Opciones y no toca Llevando', () => {
    activate(llevando().id)
    store().addManualCourse('SDI-13760')
    store().selectGroup('COM-11114', '001')
    activate(opciones()[0].id)
    store().addManualCourse('COM-11113')
    store().clearPeriodoSchedule()
    expect(llevando().selectedGroups).toEqual({ 'COM-11114': '001' })
    expect(store().manualLlevandoIdsByPeriodo[PERIODO]).toEqual(['SDI-13760'])
    expect(store().manualCourseIdsByPeriodo[PERIODO]).toEqual([])
    expect(opciones()).toHaveLength(1)
    expect(opciones()[0].selectedGroups).toEqual({})
  })

  describe('copyToLlevando', () => {
    const plan = ['COM-11114']

    it('copia los grupos elegidos, deja la Opción intacta y agrega las buscadas', () => {
      const origen = opciones()[0].id
      store().selectGroup('COM-11114', '001')
      store().selectGroup('SDI-13760', '001')
      store().copyToLlevando(origen, plan)
      expect(llevando().selectedGroups).toEqual({ 'COM-11114': '001', 'SDI-13760': '001' })
      expect(opciones()[0].selectedGroups).toEqual({ 'COM-11114': '001', 'SDI-13760': '001' })
      expect(store().manualLlevandoIdsByPeriodo[PERIODO]).toEqual(['SDI-13760'])
    })

    it('conserva lo que Llevando ya tenía y reemplaza lo que coincide', () => {
      const origen = opciones()[0].id
      activate(llevando().id)
      store().selectGroup('COM-11114', '001')
      store().selectGroup('COM-11113', '001')
      activate(origen)
      store().selectGroup('COM-11114', '002')
      store().copyToLlevando(origen, plan)
      expect(llevando().selectedGroups).toEqual({ 'COM-11114': '002', 'COM-11113': '001' })
    })

    it('refleja el cambio en selectedGroups si la pestaña activa es Llevando', () => {
      const origen = opciones()[0].id
      store().selectGroup('COM-11114', '001')
      store().copyToLlevando(origen, plan)
      activate(llevando().id)
      expect(store().selectedGroups).toEqual({ 'COM-11114': '001' })
    })
  })
})
