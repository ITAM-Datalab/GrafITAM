import { useMemo, useState } from 'react'
import type { ScheduleData } from '../../types/schedule'
import { searchMaterias } from '../../algorithms/materiaSearch'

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
    <div className="mb-3">
      <label className="block text-xs font-semibold mb-1 text-itam-dark">
        Buscar materia o profesor (ej. EST-24124)
      </label>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Clave, nombre de materia o profesor"
        className="w-full text-base md:text-xs border border-itam-muted/50 rounded p-2"
      />
      {results.length > 0 && (
        <ul className="mt-1 border border-itam-muted/50 rounded overflow-y-auto max-h-72">
          {results.map(({ courseId, nombre, profesores }) => (
            <li key={courseId} className="border-b border-itam-muted/30 last:border-b-0">
              <button
                onClick={() => {
                  onAdd(courseId)
                  onAdded?.(courseId, profesores)
                  setQuery('')
                }}
                className="w-full text-left text-xs px-2 py-1.5 hover:bg-itam-muted/10"
              >
                <span className="font-mono opacity-60">{courseId}</span> {nombre}
                {profesores.length > 0 && (
                  <div className="text-[10px] opacity-70">
                    {profesores.slice(0, 2).join(' · ')}
                    {profesores.length > 2 && ` +${profesores.length - 2}`}
                  </div>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim() && results.length === 0 && (
        <p className="text-xs opacity-50 text-itam-dark mt-1">Sin resultados para ese periodo.</p>
      )}
    </div>
  )
}
