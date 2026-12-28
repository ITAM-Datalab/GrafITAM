import { describe, it, expect } from 'vitest'
import { tooltipPosition } from './tooltipPosition'

const viewport = { width: 1000, height: 800 }
const size = { width: 280, height: 200 }

describe('tooltipPosition', () => {
  it.each([
    ['cabe abajo a la derecha del cursor', { x: 100, y: 100 }, { left: 114, top: 114 }],
    ['voltea arriba si no cabe abajo', { x: 100, y: 700 }, { left: 114, top: 486 }],
    ['voltea a la izquierda si no cabe a la derecha', { x: 900, y: 100 }, { left: 606, top: 114 }],
    ['voltea en ambos ejes en la esquina', { x: 900, y: 700 }, { left: 606, top: 486 }],
  ])('%s', (_, cursor, esperado) => {
    expect(tooltipPosition(cursor, size, viewport)).toEqual(esperado)
  })

  it('se acota al margen cuando no cabe de ningún lado', () => {
    expect(tooltipPosition({ x: 150, y: 150 }, size, { width: 320, height: 300 })).toEqual({ left: 8, top: 8 })
  })

  it('se pega al margen si es más grande que la ventana', () => {
    expect(tooltipPosition({ x: 100, y: 100 }, { width: 400, height: 900 }, { width: 360, height: 600 })).toEqual({
      left: 8,
      top: 8,
    })
  })
})
