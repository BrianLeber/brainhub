import { useCallback, useEffect, useState } from 'react'
import ReactFlow, {
  Background, Controls, MiniMap,
  useNodesState, useEdgesState, addEdge,
  type Node as RFNode, type Edge, type Connection,
  type NodeTypes,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { useAppStore } from '../../store/app'
import { useNodes, useCreateLink } from '../../api/hooks'
import { api } from '../../api/client'
import { useIsMobile } from '../../lib/useIsMobile'
import type { NodeSummary } from '../../api/types'

const TYPE_COLORS: Record<string, string> = {
  doc: '#6366f1', task: '#3b82f6', record: '#22c55e', note: '#f59e0b',
}

function CustomNode({ data }: { data: { label: string; type: string; status?: string } }) {
  const color = TYPE_COLORS[data.type] || '#64748b'
  return (
    <div style={{
      background: 'var(--surface)',
      border: `2px solid ${color}`,
      borderRadius: 8,
      padding: '8px 14px',
      minWidth: 120,
      maxWidth: 200,
      boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
    }}>
      <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color, marginBottom: 4 }}>
        {data.type}
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', wordBreak: 'break-word' }}>
        {data.label}
      </div>
      {data.status && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{data.status}</div>
      )}
    </div>
  )
}

const nodeTypes: NodeTypes = { custom: CustomNode }

function layoutNodes(nodes: NodeSummary[]): RFNode[] {
  const COLS = 5
  const GAP_X = 250
  const GAP_Y = 120
  return nodes.map((n, i) => ({
    id: n.id,
    type: 'custom',
    position: { x: (i % COLS) * GAP_X, y: Math.floor(i / COLS) * GAP_Y },
    data: { label: n.title || '(Untitled)', type: n.type, status: n.status },
  }))
}

export function GraphView() {
  const { activeProjectId } = useAppStore()
  const isMobile = useIsMobile()
  const { data: result } = useNodes({ project_id: activeProjectId || undefined, limit: 200 })
  const createLink = useCreateLink()
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState([])
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!result?.nodes?.length) { setRfNodes([]); setRfEdges([]); return }
    const nodes = result.nodes as unknown as NodeSummary[]
    setRfNodes(layoutNodes(nodes))

    setLoading(true)
    Promise.all(nodes.map(n => api.get<{ outgoing: any[]; incoming: any[] }>(`/links/node/${n.id}`)))
      .then(allLinks => {
        const seen = new Set<string>()
        const edges: Edge[] = []
        allLinks.forEach((nodeLinks, idx) => {
          nodeLinks.outgoing.forEach((l: any) => {
            if (!seen.has(l.link_id)) {
              seen.add(l.link_id)
              edges.push({
                id: l.link_id,
                source: nodes[idx].id,
                target: l.node?.id || '',
                label: l.link_type,
                type: 'smoothstep',
                style: { stroke: '#6366f1', strokeWidth: 1.5 },
                labelStyle: { fill: '#94a3b8', fontSize: 11 },
              })
            }
          })
        })
        setRfEdges(edges)
      })
      .finally(() => setLoading(false))
  }, [result])

  const onConnect = useCallback(async (connection: Connection) => {
    if (!connection.source || !connection.target) return
    await createLink.mutateAsync({ source_id: connection.source, target_id: connection.target })
    setRfEdges(eds => addEdge({
      ...connection,
      id: `${connection.source}-${connection.target}`,
      type: 'smoothstep',
      style: { stroke: '#6366f1', strokeWidth: 1.5 },
    }, eds))
  }, [createLink])

  if (!activeProjectId) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%',
                    color: 'var(--text-muted)', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 32 }}>🕸️</span>
        <span>Select a project to view its graph</span>
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <style>{`
        .react-flow__background { background: var(--bg); }
        .react-flow__controls { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; }
        .react-flow__controls-button { background: var(--surface); border: none; border-bottom: 1px solid var(--border); fill: var(--text-muted); }
        .react-flow__controls-button:hover { background: var(--surface2); }
        .react-flow__minimap { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; }
        .react-flow__edge-label { background: var(--surface); }
      `}</style>
      {loading && (
        <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
                      background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6,
                      padding: '4px 12px', fontSize: 12, color: 'var(--text-muted)', zIndex: 10 }}>
          Loading links…
        </div>
      )}
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background color="#2e3347" gap={20} />
        <Controls />
        {!isMobile && <MiniMap nodeColor={n => TYPE_COLORS[(n.data as any).type] || '#64748b'} />}
      </ReactFlow>
      {!isMobile && (
        <div style={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)',
                      background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6,
                      padding: '4px 12px', fontSize: 11, color: 'var(--text-muted)' }}>
          Drag between nodes to create links · Scroll to zoom
        </div>
      )}
    </div>
  )
}
