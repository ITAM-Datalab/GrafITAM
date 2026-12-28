import { useMemo, useState } from 'react'
import {
  programIndex,
  areasByPlan,
  areaDisplayName,
  parseFilename,
  buildPlanFilename,
  programNames,
  planGenerations,
  planKind,
  sharedSemestersByPlan,
  shortGeneration,
} from '../data/planIndex'
import { useCurriculumStore } from '../store/curriculumStore'
import { trackEvent } from '../lib/analytics'
import PlanSearchBar from './PlanSearchBar'
import Popover from './ui/Popover'
import { eyebrow, select } from './ui/styles'
import type { PlanMeta } from '../types/curriculum'

interface Props {
  /** Se llama cada vez que el usuario carga un plan desde este selector. */
  onPlanSelected?: () => void
}

/**
 * Chip del plan activo en el encabezado. Al hacer clic abre un panel con: las áreas
 * de concentración del plan actual (si tiene), el buscador libre (vía principal) y,
 * como alternativa, los 2-3 `<select>` por código de programa / generación / área.
 */
export default function PlanSelector({ onPlanSelected }: Props) {
  const programs = useMemo(() => Object.keys(programIndex).sort(), [])

  const activePlan = useCurriculumStore((s) => s.activePlan)
  const activeMeta = useMemo(() => (activePlan ? parseFilename(activePlan) : null), [activePlan])

  const [selectedProgram, setSelectedProgram] = useState(() => activeMeta?.program ?? '')
  const [selectedLetter, setSelectedLetter] = useState(() => activeMeta?.letter ?? '')
  const [selectedArea, setSelectedArea] = useState(() => activeMeta?.area ?? '')
  const [codeMode, setCodeMode] = useState(false)

  // switchPlan conserva lo ya marcado cuando solo cambia el área (mismo programa + letra).
  const switchPlan = useCurriculumStore((s) => s.switchPlan)

  const letters = selectedProgram ? programIndex[selectedProgram] : []
  const areas =
    selectedProgram && selectedLetter ? (areasByPlan[`${selectedProgram}-${selectedLetter}`] ?? []) : []

  const activeKey = activeMeta ? `${activeMeta.program}-${activeMeta.letter}` : null
  const activeAreas = activeKey ? (areasByPlan[activeKey] ?? []) : []
  const activeShared = activeKey ? (sharedSemestersByPlan[activeKey] ?? 0) : 0

  const handleProgramChange = (program: string) => {
    setSelectedProgram(program)
    setSelectedLetter('')
    setSelectedArea('')
    trackEvent('/plan/program', program)
  }

  const handleLetterChange = (letter: string) => {
    setSelectedLetter(letter)
    setSelectedArea('')
    if (!letter || !selectedProgram) return

    const planAreas = areasByPlan[`${selectedProgram}-${letter}`] ?? []
    if (planAreas.length > 0) {
      // No dejar el plan a medio elegir: se auto-selecciona la primera área,
      // el tercer <select> queda disponible para cambiarla después.
      setSelectedArea(planAreas[0])
      const filename = buildPlanFilename(selectedProgram, letter, planAreas[0])
      switchPlan(filename)
      trackEvent('/plan/select', filename.replace('-plan-estudios.json', ''))
    } else {
      const filename = buildPlanFilename(selectedProgram, letter)
      switchPlan(filename)
      trackEvent('/plan/select', filename.replace('-plan-estudios.json', ''))
    }
    onPlanSelected?.()
  }

  const handleAreaChange = (area: string) => {
    setSelectedArea(area)
    if (!area || !selectedProgram || !selectedLetter) return
    const filename = buildPlanFilename(selectedProgram, selectedLetter, area)
    switchPlan(filename)
    trackEvent('/plan/select', filename.replace('-plan-estudios.json', ''))
    onPlanSelected?.()
  }

  const handleSearchSelect = (meta: PlanMeta) => {
    setSelectedProgram(meta.program)
    setSelectedLetter(meta.letter)
    setSelectedArea(meta.area ?? '')
    switchPlan(buildPlanFilename(meta.program, meta.letter, meta.area))
    onPlanSelected?.()
  }

  const planName = activeMeta ? (programNames[activeMeta.program] ?? activeMeta.program) : null
  const planDetail = activeMeta
    ? [
        activeMeta.area ? `Área: ${areaDisplayName(activeMeta.area)}` : null,
        `${activeMeta.program}-${activeMeta.letter}`,
        shortGeneration(planGenerations[`${activeMeta.program}-${activeMeta.letter}`]),
      ]
        .filter(Boolean)
        .join(' · ')
    : null

  return (
    <Popover
      align="right"
      triggerLabel="Cambiar plan de estudios"
      triggerClassName="flex items-center gap-2 max-w-[170px] sm:max-w-[260px] md:max-w-[340px] text-left rounded-lg border border-hairline bg-canvas hover:bg-surface-soft px-3 py-1.5 transition-colors"
      panelClassName="w-[min(92vw,420px)] p-4"
      trigger={(open) => (
        <>
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-ink truncate">
              {planName ?? 'Elige tu plan de estudios'}
            </span>
            {planDetail && <span className="block text-[11px] text-muted truncate">{planDetail}</span>}
          </span>
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`w-4 h-4 flex-shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </>
      )}
    >
      {(close) => (
        <div className="space-y-3">
          {activeMeta?.area && activeAreas.length > 1 && (
            <div className="pb-3 border-b border-hairline">
              <div className={eyebrow}>Tu área de concentración</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {activeAreas.map((area) => {
                  const isActive = area === activeMeta.area
                  return (
                    <button
                      key={area}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        if (isActive) return
                        const filename = buildPlanFilename(activeMeta.program, activeMeta.letter, area)
                        switchPlan(filename)
                        trackEvent('/plan/area-change', filename.replace('-plan-estudios.json', ''))
                        close()
                        onPlanSelected?.()
                      }}
                      className={`px-3 py-1.5 rounded-full text-[13px] font-medium border transition-colors ${
                        isActive
                          ? 'bg-primary border-primary text-white'
                          : 'border-hairline text-ink hover:border-primary hover:bg-surface-soft'
                      }`}
                    >
                      {areaDisplayName(area)}
                    </button>
                  )
                })}
              </div>
              {activeShared >= 2 && (
                <p className="mt-2 text-[12px] text-muted">
                  Del 1º al {activeShared}º semestre las materias son iguales en todas las áreas: al cambiar de área se
                  conserva lo que ya marcaste en esos semestres.
                </p>
              )}
            </div>
          )}

          <div className={eyebrow}>Cambiar de carrera o generación</div>

          {!codeMode ? (
            <div className="space-y-3">
              {(
                [
                  ['individual', 'Carrera', 'Ej. economía, actuaría…'],
                  ['conjunto', 'Plan conjunto', 'Ej. economía y ciencia política…'],
                ] as const
              ).map(([kind, label, placeholder]) => (
                <div key={kind}>
                  <div className="text-[12px] font-medium text-body mb-1">{label}</div>
                  <PlanSearchBar
                    kind={kind}
                    placeholder={placeholder}
                    onSelect={(meta) => {
                      handleSearchSelect(meta)
                      close()
                    }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedProgram}
                onChange={(e) => handleProgramChange(e.target.value)}
                className={select}
                aria-label="Programa"
              >
                <option value="">— Programa —</option>
                {(
                  [
                    ['individual', 'Carreras'],
                    ['conjunto', 'Planes conjuntos'],
                  ] as const
                ).map(([kind, label]) => (
                  <optgroup key={kind} label={label}>
                    {programs
                      .filter((p) => planKind(p) === kind)
                      .map((p) => (
                        <option key={p} value={p}>
                          {p}
                          {programNames[p] ? ` · ${programNames[p]}` : ''}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>

              <select
                value={selectedLetter}
                onChange={(e) => handleLetterChange(e.target.value)}
                disabled={!selectedProgram}
                className={select}
                aria-label="Generación"
              >
                <option value="">— Generación —</option>
                {letters.map((l) => (
                  <option key={l} value={l}>
                    {l} · {shortGeneration(planGenerations[`${selectedProgram}-${l}`])}
                  </option>
                ))}
              </select>

              {areas.length > 0 && (
                <select
                  value={selectedArea}
                  onChange={(e) => handleAreaChange(e.target.value)}
                  className={select}
                  aria-label="Área de concentración"
                >
                  {areas.map((a) => (
                    <option key={a} value={a}>
                      Área: {areaDisplayName(a)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (codeMode) trackEvent('/plan/search-open', '')
              setCodeMode((v) => !v)
            }}
            className="text-[13px] text-primary hover:text-primary-active underline-offset-2 hover:underline"
          >
            {codeMode ? 'Buscar por nombre de carrera' : 'Prefiero elegir por código de plan'}
          </button>
        </div>
      )}
    </Popover>
  )
}
