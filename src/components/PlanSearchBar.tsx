import { useMemo, useState } from 'react'
import {
  allPlanMetas,
  areasByPlan,
  areaDisplayName,
  buildPlanFilename,
  programNames,
  planGenerations,
  planKind,
  sharedSemestersByPlan,
  shortGeneration,
  type PlanKind,
} from '../data/planIndex'
import type { PlanMeta } from '../types/curriculum'
import { trackEvent } from '../lib/analytics'
import { input } from './ui/styles'

/** Un plan (programa + letra) en los resultados, con todas sus áreas de concentración. */
interface PlanGroup {
  key: string
  program: string
  letter: string
  /** Todas las áreas del plan (labels crudos de `parseFilename`); vacío si no tiene. */
  areas: string[]
  /** Las variantes del plan que coincidieron con la búsqueda. */
  matched: PlanMeta[]
}

interface Props {
  onSelect: (meta: PlanMeta) => void
  /** Limita la búsqueda a licenciaturas individuales o a planes conjuntos; sin `kind`, busca en todo. */
  kind?: PlanKind
  /** 'lg' = versión grande de la pantalla de bienvenida. */
  size?: 'md' | 'lg'
  placeholder?: string
}

function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
}

const GROUP_SPLIT_RE = /\s*,\s*|\s+y\s+|\s+e\s+/i

function splitGroups(query: string): string[][] {
  return query
    .split(GROUP_SPLIT_RE)
    .map((part) => fold(part).trim().split(/\s+/).filter(Boolean))
    .filter((tokens) => tokens.length > 0)
}

function haystackFor(meta: PlanMeta): string {
  return fold(
    [
      meta.program,
      meta.letter,
      meta.area ?? '',
      programNames[meta.program] ?? '',
      planGenerations[`${meta.program}-${meta.letter}`] ?? '',
    ].join(' '),
  )
}

function searchMetas(pool: PlanMeta[], query: string): PlanMeta[] {
  const groups = splitGroups(query)
  if (groups.length === 0) return []

  const matchesGroup = (meta: PlanMeta, tokens: string[]) => tokens.every((t) => haystackFor(meta).includes(t))

  // allPlanMetas ya viene ordenado por programa→letra→área (loader.ts),
  // así que filtrar directo sobre él preserva ese orden por código de plan
  // — sin él hay que reordenar (round-robin, diversificación por
  // programa, etc.), lo cual esconde variantes del mismo programa
  // (ej. CDA-A/B/C) entre sí en vez de mostrarlas juntas.
  if (groups.length === 1) {
    return pool.filter((m) => matchesGroup(m, groups[0]))
  }

  // Con más de un grupo (query compuesta, ej. "Economía y Relaciones
  // Internacionales"), los planes que matchean TODOS los grupos van
  // primero (por código); después los que matchean solo parte, también
  // por código.
  const fullMatches = pool.filter((m) => groups.every((tokens) => matchesGroup(m, tokens)))
  const partialMatches = pool.filter(
    (m) => !groups.every((tokens) => matchesGroup(m, tokens)) && groups.some((tokens) => matchesGroup(m, tokens)),
  )
  return [...fullMatches, ...partialMatches]
}

const POOL_BY_KIND: Record<PlanKind, PlanMeta[]> = {
  individual: allPlanMetas.filter((m) => planKind(m.program) === 'individual'),
  conjunto: allPlanMetas.filter((m) => planKind(m.program) === 'conjunto'),
}

const KIND_LABEL: Record<PlanKind, string> = { individual: 'Carrera', conjunto: 'Plan conjunto' }

