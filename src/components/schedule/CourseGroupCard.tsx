import { useMemo } from 'react'
import type { ScheduleGroup } from '../../types/schedule'
import { groupByCrn, groupSessions, groupsOverlap } from '../../algorithms/scheduleOverlap'
import type { CourseColor } from './coursePalette'
import { formatHorario, summarizeCrn, toTitleCase } from './format'

interface Props {
  courseId: string
  name: string
  color: CourseColor
  groups: ScheduleGroup[]
  selectedCrn: string | undefined
  /** Filas seleccionadas de TODAS las materias (para detectar traslapes). */
  selectedGroupObjects: ScheduleGroup[]
  courseNames: Record<string, string>
  coreqNames: string[]
  /** CRN que el alumno quitó de las opciones del generador. */
  excludedCrns: string[]
  /** Por qué está en la lista si no viene del plan ("Agregada por búsqueda…"). */
  note?: string
  /** Profesores con los que se encontró la materia en el buscador. */
  tusProfesores: string[]
  /** El periodo no publica CRN: no mostrarlo. */
  sinCrn: boolean
  expanded: boolean
  onToggleExpand: () => void
  onSelect: (crn: string) => void
  onClear: () => void
  /** Sin esto no se ofrecen "No usar" / "Quitar todos" (Este semestre no tiene generador). */
  onExcludedChange?: (crns: string[]) => void
  onRemove?: () => void
  onPreview: (rows: ScheduleGroup[] | null) => void
}

/**
 * Tarjeta-acordeón de una materia en "Planear horario". Cerrada muestra el grupo
 * elegido (o el estado: sin grupo / todo choca / sin grupos este periodo); abierta
 * lista todos sus CRN para elegir, avisando con qué materia choca cada uno.
 */
