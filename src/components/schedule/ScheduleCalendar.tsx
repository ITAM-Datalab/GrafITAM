import { useMemo } from 'react'
import type { ScheduleGroup } from '../../types/schedule'
import { parseDias, parseHorario, groupsOverlap, groupSessions, type CrnSession } from '../../algorithms/scheduleOverlap'
import { layoutDayBlocks } from '../../algorithms/calendarLayout'
import { getCourseColor } from './coursePalette'
import { formatHorario, toTitleCase } from './format'

const WEEKDAYS = ['LU', 'MA', 'MI', 'JU', 'VI'] as const
const DAY_NAMES: Record<string, string> = {
  LU: 'Lunes',
  MA: 'Martes',
  MI: 'Miércoles',
  JU: 'Jueves',
  VI: 'Viernes',
  SA: 'Sábado',
}
const DEFAULT_START_HOUR = 7
const DEFAULT_END_HOUR = 21
const MIN_VISIBLE_HOURS = 9
const PX_PER_MIN = 1

interface Props {
  /** Filas seleccionadas (una o más por materia). */
  groups: ScheduleGroup[]
  /** Filas del grupo bajo el mouse en la lista: se dibujan como "fantasma". */
  previewGroups?: ScheduleGroup[] | null
  /**
   * Todas las filas posibles de las materias en seguimiento. Solo se usan para
   * fijar el rango de horas y si aparece el sábado, para que el calendario no
   * cambie de tamaño al pasar el mouse por la lista.
   */
  rangeGroups: ScheduleGroup[]
  orderedCourseIds: string[]
  courseNames: Record<string, string>
  /** El periodo no publica CRN: `crn` es el número de grupo y no debe mostrarse como CRN. */
  sinCrn?: boolean
  onBlockClick?: (courseId: string) => void
}

interface Block {
  courseId: string
  crn: string
  nombre: string
  session: CrnSession
  dia: string
  inicio: number
  fin: number
  hasConflict: boolean
}

/** Convierte filas (posiblemente varias por CRN) en un bloque por sesión y día. */
function toBlocks(rows: ScheduleGroup[], others: ScheduleGroup[]): Block[] {
  // Agrupar primero por courseId+crn y luego por (horario, dias) para no dibujar
  // un bloque separado por cada profesor (team-teaching).
  const byGroup = new Map<string, ScheduleGroup[]>()
  for (const g of rows) {
    const key = `${g.courseId}|${g.crn}`
    const list = byGroup.get(key) ?? []
    list.push(g)
    byGroup.set(key, list)
  }
  return Array.from(byGroup.values()).flatMap((list) => {
    const first = list[0]
    return groupSessions(list).flatMap((session) => {
      const { inicio, fin } = parseHorario(session.horario)
      const hasConflict = others.some(
        (other) =>
          other.courseId !== first.courseId &&
          groupsOverlap(other, { ...first, horario: session.horario, dias: session.dias }),
      )
      return parseDias(session.dias).map((dia) => ({
        courseId: first.courseId,
        crn: first.crn,
        nombre: first.nombre,
        session,
        dia,
        inicio,
        fin,
        hasConflict,
      }))
    })
  })
}

