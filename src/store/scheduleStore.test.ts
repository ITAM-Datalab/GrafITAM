import { describe, it, expect, beforeEach } from 'vitest'
import { useScheduleStore, ensureSchedules, migrateScheduleState, nextOpcionName, remapSavedSelections } from './scheduleStore'
import type { SavedSchedule } from '../types/schedule'

const PERIODO = 'primavera_2027_licenciatura'
const OTRO = 'otono_2026_licenciatura'
const store = () => useScheduleStore.getState()
const opcion = (id: string, name: string, selectedGroups = {}): SavedSchedule => ({ id, name, selectedGroups })
const opciones = () => store().schedulesByPeriodo[PERIODO]

describe('ensureSchedules', () => {
  it('un periodo sin nada queda con "Opción 1" activa', () => {
    const { schedules, activeId } = ensureSchedules({}, {}, 'p')
    expect(schedules.map((s) => s.name)).toEqual(['Opción 1'])
    expect(activeId).toBe(schedules[0].id)
  })

  it('conserva las Opciones y el activo válido', () => {
    const { schedules, activeId } = ensureSchedules({ p: [opcion('a', 'X'), opcion('b', 'Y')] }, { p: 'b' }, 'p')
    expect(schedules).toHaveLength(2)
    expect(activeId).toBe('b')
  })

  it('un activo inexistente cae en la primera Opción', () => {
    expect(ensureSchedules({ p: [opcion('a', 'X')] }, { p: 'zzz' }, 'p').activeId).toBe('a')
  })
})

describe('nextOpcionName', () => {
  it('usa el número máximo + 1, no la cantidad', () => {
    expect(nextOpcionName([])).toBe('Opción 1')
    expect(nextOpcionName([opcion('a', 'Opción 1'), opcion('b', 'Opción 3')])).toBe('Opción 4')
  })

  it('ignora nombres personalizados', () => {
    expect(nextOpcionName([opcion('a', 'Mi plan')])).toBe('Opción 1')
  })
})

describe('migrateScheduleState (v0 → v1)', () => {
  const llev = (selectedGroups: Record<string, string>) => ({ id: 'l', name: 'Llevando', kind: 'llevando', selectedGroups })
  const slugs = ['a', 'b', 'c']

  it('Llevando pasa a ser uno solo: el del periodo más reciente con grupos', () => {
    const out = migrateScheduleState(
      {
        schedulesByPeriodo: {
          a: [llev({ X: '1' }), opcion('o1', 'Opción A')],
          b: [llev({ Y: '2' }), opcion('o2', 'Opción B')],
          c: [llev({}), opcion('o3', 'Mi plan')],
        },
        manualLlevandoIdsByPeriodo: { b: ['M1'], a: ['M0'] },
      },
      slugs,
    )
    expect(out.llevandoPeriodo).toBe('b')
    expect(out.llevandoSelectedGroups).toEqual({ Y: '2' })
    expect(out.llevandoManualIds).toEqual(['M1'])
  })

  it('quita Llevando de las listas y renombra solo "Opción <letra>"', () => {
    const out = migrateScheduleState(
      { schedulesByPeriodo: { a: [llev({}), opcion('o1', 'Opción A'), opcion('o2', 'Opción C'), opcion('o3', 'Mi plan')] } },
      slugs,
    )
    expect(out.schedulesByPeriodo.a.map((s) => s.name)).toEqual(['Opción 1', 'Opción 3', 'Mi plan'])
    expect(out.schedulesByPeriodo.a.every((s) => !('kind' in s))).toBe(true)
  })

  it('sin grupos en ningún Llevando usa el periodo con buscadas; sin nada, null', () => {
    expect(migrateScheduleState({ schedulesByPeriodo: { a: [llev({})] }, manualLlevandoIdsByPeriodo: { a: ['M'] } }, slugs).llevandoPeriodo).toBe('a')
    expect(migrateScheduleState({ schedulesByPeriodo: { a: [llev({})] } }, slugs).llevandoPeriodo).toBeNull()
  })
})

