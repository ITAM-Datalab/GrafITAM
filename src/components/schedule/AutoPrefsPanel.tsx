import { useState, type ReactNode } from 'react'
import { useScheduleStore } from '../../store/scheduleStore'
import type { AutoPref, AutoPrefs } from '../../types/schedule'
import { btnSecondary, select } from '../ui/styles'
import { trackEvent } from '../../lib/analytics'

// 7:00 a 22:00 cada media hora, en minutos desde medianoche.
const TIME_OPTIONS = Array.from({ length: 31 }, (_, i) => 7 * 60 + i * 30)
const formatTime = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`

interface Props {
  /** Rehace el horario desde cero con estas preferencias (con "Deshacer" en el aviso). */
  onGenerate: () => void
  disabled: boolean
  /** Grupos que el alumno quitó de las opciones ("No usar" en cada materia). */
  excludedCount: number
  onIncludeAll: () => void
}

/**
 * Preferencias del auto-completar (como en otros generadores de horarios del ITAM):
 * menos días, evitar horas muertas y rango de horario, cada una con su importancia.
 * Plegado por defecto; el resumen muestra cuáles están activas.
 */
export default function AutoPrefsPanel({ onGenerate, disabled, excludedCount, onIncludeAll }: Props) {
  const prefs = useScheduleStore((s) => s.autoPrefs)
  const setAutoPrefs = useScheduleStore((s) => s.setAutoPrefs)
  const [open, setOpen] = useState(false)

  const update = <K extends keyof AutoPrefs>(key: K, patch: Partial<AutoPrefs[K]>) =>
    setAutoPrefs({ ...prefs, [key]: { ...prefs[key], ...patch } })

  const summary = [
    prefs.fewerDays.enabled && 'Menos días',
    prefs.noGaps.enabled && 'Sin horas muertas',
    prefs.timeRange.enabled && `${formatTime(prefs.timeRange.start)}–${formatTime(prefs.timeRange.end)}`,
    excludedCount > 0 && `${excludedCount} ${excludedCount === 1 ? 'grupo quitado' : 'grupos quitados'}`,
  ].filter(Boolean)

  return (
    <div className="rounded-lg border border-hairline">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left rounded-lg hover:bg-surface-soft"
      >
        <span className="min-w-0">
          <span className="block text-[13px] font-medium text-ink">Preferencias del horario</span>
          <span className="block text-[12px] text-muted truncate">
            {summary.length > 0 ? summary.join(' · ') : 'Ninguna activa'}
          </span>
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
      </button>

      {open && (
        <div className="px-3 pb-3 pt-1 space-y-2.5">
          <div className="flex justify-between text-[11px] uppercase tracking-[0.12em] text-muted">
            <span>Preferencia</span>
            <span>Importancia</span>
          </div>

          <PrefRow pref={prefs.fewerDays} onChange={(p) => update('fewerDays', p)} label="Ir menos días posibles" />
          <PrefRow pref={prefs.noGaps} onChange={(p) => update('noGaps', p)} label="Evitar horas muertas" />
          <PrefRow
            pref={prefs.timeRange}
            onChange={(p) => update('timeRange', p)}
            label={
              <span className="inline-flex flex-wrap items-center gap-1">
                Entre
                <select
                  value={prefs.timeRange.start}
                  onChange={(e) => {
                    const start = Number(e.target.value)
                    update('timeRange', { start, end: Math.max(prefs.timeRange.end, start + 60) })
                  }}
                  className={`${select} !h-9 md:!h-7 !px-1.5 md:!text-[12px]`}
                  aria-label="Hora de inicio preferida"
                >
                  {TIME_OPTIONS.slice(0, -2).map((m) => (
                    <option key={m} value={m}>
                      {formatTime(m)}
                    </option>
                  ))}
                </select>
                y
                <select
                  value={prefs.timeRange.end}
                  onChange={(e) => update('timeRange', { end: Number(e.target.value) })}
                  className={`${select} !h-9 md:!h-7 !px-1.5 md:!text-[12px]`}
                  aria-label="Hora de fin preferida"
                >
                  {TIME_OPTIONS.filter((m) => m >= prefs.timeRange.start + 60).map((m) => (
                    <option key={m} value={m}>
                      {formatTime(m)}
                    </option>
                  ))}
                </select>
              </span>
            }
          />

          <p className="text-[12px] text-muted">
            Teoría y laboratorio siempre quedan en el mismo grupo.
          </p>

          {/* Solo un enlace: no copiamos calificaciones (MisProfesores es un sitio externo que se dice dueño de su
              contenido y no ofrece forma oficial de reutilizarlo — ver src/components/schedule/CLAUDE.md). */}
          <div className="rounded-lg bg-surface-soft px-3 py-2.5">
            <p className="text-[13px] font-medium text-ink">¿Hay un profesor o grupo que no quieres?</p>
            <p className="mt-0.5 text-[12px] text-body">
              Abre la materia en la lista de abajo y pícale a <strong className="font-semibold">No usar</strong>. El
              horario se genera solo con los grupos que dejes.
            </p>
            {excludedCount > 0 && (
              <p className="mt-1 text-[12px] text-body">
                Llevas {excludedCount} {excludedCount === 1 ? 'grupo quitado' : 'grupos quitados'}.{' '}
                <button
                  type="button"
                  onClick={onIncludeAll}
                  className="font-medium text-primary-active hover:underline underline-offset-2"
                >
                  Volver a usar todos
                </button>
              </p>
            )}
            <p className="mt-2 text-[12px] text-body">
              Para saber cómo califican otros alumnos a un profesor:
            </p>
            <a
              href="https://www.misprofesores.com"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('/horario/misprofesores', '')}
              className="mt-0.5 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:text-primary-active hover:underline underline-offset-2"
            >
              Buscar en MisProfesores.com
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5">
                <path d="M14 4h6v6" />
                <path d="M20 4l-9 9" />
                <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </svg>
            </a>
            <p className="mt-1 text-[11px] text-muted">Sitio externo, no relacionado con el ITAM ni con PlanITAM.</p>
          </div>

          <button type="button" onClick={onGenerate} disabled={disabled} className={`${btnSecondary} w-full !h-9`}>
            Generar horario con estas preferencias
          </button>
          <p className="text-[11px] text-muted -mt-1">
            Reemplaza los grupos que ya tengas; puedes deshacerlo. «Auto-completar» también las usa, pero respeta
            los grupos que elegiste a mano.
          </p>
        </div>
      )}
    </div>
  )
}

function PrefRow({
  pref,
  onChange,
  label,
}: {
  pref: AutoPref
  onChange: (patch: Partial<AutoPref>) => void
  label: ReactNode
}) {
  return (
    <div className="flex items-center gap-3">
      <label className="flex-1 min-w-0 flex items-center gap-2 text-[13px] text-ink cursor-pointer">
        <input
          type="checkbox"
          checked={pref.enabled}
          onChange={(e) => onChange({ enabled: e.target.checked })}
          className="w-4 h-4 flex-shrink-0 accent-primary"
        />
        {label}
      </label>
      <input
        type="range"
        min={10}
        max={100}
        step={10}
        value={pref.importance}
        disabled={!pref.enabled}
        onChange={(e) => onChange({ importance: Number(e.target.value) })}
        aria-label="Importancia"
        className="w-24 flex-shrink-0 accent-primary disabled:opacity-40"
      />
    </div>
  )
}
