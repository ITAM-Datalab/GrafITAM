import { useMemo, useEffect, useLayoutEffect, useState, useRef, useCallback } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  Panel,
  useNodesState,
  useEdgesState,
  MarkerType,
  type Node,
  type Edge,
  type ReactFlowInstance,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useCurriculumStore } from '../store/curriculumStore'
import {
  computeGridLayout,
  columnX,
  NODE_HEIGHT,
  NODE_WIDTH,
  SEMESTER_HEADER_Y,
} from '../algorithms/dagreLayout'
import { buildDependentsIndex, computeHoverHighlight, coreqEdgeId, prereqEdgeId } from '../algorithms/graphHighlight'
import { wheelZoomFactor, zoomAroundPoint } from '../algorithms/wheelZoom'
import { tooltipPosition } from '../algorithms/tooltipPosition'
import { courseRelations } from '../algorithms/courseRelations'
import { firstPendingSemester, groupBySemester } from '../algorithms/semesterGroups'
import CourseNode, { type CourseNodeData } from './CourseNode'
import SemesterHeader, { type SemesterHeaderData } from './SemesterHeader'
import CoursePanel from './CoursePanel'
import PrereqEdge from './edges/PrereqEdge'
import CoreqEdge from './edges/CoreqEdge'
import ErrorEdge from './edges/ErrorEdge'
import EdgeMarkers from './edges/EdgeMarkers'
import { trackEvent } from '../lib/analytics'
import type { Course } from '../types/curriculum'

const nodeTypes = { courseNode: CourseNode, semesterHeader: SemesterHeader }
const edgeTypes = { prereqEdge: PrereqEdge, coreqEdge: CoreqEdge, errorEdge: ErrorEdge }

const EDGE_DIM_OPACITY = 0.35
const NODE_DIM_OPACITY = 0.55
// Con una materia fijada se atenúa más el resto: el alumno está estudiando esa cadena a
// propósito, no solo pasando el mouse.
const PINNED_EDGE_DIM_OPACITY = 0.15
const PINNED_NODE_DIM_OPACITY = 0.3
const HOVER_GRACE_MS = 100
const MIN_ZOOM = 0.1
const MAX_ZOOM = 2
/** Al abrir una materia desde el recuadro, el plan se centra en ella con al menos este zoom. */
const FOCUS_MIN_ZOOM = 0.75

interface Props {
  /**
   * Móvil: tocar una materia llama a esto (abre la hoja de materia) en vez de fijarla y mostrar
   * el recuadro, y el zoom inicial enfoca desde el primer semestre pendiente en lugar de
   * ajustar los 9 semestres (que a 375 px dejaba el grafo a ~11%).
   */
  onCourseSelect?: (courseId: string) => void
}

