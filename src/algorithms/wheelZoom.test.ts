import { describe, it, expect } from 'vitest'
import { wheelZoomFactor, zoomAroundPoint } from './wheelZoom'

const wheel = (deltaY: number, extra: Partial<{ deltaMode: number; ctrlKey: boolean }> = {}) =>
  wheelZoomFactor({ deltaY, deltaMode: 0, ctrlKey: false, ...extra })

describe('wheelZoomFactor', () => {
  it('un clic de rueda acerca o aleja ~28%, más que el ~15% de ReactFlow', () => {
    expect(wheel(-100)).toBeCloseTo(1.284, 3)
    expect(wheel(100)).toBeCloseTo(0.779, 3)
    expect(wheel(-100)).toBeGreaterThan(Math.pow(2, 0.2))
  })

  it('Firefox en líneas (3 por clic) da casi lo mismo que en píxeles', () => {
    expect(wheel(-3, { deltaMode: 1 })).toBeCloseTo(wheel(-99), 6)
  })

  it('el pellizco sigue a los dedos 1:1 (escala = e^(-deltaY/100))', () => {
    expect(wheel(-10, { ctrlKey: true })).toBeCloseTo(Math.exp(0.1), 6)
    expect(wheel(10, { ctrlKey: true })).toBeCloseTo(Math.exp(-0.1), 6)
  })

  it('no depende de cuántos eventos mande el touchpad: 4 pasos de 5 = 1 de 20', () => {
    const chico = wheel(-5, { ctrlKey: true })
    expect(chico ** 4).toBeCloseTo(wheel(-20, { ctrlKey: true }), 6)
  })

  it('Ctrl + clic de rueda se trata como rueda, no salta al doble', () => {
    expect(wheel(-100, { ctrlKey: true })).toBeCloseTo(wheel(-100), 6)
  })

  it('ningún evento duplica ni reduce a la mitad el zoom de golpe', () => {
    expect(wheel(1, { deltaMode: 2 })).toBe(0.5)
    expect(wheel(-1, { deltaMode: 2 })).toBe(2)
  })
})

describe('zoomAroundPoint', () => {
  it('el punto bajo el cursor no se mueve al hacer zoom', () => {
    const before = { x: 120, y: -40, zoom: 0.5 }
    const cursor = { x: 700, y: 300 }
    const after = zoomAroundPoint(before, cursor, 0.8)
    const flowPoint = (v: typeof before) => ({ x: (cursor.x - v.x) / v.zoom, y: (cursor.y - v.y) / v.zoom })
    expect(flowPoint(after).x).toBeCloseTo(flowPoint(before).x, 9)
    expect(flowPoint(after).y).toBeCloseTo(flowPoint(before).y, 9)
    expect(after.zoom).toBe(0.8)
  })
})
