import { useMemo, useState } from 'react'
import { useScheduleStore } from '../../store/scheduleStore'
import { input, popover } from '../ui/styles'
import { toTitleCase } from './format'

interface Props {
  trackedCourseIds: string[]
}

const MAX_RESULTS = 15

export default function MateriaSearchBar({ trackedCourseIds }: Props) {
  const groupsByCourse = useScheduleStore((s) => s.groupsByCourse)
  const addManualCourse = useScheduleStore((s) => s.addManualCourse)
  const [query, setQuery] = useState('')

  const results = useMemo(() => {
    const q = query.trim().toUpperCase()
    if (!q) return []
    const tracked = new Set(trackedCourseIds)
    return Object.keys(groupsByCourse)
      .filter((id) => !tracked.has(id))
      .filter((id) => {
        const nombre = groupsByCourse[id][0]?.nombre ?? ''
        return id.toUpperCase().includes(q) || nombre.toUpperCase().includes(q)
      })
      .slice(0, MAX_RESULTS)
  }, [query, groupsByCourse, trackedCourseIds])

  return (
    <div className="relative">
      <label htmlFor="materia-search" className="block text-[12px] font-medium text-muted mb-1.5">
        ¿Una optativa u otra materia que no sale en tu plan?
      </label>
      <input
        id="materia-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Agregar materia por nombre o clave…"
        className={`${input} !h-9 !text-[13px]`}
      />
      {results.length > 0 && (
        <ul className={`absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto p-1 ${popover}`}>
          {results.map((id) => (
            <li key={id}>
              <button
                onClick={() => {
                  addManualCourse(id)
                  setQuery('')
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-soft"
              >
                <span className="block text-[13px] text-ink">{toTitleCase(groupsByCourse[id][0]?.nombre ?? id)}</span>
                <span className="block font-mono text-[11px] text-muted">{id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim() && results.length === 0 && (
        <p className="text-[12px] text-muted mt-1.5">Sin resultados para este periodo.</p>
      )}
    </div>
  )
}