describe('Opciones y Llevando con periodos independientes', () => {
  beforeEach(() => {
    useScheduleStore.setState({
      selectedPeriodo: null, groupsByCourse: {}, selectedGroups: {}, schedulesByPeriodo: {},
      activeScheduleIdByPeriodo: {}, manualCourseIdsByPeriodo: {},
      llevandoPeriodo: null, llevandoGroupsByCourse: {}, llevandoSelectedGroups: {}, llevandoManualIds: [],
    })
    store().setPeriodo(PERIODO)
  })

  it('abre con una sola "Opción 1" activa; la siguiente es "Opción 2"', () => {
    expect(opciones().map((s) => s.name)).toEqual(['Opción 1'])
    store().createSchedule()
    expect(opciones().map((s) => s.name)).toEqual(['Opción 1', 'Opción 2'])
  })

  it('borrar una Opción no repite nombres al crear otra', () => {
    store().createSchedule()
    store().createSchedule()
    store().deleteSchedule(opciones()[1].id)
    store().createSchedule()
    expect(opciones().map((s) => s.name)).toEqual(['Opción 1', 'Opción 3', 'Opción 4'])
  })

  it('no se puede borrar la última Opción', () => {
    store().deleteSchedule(opciones()[0].id)
    expect(opciones()).toHaveLength(1)
  })

  it('al borrar la Opción activa se pasa a otra', () => {
    store().createSchedule()
    store().deleteSchedule(store().activeScheduleIdByPeriodo[PERIODO])
    expect(store().activeScheduleIdByPeriodo[PERIODO]).toBe(opciones()[0].id)
  })

  it('cambiar el periodo de las Opciones no mueve Llevando, y viceversa', () => {
    store().setPeriodoLlevando(OTRO)
    store().selectLlevandoGroup('COM-11114', '001')
    store().setPeriodo(OTRO)
    expect(store().llevandoPeriodo).toBe(OTRO)
    expect(store().llevandoSelectedGroups).toEqual({ 'COM-11114': '001' })
    store().setPeriodoLlevando(PERIODO)
    expect(store().selectedPeriodo).toBe(OTRO)
  })

  it('cambiar el periodo de Llevando descarta sus grupos (los CRN cambian) pero conserva sus buscadas', () => {
    store().setPeriodoLlevando(PERIODO)
    store().addLlevandoManual('SDI-13760')
    store().selectLlevandoGroup('SDI-13760', '001')
    store().setPeriodoLlevando(OTRO)
    expect(store().llevandoSelectedGroups).toEqual({})
    expect(store().llevandoManualIds).toEqual(['SDI-13760'])
  })

  it('las buscadas de Llevando y de las Opciones son listas distintas', () => {
    store().addManualCourse('COM-11114')
    store().addLlevandoManual('SDI-13760')
    expect(store().manualCourseIdsByPeriodo[PERIODO]).toEqual(['COM-11114'])
    expect(store().llevandoManualIds).toEqual(['SDI-13760'])
  })

  it('quitar una buscada de Llevando limpia su grupo y no toca las Opciones', () => {
    store().addManualCourse('COM-11114')
    store().addLlevandoManual('COM-11114')
    store().selectLlevandoGroup('COM-11114', '001')
    store().removeLlevandoManual('COM-11114')
    expect(store().llevandoManualIds).toEqual([])
    expect(store().llevandoSelectedGroups).toEqual({})
    expect(store().manualCourseIdsByPeriodo[PERIODO]).toEqual(['COM-11114'])
  })

  it('"Limpiar horario" reinicia las Opciones y no toca Llevando', () => {
    store().setPeriodoLlevando(PERIODO)
    store().addLlevandoManual('SDI-13760')
    store().selectLlevandoGroup('COM-11114', '001')
    store().addManualCourse('COM-11113')
    store().createSchedule()
    store().clearPeriodoSchedule()
    expect(store().llevandoSelectedGroups).toEqual({ 'COM-11114': '001' })
    expect(store().llevandoManualIds).toEqual(['SDI-13760'])
    expect(store().manualCourseIdsByPeriodo[PERIODO]).toEqual([])
    expect(opciones().map((s) => s.name)).toEqual(['Opción 1'])
  })

  describe('copyToLlevando', () => {
    const plan = ['COM-11114']
    const grupo = (courseId: string, crn: string) => ({
      courseId, crn, grupo: crn, nombre: courseId, profesor: 'P', horario: '07:00-08:30', dias: 'LU', salon: 'S', campus: 'C',
    })
    beforeEach(() => {
      // computeEnrollment solo toma grupos que existan en el catálogo del periodo.
      useScheduleStore.setState({
        groupsByCourse: {
          'COM-11114': [grupo('COM-11114', '001'), grupo('COM-11114', '002')],
          'COM-11113': [grupo('COM-11113', '001')],
          'SDI-13760': [grupo('SDI-13760', '001')],
        },
      })
    })

    it('mismo periodo: copia, deja la Opción intacta y agrega las buscadas', () => {
      store().setPeriodoLlevando(PERIODO)
      useScheduleStore.setState({ llevandoGroupsByCourse: store().groupsByCourse })
      const origen = opciones()[0].id
      store().selectGroup('COM-11114', '001')
      store().selectGroup('SDI-13760', '001')
      store().copyToLlevando(origen, plan)
      expect(store().llevandoSelectedGroups).toEqual({ 'COM-11114': '001', 'SDI-13760': '001' })
      expect(opciones()[0].selectedGroups).toEqual({ 'COM-11114': '001', 'SDI-13760': '001' })
      expect(store().llevandoManualIds).toEqual(['SDI-13760'])
    })

    it('mismo periodo: conserva lo que Llevando ya tenía y reemplaza lo que coincide', () => {
      store().setPeriodoLlevando(PERIODO)
      store().selectLlevandoGroup('COM-11114', '001')
      store().selectLlevandoGroup('COM-11113', '001')
      store().selectGroup('COM-11114', '002')
      store().copyToLlevando(opciones()[0].id, plan)
      expect(store().llevandoSelectedGroups).toEqual({ 'COM-11114': '002', 'COM-11113': '001' })
    })

    it('periodo distinto: Llevando pasa al periodo de la Opción y se reemplaza por completo', () => {
      store().setPeriodoLlevando(OTRO)
      store().selectLlevandoGroup('COM-11113', '001')
      store().addLlevandoManual('OLD-00000')
      store().selectGroup('COM-11114', '001')
      store().selectGroup('SDI-13760', '001')
      store().copyToLlevando(opciones()[0].id, plan)
      expect(store().llevandoPeriodo).toBe(PERIODO)
      expect(store().llevandoSelectedGroups).toEqual({ 'COM-11114': '001', 'SDI-13760': '001' })
      expect(store().llevandoManualIds).toEqual(['SDI-13760'])
    })
  })
})

