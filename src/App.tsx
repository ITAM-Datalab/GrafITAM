import { useEffect, useState } from 'react'
import PlanSelector from './components/PlanSelector'
import PlanToolbar from './components/PlanToolbar'
import FlowCanvas from './components/FlowCanvas'
import WelcomeScreen from './components/WelcomeScreen'
import ScheduleTab from './components/schedule/ScheduleTab'
import ReportIssueModal from './components/schedule/ReportIssueModal'
import ManualTab from './components/manual/ManualTab'
import ResumeNotice from './components/ResumeNotice'
import Logo from './components/ui/Logo'
import MobileHeader from './components/mobile/MobileHeader'
import MobilePlanView from './components/mobile/MobilePlanView'
import MobileNav from './components/mobile/MobileNav'
import MoreSheet from './components/mobile/MoreSheet'
import { useIsMobile } from './components/mobile/useIsMobile'
import type { NavTab, Tab } from './components/mobile/tabs'
import { useCurriculumStore } from './store/curriculumStore'
import { useScheduleStore } from './store/scheduleStore'
import { trackEvent } from './lib/analytics'
import { touchLastActivity } from './lib/lastActivity'
import { useAhora } from './lib/useAhora'
import { temporadaVigente } from './algorithms/finals'
import { TEMPORADAS_FINALES } from './data/finales'
import { btnPrimary, tab as tabClass, tabActive } from './components/ui/styles'

const TABS: { id: NavTab; label: string; event: string; title: string }[] = [
  { id: 'plan', label: 'Plan de estudios', event: '/tab/plan', title: 'Tab: Plan de Estudios' },
  { id: 'semestre', label: 'Este semestre', event: '/tab/semestre', title: 'Tab: Este semestre' },
  { id: 'horario', label: 'Planear horario', event: '/tab/horario', title: 'Tab: Planear Horario' },
  { id: 'manual', label: 'Ayuda', event: '/tab/manual', title: 'Tab: Manual' },
]

export default function App() {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const planData = useCurriculumStore((s) => s.planData)
  const loadPlan = useCurriculumStore((s) => s.loadPlan)
  // Primera visita (sin plan guardado) → bienvenida; alumno que regresa → directo a su plan.
  const [tab, setTab] = useState<Tab>(() => (activePlan ? 'plan' : 'welcome'))
  const ahora = useAhora()
  const temporada = temporadaVigente(TEMPORADAS_FINALES, ahora)
  const isMobile = useIsMobile()
  const [moreOpen, setMoreOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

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

  const goTo = (next: NavTab) => {
    setTab(next)
    const t = TABS.find((x) => x.id === next)
    if (t) trackEvent(t.event, t.title)
  }

  return (
    // app-root (index.css): 100vh con respaldo a 100dvh; en iOS Safari 100vh se pasa del área visible.
    <div className="flex flex-col app-root bg-canvas">
      {isMobile ? (
        <MobileHeader onHome={() => setTab('welcome')} onPlanSelected={() => setTab('plan')} />
      ) : (
        <>
        {/* relative z-30: el panel del selector de plan debe quedar encima de la barra del plan (z-20) y del grafo. */}
        <header className="relative z-30 flex-shrink-0 bg-canvas border-b border-hairline">
          <div className="flex items-center gap-2 lg:gap-4 px-4 lg:px-6 h-16">
            <button
              onClick={() => setTab('welcome')}
              className="flex-shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              aria-label="Inicio de PlanITAM"
            >
              <Logo className="text-[26px]" />
            </button>

            <nav className="flex flex-shrink-0 gap-1 lg:ml-4" aria-label="Secciones">
              {TABS.map((t) => (
                <button key={t.id} onClick={() => goTo(t.id)} className={tab === t.id ? tabActive : tabClass}>
                  {t.label}
                </button>
              ))}
            </nav>

            <div className="ml-auto flex flex-1 justify-end items-center gap-1.5 min-w-0">
              {activePlan && <PlanSelector key={activePlan} onPlanSelected={() => setTab('plan')} />}
              <ReportIssueModal />
            </div>
          </div>
        </header>

        {tab === 'plan' && planData && <PlanToolbar onGoToSchedule={() => goTo('horario')} />}
        </>
      )}

      <main className="flex-1 overflow-hidden">
        {tab === 'welcome' ? (
          <WelcomeScreen onPlanSelected={() => setTab('plan')} />
        ) : tab === 'horario' || tab === 'semestre' ? (
          // key: cada pestaña tiene su propio periodo y sus propios avisos; no comparten estado.
          <ScheduleTab
            key={tab}
            mode={tab === 'semestre' ? 'llevando' : 'opciones'}
            temporada={tab === 'semestre' ? temporada : null}
            ahora={ahora}
            onGoToPlan={() => goTo('plan')}
            onGoToSemestre={() => goTo('semestre')}
          />
        ) : tab === 'manual' ? (
          <ManualTab />
        ) : planData ? (
          isMobile ? <MobilePlanView /> : <FlowCanvas />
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

      {isMobile && (
        <>
          <MobileNav tab={tab} onSelect={goTo} onMore={() => setMoreOpen(true)} />
          <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} onReport={() => setReportOpen(true)} />
          <ReportIssueModal open={reportOpen} onOpenChange={setReportOpen} hideTrigger />
        </>
      )}

      <ResumeNotice onStartOver={() => setTab('welcome')} />
    </div>
  )
}
