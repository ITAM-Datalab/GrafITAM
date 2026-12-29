/**
 * Licenciaturas individuales del ITAM (código de programa). Todo programa que no esté
 * aquí es un **plan conjunto** (dos licenciaturas cursadas a la vez, ej. EPL =
 * Economía y Ciencia Política).
 *
 * Curado a mano, igual que `programNames.ts`: el nombre no basta para clasificar
 * ("Contaduría Pública y Estrategia Financiera" o "Ingeniería Industrial y en
 * Sistemas Inteligentes" llevan "y" pero son una sola licenciatura). La fuente es el
 * título de la página 1 de cada PDF: "LICENCIATURA EN ..." vs. "PLAN CONJUNTO PARA
 * LAS LICENCIATURAS EN ...". Si se agrega un programa nuevo, decidir aquí a cuál
 * grupo pertenece (el test de `planKinds.test.ts` avisa si falta).
 */
export const SINGLE_PROGRAMS: ReadonlySet<string> = new Set([
  'ACT', // Actuaría
  'ADM', // Administración
  'ADN', // Administración de Negocios
  'CAF', // Contaduría Analítica y Finanzas Corporativas
  'CDA', // Ciencia de Datos
  'CEF', // Contaduría Pública y Estrategia Financiera
  'COM', // Ingeniería en Computación
  'CPL', // Ciencia Política
  'DER', // Derecho
  'DFI', // Dirección Financiera
  'DMK', // Dirección de Mercadotecnia
  'ECO', // Economía
  'IA', // Ingeniería en Inteligencia Artificial
  'ICC', // Ingeniería y Ciencias de la Computación
  'IND', // Ingeniería Industrial
  'ISI', // Ingeniería Industrial y en Sistemas Inteligentes
  'MA', // Matemáticas Aplicadas
  'MCT', // Ingeniería en Mecatrónica
  'MRI', // Ingeniería Mecatrónica y Robótica Inteligente
  'NEG', // Ingeniería en Negocios
  'RI', // Relaciones Internacionales
])

export type PlanKind = 'individual' | 'conjunto'

export function planKind(program: string): PlanKind {
  return SINGLE_PROGRAMS.has(program) ? 'individual' : 'conjunto'
}
