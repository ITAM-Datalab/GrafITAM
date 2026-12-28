import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AutoPrefs, ScheduleData, ScheduleState, SavedSchedule, SelectedGroups } from '../types/schedule'
import { autoAssignSchedule, completeSchedule } from '../algorithms/scheduleAssign'
import { prefsToScoring } from '../algorithms/schedulePrefs'
import { withoutExcluded } from '../algorithms/excludedGroups'
import { computeEnrollment } from '../algorithms/enrollment'
import { defaultPeriodoSlug, horarioPeriodos, loadHorariosForPeriodo } from '../data/horariosLoader'
import { resolvePeriodoInicial } from '../algorithms/periodoInicial'
import { PERIODO_GUARDADO_POR_GRUPO, remapToNrc } from '../algorithms/nrcRemap'
import { acceptChanges, syncSeen } from '../algorithms/scheduleChanges'

const genId = () => Math.random().toString(36).slice(2, 10)

/** Por defecto: menos días y sin horas muertas activas a importancia media; rango apagado. */
export const DEFAULT_AUTO_PREFS: AutoPrefs = {
  fewerDays: { enabled: true, importance: 50 },
  noGaps: { enabled: true, importance: 50 },
  timeRange: { enabled: false, importance: 50, start: 9 * 60, end: 14 * 60 },
}

const OPCION_RE = /^Opción (\d+)$/

/** "Opción N" con N = mayor número existente + 1 (no la cantidad: borrar una no debe repetir nombres). */
export function nextOpcionName(schedules: SavedSchedule[]): string {
  const max = schedules.reduce((m, s) => {
    const n = OPCION_RE.exec(s.name)
    return n ? Math.max(m, Number(n[1])) : m
  }, 0)
  return `Opción ${max + 1}`
}

function defaultSchedule(name = 'Opción 1'): SavedSchedule {
  return { id: genId(), name, selectedGroups: {} }
}

type PersistedSelections = Pick<
  ScheduleState,
  'schedulesByPeriodo' | 'manualCourseIdsByPeriodo' | 'llevandoPeriodo' | 'llevandoSelectedGroups' | 'llevandoManualIds'
>

/** Convierte a NRC las Opciones y Llevando del periodo que se guardó por número de grupo. */
export function remapSavedSelections(state: PersistedSelections, data: ScheduleData): PersistedSelections {
  const slug = PERIODO_GUARDADO_POR_GRUPO
  const schedules = state.schedulesByPeriodo[slug]
  const manual = state.manualCourseIdsByPeriodo?.[slug]
  const llevando =
    state.llevandoPeriodo === slug
      ? remapToNrc(state.llevandoSelectedGroups ?? {}, state.llevandoManualIds ?? [], data)
      : null
  return {
    schedulesByPeriodo: schedules
      ? {
          ...state.schedulesByPeriodo,
          [slug]: schedules.map((s) => ({ ...s, selectedGroups: remapToNrc(s.selectedGroups, [], data).selected })),
        }
      : state.schedulesByPeriodo,
    manualCourseIdsByPeriodo: manual
      ? { ...state.manualCourseIdsByPeriodo, [slug]: remapToNrc({}, manual, data).manualIds }
      : state.manualCourseIdsByPeriodo,
    llevandoPeriodo: state.llevandoPeriodo,
    llevandoSelectedGroups: llevando ? llevando.selected : state.llevandoSelectedGroups,
    llevandoManualIds: llevando ? llevando.manualIds : state.llevandoManualIds,
  }
}

/** Todo periodo tiene al menos una Opción y un activo válido (por defecto la primera). */
export function ensureSchedules(
  schedulesByPeriodo: Record<string, SavedSchedule[]>,
  activeScheduleIdByPeriodo: Record<string, string>,
  periodo: string,
): { schedules: SavedSchedule[]; activeId: string } {
  let schedules = schedulesByPeriodo[periodo] ?? []
  if (schedules.length === 0) schedules = [defaultSchedule()]

  let activeId = activeScheduleIdByPeriodo[periodo]
  if (!activeId || !schedules.some((s) => s.id === activeId)) activeId = schedules[0].id
  return { schedules, activeId }
}

