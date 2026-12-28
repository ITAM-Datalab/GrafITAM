const OFFSET = 14
const MARGIN = 8

function axis(cursor: number, size: number, viewport: number): number {
  const after = cursor + OFFSET
  const preferred = after + size <= viewport - MARGIN ? after : cursor - OFFSET - size
  return Math.max(MARGIN, Math.min(preferred, viewport - MARGIN - size))
}

/** Esquina superior izquierda de un tooltip junto al cursor, sin salirse de la ventana. */
export function tooltipPosition(
  cursor: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): { left: number; top: number } {
  return {
    left: axis(cursor.x, size.width, viewport.width),
    top: axis(cursor.y, size.height, viewport.height),
  }
}
