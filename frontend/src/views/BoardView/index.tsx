import { useState } from 'react'
import {
  DndContext, DragEndEvent, DragOverlay, DragStartEvent,
  PointerSensor, useSensor, useSensors, closestCorners,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus, GripVertical } from 'lucide-react'
import { useAppStore } from '../../store/app'
import { useNodes, useUpdateNode, useCreateNode, useProject } from '../../api/hooks'
import { useIsMobile } from '../../lib/useIsMobile'
import { NodePanel } from './NodePanel'
import type { Node, BoardColumn } from '../../api/types'

function TaskCard({ node, onOpen }: { node: Node; onOpen: (n: Node) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: node.id })
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '10px 12px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 6,
      }}
      onClick={() => onOpen(node)}
    >
      <span {...attributes} {...listeners} style={{ color: 'var(--text-muted)', marginTop: 2, cursor: 'grab', flexShrink: 0, touchAction: 'none' }}>
        <GripVertical size={14} />
      </span>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 500, lineHeight: 1.4 }}>{node.title || '(Untitled)'}</div>
        {node.tags.length > 0 && (
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
            {node.tags.map(t => (
              <span key={t.id} style={{
                fontSize: 11, padding: '1px 7px', borderRadius: 10,
                background: t.color + '33', color: t.color, fontWeight: 500,
              }}>{t.name}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Column({
  column, nodes, onOpen, onAddCard, isMobile,
}: {
  column: BoardColumn
  nodes: Node[]
  onOpen: (n: Node) => void
  onAddCard: (colName: string) => void
  isMobile: boolean
}) {
  return (
    <div style={{
      width: isMobile ? 'calc(100vw - 56px)' : 280, maxWidth: 300,
      flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8,
      scrollSnapAlign: isMobile ? 'start' : undefined,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 2px 4px' }}>
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: column.color }} />
        <span style={{ fontWeight: 600, fontSize: 13 }}>{column.name}</span>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)', background: 'var(--surface2)',
                       borderRadius: 10, padding: '1px 7px' }}>
          {nodes.length}
        </span>
      </div>

      <div style={{
        background: 'var(--surface2)', borderRadius: 10, padding: 8,
        display: 'flex', flexDirection: 'column', gap: 6, minHeight: 60,
      }}>
        <SortableContext items={nodes.map(n => n.id)} strategy={verticalListSortingStrategy}>
          {nodes.map(n => <TaskCard key={n.id} node={n} onOpen={onOpen} />)}
        </SortableContext>
        <button
          onClick={() => onAddCard(column.name)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px',
            borderRadius: 6, color: 'var(--text-muted)', width: '100%',
            fontSize: 13, transition: 'background 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = 'var(--border)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
          <Plus size={14} /> Add card
        </button>
      </div>
    </div>
  )
}

export function BoardView() {
  const { activeProjectId } = useAppStore()
  const { data: project } = useProject(activeProjectId || '')
  const { data: result } = useNodes({ project_id: activeProjectId || undefined, type: 'task', limit: 500 })
  const updateNode = useUpdateNode()
  const createNode = useCreateNode()
  const [activeNode, setActiveNode] = useState<Node | null>(null)
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const isMobile = useIsMobile()

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const columns = project?.board_columns || []
  const nodes = result?.nodes as unknown as Node[] || []

  const nodesByColumn = (colName: string) =>
    nodes.filter(n => n.status === colName).sort((a, b) => a.order_idx - b.order_idx)

  const handleDragStart = (e: DragStartEvent) => {
    setActiveNode(nodes.find(n => n.id === e.active.id) || null)
  }

  const handleDragEnd = async (e: DragEndEvent) => {
    setActiveNode(null)
    const { active, over } = e
    if (!over || active.id === over.id) return
    const draggedNode = nodes.find(n => n.id === active.id)
    if (!draggedNode) return

    const overCol = columns.find(c => c.name === over.id)
    if (overCol) {
      await updateNode.mutateAsync({ id: String(active.id), status: overCol.name })
      return
    }
    const overNode = nodes.find(n => n.id === over.id)
    if (overNode && overNode.status !== draggedNode.status) {
      await updateNode.mutateAsync({ id: String(active.id), status: overNode.status })
    }
  }

  const handleAddCard = async (status: string) => {
    await createNode.mutateAsync({ type: 'task', title: 'New task', status, project_id: activeProjectId || undefined })
  }

  if (!activeProjectId) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%',
                    color: 'var(--text-muted)', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 32 }}>📋</span>
        <span>Select a project to view its board</span>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      <DndContext sensors={sensors} collisionDetection={closestCorners}
                  onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div style={{
          display: 'flex', gap: isMobile ? 12 : 16, padding: isMobile ? 12 : 20,
          overflowX: 'auto', height: '100%',
          alignItems: 'flex-start', flex: 1,
          scrollSnapType: isMobile ? 'x proximity' : undefined,
        }}>
          {columns.map(col => (
            <Column
              key={col.id}
              column={col}
              nodes={nodesByColumn(col.name)}
              onOpen={n => setOpenCardId(n.id)}
              onAddCard={handleAddCard}
              isMobile={isMobile}
            />
          ))}
        </div>
        <DragOverlay>
          {activeNode ? (
            <div style={{
              background: 'var(--surface)', border: '1px solid var(--accent)',
              borderRadius: 8, padding: '10px 12px', opacity: 0.9, boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            }}>
              {activeNode.title}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      {openCardId && <NodePanel key={openCardId} nodeId={openCardId} onClose={() => setOpenCardId(null)} />}
    </div>
  )
}
