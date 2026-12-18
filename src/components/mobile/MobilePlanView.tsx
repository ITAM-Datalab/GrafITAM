import { useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import FlowCanvas from '../FlowCanvas'
import MobilePlanToolbar, { type PlanView } from './MobilePlanToolbar'
import PlanList from './PlanList'
import CourseSheet from './CourseSheet'

const VIEW_KEY = 'grafitam-plan-view'

function readStoredView(): PlanView {
  return localStorage.getItem(VIEW_KEY) === 'grafo' ? 'grafo' : 'lista'
}

/** Pestaña Plan en móvil: barra de controles + Lista (por defecto) o Grafo + hoja de materia. */
export default function MobilePlanView() {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const [view, setView] = useState<PlanView>(readStoredView)
  const [selected, setSelected] = useState<string | null>(null)

  const changeView = (next: PlanView) => {
    localStorage.setItem(VIEW_KEY, next)
    setView(next)
  }

  return (
    <div className="flex flex-col h-full">
      <MobilePlanToolbar view={view} onViewChange={changeView} />
      <div className="flex-1 min-h-0">
        {view === 'lista' ? (
          <PlanList key={activePlan} onSelectCourse={setSelected} />
        ) : (
          <FlowCanvas key={activePlan} onCourseSelect={setSelected} />
        )}
      </div>
      <CourseSheet courseId={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