interface LegacyScheduleState {
  schedulesByPeriodo?: Record<string, Array<SavedSchedule & { kind?: string }>>
  manualLlevandoIdsByPeriodo?: Record<string, string[]>
  [key: string]: unknown
}

/**
 * Estado v0 → v1. Antes cada periodo traía su propia pestaña Llevando; ahora Llevando es
 * una sola, con periodo propio. Se queda la del periodo más reciente que tenga grupos
 * elegidos (si ninguno, el que tenga buscadas); las demás se descartan. Las Opciones
 * "Opción A/B/…" que conservan el nombre por defecto pasan a "Opción 1/2/…".
 * `orderedSlugs` va del más viejo al más nuevo.
 */
export function migrateScheduleState(old: LegacyScheduleState, orderedSlugs: string[]) {
  const legacy = old.schedulesByPeriodo ?? {}
  const manual = old.manualLlevandoIdsByPeriodo ?? {}
  const rank = (slug: string) => orderedSlugs.indexOf(slug)
  const newest = (slugs: string[]) => [...slugs].sort((a, b) => rank(b) - rank(a))[0] ?? null

  const withGroups = Object.keys(legacy).filter((slug) => {
    const l = legacy[slug].find((s) => s.kind === 'llevando')
    return l && Object.keys(l.selectedGroups).length > 0
  })
  const withManual = Object.keys(manual).filter((slug) => (manual[slug] ?? []).length > 0)
  const llevandoPeriodo = newest(withGroups) ?? newest(withManual)

  const schedulesByPeriodo: Record<string, SavedSchedule[]> = {}
  for (const [slug, list] of Object.entries(legacy)) {
    schedulesByPeriodo[slug] = list
      .filter((s) => s.kind !== 'llevando')
      .map(({ kind: _kind, ...s }) => {
        const m = /^Opción ([A-Z])$/.exec(s.name)
        return m ? { ...s, name: `Opción ${m[1].charCodeAt(0) - 64}` } : s
      })
  }

  const llevandoSchedule = llevandoPeriodo ? legacy[llevandoPeriodo]?.find((s) => s.kind === 'llevando') : undefined
  const { manualLlevandoIdsByPeriodo: _m, ...rest } = old
  return {
    ...rest,
    schedulesByPeriodo,
    llevandoPeriodo,
    llevandoSelectedGroups: llevandoSchedule?.selectedGroups ?? {},
    llevandoManualIds: llevandoPeriodo ? (manual[llevandoPeriodo] ?? []) : [],
  }
}