export default function FlowCanvas({ onCourseSelect }: Props = {}) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const validationErrors = useCurriculumStore((s) => s.validationErrors)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  // Materia fijada con un clic: su cadena se queda resaltada y se abre CoursePanel.
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const pinnedRef = useRef<string | null>(null)
  pinnedRef.current = pinnedId
  const [tooltip, setTooltip] = useState<{ courseId: string; x: number; y: number } | null>(null)
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoverClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const flowRef = useRef<ReactFlowInstance | null>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)

  const errorSet = useMemo(
    () => new Set(validationErrors.map((e) => prereqEdgeId(e.prereqId, e.courseId))),
    [validationErrors],
  )

  const userSemesters = useMemo(() => {
    const map: Record<string, number> = {}
    if (!planData) return map
    for (const [id, course] of Object.entries(planData)) {
      map[id] = userState[id]?.semestrePlaneado ?? course.semestre
    }
    return map
  }, [planData, userState])

  const rawNodes: Node<CourseNodeData>[] = useMemo(() => {
    if (!planData) return []
    return Object.values(planData).map((course: Course) => ({
      id: course.id,
      type: 'courseNode',
      position: { x: 0, y: 0 },
      data: { course },
    }))
  }, [planData])

  // Un encabezado por columna ("Semestre 3 · 7 materias · 41 cr."), dentro del lienzo para que
  // se mueva y haga zoom junto con las tarjetas. No se puede seleccionar ni enfocar.
  const headerNodes: Node<SemesterHeaderData>[] = useMemo(() => {
    if (!planData) return []
    return groupBySemester(planData, userState).map(({ semestre, courses, creditos }) => ({
      id: `semester-header-${semestre}`,
      type: 'semesterHeader',
      position: { x: columnX(semestre), y: SEMESTER_HEADER_Y },
      data: { semestre, materias: courses.length, creditos },
      selectable: false,
      draggable: false,
      connectable: false,
      focusable: false,
    }))
  }, [planData, userState])

  const rawEdges: Edge[] = useMemo(() => {
    if (!planData) return []
    const edges: Edge[] = []

    for (const course of Object.values(planData)) {
      for (const prereqId of course.prerreqs) {
        const key = prereqEdgeId(prereqId, course.id)
        const isError = errorSet.has(key)
        const isSourceApproved = userState[prereqId]?.aprobada ?? false
        edges.push({
          id: key,
          source: prereqId,
          target: course.id,
          type: isError ? 'errorEdge' : 'prereqEdge',
          markerEnd: isError
            ? 'error-marker'
            : {
                type: MarkerType.ArrowClosed,
                color: isSourceApproved ? '#1E5E4B' : '#8CA699',
                width: 14,
                height: 14,
              },
        })
      }

      for (const partnerId of course.coreqGroup) {
        if (course.id < partnerId) {
          edges.push({
            id: coreqEdgeId(course.id, partnerId),
            source: course.id,
            target: partnerId,
            type: 'coreqEdge',
          })
        }
      }
    }

    return edges
  }, [planData, errorSet, userState])

  const dependentsIndex = useMemo(
    () => (planData ? buildDependentsIndex(planData) : {}),
    [planData],
  )

  // La materia fijada manda sobre el hover: mientras haya una, pasar el mouse por otras no
  // cambia el resaltado.
  const focusId = pinnedId ?? hoveredNodeId

  const highlight = useMemo(
    () => (focusId && planData ? computeHoverHighlight(focusId, planData, dependentsIndex) : null),
    [focusId, planData, dependentsIndex],
  )

  const displayEdges = useMemo(() => {
    if (!highlight) return rawEdges
    return rawEdges.map((edge) => ({
      ...edge,
      style: {
        ...(edge.style ?? {}),
        opacity: highlight.edgeIds.has(edge.id) ? 1 : pinnedId ? PINNED_EDGE_DIM_OPACITY : EDGE_DIM_OPACITY,
      },
    }))
  }, [rawEdges, highlight, pinnedId])

  const layoutedNodes = useMemo(
    () => computeGridLayout(rawNodes, userSemesters),
    [rawNodes, userSemesters],
  )

  const displayNodes: Node[] = useMemo(() => {
    const courses = !highlight
      ? layoutedNodes
      : layoutedNodes.map((node) => ({
          ...node,
          className: node.id === pinnedId ? 'is-pinned' : undefined,
          style: {
            ...(node.style ?? {}),
            opacity: highlight.nodeIds.has(node.id) ? 1 : pinnedId ? PINNED_NODE_DIM_OPACITY : NODE_DIM_OPACITY,
          },
        }))
    return [...headerNodes, ...courses]
  }, [layoutedNodes, headerNodes, highlight, pinnedId])

  const [nodes, setNodes, onNodesChange] = useNodesState(displayNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(displayEdges)

  useEffect(() => {
    setNodes(displayNodes)
  }, [displayNodes, setNodes])

  useEffect(() => {
    setEdges(displayEdges)
  }, [displayEdges, setEdges])

  // Otro plan → se suelta la materia fijada (puede no existir en el nuevo).
  useEffect(() => {
    setPinnedId(null)
  }, [planData])

  // Esc suelta la materia fijada.
  useEffect(() => {
    if (!pinnedId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinnedId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pinnedId])

  const clearTooltip = useCallback(() => {
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current)
    setTooltip(null)
  }, [])

  const handleNodeMouseEnter = useCallback((event: React.MouseEvent, node: Node) => {
    if (node.type !== 'courseNode' || pinnedRef.current) return
    if (hoverClearTimerRef.current) {
      clearTimeout(hoverClearTimerRef.current)
      hoverClearTimerRef.current = null
    }
    setHoveredNodeId(node.id)
    tooltipTimerRef.current = setTimeout(() => {
      setTooltip({ courseId: node.id, x: event.clientX, y: event.clientY })
    }, 800)
  }, [])

  const handleNodeMouseLeave = useCallback(() => {
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current)
    hoverClearTimerRef.current = setTimeout(() => {
      setHoveredNodeId(null)
      setTooltip(null)
    }, HOVER_GRACE_MS)
  }, [])

  // Clic en una tarjeta: la fija (o la suelta si ya estaba fija). Los clics en sus botones
  // "Aprobada"/"Planeada" no cuentan.
  const handleNodeClick = useCallback(
    (event: React.MouseEvent, node: Node) => {
      if (node.type !== 'courseNode') return
      if (event.target instanceof Element && event.target.closest('button')) return
      if (onCourseSelect) {
        onCourseSelect(node.id)
        return
      }
      clearTooltip()
      const next = pinnedRef.current === node.id ? null : node.id
      setPinnedId(next)
      if (next) trackEvent('/plan/pin-course', next)
    },
    [clearTooltip, onCourseSelect],
  )

  // El tooltip se mide ya renderizado (su alto depende del contenido) y se coloca antes de
  // pintar, para que no se salga de la ventana.
  useLayoutEffect(() => {
    const el = tooltipRef.current
    if (!el || !tooltip) return
    const { left, top } = tooltipPosition(
      tooltip,
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
    )
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }, [tooltip])

  const handleInit = useCallback(
    (instance: ReactFlowInstance) => {
      flowRef.current = instance
      // Móvil: enfoca 2 semestres desde el primer pendiente (≈ 0.7 de zoom a 375 px).
      if (!onCourseSelect || !planData) return
      const first = firstPendingSemester(groupBySemester(planData, userState), userState)
      if (first === null) return
      const focus = layoutedNodes.filter((n) => {
        const sem = userSemesters[n.id]
        return sem === first || sem === first + 1
      })
      if (focus.length === 0) return
      // Se ajusta por ANCHO (no por alto, como fitView): con 8 filas por semestre, ajustar el
      // alto dejaba el zoom en ~0.5 y el texto ilegible. Se alinea arriba a la izquierda (con el
      // encabezado del semestre a la vista) y se baja con scroll vertical.
      const PAD = 12
      const minX = Math.min(...focus.map((n) => n.position.x))
      const maxX = Math.max(...focus.map((n) => n.position.x)) + NODE_WIDTH
      const width = wrapperRef.current?.clientWidth ?? window.innerWidth
      const zoom = Math.min(1, Math.max(0.3, (width - 2 * PAD) / (maxX - minX)))
      instance.setViewport({ x: PAD - minX * zoom, y: PAD - SEMESTER_HEADER_Y * zoom, zoom })
    },
    [onCourseSelect, planData, userState, layoutedNodes, userSemesters],
  )

  // Clic en una materia del recuadro: se fija esa y el plan se centra en ella.
  const handlePanelSelect = useCallback((courseId: string) => {
    setPinnedId(courseId)
    trackEvent('/plan/pin-course', courseId)
    const flow = flowRef.current
    const node = flow?.getNode(courseId)
    if (!flow || !node) return
    flow.setCenter(node.position.x + NODE_WIDTH / 2, node.position.y + NODE_HEIGHT / 2, {
      zoom: Math.max(flow.getZoom(), FOCUS_MIN_ZOOM),
      duration: 400,
    })
  }, [])

  // Zoom con rueda/touchpad más ágil que el de ReactFlow (ver src/algorithms/wheelZoom.ts).
  // Se escucha en fase de captura y se detiene el evento para que d3-zoom no aplique además
  // el suyo. Los eventos solo horizontales y los que caen sobre un panel (recuadro de la
  // materia, botones de zoom) se dejan pasar sin tocar.
  useEffect(() => {
    const el = wrapperRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const flow = flowRef.current
      if (!flow || e.deltaY === 0) return
      if (e.target instanceof Element && e.target.closest('.react-flow__panel')) return
      e.preventDefault()
      e.stopPropagation()
      const current = flow.getViewport()
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current.zoom * wheelZoomFactor(e)))
      if (nextZoom === current.zoom) return
      const rect = el.getBoundingClientRect()
      flow.setViewport(zoomAroundPoint(current, { x: e.clientX - rect.left, y: e.clientY - rect.top }, nextZoom))
    }
    el.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => el.removeEventListener('wheel', onWheel, { capture: true })
  }, [planData])

  if (!planData) return null

  const pinnedCourse = pinnedId ? planData[pinnedId] : undefined

  return (
    <div ref={wrapperRef} className="w-full h-full" style={{ position: 'relative' }}>
      <EdgeMarkers />
      <ReactFlow
        style={{ background: 'transparent' }}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeMouseEnter={onCourseSelect ? undefined : handleNodeMouseEnter}
        onNodeMouseLeave={onCourseSelect ? undefined : handleNodeMouseLeave}
        onNodeClick={handleNodeClick}
        onPaneClick={() => setPinnedId(null)}
        onInit={handleInit}
        fitView={!onCourseSelect}
        fitViewOptions={{ padding: 0.15 }}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        nodesDraggable={false}
      >
        <Background color="#DDD8D3" gap={24} size={1} />
        <Controls />
        {pinnedCourse && (
          <Panel position="top-right">
            <CoursePanel
              course={pinnedCourse}
              planData={planData}
              userState={userState}
              dependents={dependentsIndex[pinnedCourse.id] ?? []}
              onSelect={handlePanelSelect}
              onClose={() => setPinnedId(null)}
            />
          </Panel>
        )}
      </ReactFlow>

      {tooltip && !pinnedId && (() => {
        const course = planData[tooltip.courseId]
        if (!course) return null
        const { prereqs, coreqs: coreqList, unlocks } = courseRelations(tooltip.courseId, planData, userState)
        const coreqs = coreqList.map((c) => c.nombre)
        const blocked = unlocks.map((c) => c.nombre)
        return (
          <div
            ref={tooltipRef}
            style={{
              position: 'fixed',
              zIndex: 1000,
              width: 'max-content',
              maxWidth: 'min(280px, calc(100vw - 16px))',
              maxHeight: 'calc(100vh - 16px)',
              overflow: 'hidden',
              background: '#1A0F0A',
              color: '#F5F5DC',
              borderRadius: 8,
              padding: '10px 14px',
              fontSize: 12,
              boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
              pointerEvents: 'none',
              lineHeight: 1.5,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>{course.nombre}</div>
            {prereqs.length > 0 && (
              <>
                <div style={{ opacity: 0.5, marginBottom: 4, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Prerrequisitos
                </div>
                {prereqs.map((p) => (
                  <div key={p.id} style={{ color: p.aprobada ? '#22C55E' : p.llevando ? '#A5ABF0' : '#FCA5A5', marginBottom: 3 }}>
                    {p.aprobada ? '✓' : p.llevando ? '◐' : '✗'} {p.nombre}
                  </div>
                ))}
              </>
            )}
            {coreqs.length > 0 && (
              <>
                <div style={{ opacity: 0.5, marginTop: 10, marginBottom: 4, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Correquisitos
                </div>
                {coreqs.map((n, i) => (
                  <div key={i} style={{ marginBottom: 3 }}>↔ {n}</div>
                ))}
              </>
            )}
            {blocked.length > 0 && (
              <>
                <div style={{ opacity: 0.5, marginTop: 10, marginBottom: 4, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Desbloquea
                </div>
                {blocked.map((n, i) => (
                  <div key={i} style={{ marginBottom: 3 }}>→ {n}</div>
                ))}
              </>
            )}
            <div style={{ opacity: 0.6, marginTop: 10, fontSize: 11 }}>Haz clic para dejar fija su cadena</div>
          </div>
        )
      })()}
    </div>
  )
}
