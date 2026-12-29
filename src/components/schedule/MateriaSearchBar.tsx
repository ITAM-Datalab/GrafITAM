import { useMemo, useState } from 'react'
import type { ScheduleData } from '../../types/schedule'
import { searchMaterias } from '../../algorithms/materiaSearch'
import { input, popover } from '../ui/styles'
import { toTitleCase } from './format'

interface Props {
  trackedCourseIds: string[]
  /** Catálogo del periodo de la pestaña donde vive el buscador (cada pestaña tiene el suyo). */
  groupsByCourse: ScheduleData
  /** Agrega la materia a la lista de buscadas de esa pestaña. */
  onAdd: (courseId: string) => void
  /** Se llama tras agregar la materia; `profesores` solo viene si se encontró por profesor. */
  onAdded?: (courseId: string, profesores: string[]) => void
}

const MAX_RESULTS = 30

export default function MateriaSearchBar({ trackedCourseIds, groupsByCourse, onAdd, onAdded }: Props) {
  const [query, setQuery] = useState('')

  const results = useMemo(
    () => searchMaterias(query, groupsByCourse, trackedCourseIds, MAX_RESULTS),
    [query, groupsByCourse, trackedCourseIds],
  )

  return (
    <div className="relative">
      <label htmlFor="materia-search" className="block text-[12px] font-medium text-muted mb-1.5">
        ¿Una optativa, otra materia o un profesor?
      </label>
      <input
        id="materia-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Busca por materia, clave o profesor…"
        className={`${input} !h-10 md:!h-9 md:!text-[13px]`}
      />
      {results.length > 0 && (
        <ul className={`absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto p-1 ${popover}`}>
          {results.map(({ courseId, nombre, profesores }) => (
            <li key={courseId}>
              <button
                onClick={() => {
                  onAdd(courseId)
                  onAdded?.(courseId, profesores)
                  setQuery('')
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-soft"
              >
                <span className="block text-[13px] text-ink">{toTitleCase(nombre || courseId)}</span>
                <span className="block font-mono text-[11px] text-muted">{courseId}</span>
                {profesores.length > 0 && (
                  <span className="block text-[12px] text-primary-active">
                    {profesores.slice(0, 2).map(toTitleCase).join(' · ')}
                    {profesores.length > 2 && ` +${profesores.length - 2}`}
                  </span>
                )}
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
