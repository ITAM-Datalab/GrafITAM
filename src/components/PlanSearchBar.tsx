import { useMemo, useState } from 'react'
import { allPlanMetas, buildPlanFilename, programNames, planGenerations } from '../data/planIndex'
import type { PlanMeta } from '../types/curriculum'
import { searchPlans } from '../algorithms/planSearch'
import { trackEvent } from '../lib/analytics'

interface Props {
  onSelect: (meta: PlanMeta) => void
  /**
   * Móvil (hoja de búsqueda): ocupa todo el ancho, los resultados van en el flujo normal
   * (no flotando sobre el contenido) y las filas son más altas para el dedo.
   */
  fullWidth?: boolean
  autoFocus?: boolean
}

export default function PlanSearchBar({ onSelect, fullWidth = false, autoFocus = false }: Props) {
  const [query, setQuery] = useState('')

  const results = useMemo(
    () => searchPlans(query, allPlanMetas, programNames, planGenerations),
    [query],
  )

  return (
    <div className={fullWidth ? 'relative w-full' : 'relative flex-1 min-w-[220px] max-w-sm'}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Carrera, código o generación"
        autoFocus={autoFocus}
        className={`w-full border border-itam-muted/40 rounded px-2 ${fullWidth ? 'py-2.5' : 'py-1'} text-base md:text-sm bg-white focus:outline-none focus:ring-1 focus:ring-itam-core`}
        style={{ color: '#0D3B2E' }}
      />
      {results.length > 0 && (
        <ul
          className={
            fullWidth
              ? 'mt-2 w-full overflow-y-auto bg-white border border-itam-muted/40 rounded'
              : 'absolute z-10 mt-1 w-full max-h-80 overflow-y-auto bg-white border border-itam-muted/40 rounded shadow-lg'
          }
        >
          {results.map((meta) => {
            const filename = buildPlanFilename(meta.program, meta.letter, meta.area)
            return (
              <li key={filename} className="border-b border-itam-muted/20 last:border-b-0">
                <button
                  onClick={() => {
                    trackEvent('/plan/search-select', filename.replace('-plan-estudios.json', ''))
                    onSelect(meta)
                    setQuery('')
                  }}
                  className={`w-full text-left hover:bg-itam-muted/10 ${fullWidth ? 'px-3 py-3 text-sm' : 'px-2 py-1.5 text-xs'}`}
                  style={{ color: '#0D3B2E' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono opacity-60">
                      {meta.program}-{meta.letter}
                    </span>
                    <span className="font-semibold">{programNames[meta.program] ?? meta.program}</span>
                  </div>
                  {meta.area && <div className="opacity-70">{meta.area}</div>}
                  <div className="opacity-50">{planGenerations[`${meta.program}-${meta.letter}`]}</div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {query.trim() && results.length === 0 && (
        <p className="text-xs opacity-50 mt-1" style={{ color: '#0D3B2E' }}>
          Sin resultados.
        </p>
      )}
    </div>
  )
}