export default function PlanSearchBar({
  onSelect,
  kind,
  size = 'md',
  placeholder = 'Buscar por carrera, código o generación...',
}: Props) {
  const isLarge = size === 'lg'
  const [query, setQuery] = useState('')
  const [areaStep, setAreaStep] = useState<PlanGroup | null>(null)

  const results = useMemo(() => searchMetas(kind ? POOL_BY_KIND[kind] : allPlanMetas, query), [kind, query])

  // Si no hay resultados de este tipo pero sí del otro (ej. "economía y derecho" en el
  // buscador de carreras), se le indica al alumno el otro buscador en vez de "Sin resultados".
  const otherKind: PlanKind | null = kind ? (kind === 'individual' ? 'conjunto' : 'individual') : null
  const otherKindCount = useMemo(() => {
    if (!otherKind || results.length > 0 || !query.trim()) return 0
    return new Set(searchMetas(POOL_BY_KIND[otherKind], query).map((m) => m.program)).size
  }, [otherKind, results.length, query])

  // "economía y ciencia política" en el buscador de carreras encuentra Economía y Ciencia
  // Política por separado; si existe un plan conjunto que las incluye a las dos, se avisa.
  const jointHint = useMemo(() => {
    const groups = splitGroups(query)
    if (kind !== 'individual' || groups.length < 2) return null
    const names = new Set(
      POOL_BY_KIND.conjunto
        .filter((m) => groups.every((tokens) => tokens.every((t) => haystackFor(m).includes(t))))
        .map((m) => programNames[m.program] ?? m.program),
    )
    return names.size > 0 ? Array.from(names) : null
  }, [kind, query])

  // Una fila por plan (programa + letra), no una por área: los planes con áreas de
  // concentración se repetían 3-5 veces casi idénticos. Map conserva el orden de `results`.
  const planGroups = useMemo(() => {
    const byKey = new Map<string, PlanGroup>()
    for (const meta of results) {
      const key = `${meta.program}-${meta.letter}`
      let group = byKey.get(key)
      if (!group) {
        group = { key, program: meta.program, letter: meta.letter, areas: areasByPlan[key] ?? [], matched: [] }
        byKey.set(key, group)
      }
      group.matched.push(meta)
    }
    return Array.from(byKey.values())
  }, [results])

  const select = (meta: PlanMeta) => {
    trackEvent('/plan/search-select', meta.filename.replace('-plan-estudios.json', ''))
    onSelect(meta)
    setQuery('')
    setAreaStep(null)
  }

  return (
    <div className="relative w-full">
      <div className="relative">
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={`absolute top-1/2 -translate-y-1/2 text-muted-soft pointer-events-none ${isLarge ? 'left-4 w-5 h-5' : 'left-3 w-4 h-4'}`}
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setAreaStep(null)
          }}
          placeholder={placeholder}
          aria-label={kind ? `Buscar ${KIND_LABEL[kind].toLowerCase()}` : 'Buscar plan de estudios'}
          className={`${input} ${isLarge ? '!h-14 !pl-12 !text-base !rounded-xl shadow-sm' : '!pl-9'}`}
        />
      </div>
      {areaStep ? (
        <div className={`${panelClass} ${isLarge ? 'max-h-[28rem]' : 'max-h-[26rem]'} p-3 sm:p-4`}>
          <AreaStep
            group={areaStep}
            onBack={() => setAreaStep(null)}
            onPick={(area) => select(metaFor(areaStep, area))}
          />
        </div>
      ) : (
        planGroups.length > 0 && (
          <ul className={`${panelClass} ${isLarge ? 'max-h-96' : 'max-h-80'} p-1`}>
            {jointHint && (
              <li className="m-1 mb-2 rounded-lg bg-surface-soft px-3 py-2 text-[12px] text-body">
                ¿Buscas el plan conjunto <strong className="font-medium text-ink">{jointHint.join(' o ')}</strong>?
                Está en el buscador de «{KIND_LABEL.conjunto}».
              </li>
            )}
            {planGroups.map((group) => {
              const choosesArea = group.areas.length > 0
              // La búsqueda ya apuntó a una sola área (ej. "actuaria seguros"): se elige directo.
              const directArea =
                choosesArea && group.matched.length === 1 && group.areas.length > 1 ? group.matched[0].area : undefined
              return (
                <li key={group.key}>
                  <button
                    onClick={() => {
                      if (!choosesArea) select(group.matched[0])
                      else if (directArea) select(metaFor(group, directArea))
                      else {
                        trackEvent('/plan/area-step', group.key)
                        setAreaStep(group)
                      }
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-soft"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[11px] text-muted whitespace-nowrap">{group.key}</span>
                      <span className="text-sm font-medium text-ink">
                        {programNames[group.program] ?? group.program}
                      </span>
                    </div>
                    {directArea && (
                      <div className="text-[13px] text-body">Área de concentración: {areaDisplayName(directArea)}</div>
                    )}
                    <div className="text-[12px] text-muted">
                      {shortGeneration(planGenerations[group.key])}
                      {choosesArea && !directArea && (
                        <span className="text-primary-active"> · {group.areas.length} áreas de concentración →</span>
                      )}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )
      )}
      {query.trim() && results.length === 0 && !areaStep && (
        <p className="text-[13px] text-muted mt-2">
          {otherKind && otherKindCount > 0
            ? otherKind === 'conjunto'
              ? `No es una carrera individual: ${otherKindCount === 1 ? 'hay 1 plan conjunto' : `hay ${otherKindCount} planes conjuntos`} con ese nombre. Búscalo en «${KIND_LABEL.conjunto}».`
              : `No es un plan conjunto: ${otherKindCount === 1 ? 'hay 1 carrera individual' : `hay ${otherKindCount} carreras individuales`} con ese nombre. Búscala en «${KIND_LABEL.individual}».`
            : 'Sin resultados.'}
        </p>
      )}
    </div>
  )
}

const panelClass =
  'absolute z-30 mt-2 w-full overflow-y-auto bg-canvas border border-hairline rounded-xl shadow-[0_8px_24px_rgba(20,20,19,0.10)]'

function metaFor(group: PlanGroup, area: string): PlanMeta {
  return {
    filename: buildPlanFilename(group.program, group.letter, area),
    program: group.program,
    letter: group.letter,
    area,
  }
}

/** Segundo paso para los planes con áreas de concentración (Actuaría, Economía...). */
function AreaStep({
  group,
  onBack,
  onPick,
}: {
  group: PlanGroup
  onBack: () => void
  onPick: (area: string) => void
}) {
  const shared = sharedSemestersByPlan[group.key] ?? 0
  const fallback = group.areas[0]
  const fallbackName = areaDisplayName(fallback)

  return (
    <div>
      <button onClick={onBack} className="text-[12px] text-muted hover:text-ink">
        ← Elegir otra carrera
      </button>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-sm font-medium text-ink">{programNames[group.program] ?? group.program}</span>
        <span className="font-mono text-[11px] text-muted">{group.key}</span>
      </div>
      <div className="text-[12px] text-muted">{shortGeneration(planGenerations[group.key])}</div>

      <p className="mt-3 font-serif text-[22px] leading-tight text-ink">¿Cuál es tu área de concentración?</p>
      <p className="mt-1 text-[13px] text-body">
        {shared >= 2
          ? `Del 1º al ${shared}º semestre las materias son iguales en todas las áreas; cambian a partir del ${shared + 1}º.`
          : 'Algunas materias cambian según el área que elijas.'}
      </p>

      <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {group.areas.map((area) => (
          <button
            key={area}
            onClick={() => onPick(area)}
            className="text-left px-3 py-2.5 rounded-lg border border-hairline text-sm font-medium text-ink hover:border-primary hover:bg-surface-soft transition-colors"
          >
            {areaDisplayName(area)}
          </button>
        ))}
      </div>

      <button
        onClick={() => onPick(fallback)}
        className="mt-2 w-full text-left px-3 py-2.5 rounded-lg bg-surface-soft hover:bg-surface-card transition-colors"
      >
        <span className="block text-sm font-medium text-ink">Todavía no la elijo</span>
        <span className="block text-[12px] text-muted">
          {shared >= 2
            ? `Te mostramos «${fallbackName}» por ahora. Como los primeros ${shared} semestres son iguales, puedes marcar tu avance y cambiar de área después sin perderlo.`
            : `Te mostramos «${fallbackName}» por ahora; puedes cambiarla después desde el selector de carrera, arriba a la derecha.`}
        </span>
      </button>
    </div>
  )
}
