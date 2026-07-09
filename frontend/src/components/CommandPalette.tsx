import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutGrid, Table2, FileText, Share2, Plus, Search, Sparkles,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api } from '../api/client'
import { useProjects, useProject, useCreateNode, useSemanticSearch } from '../api/hooks'
import { useAppStore } from '../store/app'
import type { SearchResult, Node } from '../api/types'

const VIEWS = [
  { id: 'board' as const, label: 'Go to Board', icon: LayoutGrid },
  { id: 'table' as const, label: 'Go to Table', icon: Table2 },
  { id: 'wiki' as const, label: 'Go to Wiki', icon: FileText },
  { id: 'graph' as const, label: 'Go to Graph', icon: Share2 },
]

const TYPE_BADGE_COLORS: Record<string, string> = {
  task: 'var(--blue)', doc: 'var(--accent)', note: 'var(--yellow)', record: 'var(--green)',
}

interface Item {
  key: string
  section: string
  label: string
  hint?: string
  icon?: LucideIcon
  badge?: string
  action: () => void | Promise<void>
}

function useDebounced(value: string, ms = 150) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

// Registers the global hotkey; the palette body only mounts while open,
// so query/selection state resets naturally on every open.
export function CommandPalette() {
  const paletteOpen = useAppStore(s => s.paletteOpen)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const { paletteOpen: open, setPaletteOpen } = useAppStore.getState()
        setPaletteOpen(!open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!paletteOpen) return null
  return <PaletteBody />
}

