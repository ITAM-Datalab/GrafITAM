import { nextOpcionName, useScheduleStore } from '../../store/scheduleStore'
import Popover, { MenuItem } from '../ui/Popover'
import { btnIcon } from '../ui/styles'

interface Props {
  /** Vuelve a armar el horario activo ignorando lo ya elegido. */
  onRebuildFromScratch: () => void
}

/**
 * Pestañas de "horarios guardados" del periodo (Opción 1, 2...) + menú "⋯" con
 * renombrar / duplicar / eliminar / rehacer / limpiar.
 */
export default function ScheduleOptionsBar({ onRebuildFromScratch }: Props) {
  const selectedPeriodo = useScheduleStore((s) => s.selectedPeriodo)
  const schedulesByPeriodo = useScheduleStore((s) => s.schedulesByPeriodo)
  const activeScheduleIdByPeriodo = useScheduleStore((s) => s.activeScheduleIdByPeriodo)
  const createSchedule = useScheduleStore((s) => s.createSchedule)
  const renameSchedule = useScheduleStore((s) => s.renameSchedule)
  const deleteSchedule = useScheduleStore((s) => s.deleteSchedule)
  const duplicateSchedule = useScheduleStore((s) => s.duplicateSchedule)
  const setActiveSchedule = useScheduleStore((s) => s.setActiveSchedule)
  const clearPeriodoSchedule = useScheduleStore((s) => s.clearPeriodoSchedule)

  if (!selectedPeriodo) return null
  const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
  const activeId = activeScheduleIdByPeriodo[selectedPeriodo]
  const active = schedules.find((s) => s.id === activeId)

  return (
    <div className="flex items-center gap-1">
      <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {schedules.map((schedule) => {
          const isActive = schedule.id === activeId
          return (
            <button
              key={schedule.id}
              onClick={() => setActiveSchedule(schedule.id)}
              className={`px-3 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors ${
                isActive ? 'bg-surface-card text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {schedule.name}
            </button>
          )
        })}
        <button
          onClick={() => {
            const name = window.prompt('Nombre para el nuevo horario:', nextOpcionName(schedules))
            if (name !== null) createSchedule(name)
          }}
          className="px-2.5 py-1.5 rounded-lg text-[13px] text-muted hover:text-ink whitespace-nowrap"
          title="Crear otra opción de horario (útil por si se cierra un grupo)"
        >
          + Otra opción
        </button>
      </div>

      <Popover
        triggerLabel="Opciones del horario"
        triggerClassName={btnIcon}
        panelClassName="w-64 p-1"
        trigger={() => <span className="text-lg leading-none">⋯</span>}
      >
        {(close) => (
          <>
            {active && (
              <>
                <MenuItem
                  onClick={() => {
                    close()
                    const name = window.prompt('Nuevo nombre para este horario:', active.name)
                    if (name?.trim()) renameSchedule(active.id, name)
                  }}
                >
                  Renombrar «{active.name}»
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    close()
                    duplicateSchedule(active.id)
                  }}
                >
                  Duplicar (respaldo antes de inscribirte)
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    close()
                    onRebuildFromScratch()
                  }}
                >
                  Rehacer desde cero automáticamente
                </MenuItem>
                {schedules.length > 1 && (
                  <MenuItem
                    danger
                    onClick={() => {
                      close()
                      if (window.confirm(`¿Eliminar el horario "${active.name}"?`)) deleteSchedule(active.id)
                    }}
                  >
                    Eliminar «{active.name}»
                  </MenuItem>
                )}
              </>
            )}
            <div className="my-1 border-t border-hairline" />
            <MenuItem
              danger
              onClick={() => {
                close()
                if (
                  window.confirm(
                    '¿Limpiar las opciones de este periodo? Se perderán todas tus opciones guardadas, las materias agregadas por búsqueda y los grupos que quitaste. «Este semestre» no se toca.',
                  )
                ) {
                  clearPeriodoSchedule()
                }
              }}
            >
              Limpiar todo el periodo
            </MenuItem>
          </>
        )}
      </Popover>
    </div>
  )
}
