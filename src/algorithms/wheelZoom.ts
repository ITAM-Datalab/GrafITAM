/**
 * Zoom del grafo con rueda del ratón y con el touchpad (pellizco y desplazamiento con dos dedos).
 *
 * ReactFlow (d3-zoom) usa un solo factor muy bajo para todo: ~15% por clic de rueda y, en
 * Windows, el pellizco del touchpad avanza apenas una fracción de lo que se mueven los dedos
 * (d3 multiplica ×10 el pellizco solo en Mac). `FlowCanvas.tsx` intercepta el evento `wheel` y
 * usa estas funciones en su lugar.
 */

/** Rueda del ratón / dos dedos: un clic de rueda (deltaY ≈ 100 px) acerca o aleja ~28%. */
export const WHEEL_ZOOM_SPEED = 0.0025

/**
 * Pellizco del touchpad: Chrome/Edge lo mandan como `wheel` con `ctrlKey` y
 * escala = e^(-deltaY/100), así que 0.01 sigue a los dedos 1:1.
 */
export const PINCH_ZOOM_SPEED = 0.01

/** Firefox puede reportar en líneas (`deltaMode` 1, ~3 por clic) o páginas (`deltaMode` 2). */
const LINE_PX = 33
const PAGE_PX = 800

/**
 * Un pellizco manda muchos eventos chicos; un clic de rueda con Ctrl presionado manda uno de
 * ~100 px. Por arriba de este umbral se trata como rueda aunque traiga `ctrlKey`, para que
 * Ctrl+rueda no salte al doble de un golpe.
 */
const PINCH_MAX_PX = 50

/** Ningún evento solo puede más que duplicar o reducir a la mitad el zoom. */
const MAX_STEP = 2

export interface WheelLike {
  deltaY: number
  deltaMode: number
  ctrlKey: boolean
}

export interface Viewport {
  x: number
  y: number
  zoom: number
}

/** Factor multiplicativo de zoom para un evento `wheel` (>1 acerca, <1 aleja). */
export function wheelZoomFactor({ deltaY, deltaMode, ctrlKey }: WheelLike): number {
  const px = deltaY * (deltaMode === 1 ? LINE_PX : deltaMode === 2 ? PAGE_PX : 1)
  const isPinch = ctrlKey && Math.abs(px) < PINCH_MAX_PX
  const factor = Math.exp(-px * (isPinch ? PINCH_ZOOM_SPEED : WHEEL_ZOOM_SPEED))
  return Math.min(MAX_STEP, Math.max(1 / MAX_STEP, factor))
}

/**
 * Nuevo viewport con `nextZoom`, manteniendo fijo bajo el cursor el punto del grafo que ya
 * estaba ahí (`point` en px relativos a la esquina del lienzo).
 */
export function zoomAroundPoint(viewport: Viewport, point: { x: number; y: number }, nextZoom: number): Viewport {
  const ratio = nextZoom / viewport.zoom
  return {
    x: point.x - (point.x - viewport.x) * ratio,
    y: point.y - (point.y - viewport.y) * ratio,
    zoom: nextZoom,
  }
}