export default function ScheduleCalendar({
  groups,
  previewGroups,
  rangeGroups,
  orderedCourseIds,
  courseNames,
  sinCrn = false,
  onBlockClick,
}: Props) {
  const { startHour, endHour, dias } = useMemo(() => {
    const all = [...rangeGroups, ...groups]
    let minStart = Infinity
    let maxEnd = -Infinity
    let usesSaturday = false
    for (const g of all) {
      const { inicio, fin } = parseHorario(g.horario)
      if (fin <= inicio) continue
      minStart = Math.min(minStart, inicio)
      maxEnd = Math.max(maxEnd, fin)
      if (parseDias(g.dias).includes('SA')) usesSaturday = true
    }
    let start = Number.isFinite(minStart) ? Math.min(DEFAULT_START_HOUR, Math.floor(minStart / 60)) : DEFAULT_START_HOUR
    let end = Number.isFinite(maxEnd) ? Math.ceil(maxEnd / 60) : DEFAULT_END_HOUR
    end = Math.max(end, start + MIN_VISIBLE_HOURS)
    start = Math.max(0, start)
    end = Math.min(24, end)
    return { startHour: start, endHour: end, dias: usesSaturday ? [...WEEKDAYS, 'SA'] : [...WEEKDAYS] }
  }, [rangeGroups, groups])

  const blocks = useMemo(() => toBlocks(groups, groups), [groups])
  const previewBlocks = useMemo(
    () => (previewGroups && previewGroups.length > 0 ? toBlocks(previewGroups, groups) : []),
    [previewGroups, groups],
  )
  const previewCourseId = previewGroups?.[0]?.courseId ?? null

  const totalMinutes = (endHour - startHour) * 60
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i)
  const top = (minutes: number) => (minutes - startHour * 60) * PX_PER_MIN

  return (
    <div className="relative">
      {/* En celular los 5 días caben en el ancho (sin scroll lateral); desde md hay un ancho mínimo cómodo. */}
      <div
        className="grid rounded-xl border border-hairline bg-canvas overflow-hidden md:min-w-[520px]"
        style={{ gridTemplateColumns: `44px repeat(${dias.length}, minmax(0, 1fr))` }}
      >
        <div className="sticky top-0 z-20 bg-canvas border-b border-hairline" />
        {dias.map((d) => (
          <div
            key={d}
            className="sticky top-0 z-20 bg-canvas text-center py-3 border-b border-l border-hairline text-[13px] font-medium text-ink"
          >
            <span className="hidden md:inline">{DAY_NAMES[d]}</span>
            <span className="md:hidden">{d}</span>
          </div>
        ))}

        <div className="relative" style={{ height: totalMinutes * PX_PER_MIN }}>
          {hours
            .filter((hour) => hour < endHour)
            .map((hour) => (
              <div
                key={hour}
                className="absolute right-2 text-[11px] text-muted-soft tabular-nums"
                // La primera hora va pegada al borde superior (no centrada en la línea) para no recortarse.
                style={{ top: hour === startHour ? 3 : top(hour * 60) - 7 }}
              >
                {hour}:00
              </div>
            ))}
        </div>

        {dias.map((dia) => {
          const dayBlocks = blocks.filter((b) => b.dia === dia)
          const layout = layoutDayBlocks(dayBlocks, (b) => ({ inicio: b.inicio, fin: b.fin }))
          const dayPreview = previewBlocks.filter((b) => b.dia === dia)

          return (
            <div
              key={dia}
              className="relative border-l border-hairline"
              style={{
                height: totalMinutes * PX_PER_MIN,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent, transparent ${60 * PX_PER_MIN - 1}px, #ebe6df ${60 * PX_PER_MIN - 1}px, #ebe6df ${60 * PX_PER_MIN}px)`,
              }}
            >
              {layout.map(({ item: b, left, width }, i) => {
                const color = getCourseColor(b.courseId, orderedCourseIds)
                const nombre = courseNames[b.courseId] ?? b.nombre
                const profesores = b.session.profesores.map(toTitleCase).join(' / ')
                const height = Math.max((b.fin - b.inicio) * PX_PER_MIN, 28)
                const compact = height < 50
                const isBeingReplaced = previewCourseId === b.courseId

                return (
                  <button
                    type="button"
                    key={`${b.crn}-${dia}-${i}`}
                    onClick={() => onBlockClick?.(b.courseId)}
                    title={`${nombre}\n${formatHorario(b.session.horario)} · ${b.session.salon || 'Salón por asignar'}\n${profesores || 'Profesor por asignar'}\n${sinCrn ? '' : `CRN ${b.crn}`}`}
                    className="absolute text-left rounded-md overflow-hidden transition-[box-shadow,opacity] hover:shadow-[0_2px_8px_rgba(20,20,19,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                    style={{
                      top: top(b.inicio) + 1,
                      height: height - 2,
                      left: `calc(${left * 100}% + 3px)`,
                      width: `calc(${width * 100}% - 6px)`,
                      background: color.tint,
                      borderLeft: `4px solid ${color.bg}`,
                      boxShadow: b.hasConflict ? 'inset 0 0 0 2px #c64545' : undefined,
                      opacity: isBeingReplaced ? 0.35 : 1,
                    }}
                  >
                    <div className={`px-1 md:px-2 ${compact ? 'py-1' : 'py-1.5'}`}>
                      <div
                        className={`text-[11px] md:text-[12px] font-semibold leading-tight text-ink break-words hyphens-auto ${compact ? 'truncate' : 'line-clamp-3 md:line-clamp-2'}`}
                      >
                        {nombre}
                      </div>
                      {!compact && (
                        <div className="hidden sm:block mt-0.5 text-[11px] leading-tight text-body truncate">
                          {formatHorario(b.session.horario)}
                          {b.session.salon ? ` · ${b.session.salon}` : ''}
                        </div>
                      )}
                      {b.hasConflict && !compact && (
                        <div className="mt-0.5 text-[11px] font-medium leading-tight text-error">Traslape</div>
                      )}
                    </div>
                  </button>
                )
              })}

              {dayPreview.map((b, i) => {
                const color = getCourseColor(b.courseId, orderedCourseIds)
                const nombre = courseNames[b.courseId] ?? b.nombre
                const height = Math.max((b.fin - b.inicio) * PX_PER_MIN, 28)
                return (
                  <div
                    key={`preview-${b.crn}-${dia}-${i}`}
                    aria-hidden
                    className="absolute z-10 rounded-md pointer-events-none px-2 py-1.5"
                    style={{
                      top: top(b.inicio) + 1,
                      height: height - 2,
                      left: 3,
                      right: 3,
                      // Opaco: si se encima a un bloque elegido, que no se lean los dos textos a la vez.
                      background: color.tint,
                      boxShadow: '0 4px 14px rgba(20,20,19,0.12)',
                      border: `2px dashed ${b.hasConflict ? '#c64545' : color.bg}`,
                    }}
                  >
                    <div className="text-[12px] font-semibold leading-tight text-ink truncate">{nombre}</div>
                    {height >= 50 && (
                      <div
                        className={`mt-0.5 text-[11px] leading-tight truncate ${b.hasConflict ? 'text-error font-medium' : 'text-body'}`}
                      >
                        {b.hasConflict ? 'Chocaría con tu horario' : formatHorario(b.session.horario)}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      {blocks.length === 0 && previewBlocks.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center px-6">
          <div className="max-w-xs text-center rounded-xl bg-canvas/90 px-5 py-4">
            <p className="font-serif text-2xl text-ink">Tu semana aparecerá aquí</p>
            <p className="mt-1 text-[13px] text-muted">
              Pasa el mouse por un grupo para ver cómo quedaría, o usa «Auto-completar».
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
