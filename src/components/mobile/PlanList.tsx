import { useMemo, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import {
  COURSE_STATE_STYLES,
  computeCourseState,
  courseStateFlags,
  type CourseVisualState,
} from '../../algorithms/courseStatus'
import { firstPendingSemester, groupBySemester } from '../../algorithms/semesterGroups'

interface Props {
  onSelectCourse: (courseId: string) => void
}

interface MarkProps {
  icon: string
  label: string
  color: string
  active: boolean
  anyActive: boolean
  onLightText: boolean
  onClick: () => void
}

/** Igual que el botón del nodo del grafo: solo el activo muestra su nombre; ≥ 44 px de alto. */
function MarkButton({ icon, label, color, active, anyActive, onLightText, onClick }: MarkProps) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`${active || !anyActive ? 'flex-1' : 'flex-none w-14'} min-h-[44px] rounded text-sm font-semibold whitespace-nowrap`}
      style={{
        background: active ? color : 'transparent',
        color: active ? '#FCFAF8' : '#8CA699',
        // Sobre la tarjeta verde (Aprobada) el borde del botón activo se pierde: se pinta claro.
        border: `1px solid ${active && onLightText ? '#FCFAF8' : active ? color : '#8CA699'}`,
      }}
    >
      {active ? `${icon} ${label}` : icon}
    </button>
  )
}

const STATE_LABEL: Record<CourseVisualState, string> = {
  error: 'Revisar',
  aprobada: 'Aprobada',
  llevando: 'Llevando',
  planeada: 'Planeada',
  disponible: 'Disponible',
  disponibleSiPasas: 'Si pasas',
  normal: '',
}

/**
 * Plan como lista por semestre (vista principal en móvil). Cada tarjeta usa los mismos
 * colores que el nodo del grafo (`COURSE_STATE_STYLES`). Abre el primer semestre con
 * materias pendientes; el resto va colapsado. Montar con `key={activePlan}` para que al
 * cambiar de plan se recalcule cuál abrir.
 */
export default function PlanList({ onSelectCourse }: Props) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const validationErrors = useCurriculumStore((s) => s.validationErrors)
  const showAvailable = useCurriculumStore((s) => s.showAvailable)
  const toggleApproval = useCurriculumStore((s) => s.toggleApproval)
  const toggleLlevando = useCurriculumStore((s) => s.toggleLlevando)
  const togglePlanned = useCurriculumStore((s) => s.togglePlanned)

  const groups = useMemo(() => (planData ? groupBySemester(planData, userState) : []), [planData, userState])
  const [open, setOpen] = useState<Set<number>>(() => {
    const first = firstPendingSemester(groups, userState)
    return new Set(first === null ? [] : [first])
  })

  if (!planData) return null

  const toggle = (sem: number) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(sem)) next.delete(sem)
      else next.add(sem)
      return next
    })

  return (
    <div className="h-full overflow-y-auto px-3 py-3 flex flex-col gap-2">
      {groups.map((g) => {
        const isOpen = open.has(g.semestre)
        const aprobadas = g.courses.filter((c) => userState[c.id]?.aprobada).length
        return (
          <section key={g.semestre} className="rounded-lg border border-itam-muted/40 bg-base-bone">
            <button
              onClick={() => toggle(g.semestre)}
              aria-expanded={isOpen}
              className="w-full min-h-[48px] px-3 flex items-center justify-between text-left"
              style={{ color: '#0D3B2E' }}
            >
              <span className="font-bold text-sm">Semestre {g.semestre}</span>
              <span className="text-xs opacity-70">
                {aprobadas} / {g.courses.length} aprobadas · {g.creditos} cr. {isOpen ? '▾' : '▸'}
              </span>
            </button>

            {isOpen && (
              <ul className="px-2 pb-2 flex flex-col gap-2">
                {g.courses.map((course) => {
                  const state = computeCourseState(courseStateFlags(course, userState, validationErrors, showAvailable))
                  const { background, border, color } = COURSE_STATE_STYLES[state]
                  const label = STATE_LABEL[state]
                  const own = userState[course.id]
                  const aprobada = own?.aprobada ?? false
                  const llevando = own?.llevando ?? false
                  const planeada = own?.planeada ?? false
                  const anyMark = aprobada || llevando || planeada
                  return (
                    <li key={course.id} className="rounded-lg px-3 pt-2 pb-2" style={{ background, border, color }}>
                      <button
                        onClick={() => onSelectCourse(course.id)}
                        aria-label={`Ver detalle de ${course.nombre}`}
                        className="w-full min-h-[48px] text-left flex items-center justify-between gap-3"
                      >
                        <span className="min-w-0">
                          <span className="block font-mono text-[10px] opacity-60">{course.id}</span>
                          <span className="block text-[13px] font-semibold leading-tight">{course.nombre}</span>
                        </span>
                        <span className="flex-shrink-0 text-right text-[11px] opacity-80">
                          <span className="block">{course.creditos} cr.</span>
                          {label && <span className="block font-semibold">{label}</span>}
                        </span>
                      </button>
                      <div className="mt-1 flex gap-1.5">
                        <MarkButton icon="✓" label="Aprobada" color="#1E5E4B" active={aprobada} anyActive={anyMark} onLightText={state === 'aprobada'} onClick={() => toggleApproval(course.id)} />
                        <MarkButton icon="◐" label="Llevando" color="#5762D5" active={llevando} anyActive={anyMark} onLightText={state === 'aprobada'} onClick={() => toggleLlevando(course.id)} />
                        <MarkButton icon="→" label="Planeada" color="#8C5E58" active={planeada} anyActive={anyMark} onLightText={state === 'aprobada'} onClick={() => togglePlanned(course.id)} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
