import { useMemo, useState, type CSSProperties } from 'react'
import type { ScheduleGroup } from '../../types/schedule'
import { parseDias, parseHorario, groupSessions, type CrnSession } from '../../algorithms/scheduleOverlap'
import { getCourseColor } from './coursePalette'
import { formatHorario, toTitleCase } from './format'

// Mismo formato que la tira de materias oficial de ITACA (y que el Excel de
// scheduleExport.ts): franjas de 30 min de 07:00 a 22:00, lunes a sábado.
const DIAS = ['LU', 'MA', 'MI', 'JU', 'VI', 'SA'] as const
const DAY_HEADERS: Record<string, string> = {
  LU: 'LUNES',
  MA: 'MARTES',
  MI: 'MIÉRCOLES',
  JU: 'JUEVES',
  VI: 'VIERNES',
  SA: 'SÁBADO',
}
const START_MIN = 7 * 60
const END_MIN = 22 * 60
const SLOT_MIN = 30
const SLOTS = Array.from({ length: (END_MIN - START_MIN) / SLOT_MIN }, (_, i) => START_MIN + i * SLOT_MIN)

const ERROR_TINT = '#f8dedb'
const ERROR = '#c64545'

interface Entry {
  courseId: string
  grupo: string
  crn: string
  nombre: string
  session: CrnSession
}

interface Props {
  groups: ScheduleGroup[]
  previewGroups?: ScheduleGroup[] | null
  orderedCourseIds: string[]
  courseNames: Record<string, string>
  /** El periodo no publica CRN: `crn` es el número de grupo y no debe mostrarse como CRN. */
  sinCrn?: boolean
  onCellClick?: (courseId: string) => void
}

