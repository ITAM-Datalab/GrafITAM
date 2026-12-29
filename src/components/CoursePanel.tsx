import type { ReactNode } from 'react'
import type { Course, PlanData } from '../types/curriculum'
import type { UserStateMap } from '../types/store'
import { btnIcon, eyebrow, popover } from './ui/styles'

interface Props {
  course: Course
  planData: PlanData
  userState: UserStateMap
  /** Materias que tienen a `course` como prerrequisito directo. */
  dependents: string[]
  /** Fija otra materia (clic en una de las listas). */
  onSelect: (courseId: string) => void
  onClose: () => void
}

/**
 * Recuadro de la materia fijada en el plan (clic en una tarjeta). Mientras está abierto, el
 * grafo deja resaltada la cadena completa de esa materia (ver `FlowCanvas.tsx`); aquí se
 * listan sus relaciones directas, y cada una se puede abrir con un clic.
 */
export default function CoursePanel({ course, planData, userState, dependents, onSelect, onClose }: Props) {
  const state = userState[course.id]
  const semestre = state?.semestrePlaneado ?? course.semestre
  const missing = course.prerreqs.filter((id) => !userState[id]?.aprobada)
  const missingNow = missing.filter((id) => !userState[id]?.llevando)

  const status = state?.aprobada
    ? { label: 'Aprobada', className: 'bg-itam-core text-white' }
    : state?.llevando
      ? { label: 'Llevando', className: 'bg-llevando text-white' }
    : state?.planeada
      ? { label: 'Planeada', className: 'bg-alert-rust text-white' }
      : missing.length === 0
        ? { label: 'Ya la puedes cursar', className: 'bg-success/15 text-success' }
        : missingNow.length === 0
          ? { label: 'La puedes cursar si pasas lo que llevas', className: 'bg-llevando/10 text-llevando' }
        : {
            label: missing.length === 1 ? 'Te falta 1 prerrequisito' : `Te faltan ${missing.length} prerrequisitos`,
            className: 'bg-surface-card text-body',
          }

  return (
    <div
      className={`${popover} w-[320px] max-h-[min(70vh,560px)] overflow-y-auto p-4`}
      role="dialog"
      aria-label={`Relaciones de ${course.nombre}`}
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-mono text-[11px] text-muted">
            {course.id} · {course.creditos} cr. · Semestre {semestre}
          </p>
          <h2 className="mt-1 font-serif font-medium text-[22px] leading-tight text-ink">{course.nombre}</h2>
        </div>
        <button type="button" className={`${btnIcon} -mr-1 -mt-1 shrink-0`} onClick={onClose} aria-label="Quitar selección">
          ✕
        </button>
      </div>

      <span className={`mt-3 inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium ${status.className}`}>
        {status.label}
      </span>

      <Section title="Necesitas antes">
        {course.prerreqs.length === 0 && course.danglingPrerreqs.length === 0 ? (
          <Empty>No tiene prerrequisitos.</Empty>
        ) : (
          <>
            {course.prerreqs.map((id) => (
              <CourseLink key={id} id={id} planData={planData} userState={userState} onSelect={onSelect} />
            ))}
            {course.danglingPrerreqs.map((id) => (
              <li key={id} className="flex items-start gap-2.5 px-2 py-1.5">
                <span className="text-muted-soft" aria-hidden>
                  ○
                </span>
                <span className="text-[13px] text-muted leading-snug">
                  <span className="font-mono text-[12px]">{id}</span> · no aparece en este plan
                </span>
              </li>
            ))}
          </>
        )}
      </Section>

      {course.coreqGroup.length > 0 && (
        <Section title="Se lleva junto con">
          {course.coreqGroup.map((id) => (
            <CourseLink key={id} id={id} planData={planData} userState={userState} onSelect={onSelect} />
          ))}
        </Section>
      )}

      <Section title="Desbloquea">
        {dependents.length === 0 ? (
          <Empty>No es prerrequisito de ninguna materia del plan.</Empty>
        ) : (
          dependents.map((id) => (
            <CourseLink key={id} id={id} planData={planData} userState={userState} onSelect={onSelect} />
          ))
        )}
      </Section>

      <p className="mt-4 text-[12px] text-muted leading-snug">
        Su cadena completa queda resaltada en el plan. Haz clic en el fondo o presiona Esc para quitarla.
      </p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <p className={eyebrow}>{title}</p>
      <ul className="mt-1.5 -mx-2">{children}</ul>
    </div>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <li className="px-2 py-1 text-[13px] text-muted">{children}</li>
}

function CourseLink({
  id,
  planData,
  userState,
  onSelect,
}: {
  id: string
  planData: PlanData
  userState: UserStateMap
  onSelect: (courseId: string) => void
}) {
  const course = planData[id]
  const approved = userState[id]?.aprobada ?? false
  const llevando = userState[id]?.llevando ?? false
  const semestre = userState[id]?.semestrePlaneado ?? course?.semestre
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(id)}
        className="w-full flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span
          className={approved ? 'text-itam-core font-semibold' : llevando ? 'text-llevando font-semibold' : 'text-muted-soft'}
          aria-label={approved ? 'Aprobada' : llevando ? 'Llevando' : 'Pendiente'}
        >
          {approved ? '✓' : llevando ? '◐' : '○'}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] text-ink leading-snug">{course?.nombre ?? id}</span>
          <span className="block font-mono text-[11px] text-muted">
            {id}
            {semestre ? ` · Sem ${semestre}` : ''}
          </span>
        </span>
      </button>
    </li>
  )
}
