import { parseFilename } from './loader'
import { planGenerations } from './planGenerations'
import { areaDisplayName, shortGeneration } from './planLabels'
import { programNames } from './programNames'

/** Textos del plan activo para los encabezados: "Economía" y "Área: Finanzas · ECO-I · Desde Verano 2024". */
export function planTitle(filename: string): { name: string; detail: string } {
  const { program, letter, area } = parseFilename(filename)
  const key = `${program}-${letter}`
  return {
    name: programNames[program] ?? program,
    detail: [area ? `Área: ${areaDisplayName(area)}` : null, key, shortGeneration(planGenerations[key])]
      .filter(Boolean)
      .join(' · '),
  }
}
