import { useState } from 'react'
import { Search, X, Menu } from 'lucide-react'
import { useAppStore } from '../../store/app'
import { useProjects } from '../../api/hooks'
import { useSemanticSearch } from '../../api/hooks'
import { useIsMobile } from '../../lib/useIsMobile'
import type { SimilarResult } from '../../api/types'

export function Topbar() {
  const { activeProjectId, currentView, setSidebarOpen, setPaletteOpen } = useAppStore()
  const { data: projects } = useProjects()
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const isMobile = useIsMobile()

  const project = projects?.find(p => p.id === activeProjectId)
  const { data: results } = useSemanticSearch(query, searching && query.length > 2)

  const VIEW_LABELS: Record<string, string> = {
    board: 'Board', table: 'Table', wiki: 'Wiki', graph: 'Graph'
  }

  if (isMobile) {
    return (
      <header style={{
        height: 48,
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 8px 0 4px',
        gap: 6,
        background: 'var(--surface)',
        flexShrink: 0,
      }}>
        <button
          onClick={() => setSidebarOpen(true)}
          title="Open menu"
          style={{ display: 'flex', alignItems: 'center', padding: 10, color: 'var(--text)', borderRadius: 6 }}
        >
          <Menu size={20} />
        </button>
        <span style={{
          color: 'var(--text-muted)', fontSize: 13, flex: 1, minWidth: 0,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {project ? (
            <>
              <span style={{ color: 'var(--text)' }}>{project.name}</span>
              <span style={{ margin: '0 6px' }}>/</span>
            </>
          ) : null}
          {VIEW_LABELS[currentView]}
        </span>
        <button
          onClick={() => setPaletteOpen(true)}
          title="Search"
          style={{ display: 'flex', alignItems: 'center', padding: 10, color: 'var(--text-muted)', borderRadius: 6 }}
        >
          <Search size={18} />
        </button>
      </header>
    )
  }

  return (
    <header style={{
      height: 48,
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      gap: 12,
      background: 'var(--surface)',
      flexShrink: 0,
      position: 'relative',
    }}>
      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
        {project ? (
          <>
            <span style={{ color: 'var(--text)' }}>{project.name}</span>
            <span style={{ margin: '0 6px' }}>/</span>
          </>
        ) : null}
        {VIEW_LABELS[currentView]}
      </span>

      <div style={{ marginLeft: 'auto', position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} style={{ position: 'absolute', left: 8, color: 'var(--text-muted)', pointerEvents: 'none' }} />
        <input
          value={query}
          onChange={e => { setQuery(e.target.value); setSearching(true) }}
          onBlur={() => setTimeout(() => setSearching(false), 200)}
          placeholder="Semantic search…"
          style={{ paddingLeft: 28, paddingRight: 28, width: 220, fontSize: 13 }}
        />
        {query ? (
          <button onClick={() => { setQuery(''); setSearching(false) }}
            style={{ position: 'absolute', right: 8, color: 'var(--text-muted)' }}>
            <X size={13} />
          </button>
        ) : (
          <button
            onClick={() => useAppStore.getState().setPaletteOpen(true)}
            title="Open command palette"
            style={{
              position: 'absolute', right: 6, fontSize: 10, color: 'var(--text-muted)',
              border: '1px solid var(--border)', borderRadius: 4, padding: '1px 5px',
            }}
          >
            ⌘K
          </button>
        )}

        {searching && results && results.length > 0 && (
          <div style={{
            position: 'absolute', top: '110%', right: 0, width: 320,
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
            zIndex: 100, overflow: 'hidden',
          }}>
            {results.slice(0, 8).map((r: SimilarResult) => (
              <div key={r.node.id} style={{
                padding: '8px 12px', borderBottom: '1px solid var(--border)',
                display: 'flex', alignItems: 'center', gap: 8,
                cursor: 'pointer',
              }}
                onMouseDown={() => {
                  useAppStore.getState().setActiveNode(r.node.id)
                  setSearching(false); setQuery('')
                }}
              >
                <span style={{
                  fontSize: 10, fontWeight: 600, textTransform: 'uppercase',
                  color: 'var(--text-muted)', background: 'var(--surface2)',
                  padding: '1px 5px', borderRadius: 4,
                }}>
                  {r.node.type}
                </span>
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {r.node.title}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {Math.round(r.score * 100)}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </header>
  )
}
