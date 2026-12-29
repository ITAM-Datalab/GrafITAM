import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { CurriculumState, UserStateMap } from '../types/store'
import { loadPlanData, parseFilename, programIndex } from '../data/loader'
import { approveWithAncestors } from '../algorithms/dfsApprove'
import { approveAllLlevando, toggleMark, type Mark } from '../algorithms/courseMarks'
import { validateTopology } from '../algorithms/topoValidate'
import { clearMarksWhereApproved } from '../algorithms/enforceInvariant'

export const useCurriculumStore = create<CurriculumState>()(
  persist(
    (set, get) => {
      const applyMark = (mark: Mark, courseId: string) => {
        const { planData, userState } = get()
        if (!planData) return
        const next = toggleMark(mark, courseId, planData, userState)
        set({ userState: next, validationErrors: validateTopology(planData, next) })
      }

      return {
      activePlan: null,
      planData: null,
      programIndex,
      userState: {},
      validationErrors: [],
      showAvailable: false,

      loadPlan: (filename, existingUserState?) => {
        const planData = loadPlanData(filename)
        const userState: UserStateMap = {}

        for (const [id, course] of Object.entries(planData)) {
          userState[id] = {
            aprobada: existingUserState?.[id]?.aprobada ?? false,
            llevando: existingUserState?.[id]?.llevando ?? false,
            planeada: existingUserState?.[id]?.planeada ?? false,
            semestrePlaneado: existingUserState?.[id]?.semestrePlaneado ?? course.semestre,
            planeadaEn: existingUserState?.[id]?.planeadaEn,
          }
        }

        const validationErrors = validateTopology(planData, userState)
        set({ activePlan: filename, planData, userState, validationErrors })
      },

      switchPlan: (filename) => {
        const { activePlan, userState } = get()
        // Cambiar solo de área de concentración (mismo programa + letra) conserva lo ya
        // marcado: las materias comunes a ambas áreas (casi siempre los primeros
        // semestres) mantienen su estado; las exclusivas del área anterior se descartan.
        const current = activePlan ? parseFilename(activePlan) : null
        const next = parseFilename(filename)
        const sameFamily = current?.program === next.program && current?.letter === next.letter
        get().loadPlan(filename, sameFamily ? userState : undefined)
      },

      toggleApproval: (courseId) => {
        const { planData, userState } = get()
        if (!planData) return
        const course = planData[courseId]
        if (!course) return

        const currentlyApproved = userState[courseId]?.aprobada ?? false
        let next = { ...userState }

        if (!currentlyApproved) {
          next = approveWithAncestors(courseId, planData, next)
          for (const partnerId of course.coreqGroup) {
            next = approveWithAncestors(partnerId, planData, next)
          }
          // Invariante: aprobada XOR planeada (incluye ancestros auto-aprobados)
          next = clearMarksWhereApproved(next)
        } else {
          next[courseId] = { ...next[courseId], aprobada: false }
          for (const partnerId of course.coreqGroup) {
            if (next[partnerId]) {
              next[partnerId] = { ...next[partnerId], aprobada: false }
            }
          }
        }

        const validationErrors = validateTopology(planData, next)
        set({ userState: next, validationErrors })
      },

      togglePlanned: (courseId) => {
        applyMark('planeada', courseId)
        const { planData, userState } = get()
        if (!planData || !userState[courseId]?.planeada) return
        const now = Date.now()
        const next = { ...userState, [courseId]: { ...userState[courseId], planeadaEn: now } }
        // Un instante antes, para que la materia elegida quede arriba de su correquisito.
        for (const id of planData[courseId].coreqGroup) {
          if (next[id]?.planeada) next[id] = { ...next[id], planeadaEn: now - 1 }
        }
        set({ userState: next })
      },

      toggleLlevando: (courseId) => applyMark('llevando', courseId),

      markLlevando: (courseIds) => {
        const { planData, userState } = get()
        if (!planData) return
        let next = userState
        for (const id of courseIds) {
          if (!next[id]?.llevando) next = toggleMark('llevando', id, planData, next)
        }
        set({ userState: next, validationErrors: validateTopology(planData, next) })
      },

      approveLlevando: () => {
        const { planData, userState } = get()
        if (!planData) return
        const next = approveAllLlevando(userState)
        set({ userState: next, validationErrors: validateTopology(planData, next) })
      },

      setPlannedSemester: (courseId, sem) => {
        const { planData, userState } = get()
        if (!planData) return
        const next = {
          ...userState,
          [courseId]: {
            ...(userState[courseId] ?? { aprobada: false, planeada: false }),
            semestrePlaneado: sem,
          },
        }
        const validationErrors = validateTopology(planData, next)
        set({ userState: next, validationErrors })
      },

      resetPlan: () => {
        const { activePlan } = get()
        if (activePlan) get().loadPlan(activePlan)
      },

      clearPlan: () => {
        set({ activePlan: null, planData: null, userState: {}, validationErrors: [], showAvailable: false })
      },

      toggleShowAvailable: () => set((s) => ({ showAvailable: !s.showAvailable })),
      }
    },
    {
      name: 'grafitam-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activePlan: state.activePlan,
        userState: state.userState,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.activePlan && !state.planData) {
          state.loadPlan(state.activePlan, state.userState)
        }
      },
    },
  ),
)