function PaletteBody() {
  const { activeProjectId, setActiveProject, setActiveNode, setView, setPaletteOpen } = useAppStore()
  const { data: projects } = useProjects()
  const { data: activeProject } = useProject(activeProjectId || '')
  const createNode = useCreateNode()

  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const q = useDebounced(query.trim())

  const { data: keywordResults } = useQuery({
    queryKey: ['palette', 'keyword', q],
    queryFn: () => api.get<SearchResult>(`/nodes?q=${encodeURIComponent(q)}&limit=8`),
    enabled: q.length > 1,
  })
  const { data: semanticResults } = useSemanticSearch(q, q.length > 2)

  const close = () => setPaletteOpen(false)

  const openNode = (id: string) => {
    setActiveNode(id)
    setView('wiki')
    close()
  }

  const items = useMemo<Item[]>(() => {
    const lower = q.toLowerCase()
    const matches = (label: string) => !lower || label.toLowerCase().includes(lower)
    const out: Item[] = []

    for (const v of VIEWS) {
      if (matches(v.label)) {
        out.push({
          key: `view-${v.id}`, section: 'Commands', label: v.label, icon: v.icon,
          action: () => { setView(v.id); close() },
        })
      }
    }

    out.push({
      key: 'new-doc', section: 'Commands', label: q ? `New doc "${q}"` : 'New doc', icon: Plus,
      action: async () => {
        const n = await createNode.mutateAsync({
          type: 'doc', title: q || 'Untitled', project_id: activeProjectId || undefined,
        }) as Node
        openNode(n.id)
      },
    })
    if (activeProjectId) {
      const firstColumn = activeProject?.board_columns?.[0]?.name
      out.push({
        key: 'new-task', section: 'Commands', label: q ? `New task "${q}"` : 'New task', icon: Plus,
        action: async () => {
          const n = await createNode.mutateAsync({
            type: 'task', title: q || 'New task', status: firstColumn, project_id: activeProjectId,
          }) as Node
          setView('board')
          setActiveNode(n.id)
          close()
        },
      })
    }

    for (const p of projects || []) {
      if (matches(p.name) || matches(`project ${p.name}`)) {
        out.push({
          key: `project-${p.id}`, section: 'Projects', label: p.name,
          hint: p.id === activeProjectId ? 'current' : undefined,
          action: () => { setActiveProject(p.id); close() },
        })
      }
    }

    const seen = new Set<string>()
    for (const n of keywordResults?.nodes || []) {
      seen.add(n.id)
      out.push({
        key: `node-${n.id}`, section: 'Nodes', label: n.title, badge: n.type,
        action: () => openNode(n.id),
      })
    }
    for (const r of semanticResults || []) {
      if (seen.has(r.node.id)) continue
      out.push({
        key: `sem-${r.node.id}`, section: 'Related', label: r.node.title, badge: r.node.type,
        hint: `${Math.round(r.score * 100)}%`,
        action: () => openNode(r.node.id),
      })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, projects, activeProjectId, activeProject, keywordResults, semanticResults])

  // Keep selection in bounds when results change
  useEffect(() => { setActiveIdx(0) }, [q])
  const clampedIdx = Math.min(activeIdx, Math.max(items.length - 1, 0))

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-idx="${clampedIdx}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [clampedIdx])

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, items.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); items[clampedIdx]?.action() }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
  }

  let lastSection = ''

  return (
    <div
      onMouseDown={e => { if (e.target === e.currentTarget) close() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)',
        display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
      }}
    >
      <div style={{
        width: 'min(560px, 94vw)', marginTop: 'min(12vh, 60px)',
        background: 'var(--surface)', border: '1px solid var(--border)',
        borderRadius: 10, boxShadow: '0 16px 48px rgba(0,0,0,0.5)',
        overflow: 'hidden', display: 'flex', flexDirection: 'column',
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '12px 14px', borderBottom: '1px solid var(--border)',
        }}>
          <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Search nodes, jump to a view or project, create…"
            style={{
              flex: 1, background: 'transparent', border: 'none',
              fontSize: 15, padding: 0, borderRadius: 0,
            }}
          />
          <kbd style={{
            fontSize: 10, color: 'var(--text-muted)', border: '1px solid var(--border)',
            borderRadius: 4, padding: '2px 5px', flexShrink: 0,
          }}>esc</kbd>
        </div>

        <div ref={listRef} style={{ maxHeight: '50vh', overflowY: 'auto', padding: '6px 0' }}>
          {items.length === 0 && (
            <div style={{ padding: '18px 16px', color: 'var(--text-muted)', fontSize: 13 }}>
              No matches
            </div>
          )}
          {items.map((item, idx) => {
            const showHeader = item.section !== lastSection
            lastSection = item.section
            const active = idx === clampedIdx
            const Icon = item.icon
            return (
              <div key={item.key}>
                {showHeader && (
                  <div style={{
                    fontSize: 10, fontWeight: 700, color: 'var(--text-muted)',
                    textTransform: 'uppercase', letterSpacing: '0.1em',
                    padding: '8px 14px 4px',
                    display: 'flex', alignItems: 'center', gap: 5,
                  }}>
                    {item.section === 'Related' && <Sparkles size={10} />}
                    {item.section}
                  </div>
                )}
                <div
                  data-idx={idx}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => item.action()}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '7px 14px', cursor: 'pointer',
                    background: active ? 'var(--surface2)' : 'transparent',
                  }}
                >
                  {Icon && <Icon size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
                  {!Icon && item.badge && (
                    <span style={{
                      fontSize: 9, fontWeight: 600, textTransform: 'uppercase',
                      color: TYPE_BADGE_COLORS[item.badge] || 'var(--text-muted)',
                      border: '1px solid var(--border)', background: 'var(--surface2)',
                      padding: '1px 5px', borderRadius: 4, flexShrink: 0, width: 46, textAlign: 'center',
                    }}>
                      {item.badge}
                    </span>
                  )}
                  {!Icon && !item.badge && (
                    <span style={{
                      width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                      background: (projects || []).find(p => `project-${p.id}` === item.key)?.color || 'var(--border)',
                    }} />
                  )}
                  <span style={{
                    flex: 1, overflow: 'hidden', textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap', fontSize: 13,
                  }}>
                    {item.label}
                  </span>
                  {item.hint && (
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>{item.hint}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div style={{
          borderTop: '1px solid var(--border)', padding: '6px 14px',
          display: 'flex', gap: 14, fontSize: 11, color: 'var(--text-muted)',
        }}>
          <span>↑↓ navigate</span>
          <span>↵ select</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  )
}
