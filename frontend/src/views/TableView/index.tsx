import { useState, useMemo } from 'react'
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getFilteredRowModel,
  flexRender, createColumnHelper, type SortingState, type CellContext,
} from '@tanstack/react-table'
import { ArrowUpDown, Plus, Trash2 } from 'lucide-react'
import { useAppStore } from '../../store/app'
import { useNodes, useDeleteNode, useCreateNode, useUpdateNode } from '../../api/hooks'
import { useIsMobile } from '../../lib/useIsMobile'
import type { NodeSummary, Tag } from '../../api/types'

const col = createColumnHelper<NodeSummary>()

const TYPE_COLORS: Record<string, string> = {
  doc: '#6366f1', task: '#3b82f6', record: '#22c55e', note: '#f59e0b',
}

function EditableTitleCell({ info }: { info: CellContext<NodeSummary, string> }) {
  const updateNode = useUpdateNode()
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(info.getValue())

  const commit = () => {
    setEditing(false)
    updateNode.mutate({ id: info.row.original.id, title: val })
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={val}
        onChange={e => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') commit() }}
        style={{ width: '100%' }}
      />
    )
  }
  return (
    <span onClick={() => setEditing(true)} style={{ cursor: 'text', display: 'block' }}>
      {info.getValue() || <span style={{ color: 'var(--text-muted)' }}>(Untitled)</span>}
    </span>
  )
}

function DeleteCell({ info }: { info: CellContext<NodeSummary, unknown> }) {
  const deleteNode = useDeleteNode()
  return (
    <button
      onClick={() => deleteNode.mutate(info.row.original.id)}
      style={{ color: 'var(--text-muted)', padding: 4, opacity: 0.4 }}
      onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
      onMouseLeave={e => (e.currentTarget.style.opacity = '0.4')}
    >
      <Trash2 size={14} />
    </button>
  )
}

const COLUMNS = [
  col.accessor('type', {
    header: 'Type',
    size: 80,
    cell: info => (
      <span style={{
        fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
        color: TYPE_COLORS[info.getValue()] || 'var(--text-muted)',
        background: (TYPE_COLORS[info.getValue()] || '#64748b') + '22',
        padding: '2px 7px', borderRadius: 4,
      }}>
        {info.getValue()}
      </span>
    ),
  }),
  col.accessor('title', {
    header: 'Title',
    cell: info => <EditableTitleCell info={info} />,
  }),
  col.accessor('status', {
    header: 'Status',
    size: 120,
    cell: info => info.getValue()
      ? <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{info.getValue()}</span>
      : <span style={{ color: 'var(--border)', fontSize: 12 }}>—</span>,
  }),
  col.accessor('tags', {
    header: 'Tags',
    enableSorting: false,
    cell: info => (
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {(info.getValue() || []).map((t: Tag) => (
          <span key={t.id} style={{
            fontSize: 11, padding: '1px 7px', borderRadius: 10,
            background: t.color + '33', color: t.color,
          }}>{t.name}</span>
        ))}
      </div>
    ),
  }),
  col.accessor('updated_at', {
    header: 'Updated',
    size: 110,
    cell: info => (
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        {new Date(info.getValue()).toLocaleDateString()}
      </span>
    ),
  }),
  col.display({
    id: 'actions',
    size: 50,
    cell: info => <DeleteCell info={info} />,
  }),
]

export function TableView() {
  const { activeProjectId } = useAppStore()
  const [globalFilter, setGlobalFilter] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newType, setNewType] = useState<string>('task')
  const isMobile = useIsMobile()

  const { data: result, isLoading } = useNodes({
    project_id: activeProjectId || undefined,
    type: typeFilter || undefined,
    status: statusFilter || undefined,
    limit: 500,
  })

  const createNode = useCreateNode()

  const nodes = useMemo(() => (result?.nodes as unknown as NodeSummary[]) || [], [result])

  const table = useReactTable({
    data: nodes,
    columns: COLUMNS,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const handleAdd = async () => {
    if (!newTitle.trim()) return
    await createNode.mutateAsync({
      type: newType as 'doc' | 'task' | 'record' | 'note',
      title: newTitle,
      project_id: activeProjectId || undefined,
    })
    setNewTitle('')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{ display: 'flex', gap: 8, padding: '12px 16px', borderBottom: '1px solid var(--border)',
                    flexShrink: 0, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          value={globalFilter}
          onChange={e => setGlobalFilter(e.target.value)}
          placeholder="Filter…"
          style={isMobile ? { flex: 1, minWidth: 110 } : { width: 180 }}
        />
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} style={{ width: 110 }}>
          <option value="">All types</option>
          <option value="doc">Doc</option>
          <option value="task">Task</option>
          <option value="record">Record</option>
          <option value="note">Note</option>
        </select>
        {!isMobile && (
          <input
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            placeholder="Status…"
            style={{ width: 130 }}
          />
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center', flex: isMobile ? '1 1 100%' : undefined, minWidth: 0 }}>
          <select value={newType} onChange={e => setNewType(e.target.value)} style={{ width: 90, flexShrink: 0 }}>
            <option value="task">task</option>
            <option value="doc">doc</option>
            <option value="note">note</option>
            <option value="record">record</option>
          </select>
          <input
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleAdd() }}
            placeholder="New node…"
            style={isMobile ? { flex: 1, minWidth: 0, width: 0 } : { width: 200 }}
          />
          <button
            onClick={handleAdd}
            title="Add node"
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: isMobile ? '8px 10px' : '6px 12px',
                     borderRadius: 6, background: 'var(--accent)', color: '#fff', fontWeight: 600, flexShrink: 0 }}
          >
            <Plus size={14} /> {!isMobile && 'Add'}
          </button>
        </div>
      </div>

      {/* Table */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ padding: 32, color: 'var(--text-muted)', textAlign: 'center' }}>Loading…</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--surface)', zIndex: 10 }}>
              {table.getHeaderGroups().map(hg => (
                <tr key={hg.id}>
                  {hg.headers.map(h => (
                    <th
                      key={h.id}
                      style={{
                        width: h.getSize(),
                        padding: '8px 12px',
                        textAlign: 'left',
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        borderBottom: '1px solid var(--border)',
                        userSelect: 'none',
                        cursor: h.column.getCanSort() ? 'pointer' : 'default',
                        whiteSpace: 'nowrap',
                      }}
                      onClick={h.column.getToggleSortingHandler()}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        {h.column.getCanSort() && <ArrowUpDown size={11} />}
                      </span>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row, i) => (
                <tr key={row.id} style={{ background: i % 2 === 0 ? 'transparent' : 'var(--surface2)' }}>
                  {row.getVisibleCells().map(cell => (
                    <td key={cell.id} style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)22' }}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ padding: '8px 16px', fontSize: 12, color: 'var(--text-muted)' }}>
          {result?.total ?? 0} nodes total
        </div>
      </div>
    </div>
  )
}
