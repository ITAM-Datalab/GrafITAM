import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { PlanData } from '../types/curriculum'

const course = (id: string, semestre: number, prerreqs: string[] = [], coreqGroup: string[] = []) => ({
  id, nombre: id, creditos: 8, semestre, prerreqs, danglingPrerreqs: [], coreqGroup,
})

// 0 -> I -> II ; LAB es correquisito de C
const plan: PlanData = {
  '0': course('0', 1),
  I: course('I', 2, ['0']),
  II: course('II', 3, ['I']),
  C: course('C', 2, ['0'], ['LAB']),
  LAB: course('LAB', 2, [], ['C']),
}

vi.mock('../data/loader', () => ({
  loadPlanData: () => plan,
  programIndex: {},
}))

const { useCurriculumStore } = await import('./curriculumStore')
const store = () => useCurriculumStore.getState()
const marca = (id: string) => {
  const s = store().userState[id]
  return [s.aprobada && 'aprobada', s.llevando && 'llevando', s.planeada && 'planeada'].filter(Boolean).join('+') || 'nada'
}

describe('marcas de materias', () => {
  beforeEach(() => store().loadPlan('test'))

  it('I Llevando, planear II: I sigue Llevando', () => {
    store().toggleLlevando('I')
    store().togglePlanned('II')
    expect([marca('I'), marca('II')]).toEqual(['llevando', 'planeada'])
  })

  it('I Planeada, planear II: ambas Planeadas (solicitud de prerrequisitos)', () => {
    store().togglePlanned('I')
    store().togglePlanned('II')
    expect([marca('I'), marca('II')]).toEqual(['planeada', 'planeada'])
  })

  it('planear guarda cuándo, con la elegida después de su correquisito, y sobrevive a recargar', () => {
    store().togglePlanned('C')
    const { C, LAB } = store().userState
    expect(C.planeadaEn! > LAB.planeadaEn!).toBe(true)
    store().loadPlan('test', store().userState)
    expect(store().userState.C.planeadaEn).toBe(C.planeadaEn)
  })

  it('aprobar marca también el correquisito, pero desmarcar quita solo la elegida', () => {
    store().toggleApproval('C')
    expect([marca('C'), marca('LAB')]).toEqual(['aprobada', 'aprobada'])
    store().toggleApproval('C')
    expect([marca('C'), marca('LAB')]).toEqual(['nada', 'aprobada'])
  })

  it('reprobar: I pasa de Llevando a Planeada y II se queda Planeada', () => {
    store().toggleLlevando('I')
    store().togglePlanned('II')
    store().togglePlanned('I')
    expect([marca('I'), marca('II')]).toEqual(['planeada', 'planeada'])
  })

  it('I sin marcar, planear II: auto-aprueba I y sus ancestros', () => {
    store().togglePlanned('II')
    expect([marca('0'), marca('I'), marca('II')]).toEqual(['aprobada', 'aprobada', 'planeada'])
  })

  it('I sin marcar, llevar II: auto-aprueba I y sus ancestros', () => {
    store().toggleLlevando('II')
    expect([marca('0'), marca('I'), marca('II')]).toEqual(['aprobada', 'aprobada', 'llevando'])
  })

  it.each(['toggleLlevando', 'togglePlanned'] as const)('I marcada con %s, aprobar II: I se aprueba', (accion) => {
    store()[accion]('I')
    store().toggleApproval('II')
    expect([marca('I'), marca('II')]).toEqual(['aprobada', 'aprobada'])
  })

  it('el auto-aprobado se detiene en la materia marcada, no sigue hacia sus ancestros', () => {
    store().toggleLlevando('I')
    store().toggleApproval('0') // desaprobar 0 a mano
    store().togglePlanned('II')
    expect(marca('0')).toBe('nada')
  })

  it('Llevando y Planeada son excluyentes en ambos sentidos', () => {
    store().togglePlanned('I')
    store().toggleLlevando('I')
    expect(marca('I')).toBe('llevando')
    store().togglePlanned('I')
    expect(marca('I')).toBe('planeada')
  })

  it('desmarcar Llevando deja sin marca y no toca nada más', () => {
    store().toggleLlevando('I')
    store().toggleLlevando('I')
    expect([marca('0'), marca('I')]).toEqual(['aprobada', 'nada'])
  })

  it('pasar de Aprobada a Llevando desaprueba a los dependientes', () => {
    store().toggleApproval('II')
    store().toggleLlevando('I')
    expect([marca('I'), marca('II')]).toEqual(['llevando', 'nada'])
  })

  it('Llevando marca también el correquisito', () => {
    store().toggleLlevando('C')
    expect([marca('C'), marca('LAB')]).toEqual(['llevando', 'llevando'])
  })

  it('aprobar las que llevo: solo esas, sin arrastrar un prerrequisito reprobado', () => {
    store().toggleLlevando('I')
    store().togglePlanned('II')
    store().togglePlanned('I') // reprobó I
    store().toggleLlevando('II') // II sí la está llevando
    store().toggleLlevando('C')
    store().approveLlevando()
    expect(['I', 'II', 'C', 'LAB'].map(marca)).toEqual(['planeada', 'aprobada', 'aprobada', 'aprobada'])
  })

  it('aprobar las que llevo no re-aprueba un prerrequisito que quedó sin marca', () => {
    store().toggleLlevando('II')
    store().toggleApproval('I') // le quita el aprobado: reprobó
    store().approveLlevando()
    expect([marca('I'), marca('II')]).toEqual(['nada', 'aprobada'])
  })

  it('Llevando sobrevive a la rehidratación', () => {
    store().toggleLlevando('I')
    store().loadPlan('test', store().userState)
    expect(marca('I')).toBe('llevando')
  })

  it('Reiniciar borra Llevando', () => {
    store().toggleLlevando('I')
    store().resetPlan()
    expect(marca('I')).toBe('nada')
  })
})

describe('markLlevando', () => {
  beforeEach(() => store().loadPlan('test'))

  it('marca varias a la vez y es idempotente', () => {
    store().markLlevando(['I', 'II'])
    store().markLlevando(['I', 'II'])
    expect([marca('I'), marca('II')]).toEqual(['llevando', 'llevando'])
  })

  it('no quita Llevando a la que ya lo tenía (a diferencia de toggleLlevando)', () => {
    store().toggleLlevando('I')
    store().markLlevando(['I'])
    expect(marca('I')).toBe('llevando')
  })

  it('pasa de Planeada a Llevando, incluido el correquisito', () => {
    store().togglePlanned('C')
    store().markLlevando(['C'])
    expect([marca('C'), marca('LAB')]).toEqual(['llevando', 'llevando'])
  })

  it('una materia sin marca auto-aprueba sus prerrequisitos sin marca', () => {
    store().markLlevando(['II'])
    expect([marca('0'), marca('I'), marca('II')]).toEqual(['aprobada', 'aprobada', 'llevando'])
  })
})
