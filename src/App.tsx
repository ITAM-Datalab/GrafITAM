import { useEffect, useState } from 'react'
import PlanSelector from './components/PlanSelector'
import FlowCanvas from './components/FlowCanvas'
import ScheduleTab from './components/schedule/ScheduleTab'
import ReportIssueModal from './components/schedule/ReportIssueModal'
import ManualTab from './components/manual/ManualTab'
import MobileHeader from './components/mobile/MobileHeader'
import MobilePlanView from './components/mobile/MobilePlanView'
import MobileNav from './components/mobile/MobileNav'
import MoreSheet from './components/mobile/MoreSheet'
import { useIsMobile } from './components/mobile/useIsMobile'
import type { Tab } from './components/mobile/tabs'
import { useCurriculumStore } from './store/curriculumStore'
import { trackEvent } from './lib/analytics'
import { useAhora } from './lib/useAhora'
import { temporadaVigente } from './algorithms/finals'
import { TEMPORADAS_FINALES } from './data/finales'
import bgDesktop from './assets/bg-desktop.png'
import bgMobile from './assets/bg-mobile.png'

const TAB_EVENTS: Record<Tab, [path: string, title: string]> = {
  manual: ['/tab/manual', 'Tab: Manual'],
  plan: ['/tab/plan', 'Tab: Plan de Estudios'],
  semestre: ['/tab/semestre', 'Tab: Este semestre'],
  horario: ['/tab/horario', 'Tab: Planear Horario'],
}

export default function App() {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const planData = useCurriculumStore((s) => s.planData)
  const loadPlan = useCurriculumStore((s) => s.loadPlan)
  const [tab, setTab] = useState<Tab>('manual')
  const ahora = useAhora()
  const temporada = temporadaVigente(TEMPORADAS_FINALES, ahora)
  const isMobile = useIsMobile()
  const [moreOpen, setMoreOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const selectTab = (next: Tab) => {
    setTab(next)
    trackEvent(...TAB_EVENTS[next])
  }
  // Elegir plan desde Manual (la pestaña inicial) no mostraba nada: pasa a Plan.
  const handlePlanSelected = () => setTab((actual) => (actual === 'manual' ? 'plan' : actual))
  const [showBg, setShowBg] = useState(() => localStorage.getItem('grafitam-bg') === 'on')
  const toggleBg = () =>
    setShowBg((prev) => {
      localStorage.setItem('grafitam-bg', prev ? 'off' : 'on')
      return !prev
    })

  useEffect(() => {
    if (activePlan && !planData) {
      loadPlan(activePlan)
    }
  }, [activePlan, planData, loadPlan])

  return (
    // app-root (index.css): 100vh con respaldo a 100dvh; en iOS Safari 100vh se pasa del área visible.
    <div className={`flex flex-col app-root ${showBg ? '' : 'bg-base-cream'}`}>
      {/* Background fijo — desktop. object-top: en vez de recortar parejo
          arriba/abajo (default center), sacrifica el margen vacío de abajo
          para no cortar las orejas del lobo/gato, pegadas al borde superior. */}
      {showBg && (
        <>
          <img
            src={bgDesktop}
            aria-hidden
            className="fixed inset-0 w-full h-full object-cover object-top -z-10 hidden md:block"
          />
          {/* Background fijo — móvil */}
          <img
            src={bgMobile}
            aria-hidden
            className="fixed inset-0 w-full h-full object-cover object-top -z-10 block md:hidden"
          />
        </>
      )}

      {isMobile ? (
        <MobileHeader onPlanSelected={handlePlanSelected} />
      ) : (
      <header className="flex-shrink-0">
        <div className="px-4 py-2" style={{ background: '#0D3B2E', color: '#FCFAF8' }}>
          <h1 className="text-base font-bold tracking-widest">GrafItam</h1>
          <p className="text-[10px] tracking-wide" style={{ opacity: 0.65 }}>
            Visualizador de Plan de Estudios · ITAM
          </p>
        </div>
        <PlanSelector onPlanSelected={handlePlanSelected} />
        <div className="flex flex-wrap gap-1 px-4 bg-base-cream border-b border-itam-muted/40">
          <button
            onClick={() => selectTab('manual')}
            className="text-sm px-3 py-2 font-semibold border-b-2 transition-colors"
            style={{
              borderColor: tab === 'manual' ? '#1E5E4B' : 'transparent',
              color: tab === 'manual' ? '#1E5E4B' : 'rgba(13, 59, 46, 0.65)',
            }}
          >
            Manual
          </button>
          <button
            onClick={() => selectTab('plan')}
            className="text-sm px-3 py-2 font-semibold border-b-2 transition-colors"
            style={{
              borderColor: tab === 'plan' ? '#1E5E4B' : 'transparent',
              color: tab === 'plan' ? '#1E5E4B' : 'rgba(13, 59, 46, 0.65)',
            }}
          >
            Plan de Estudios
          </button>
          <button
            onClick={() => selectTab('semestre')}
            className="text-sm px-3 py-2 font-semibold border-b-2 transition-colors"
            style={{
              borderColor: tab === 'semestre' ? '#5762D5' : 'transparent',
              color: tab === 'semestre' ? '#5762D5' : 'rgba(13, 59, 46, 0.65)',
            }}
          >
            Este semestre
          </button>
          <button
            onClick={() => selectTab('horario')}
            className="text-sm px-3 py-2 font-semibold border-b-2 transition-colors"
            style={{
              borderColor: tab === 'horario' ? '#1E5E4B' : 'transparent',
              color: tab === 'horario' ? '#1E5E4B' : 'rgba(13, 59, 46, 0.65)',
            }}
          >
            Planear Horario
          </button>
          <div className="ml-auto flex items-center gap-2 py-1">
            <button
              onClick={toggleBg}
              aria-pressed={showBg}
              className="text-xs px-2 py-1 rounded border border-itam-muted/50 text-itam-dark"
              title="Muestra u oculta la imagen de fondo"
            >
              Fondo: {showBg ? 'sí' : 'no'}
            </button>
            <ReportIssueModal />
          </div>
        </div>
      </header>
      )}

      <main className="flex-1 overflow-hidden">
        {tab === 'horario' ? (
          <ScheduleTab mode="opciones" />
        ) : tab === 'semestre' ? (
          <ScheduleTab mode="llevando" temporada={temporada} ahora={ahora} />
        ) : tab === 'manual' ? (
          <ManualTab />
        ) : planData ? (
          isMobile ? <MobilePlanView /> : <FlowCanvas />
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-2 opacity-40" style={{ color: '#0D3B2E' }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            <p className="text-sm">Selecciona un programa y generación para comenzar.</p>
          </div>
        )}
      </main>

      {isMobile && (
        <>
          <MobileNav tab={tab} onSelect={selectTab} onMore={() => setMoreOpen(true)} />
          <MoreSheet
            open={moreOpen}
            onClose={() => setMoreOpen(false)}
            showBg={showBg}
            onToggleBg={toggleBg}
            onReport={() => setReportOpen(true)}
          />
          <ReportIssueModal open={reportOpen} onOpenChange={setReportOpen} hideTrigger />
        </>
      )}
    </div>
  )
}
