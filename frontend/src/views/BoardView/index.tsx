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
      <span {...attributes} {...listeners} style={{ color: 'var(--text-muted)', marginTop: 2, cursor: 'grab', flexShrink: 0 }}>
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
  column, nodes, onOpen, onAddCard,
}: {
  column: BoardColumn
  nodes: Node[]
  onOpen: (n: Node) => void
  onAddCard: (colName: string) => void
}) {
  return (
    <div style={{
      width: 280, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8,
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

interface CardModalProps {
  node: Node
  onClose: () => void
}

function CardModal({ node, onClose }: CardModalProps) {
  const updateNode = useUpdateNode()
  const [title, setTitle] = useState(node.title)

  const save = async () => {
    if (title !== node.title) {
      await updateNode.mutateAsync({ id: node.id, title })
    }
    onClose()
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'var(--surface)', border: '1px solid var(--border)',
        borderRadius: 12, padding: 24, width: 480, maxWidth: '90vw',
      }}>
        <input
          value={title}
          onChange={e => setTitle(e.target.value)}
          style={{ width: '100%', fontSize: 18, fontWeight: 600, background: 'transparent',
                   border: 'none', borderBottom: '1px solid var(--border)', padding: '0 0 8px',
                   marginBottom: 16, borderRadius: 0 }}
          onKeyDown={e => { if (e.key === 'Enter') save() }}
        />
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
          Type: {node.type} &nbsp;·&nbsp; Status: {node.status || 'none'} &nbsp;·&nbsp;
          Updated: {new Date(node.updated_at).toLocaleDateString()}
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '6px 14px', borderRadius: 6,
                   background: 'var(--surface2)', color: 'var(--text-muted)' }}>
            Cancel
          </button>
          <button onClick={save} style={{ padding: '6px 14px', borderRadius: 6,
                   background: 'var(--accent)', color: '#fff', fontWeight: 600 }}>
            Save
          </button>
        </div>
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
  const [openCard, setOpenCard] = useState<Node | null>(null)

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
    <>
      <DndContext sensors={sensors} collisionDetection={closestCorners}
                  onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div style={{
          display: 'flex', gap: 16, padding: 20, overflowX: 'auto', height: '100%', alignItems: 'flex-start',
        }}>
          {columns.map(col => (
            <Column
              key={col.id}
              column={col}
              nodes={nodesByColumn(col.name)}
              onOpen={setOpenCard}
              onAddCard={handleAddCard}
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
      {openCard && <CardModal node={openCard} onClose={() => setOpenCard(null)} />}
    </>
  )
}
