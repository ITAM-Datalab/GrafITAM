import type { PlanMeta } from '../types/curriculum'
import { fold } from './materiaSearch'

const GROUP_SPLIT_RE = /\s*,\s*|\s+y\s+|\s+e\s+/i

export function splitGroups(query: string): string[][] {
  return query
    .split(GROUP_SPLIT_RE)
    .map((part) => fold(part).trim().split(/\s+/).filter(Boolean))
    .filter((tokens) => tokens.length > 0)
}

/** Texto indexado de un plan: el código se incluye como "CDA-B" y "CDAB" además de por separado. */
function haystackFor(
  meta: PlanMeta,
  names: Record<string, string>,
  generations: Record<string, string>,
): string {
  return fold(
    [
      meta.program,
      meta.letter,
      `${meta.program}-${meta.letter}`,
      `${meta.program}${meta.letter}`,
      meta.area ?? '',
      names[meta.program] ?? '',
      generations[`${meta.program}-${meta.letter}`] ?? '',
    ].join(' '),
  )
}

/** Planes que cumplen TODOS los grupos de la búsqueda ("economía y ciencia política" → el plan conjunto). */
export function plansMatchingAll(
  query: string,
  metas: PlanMeta[],
  names: Record<string, string>,
  generations: Record<string, string>,
): PlanMeta[] {
  const groups = splitGroups(query)
  if (groups.length === 0) return []
  return metas.filter((m) => {
    const haystack = haystackFor(m, names, generations)
    return groups.every((tokens) => tokens.every((t) => matchesToken(t, m, haystack)))
  })
}

/** Una palabra de una sola letra solo coincide con la letra del plan. */
const matchesToken = (token: string, meta: PlanMeta, haystack: string) =>
  token.length === 1 ? token === fold(meta.letter) : haystack.includes(token)

/**
 * Busca planes por carrera, código ("CDA-B", "cda b", "cdab"), área o generación.
 * Grupos separados por "y"/"e"/coma son OR; las palabras de un grupo son AND.
 * Una palabra de una sola letra solo coincide con la letra del plan.
 * `metas` ya viene ordenado por programa→letra→área y ese orden se conserva.
 */
export function searchPlans(
  query: string,
  metas: PlanMeta[],
  names: Record<string, string>,
  generations: Record<string, string>,
): PlanMeta[] {
  const groups = splitGroups(query)
  if (groups.length === 0) return []

  const matchesGroup = (meta: PlanMeta, tokens: string[]) => {
    const haystack = haystackFor(meta, names, generations)
    return tokens.every((t) => matchesToken(t, meta, haystack))
  }

  if (groups.length === 1) return metas.filter((m) => matchesGroup(m, groups[0]))

  const full = metas.filter((m) => groups.every((g) => matchesGroup(m, g)))
  const partial = metas.filter(
    (m) => !groups.every((g) => matchesGroup(m, g)) && groups.some((g) => matchesGroup(m, g)),
  )
  return [...full, ...partial]
}
