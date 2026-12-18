import { useMemo, useEffect, useLayoutEffect, useState, useRef, useCallback } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  type Node,
  type Edge,
  type ReactFlowInstance,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useCurriculumStore } from '../store/curriculumStore'
import { computeGridLayout, NODE_WIDTH } from '../algorithms/dagreLayout'
import { tooltipPosition } from '../algorithms/tooltipPosition'
import { courseRelations } from '../algorithms/courseRelations'
import { firstPendingSemester, groupBySemester } from '../algorithms/semesterGroups'
import { buildDependentsIndex, computeHoverHighlight, coreqEdgeId, prereqEdgeId } from '../algorithms/graphHighlight'
import CourseNode, { type CourseNodeData } from './CourseNode'
import PrereqEdge from './edges/PrereqEdge'
import CoreqEdge from './edges/CoreqEdge'
import ErrorEdge from './edges/ErrorEdge'
import EdgeMarkers from './edges/EdgeMarkers'
import type { Course } from '../types/curriculum'

const nodeTypes = { courseNode: CourseNode }
const edgeTypes = { prereqEdge: PrereqEdge, coreqEdge: CoreqEdge, errorEdge: ErrorEdge }

const EDGE_DIM_OPACITY = 0.35
const NODE_DIM_OPACITY = 0.55
const HOVER_GRACE_MS = 100

interface Props {
  /**
   * Móvil: tocar una materia llama a esto (abre la hoja de materia) en vez de mostrar el
   * tooltip de hover, y el zoom inicial enfoca desde el primer semestre pendiente en lugar
   * de ajustar los 9 semestres (que a 375 px dejaba el grafo a ~11%).
   */
  onCourseSelect?: (courseId: string) => void
}

export default function FlowCanvas({ onCourseSelect }: Props = {}) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const validationErrors = useCurriculumStore((s) => s.validationErrors)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [tooltip, setTooltip] = useState<{ courseId: string; x: number; y: number } | null>(null)
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoverClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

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

  const highlight = useMemo(
    () => (hoveredNodeId && planData ? computeHoverHighlight(hoveredNodeId, planData, dependentsIndex) : null),
    [hoveredNodeId, planData, dependentsIndex],
  )

  const displayEdges = useMemo(() => {
    if (!highlight) return rawEdges
    return rawEdges.map((edge) => ({
      ...edge,
      style: {
        ...(edge.style ?? {}),
        opacity: highlight.edgeIds.has(edge.id) ? 1 : EDGE_DIM_OPACITY,
      },
    }))
  }, [rawEdges, highlight])

  const layoutedNodes = useMemo(
    () => computeGridLayout(rawNodes, userSemesters),
    [rawNodes, userSemesters],
  )

  const displayNodes = useMemo(() => {
    if (!highlight) return layoutedNodes
    return layoutedNodes.map((node) => ({
      ...node,
      style: {
        ...(node.style ?? {}),
        opacity: highlight.nodeIds.has(node.id) ? 1 : NODE_DIM_OPACITY,
      },
    }))
  }, [layoutedNodes, highlight])

  const [nodes, setNodes, onNodesChange] = useNodesState(displayNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(displayEdges)

  useEffect(() => {
    setNodes(displayNodes)
  }, [displayNodes, setNodes])

  useEffect(() => {
    setEdges(displayEdges)
  }, [displayEdges, setEdges])

  const handleNodeMouseEnter = useCallback((event: React.MouseEvent, node: Node) => {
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

  // Se mide ya renderizado (su alto depende del contenido) y se coloca antes de pintar,
  // para que no se salga de la ventana.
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

  // Móvil: enfoca 2 semestres desde el primer pendiente (≈ 0.7 de zoom a 375 px).
  const handleInit = useCallback(
    (instance: ReactFlowInstance) => {
      if (!onCourseSelect || !planData) return
      const first = firstPendingSemester(groupBySemester(planData, userState), userState)
      if (first === null) return
      const focus = layoutedNodes.filter((n) => {
        const sem = userSemesters[n.id]
        return sem === first || sem === first + 1
      })
      if (focus.length === 0) return
      // Se ajusta por ANCHO (no por alto, como fitView): con 8 filas por semestre, ajustar el
      // alto dejaba el zoom en ~0.5 y el texto ilegible. Se alinea arriba a la izquierda y se
      // baja con scroll vertical.
      const PAD = 12
      const minX = Math.min(...focus.map((n) => n.position.x))
      const maxX = Math.max(...focus.map((n) => n.position.x)) + NODE_WIDTH
      const minY = Math.min(...focus.map((n) => n.position.y))
      const width = wrapperRef.current?.clientWidth ?? window.innerWidth
      const zoom = Math.min(1, Math.max(0.3, (width - 2 * PAD) / (maxX - minX)))
      instance.setViewport({ x: PAD - minX * zoom, y: PAD - minY * zoom, zoom })
    },
    [onCourseSelect, planData, userState, layoutedNodes, userSemesters],
  )

  if (!planData) return null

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
        onNodeClick={onCourseSelect ? (_, node) => onCourseSelect(node.id) : undefined}
        onInit={handleInit}
        fitView={!onCourseSelect}
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.1}
        maxZoom={2}
        nodesDraggable={false}
      >
        <Background color="#DDD8D3" gap={24} size={1} />
        <Controls />
        <MiniMap
          nodeColor={(n) => {
            const state = userState[(n.data as CourseNodeData).course?.id]
            return state?.aprobada ? '#1E5E4B' : state?.llevando ? '#5762D5' : '#FCFAF8'
          }}
          maskColor="rgba(237,232,200,0.6)"
        />
      </ReactFlow>

      {tooltip && (() => {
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
          </div>
        )
      })()}
    </div>
  )
}