export default function CourseGroupCard({
  courseId,
  name,
  color,
  groups,
  selectedCrn,
  selectedGroupObjects,
  courseNames,
  coreqNames,
  excludedCrns,
  note,
  tusProfesores,
  sinCrn,
  expanded,
  onToggleExpand,
  onSelect,
  onClear,
  onExcludedChange,
  onRemove,
  onPreview,
}: Props) {
  const crns = useMemo(() => Array.from(groupByCrn(groups).entries()), [groups])

  // Por CRN: nombres de las otras materias elegidas con las que se traslapa.
  const conflictsByCrn = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const [crn, rows] of crns) {
      const names = new Set<string>()
      for (const row of rows) {
        for (const other of selectedGroupObjects) {
          if (other.courseId !== courseId && groupsOverlap(other, row)) {
            names.add(courseNames[other.courseId] ?? other.courseId)
          }
        }
      }
      map.set(crn, Array.from(names))
    }
    return map
  }, [crns, selectedGroupObjects, courseId, courseNames])

  const selectedRows = selectedCrn ? (crns.find(([crn]) => crn === selectedCrn)?.[1] ?? null) : null
  const selectedConflicts = selectedCrn ? (conflictsByCrn.get(selectedCrn) ?? []) : []
  const options = crns.filter(([crn]) => !excludedCrns.includes(crn))
  const removedCount = crns.length - options.length
  const allConflict = options.length > 0 && options.every(([crn]) => (conflictsByCrn.get(crn) ?? []).length > 0)

  let status: { text: string; tone: 'ok' | 'pending' | 'error' | 'muted' }
  if (groups.length === 0) status = { text: 'Sin grupos este periodo', tone: 'muted' }
  else if (selectedRows && selectedConflicts.length > 0)
    status = { text: `Choca con ${selectedConflicts.join(', ')}`, tone: 'error' }
  else if (selectedRows)
    status = { text: `Grupo ${selectedRows[0].grupo} · ${summarizeCrn(selectedRows)}`, tone: 'ok' }
  else if (options.length === 0) status = { text: 'Quitaste todos sus grupos', tone: 'error' }
  else if (allConflict)
    status = {
      text: removedCount > 0 ? 'Los grupos que dejaste chocan con tu horario' : 'Todos sus grupos chocan con tu horario',
      tone: 'error',
    }
  else
    status = {
      text: `Elige grupo · ${removedCount > 0 ? `${options.length} de ${crns.length}` : crns.length} ${crns.length === 1 ? 'opción' : 'opciones'}`,
      tone: 'pending',
    }

  const toneClass = {
    ok: 'text-body',
    pending: 'text-primary-active',
    error: 'text-error',
    muted: 'text-muted',
  }[status.tone]

  return (
    <div id={`course-${courseId}`} className="rounded-xl bg-canvas border border-hairline overflow-hidden scroll-mt-4">
      <div className="flex items-stretch">
        <span aria-hidden className="w-1 flex-shrink-0" style={{ background: color.bg }} />
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="flex-1 min-w-0 flex items-start gap-3 text-left px-3.5 py-3 hover:bg-surface-soft transition-colors"
        >
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-medium text-ink leading-snug">{name}</span>
            <span className="block font-mono text-[11px] text-muted mt-0.5">{courseId}</span>
            <span className={`mt-1.5 flex items-center gap-1.5 text-[13px] ${toneClass}`}>
              {status.tone === 'ok' && (
                <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-3.5 h-3.5 text-success flex-shrink-0">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              {status.tone === 'error' && <span aria-hidden className="flex-shrink-0">⚠</span>}
              <span className="truncate">{status.text}</span>
            </span>
          </span>
          {groups.length > 0 && (
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`w-4 h-4 mt-1 flex-shrink-0 text-muted transition-transform ${expanded ? 'rotate-180' : ''}`}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          )}
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            title="Quitar materia"
            aria-label={`Quitar ${name}`}
            className="px-3 text-muted hover:text-error hover:bg-surface-soft"
          >
            ×
          </button>
        )}
      </div>

      {(coreqNames.length > 0 || note) && (
        <div className="px-4 pb-2 -mt-1 space-y-0.5 text-[12px] text-muted">
          {coreqNames.length > 0 && <div>⚭ Correquisito: se lleva junto con {coreqNames.join(', ')}</div>}
          {note && <div>{note}</div>}
        </div>
      )}

      {expanded && onExcludedChange && crns.length > 1 && (
        <div className="px-4 pb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-[12px] text-muted">
          <span className="w-full">Toca un grupo para fijarlo tú, o quita los que no quieras.</span>
          <span>
            Para generar: <strong className="font-semibold text-ink">{options.length}</strong> de {crns.length} grupos
          </span>
          <span className="flex gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={() => onExcludedChange([])}
              disabled={removedCount === 0}
              className="font-medium text-primary-active hover:underline underline-offset-2 disabled:text-muted-soft disabled:no-underline"
            >
              Usar todos
            </button>
            <button
              type="button"
              onClick={() => onExcludedChange(crns.map(([crn]) => crn))}
              disabled={options.length === 0}
              className="font-medium text-primary-active hover:underline underline-offset-2 disabled:text-muted-soft disabled:no-underline"
            >
              Quitar todos
            </button>
          </span>
        </div>
      )}

      {expanded && groups.length > 0 && (
        <div role="radiogroup" aria-label={`Grupos de ${name}`} className="px-3 pb-3 pt-1 space-y-1.5">
          {crns.map(([crn, rows]) => {
            const isSelected = selectedCrn === crn
            const isExcluded = excludedCrns.includes(crn)
            const esTuProfesor = rows.some((r) => tusProfesores.includes(r.profesor))
            const conflicts = conflictsByCrn.get(crn) ?? []
            const hasConflict = conflicts.length > 0
            const first = rows[0]

            return (
              <div
                key={crn}
                className="flex items-stretch rounded-lg overflow-hidden"
                style={{
                  background: isSelected ? color.tint : isExcluded ? '#f5f0e8' : undefined,
                  border: hasConflict && !isSelected && !isExcluded
                    ? '1px dashed rgba(198, 69, 69, 0.55)'
                    : `1px solid ${isSelected ? color.bg : '#e6dfd8'}`,
                }}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onPreview(null)
                    if (isSelected) onClear()
                    else onSelect(crn)
                  }}
                  onMouseEnter={() => onPreview(rows)}
                  onMouseLeave={() => onPreview(null)}
                  onFocus={() => onPreview(rows)}
                  onBlur={() => onPreview(null)}
                  className={`flex-1 min-w-0 flex items-start gap-3 text-left rounded-lg pl-3 pr-2 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 ${
                    isExcluded ? 'opacity-55' : ''
                  }`}
                >
                  <span
                    aria-hidden
                    className="mt-0.5 w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center"
                    style={{ border: `1.5px solid ${isSelected ? color.bg : '#8e8b82'}` }}
                  >
                    {isSelected && <span className="w-2 h-2 rounded-full" style={{ background: color.bg }} />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`text-[13px] font-medium text-ink ${isExcluded ? 'line-through' : ''}`}>
                        Grupo {first.grupo}
                        {esTuProfesor && (
                          <span className="ml-2 inline-block rounded-full bg-primary/15 px-2 text-[11px] text-primary-active">
                            Tu profesor
                          </span>
                        )}
                      </span>
                      {!sinCrn && <span className="font-mono text-[11px] text-muted">CRN {crn}</span>}
                    </span>
                    {groupSessions(rows).map((session, i) => (
                      <span key={i} className="block text-[13px] text-body mt-0.5">
                        <span className="font-medium">{session.dias}</span> {formatHorario(session.horario)}
                        {session.salon && <span className="text-muted"> · {session.salon}</span>}
                        <span className="block text-[12px] text-muted truncate">
                          {session.profesores.map(toTitleCase).join(' / ') || 'Profesor por asignar'}
                        </span>
                      </span>
                    ))}
                    {hasConflict && !isExcluded && (
                      <span className="block mt-1 text-[12px] font-medium text-error">
                        Choca con {conflicts.join(', ')}
                      </span>
                    )}
                  </span>
                </button>
                {onExcludedChange && (
                  <button
                    type="button"
                    onClick={() => {
                      onPreview(null)
                      onExcludedChange(isExcluded ? excludedCrns.filter((c) => c !== crn) : [...excludedCrns, crn])
                    }}
                    aria-label={isExcluded ? `Volver a usar el grupo ${first.grupo}` : `No usar el grupo ${first.grupo}`}
                    title={isExcluded ? 'El generador lo podrá usar otra vez' : 'El generador no usará este grupo'}
                    className={`flex-shrink-0 w-[58px] px-1 text-[12px] leading-tight font-medium rounded-lg hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 ${
                      isExcluded ? 'text-primary-active' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {isExcluded ? 'Usar' : 'No usar'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
