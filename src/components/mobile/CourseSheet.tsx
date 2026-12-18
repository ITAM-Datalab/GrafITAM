import { useMemo } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { courseRelations } from '../../algorithms/courseRelations'
import BottomSheet from './BottomSheet'

interface Props {
  courseId: string | null
  onClose: () => void
}

const SECTION = 'text-[11px] uppercase tracking-wide opacity-60 mt-4 mb-1'

interface MarkProps {
  label: string
  icon: string
  color: string
  active: boolean
  onClick: () => void
}

function MarkButton({ label, icon, color, active, onClick }: MarkProps) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="flex-1 min-h-[48px] rounded border text-sm font-semibold"
      style={{
        background: active ? color : 'transparent',
        color: active ? '#FCFAF8' : color,
        borderColor: color,
      }}
    >
      {icon} {label}
    </button>
  )
}

/**
 * Ficha de una materia (móvil): reemplaza al tooltip de hover y a los iconos ✓ ◐ → del nodo,
 * que a 11% de zoom no se pueden tocar. Los tres botones usan las mismas acciones del store
 * que el grafo, así que el estado se refleja de inmediato en la lista y en el grafo.
 */
export default function CourseSheet({ courseId, onClose }: Props) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const toggleApproval = useCurriculumStore((s) => s.toggleApproval)
  const toggleLlevando = useCurriculumStore((s) => s.toggleLlevando)
  const togglePlanned = useCurriculumStore((s) => s.togglePlanned)

  const course = courseId && planData ? planData[courseId] : undefined
  const relations = useMemo(
    () => (courseId && planData ? courseRelations(courseId, planData, userState) : null),
    [courseId, planData, userState],
  )
  const own = courseId ? userState[courseId] : undefined

  return (
    <BottomSheet open={!!course} onClose={onClose} title={course?.nombre ?? ''}>
      {course && relations && (
        <>
          <p className="text-xs opacity-70 -mt-2" style={{ color: '#0D3B2E' }}>
            <span className="font-mono">{course.id}</span> · {course.creditos} cr. · Semestre{' '}
            {own?.semestrePlaneado ?? course.semestre}
          </p>

          <div className="flex gap-2 mt-4">
            <MarkButton label="Aprobada" icon="✓" color="#1E5E4B" active={own?.aprobada ?? false} onClick={() => toggleApproval(course.id)} />
            <MarkButton label="Llevando" icon="◐" color="#5762D5" active={own?.llevando ?? false} onClick={() => toggleLlevando(course.id)} />
            <MarkButton label="Planeada" icon="→" color="#8C5E58" active={own?.planeada ?? false} onClick={() => togglePlanned(course.id)} />
          </div>

          <div style={{ color: '#0D3B2E' }} className="text-sm">
            {relations.prereqs.length > 0 && (
              <>
                <h3 className={SECTION}>Prerrequisitos</h3>
                <ul>
                  {relations.prereqs.map((p) => (
                    <li
                      key={p.id}
                      className="py-0.5"
                      style={{ color: p.aprobada ? '#15803D' : p.llevando ? '#5762D5' : '#8C5E58' }}
                    >
                      {p.aprobada ? '✓' : p.llevando ? '◐' : '✗'} {p.nombre}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {relations.coreqs.length > 0 && (
              <>
                <h3 className={SECTION}>Correquisitos</h3>
                <ul>
                  {relations.coreqs.map((c) => (
                    <li key={c.id} className="py-0.5">↔ {c.nombre}</li>
                  ))}
                </ul>
              </>
            )}
            {relations.unlocks.length > 0 && (
              <>
                <h3 className={SECTION}>Desbloquea</h3>
                <ul>
                  {relations.unlocks.map((c) => (
                    <li key={c.id} className="py-0.5">→ {c.nombre}</li>
                  ))}
                </ul>
              </>
            )}
            {relations.prereqs.length === 0 && relations.coreqs.length === 0 && relations.unlocks.length === 0 && (
              <p className="mt-4 opacity-60">Esta materia no tiene prerrequisitos ni desbloquea otras.</p>
            )}
          </div>
        </>
      )}
    </BottomSheet>
  )
}