export const useScheduleStore = create<ScheduleState>()(
  persist(
    (set, get) => {
      const writeActiveSelectedGroups = (periodo: string, groups: SelectedGroups) => {
        const { schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
        const activeId = activeScheduleIdByPeriodo[periodo]
        const schedules = (schedulesByPeriodo[periodo] ?? []).map((s) =>
          s.id === activeId ? { ...s, selectedGroups: groups } : s,
        )
        set({
          schedulesByPeriodo: { ...schedulesByPeriodo, [periodo]: schedules },
          selectedGroups: groups,
        })
      }

      return {
        selectedPeriodo: null,
        groupsByCourse: {},
        selectedGroups: {},
        schedulesByPeriodo: {},
        activeScheduleIdByPeriodo: {},
        manualCourseIdsByPeriodo: {},
        excludedGroupsByPeriodo: {},
        autoPrefs: DEFAULT_AUTO_PREFS,
        llevandoPeriodo: null,
        llevandoGroupsByCourse: {},
        llevandoSelectedGroups: {},
        llevandoManualIds: [],
        seenByPeriodo: {},

        registrarVistos: () => {
          const { schedulesByPeriodo, llevandoPeriodo, llevandoSelectedGroups, seenByPeriodo } = get()
          const slugs = new Set([...Object.keys(schedulesByPeriodo), ...(llevandoPeriodo ? [llevandoPeriodo] : [])])
          const next = { ...seenByPeriodo }
          for (const slug of slugs) {
            const selections = [
              ...(schedulesByPeriodo[slug] ?? []).flatMap((s) => Object.entries(s.selectedGroups)),
              ...(slug === llevandoPeriodo ? Object.entries(llevandoSelectedGroups) : []),
            ]
            next[slug] = syncSeen(seenByPeriodo[slug] ?? {}, selections, loadHorariosForPeriodo(slug))
          }
          set({ seenByPeriodo: next })
        },

        aceptarCambios: (periodo, selections) => {
          const { seenByPeriodo } = get()
          const seen = acceptChanges(seenByPeriodo[periodo] ?? {}, selections, loadHorariosForPeriodo(periodo))
          set({ seenByPeriodo: { ...seenByPeriodo, [periodo]: seen } })
        },

        setPeriodo: (slug) => {
          const { schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          const { schedules, activeId } = ensureSchedules(schedulesByPeriodo, activeScheduleIdByPeriodo, slug)
          const active = schedules.find((s) => s.id === activeId)!
          set({
            selectedPeriodo: slug,
            groupsByCourse: loadHorariosForPeriodo(slug),
            schedulesByPeriodo: { ...schedulesByPeriodo, [slug]: schedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [slug]: activeId },
            selectedGroups: active.selectedGroups,
          })
        },

        selectGroup: (courseId, crn) => {
          const { selectedPeriodo, selectedGroups } = get()
          if (!selectedPeriodo) return
          // Elegir a mano un grupo que se había quitado es quererlo de vuelta.
          const excluded = get().excludedGroupsByPeriodo[selectedPeriodo]?.[courseId] ?? []
          if (excluded.includes(crn)) get().setExcludedGroups(courseId, excluded.filter((c) => c !== crn))
          writeActiveSelectedGroups(selectedPeriodo, { ...selectedGroups, [courseId]: crn })
          // Anotarlo como elegido a mano, al final (el más reciente).
          const { schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          set({
            schedulesByPeriodo: {
              ...schedulesByPeriodo,
              [selectedPeriodo]: schedulesByPeriodo[selectedPeriodo].map((s) => {
                if (s.id !== activeScheduleIdByPeriodo[selectedPeriodo]) return s
                const { [courseId]: _previous, ...others } = s.handPicked ?? {}
                return { ...s, handPicked: { ...others, [courseId]: crn } }
              }),
            },
          })
        },

        clearGroup: (courseId) => {
          const { selectedPeriodo, selectedGroups } = get()
          if (!selectedPeriodo) return
          const next = { ...selectedGroups }
          delete next[courseId]
          writeActiveSelectedGroups(selectedPeriodo, next)
        },

        setExcludedGroups: (courseId, crns) => {
          const { selectedPeriodo, selectedGroups, excludedGroupsByPeriodo } = get()
          if (!selectedPeriodo) return
          const next = { ...excludedGroupsByPeriodo[selectedPeriodo], [courseId]: crns }
          if (crns.length === 0) delete next[courseId]
          set({ excludedGroupsByPeriodo: { ...excludedGroupsByPeriodo, [selectedPeriodo]: next } })
          if (crns.includes(selectedGroups[courseId])) get().clearGroup(courseId)
        },

        includeAllGroups: () => {
          const { selectedPeriodo, excludedGroupsByPeriodo } = get()
          if (!selectedPeriodo) return
          set({ excludedGroupsByPeriodo: { ...excludedGroupsByPeriodo, [selectedPeriodo]: {} } })
        },

        setAutoPrefs: (prefs) => set({ autoPrefs: prefs }),

        autoAssign: (courseIds, options) => {
          const {
            selectedPeriodo,
            groupsByCourse,
            selectedGroups,
            autoPrefs,
            excludedGroupsByPeriodo,
            schedulesByPeriodo,
            activeScheduleIdByPeriodo,
          } = get()
          if (!selectedPeriodo) return
          const tracked = Object.fromEntries(courseIds.map((id) => [id, groupsByCourse[id] ?? []]))
          const subset = withoutExcluded(tracked, excludedGroupsByPeriodo[selectedPeriodo] ?? {})
          const scoring = prefsToScoring(autoPrefs)
          if (options?.fresh) {
            writeActiveSelectedGroups(selectedPeriodo, autoAssignSchedule(subset, {}, scoring))
            return
          }
          const active = schedulesByPeriodo[selectedPeriodo]?.find(
            (s) => s.id === activeScheduleIdByPeriodo[selectedPeriodo],
          )
          writeActiveSelectedGroups(
            selectedPeriodo,
            completeSchedule(subset, selectedGroups, active?.handPicked ?? {}, scoring),
          )
        },

        restoreSelectedGroups: (groups) => {
          const { selectedPeriodo } = get()
          if (!selectedPeriodo) return
          writeActiveSelectedGroups(selectedPeriodo, { ...groups })
        },

        resetSchedule: () => {
          const { selectedPeriodo } = get()
          if (!selectedPeriodo) return
          writeActiveSelectedGroups(selectedPeriodo, {})
        },

        clearPeriodoSchedule: () => {
          const {
            selectedPeriodo,
            schedulesByPeriodo,
            activeScheduleIdByPeriodo,
            manualCourseIdsByPeriodo,
            excludedGroupsByPeriodo,
          } = get()
          if (!selectedPeriodo) return
          const fresh = defaultSchedule()
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: [fresh] },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: fresh.id },
            manualCourseIdsByPeriodo: { ...manualCourseIdsByPeriodo, [selectedPeriodo]: [] },
            excludedGroupsByPeriodo: { ...excludedGroupsByPeriodo, [selectedPeriodo]: {} },
            selectedGroups: {},
          })
        },

        clearAllSchedules: () => {
          const { selectedPeriodo } = get()
          set({
            schedulesByPeriodo: {},
            activeScheduleIdByPeriodo: {},
            manualCourseIdsByPeriodo: {},
            excludedGroupsByPeriodo: {},
            selectedGroups: {},
            autoPrefs: DEFAULT_AUTO_PREFS,
            llevandoSelectedGroups: {},
            llevandoManualIds: [],
            seenByPeriodo: {},
          })
          // Recrea la "Opción 1" vacía del periodo actual (invariante: siempre hay al menos una).
          if (selectedPeriodo) get().setPeriodo(selectedPeriodo)
        },

        createSchedule: (name) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const schedule = defaultSchedule(name?.trim() || nextOpcionName(schedules))
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: [...schedules, schedule] },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: schedule.id },
            selectedGroups: schedule.selectedGroups,
          })
        },

        renameSchedule: (id, name) => {
          const { selectedPeriodo, schedulesByPeriodo } = get()
          if (!selectedPeriodo || !name.trim()) return
          const schedules = (schedulesByPeriodo[selectedPeriodo] ?? []).map((s) =>
            s.id === id ? { ...s, name: name.trim() } : s,
          )
          set({ schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: schedules } })
        },

        deleteSchedule: (id) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          // Siempre debe quedar al menos una Opción.
          if (!schedules.some((s) => s.id === id) || schedules.length <= 1) return
          const nextSchedules = schedules.filter((s) => s.id !== id)
          const wasActive = activeScheduleIdByPeriodo[selectedPeriodo] === id
          const first = nextSchedules[0]
          const nextActiveId = wasActive ? first.id : activeScheduleIdByPeriodo[selectedPeriodo]
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: nextSchedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: nextActiveId },
            ...(wasActive ? { selectedGroups: first.selectedGroups } : {}),
          })
        },

        duplicateSchedule: (id, newName) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const source = schedules.find((s) => s.id === id)
          if (!source) return
          const copy: SavedSchedule = {
            id: genId(),
            name: newName?.trim() || `${source.name} (copia)`,
            selectedGroups: { ...source.selectedGroups },
            handPicked: { ...source.handPicked },
          }
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: [...schedules, copy] },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: copy.id },
            selectedGroups: copy.selectedGroups,
          })
        },

        setActiveSchedule: (id) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedule = (schedulesByPeriodo[selectedPeriodo] ?? []).find((s) => s.id === id)
          if (!schedule) return
          set({
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: id },
            selectedGroups: schedule.selectedGroups,
          })
        },

        addManualCourse: (courseId) => {
          const { selectedPeriodo, manualCourseIdsByPeriodo } = get()
          if (!selectedPeriodo) return
          const current = manualCourseIdsByPeriodo[selectedPeriodo] ?? []
          if (current.includes(courseId)) return
          set({ manualCourseIdsByPeriodo: { ...manualCourseIdsByPeriodo, [selectedPeriodo]: [...current, courseId] } })
        },

        removeManualCourse: (courseId) => {
          const { selectedPeriodo, manualCourseIdsByPeriodo } = get()
          if (!selectedPeriodo) return
          const current = manualCourseIdsByPeriodo[selectedPeriodo] ?? []
          set({
            manualCourseIdsByPeriodo: {
              ...manualCourseIdsByPeriodo,
              [selectedPeriodo]: current.filter((id) => id !== courseId),
            },
          })
          get().clearGroup(courseId)
        },

        // --- Llevando ---

        setPeriodoLlevando: (slug) => {
          if (slug === get().llevandoPeriodo) return
          // Los CRN cambian de un periodo a otro: los grupos elegidos no se pueden conservar.
          set({
            llevandoPeriodo: slug,
            llevandoGroupsByCourse: loadHorariosForPeriodo(slug),
            llevandoSelectedGroups: {},
          })
        },

        selectLlevandoGroup: (courseId, crn) => {
          set((s) => ({ llevandoSelectedGroups: { ...s.llevandoSelectedGroups, [courseId]: crn } }))
        },

        clearLlevandoGroup: (courseId) => {
          set((s) => {
            const next = { ...s.llevandoSelectedGroups }
            delete next[courseId]
            return { llevandoSelectedGroups: next }
          })
        },

        addLlevandoManual: (courseId) => {
          set((s) => (s.llevandoManualIds.includes(courseId) ? s : { llevandoManualIds: [...s.llevandoManualIds, courseId] }))
        },

        removeLlevandoManual: (courseId) => {
          set((s) => ({ llevandoManualIds: s.llevandoManualIds.filter((id) => id !== courseId) }))
          get().clearLlevandoGroup(courseId)
        },

        copyToLlevando: (sourceId, planCourseIds) => {
          const { selectedPeriodo, schedulesByPeriodo, groupsByCourse, llevandoPeriodo, llevandoSelectedGroups, llevandoManualIds } = get()
          if (!selectedPeriodo) return
          const source = (schedulesByPeriodo[selectedPeriodo] ?? []).find((s) => s.id === sourceId)
          if (!source) return

          // Mismo periodo: se fusiona con lo que Llevando ya tenía. Periodo distinto: los CRN no
          // son comparables, así que Llevando pasa a este periodo y se reemplaza por completo.
          const samePeriodo = llevandoPeriodo === selectedPeriodo
          const enrollment = computeEnrollment(
            source.selectedGroups,
            new Set(planCourseIds),
            groupsByCourse,
            samePeriodo ? llevandoSelectedGroups : {},
            samePeriodo ? llevandoManualIds : [],
          )
          set({
            llevandoPeriodo: selectedPeriodo,
            llevandoGroupsByCourse: groupsByCourse,
            llevandoSelectedGroups: enrollment.nextGroups,
            llevandoManualIds: samePeriodo ? [...llevandoManualIds, ...enrollment.manualCourses] : enrollment.manualCourses,
          })
        },
      }
    },
    {
      name: 'grafitam-schedule',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) =>
        (version < 1
          ? migrateScheduleState(persisted as LegacyScheduleState, horarioPeriodos.map((p) => p.slug))
          : persisted) as ScheduleState,
      partialize: (state) => ({
        selectedPeriodo: state.selectedPeriodo,
        defaultPeriodoVisto: state.defaultPeriodoVisto,
        schedulesByPeriodo: state.schedulesByPeriodo,
        activeScheduleIdByPeriodo: state.activeScheduleIdByPeriodo,
        manualCourseIdsByPeriodo: state.manualCourseIdsByPeriodo,
        excludedGroupsByPeriodo: state.excludedGroupsByPeriodo,
        autoPrefs: state.autoPrefs,
        llevandoPeriodo: state.llevandoPeriodo,
        llevandoSelectedGroups: state.llevandoSelectedGroups,
        llevandoManualIds: state.llevandoManualIds,
        seenByPeriodo: state.seenByPeriodo,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // Datos guardados antes de existir las preferencias (o con una forma vieja): completar con los defaults.
        const savedPrefs = state.autoPrefs as Partial<AutoPrefs> | undefined
        state.autoPrefs = {
          fewerDays: { ...DEFAULT_AUTO_PREFS.fewerDays, ...savedPrefs?.fewerDays },
          noGaps: { ...DEFAULT_AUTO_PREFS.noGaps, ...savedPrefs?.noGaps },
          timeRange: { ...DEFAULT_AUTO_PREFS.timeRange, ...savedPrefs?.timeRange },
        }
        state.excludedGroupsByPeriodo = state.excludedGroupsByPeriodo ?? {}
        Object.assign(state, remapSavedSelections(state, loadHorariosForPeriodo(PERIODO_GUARDADO_POR_GRUPO)))
        const slugs = horarioPeriodos.map((p) => p.slug)
        const slug = resolvePeriodoInicial(state.selectedPeriodo, state.defaultPeriodoVisto, slugs)
        state.defaultPeriodoVisto = defaultPeriodoSlug() ?? undefined
        state.selectedPeriodo = slug
        state.groupsByCourse = slug ? loadHorariosForPeriodo(slug) : {}
        if (slug) {
          const { schedules, activeId } = ensureSchedules(state.schedulesByPeriodo, state.activeScheduleIdByPeriodo, slug)
          state.schedulesByPeriodo = { ...state.schedulesByPeriodo, [slug]: schedules }
          state.activeScheduleIdByPeriodo = { ...state.activeScheduleIdByPeriodo, [slug]: activeId }
          state.selectedGroups = schedules.find((s) => s.id === activeId)?.selectedGroups ?? {}
        } else {
          state.selectedGroups = {}
        }

        // Llevando es el semestre en curso: no salta solo al periodo nuevo; solo se
        // reubica si el guardado ya no existe (o nunca se eligió).
        const llevandoSlug =
          state.llevandoPeriodo && slugs.includes(state.llevandoPeriodo) ? state.llevandoPeriodo : defaultPeriodoSlug()
        if (llevandoSlug !== state.llevandoPeriodo) state.llevandoSelectedGroups = {}
        state.llevandoPeriodo = llevandoSlug
        state.llevandoGroupsByCourse = llevandoSlug ? loadHorariosForPeriodo(llevandoSlug) : {}
        state.llevandoSelectedGroups = state.llevandoSelectedGroups ?? {}
        state.llevandoManualIds = state.llevandoManualIds ?? []
      },
    },
  ),
)

// La referencia se guarda al abrir la app y cada vez que cambia una selección.
useScheduleStore.getState().registrarVistos()
useScheduleStore.subscribe((s, prev) => {
  if (s.schedulesByPeriodo !== prev.schedulesByPeriodo || s.llevandoSelectedGroups !== prev.llevandoSelectedGroups) {
    s.registrarVistos()
  }
})