describe('remapSavedSelections', () => {
  const slug = 'primavera_2027_licenciatura'
  const data = {
    'COM-11114': [{
      courseId: 'COM-11114', crn: '1198', grupo: '001', nombre: '', profesor: '',
      horario: '', dias: '', salon: '', campus: '',
    }],
  }
  const estado = (llevandoPeriodo: string) => ({
    schedulesByPeriodo: { [slug]: [{ id: 'a', name: 'Opción 1', selectedGroups: { 'COM-11114': '001' } }] },
    manualCourseIdsByPeriodo: { [slug]: ['COM-11114-LAB'] },
    llevandoPeriodo,
    llevandoSelectedGroups: { 'COM-11114': '001' },
    llevandoManualIds: [],
  })

  it('convierte Opciones, buscadas y Llevando de Primavera 2027', () => {
    const r = remapSavedSelections(estado(slug), data)
    expect(r.schedulesByPeriodo[slug][0].selectedGroups).toEqual({ 'COM-11114': '1198' })
    expect(r.manualCourseIdsByPeriodo[slug]).toEqual(['COM-11114'])
    expect(r.llevandoSelectedGroups).toEqual({ 'COM-11114': '1198' })
  })

  it('no toca Llevando de otro periodo', () => {
    const r = remapSavedSelections(estado('otono_2026_licenciatura'), data)
    expect(r.llevandoSelectedGroups).toEqual({ 'COM-11114': '001' })
  })
})

describe('referencia para avisar cambios', () => {
  it('se registra al elegir un grupo y se borra al quitarlo', () => {
    const slug = 'primavera_2027_licenciatura'
    useScheduleStore.getState().setPeriodo(slug)
    const [courseId, groups] = Object.entries(useScheduleStore.getState().groupsByCourse)[0]
    const key = `${courseId}|${groups[0].crn}`
    useScheduleStore.getState().selectGroup(courseId, groups[0].crn)
    expect(useScheduleStore.getState().seenByPeriodo[slug][key].length).toBeGreaterThan(0)
    useScheduleStore.getState().clearGroup(courseId)
    expect(useScheduleStore.getState().seenByPeriodo[slug]?.[key]).toBeUndefined()
  })
})
