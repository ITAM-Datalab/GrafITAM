export interface CourseColor {
  /** Color de identidad de la materia (franja del bloque, punto en la lista, relleno en el Excel). */
  bg: string
  /** Texto sobre `bg` (solo lo usa el Excel, que rellena la celda con `bg`). */
  text: string
  /** Fondo pastel del bloque en el calendario (20% de `bg` sobre el canvas #faf9f5). */
  tint: string
}

/**
 * 10 colores fijos (máximo de materias reales por semestre en el ITAM), validados
 * con el skill dataviz: `node scripts/validate_palette.js "<10 hex>" --mode light
 * --pairs all` → ALL CHECKS PASS. La separación CVD cae en la banda piso (8-12,
 * no el objetivo 12+) para un par ya presente en la paleta base de 8 — válido
 * porque cada bloque siempre lleva etiqueta directa (clave + nombre), no depende
 * solo del color para identificar la materia.
 *
 * Rediseño: en el calendario el color saturado (`bg`) ya no rellena el bloque
 * completo — solo la franja izquierda de 4px; el relleno es `tint`, para que el
 * horario se vea suave sobre el fondo crema. Se probó una paleta terrosa más
 * "cálida" pero no pasó el validador (pares casi indistinguibles incluso con
 * visión normal), así que se conservan estos tonos.
 */
export const COURSE_PALETTE: CourseColor[] = [
  { bg: '#2a78d6', text: '#FCFAF8', tint: '#d0dfef' }, // azul
  { bg: '#1baf7a', text: '#0D3B2E', tint: '#cdeadc' }, // verde-azulado
  { bg: '#eda100', text: '#0D3B2E', tint: '#f7e7c4' }, // amarillo
  { bg: '#008300', text: '#FCFAF8', tint: '#c8e1c4' }, // verde
  { bg: '#4a3aa7', text: '#FCFAF8', tint: '#d7d3e5' }, // violeta
  { bg: '#e34948', text: '#FCFAF8', tint: '#f5d6d2' }, // rojo
  { bg: '#e87ba4', text: '#0D3B2E', tint: '#f6e0e5' }, // magenta
  { bg: '#eb6834', text: '#0D3B2E', tint: '#f7dcce' }, // naranja
  { bg: '#1dbdc9', text: '#0D3B2E', tint: '#ceedec' }, // cian
  { bg: '#9311d4', text: '#FCFAF8', tint: '#e5cbee' }, // púrpura
]

export function getCourseColor(courseId: string, orderedCourseIds: string[]): CourseColor {
  const index = orderedCourseIds.indexOf(courseId)
  const safeIndex = index === -1 ? 0 : index % COURSE_PALETTE.length
  return COURSE_PALETTE[safeIndex]
}
