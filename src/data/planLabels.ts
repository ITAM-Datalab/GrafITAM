/**
 * Textos cortos y legibles para mostrar planes en la UI. Solo presentación: los
 * labels de área "crudos" (sin acentos, de `parseFilename`) siguen siendo los que
 * se pasan a `buildPlanFilename`.
 */

/**
 * Acorta el texto de `planGenerations`:
 * - "Para Alumnos que Ingresan a Partir de Primavera 2021" → "Desde Primavera 2021"
 * - "...Ingresaron de Verano 2019 a Primavera 2021" (o "a Partir Verano 2015 a ...") → "Verano 2019 – Primavera 2021"
 * - "...Ingresaron en Primavera y Otoño 2021" → "Primavera y Otoño 2021"
 * Si no reconoce la forma, regresa el texto original.
 */
export function shortGeneration(text: string | undefined): string {
  if (!text) return ''
  const rest = text.replace(/^Para (?:los )?Alumnos que Ingres\w*\s+/i, '')
  const rango = rest.match(/^(?:a partir (?:de )?|de )(.+?) a (.+)$/i)
  if (rango) return `${rango[1]} – ${rango[2]}`
  const desde = rest.match(/^a partir (?:de )?(.+)$/i)
  if (desde) return `Desde ${desde[1]}`
  const en = rest.match(/^en (.+)$/i)
  if (en) return en[1]
  return text
}

// Los slugs de área de los nombres de archivo no traen acentos ("POLITICA-ECONOMICA").
const ACCENTED: Record<string, string> = {
  economia: 'Economía',
  economica: 'Económica',
  economicos: 'Económicos',
  politica: 'Política',
  politicas: 'Políticas',
  publicas: 'Públicas',
  estadistica: 'Estadística',
}
const LOWERCASE = new Set(['de', 'del', 'y', 'e', 'la', 'las', 'los'])

/** "Politica Economica" → "Política Económica"; "Economia Y Derecho" → "Economía y Derecho". */
export function areaDisplayName(area: string): string {
  return area
    .split(' ')
    .map((word, i) => {
      const lower = word.toLowerCase()
      if (i > 0 && LOWERCASE.has(lower)) return lower
      return ACCENTED[lower] ?? word
    })
    .join(' ')
}
