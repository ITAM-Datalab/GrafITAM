import { useEffect, useState } from 'react'
import PlanSelector from './components/PlanSelector'
import PlanToolbar from './components/PlanToolbar'
import FlowCanvas from './components/FlowCanvas'
import WelcomeScreen from './components/WelcomeScreen'
import ScheduleTab from './components/schedule/ScheduleTab'
import ReportIssueModal from './components/schedule/ReportIssueModal'
import ManualTab from './components/manual/ManualTab'
import ResumeNotice from './components/ResumeNotice'
import { useCurriculumStore } from './store/curriculumStore'
import { useScheduleStore } from './store/scheduleStore'
import { trackEvent } from './lib/analytics'
import { touchLastActivity } from './lib/lastActivity'
import { btnPrimary, tab as tabClass, tabActive } from './components/ui/styles'

type Tab = 'welcome' | 'plan' | 'horario' | 'manual'

const TABS: { id: Exclude<Tab, 'welcome'>; label: string; event: string; title: string }[] = [
  { id: 'plan', label: 'Plan de estudios', event: '/tab/plan', title: 'Tab: Plan de Estudios' },
  { id: 'horario', label: 'Planear horario', event: '/tab/horario', title: 'Tab: Planear Horario' },
  { id: 'manual', label: 'Ayuda', event: '/tab/manual', title: 'Tab: Manual' },
]

export default function App() {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const planData = useCurriculumStore((s) => s.planData)
  const loadPlan = useCurriculumStore((s) => s.loadPlan)
  // Primera visita (sin plan guardado) → bienvenida; alumno que regresa → directo a su plan.
  const [tab, setTab] = useState<Tab>(() => (activePlan ? 'plan' : 'welcome'))

  useEffect(() => {
    if (activePlan && !planData) {
      loadPlan(activePlan)
    }
  }, [activePlan, planData, loadPlan])

  // Cualquier cambio en el avance o el horario actualiza "la última vez que usaste la
  // página" (lo muestra ResumeNotice en la siguiente visita).
  useEffect(() => {
    const unsubscribeCurriculum = useCurriculumStore.subscribe(touchLastActivity)
    const unsubscribeSchedule = useScheduleStore.subscribe(touchLastActivity)
    return () => {
      unsubscribeCurriculum()
      unsubscribeSchedule()
    }
  }, [])

  const goTo = (next: Exclude<Tab, 'welcome'>) => {
    setTab(next)
    const t = TABS.find((x) => x.id === next)
    if (t) trackEvent(t.event, t.title)
  }

  return (
    <div className="flex flex-col h-screen bg-canvas">
      {/* relative z-30: el panel del selector de plan debe quedar encima de la barra del plan (z-20) y del grafo. */}
      <header className="relative z-30 flex-shrink-0 bg-canvas border-b border-hairline">
        <div className="flex flex-wrap items-center gap-x-2 md:gap-x-4 gap-y-1 px-4 md:px-6 py-2 md:h-16">
          <button
            onClick={() => setTab('welcome')}
            className="flex items-baseline gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label="Inicio de PlanITAM"
          >
            {/* Antes "GrafItam" + una etiqueta "ITAM" aparte; con el nombre nuevo el ITAM ya va en el logo. */}
            <span className="font-serif text-[22px] md:text-[26px] leading-none font-semibold tracking-[-0.02em] text-ink">
              Plan<span className="text-primary">ITAM</span>
            </span>
          </button>

          <nav
            className="order-last md:order-none w-full md:w-auto flex gap-1 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1 md:pb-0 md:ml-4"
            aria-label="Secciones"
          >
            {TABS.map((t) => (
              <button key={t.id} onClick={() => goTo(t.id)} className={tab === t.id ? tabActive : tabClass}>
                {t.label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 min-w-0">
            {activePlan && <PlanSelector key={activePlan} onPlanSelected={() => setTab('plan')} />}
            <ReportIssueModal />
          </div>
        </div>
      </header>

      {tab === 'plan' && planData && <PlanToolbar onGoToSchedule={() => goTo('horario')} />}

      <main className="flex-1 overflow-hidden">
        {tab === 'welcome' ? (
          <WelcomeScreen onPlanSelected={() => setTab('plan')} />
        ) : tab === 'horario' ? (
          <ScheduleTab onGoToPlan={() => goTo('plan')} />
        ) : tab === 'manual' ? (
          <ManualTab />
        ) : planData ? (
          <FlowCanvas />
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-4 px-6 text-center">
            <p className="font-serif text-3xl text-ink">Primero, elige tu plan de estudios</p>
            <p className="text-sm text-muted max-w-sm">
              Busca tu carrera y generación para ver el mapa de materias.
            </p>
            <button onClick={() => setTab('welcome')} className={btnPrimary}>
              Buscar mi carrera
            </button>
          </div>
        )}
      </main>

      <ResumeNotice onStartOver={() => setTab('welcome')} />
    </div>
  )
}