const pad = (n: number) => String(n).padStart(2, '0')
const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`

/** Clave como en la tira oficial: "ADM-15532-003". */
const tiraCode = (e: Entry) => `${e.courseId}-${e.grupo}`

/** Reparte filas (una o varias por CRN) en las celdas de 30 min que ocupan: clave "LU|540". */
function buildCells(rows: ScheduleGroup[]): Map<string, Entry[]> {
  const byGroup = new Map<string, ScheduleGroup[]>()
  for (const g of rows) {
    const key = `${g.courseId}|${g.crn}`
    byGroup.set(key, [...(byGroup.get(key) ?? []), g])
  }
  const cells = new Map<string, Entry[]>()
  for (const list of byGroup.values()) {
    const first = list[0]
    // groupSessions colapsa las filas repetidas por team-teaching en una sola sesión.
    for (const session of groupSessions(list)) {
      const { inicio, fin } = parseHorario(session.horario)
      for (const dia of parseDias(session.dias)) {
        for (const slot of SLOTS) {
          if (slot < fin && slot + SLOT_MIN > inicio) {
            const key = `${dia}|${slot}`
            const entry: Entry = { courseId: first.courseId, grupo: first.grupo, crn: first.crn, nombre: first.nombre, session }
            cells.set(key, [...(cells.get(key) ?? []), entry])
          }
        }
      }
    }
  }
  return cells
}

/**
 * Horario con el mismo formato que la "tira de materias" oficial: tabla de franjas
 * de media hora y la clave-grupo de la materia en cada celda que ocupa.
 */
export default function ScheduleTira({ groups, previewGroups, orderedCourseIds, courseNames, sinCrn = false, onCellClick }: Props) {
  const [hoveredCourse, setHoveredCourse] = useState<string | null>(null)
  const cells = useMemo(() => buildCells(groups), [groups])
  const previewCells = useMemo(() => buildCells(previewGroups ?? []), [previewGroups])
  const previewCourseId = previewGroups?.[0]?.courseId ?? null
  const isEmpty = groups.length === 0 && !previewGroups?.length

  const describe = (e: Entry) =>
    `${courseNames[e.courseId] ?? e.nombre}\n${tiraCode(e)}${sinCrn ? '' : ` · CRN ${e.crn}`}\n${e.session.dias} ${formatHorario(e.session.horario)} · ${e.session.salon || 'Salón por asignar'}\n${e.session.profesores.map(toTitleCase).join(' / ') || 'Profesor por asignar'}`

  return (
    <div className="relative">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] table-fixed border-separate border-spacing-[3px] text-[11px] md:text-[12px] tabular-nums">
          <thead>
            <tr>
              <th className="w-[104px] h-8 px-2 rounded-[3px] border border-[#d6cfc4] bg-surface-card font-medium text-ink">
                HORA
              </th>
              {DIAS.map((dia) => (
                <th
                  key={dia}
                  className="h-8 px-2 rounded-[3px] border border-[#d6cfc4] bg-surface-card font-medium text-ink"
                >
                  {DAY_HEADERS[dia]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SLOTS.map((slot) => (
              <tr key={slot}>
                <td className="h-[26px] px-2 rounded-[3px] border border-[#d6cfc4] bg-canvas text-body whitespace-nowrap">
                  {hhmm(slot)}-{hhmm(slot + SLOT_MIN)}
                </td>
                {DIAS.map((dia) => {
                  const key = `${dia}|${slot}`
                  const preview = previewCells.get(key)?.[0] ?? null
                  // Lo ya elegido de la materia en vista previa se va a reemplazar: se atenúa.
                  const selected = cells.get(key) ?? []
                  const others = selected.filter((e) => e.courseId !== previewCourseId)
                  const distinctCourses = new Set(selected.map((e) => e.courseId))

                  let label = ''
                  let title = ''
                  let courseId: string | null = null
                  let style: CSSProperties = {}

                  if (preview) {
                    const color = getCourseColor(preview.courseId, orderedCourseIds)
                    const clash = others.length > 0
                    courseId = preview.courseId
                    label = clash ? `⚠ ${tiraCode(preview)}` : tiraCode(preview)
                    title = clash
                      ? `Chocaría con ${others.map((e) => courseNames[e.courseId] ?? e.courseId).join(', ')}\n\n${describe(preview)}`
                      : describe(preview)
                    style = {
                      background: clash ? ERROR_TINT : color.tint,
                      outline: `2px dashed ${clash ? ERROR : color.bg}`,
                      outlineOffset: -2,
                      color: clash ? ERROR : undefined,
                      fontWeight: 600,
                    }
                  } else if (distinctCourses.size > 1) {
                    courseId = selected[0].courseId
                    label = `⚠ ${selected.map(tiraCode).join(' / ')}`
                    title = `Traslape:\n\n${selected.map(describe).join('\n\n')}`
                    style = { background: ERROR_TINT, color: ERROR, fontWeight: 600 }
                  } else if (selected.length > 0) {
                    const entry = selected[0]
                    const color = getCourseColor(entry.courseId, orderedCourseIds)
                    courseId = entry.courseId
                    label = tiraCode(entry)
                    title = describe(entry)
                    style = {
                      background: color.tint,
                      boxShadow: `inset 3px 0 0 ${color.bg}`,
                      opacity: previewCourseId === entry.courseId ? 0.35 : 1,
                    }
                  }

                  if (courseId && hoveredCourse === courseId && !preview) {
                    style = { ...style, outline: `2px solid ${getCourseColor(courseId, orderedCourseIds).bg}`, outlineOffset: -2 }
                  }

                  return (
                    <td
                      key={dia}
                      title={title || undefined}
                      onClick={courseId ? () => onCellClick?.(courseId!) : undefined}
                      onMouseEnter={courseId ? () => setHoveredCourse(courseId) : undefined}
                      onMouseLeave={courseId ? () => setHoveredCourse(null) : undefined}
                      className={`h-[26px] max-w-0 px-1.5 md:px-2 rounded-[3px] border border-[#d6cfc4] bg-canvas text-ink whitespace-nowrap overflow-hidden text-ellipsis ${courseId ? 'cursor-pointer' : ''}`}
                      style={style}
                    >
                      {label}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isEmpty && (
        <div className="pointer-events-none absolute inset-x-0 top-28 flex justify-center px-6">
          <div className="max-w-xs text-center rounded-xl bg-canvas/95 border border-hairline px-5 py-4 shadow-sm">
            <p className="font-serif text-2xl text-ink">Tu tira aparecerá aquí</p>
            <p className="mt-1 text-[13px] text-muted">
              Igual que en tu tira de materias del ITAM. Pasa el mouse por un grupo para ver cómo quedaría, o usa
              «Auto-completar».
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
