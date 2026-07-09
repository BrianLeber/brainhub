import { useState } from 'react'
import { LayoutGrid, Table2, FileText, Share2, FolderPlus, ChevronRight, Brain, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { useProjects, useCreateProject } from '../../api/hooks'
import { useAppStore } from '../../store/app'
import { useIsMobile } from '../../lib/useIsMobile'

const VIEWS = [
  { id: 'board' as const, label: 'Board', icon: LayoutGrid },
  { id: 'table' as const, label: 'Table', icon: Table2 },
  { id: 'wiki'  as const, label: 'Wiki',  icon: FileText },
  { id: 'graph' as const, label: 'Graph', icon: Share2 },
]

export function Sidebar() {
  const { data: projects } = useProjects()
  const { activeProjectId, currentView, sidebarOpen, setActiveProject, setView, setSidebarOpen } = useAppStore()
  const createProject = useCreateProject()
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [desktopCollapsed, setDesktopCollapsed] = useState(false)
  const isMobile = useIsMobile()

  // Mobile: hidden drawer, never icon-collapsed. Desktop: always visible, collapsible.
  const collapsed = isMobile ? false : desktopCollapsed
  if (isMobile && !sidebarOpen) return null

  const closeDrawer = () => { if (isMobile) setSidebarOpen(false) }

  const handleCreate = async () => {
    if (!newName.trim()) return
    const p = await createProject.mutateAsync({ name: newName.trim() })
    setNewName('')
    setAdding(false)
    setActiveProject(p.id)
    closeDrawer()
  }

  const aside = (
    <aside style={{
      width: collapsed ? 52 : (isMobile ? 264 : 220),
      background: 'var(--surface)',
      borderRight: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0,
      transition: isMobile ? undefined : 'width 0.2s ease',
      overflow: 'hidden',
      height: '100%',
    }}>
      {/* Logo + collapse toggle */}
      <div style={{
        padding: collapsed ? '14px 0' : '14px 16px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        borderBottom: '1px solid var(--border)',
        justifyContent: collapsed ? 'center' : 'space-between',
        flexShrink: 0,
      }}>
        {!collapsed && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Brain size={18} color="var(--accent)" />
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)', whiteSpace: 'nowrap' }}>BrainHub</span>
          </div>
        )}
        {collapsed && <Brain size={18} color="var(--accent)" />}
        <button
          onClick={() => (isMobile ? setSidebarOpen(false) : setDesktopCollapsed(c => !c))}
          title={isMobile ? 'Close menu' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          style={{
            color: 'var(--text-muted)',
            display: 'flex',
            alignItems: 'center',
            padding: 4,
            borderRadius: 5,
            flexShrink: 0,
            transition: 'color 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--text)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          {isMobile ? <X size={18} /> : collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      {/* Views */}
      <div style={{ padding: collapsed ? '10px 0' : '10px 8px 4px', flexShrink: 0 }}>
        {!collapsed && (
          <div style={{
            fontSize: 10, fontWeight: 700, color: 'var(--text-muted)',
            textTransform: 'uppercase', letterSpacing: '0.1em',
            padding: '0 10px 6px',
          }}>
            Views
          </div>
        )}
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => { setView(id); closeDrawer() }}
            title={collapsed ? label : undefined}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: collapsed ? 0 : 8,
              padding: collapsed ? '8px 0' : isMobile ? '10px 10px' : '7px 10px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              borderRadius: 6,
              background: currentView === id ? 'var(--surface2)' : 'transparent',
              color: currentView === id ? 'var(--text)' : 'var(--text-muted)',
              fontWeight: currentView === id ? 600 : 400,
              transition: 'background 0.15s, color 0.15s',
              marginBottom: 1,
            }}
            onMouseEnter={e => { if (currentView !== id) e.currentTarget.style.background = 'var(--surface2)33' }}
            onMouseLeave={e => { if (currentView !== id) e.currentTarget.style.background = 'transparent' }}
          >
            <Icon size={16} style={{ flexShrink: 0 }} />
            {!collapsed && <span style={{ whiteSpace: 'nowrap' }}>{label}</span>}
          </button>
        ))}
      </div>

      {/* Projects */}
      <div style={{
        padding: collapsed ? '8px 0' : '10px 8px 4px',
        flex: 1,
        overflowY: collapsed ? 'hidden' : 'auto',
        borderTop: '1px solid var(--border)',
      }}>
        {!collapsed && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0 10px 6px',
          }}>
            <span style={{
              fontSize: 10, fontWeight: 700, color: 'var(--text-muted)',
              textTransform: 'uppercase', letterSpacing: '0.1em',
            }}>
              Projects
            </span>
            <button
              onClick={() => setAdding(true)}
              style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: 2, borderRadius: 4 }}
              title="New project"
            >
              <FolderPlus size={13} />
            </button>
          </div>
        )}

        {collapsed && (
          <button
            onClick={() => { setDesktopCollapsed(false); setAdding(true) }}
            title="New project"
            style={{
              width: '100%', display: 'flex', justifyContent: 'center', padding: '8px 0',
              color: 'var(--text-muted)',
            }}
          >
            <FolderPlus size={15} />
          </button>
        )}

        {!collapsed && adding && (
          <div style={{ padding: '2px 8px 8px' }}>
            <input
              autoFocus
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleCreate()
                if (e.key === 'Escape') setAdding(false)
              }}
              placeholder="Project name…"
              style={{ width: '100%', fontSize: 13 }}
            />
          </div>
        )}

        {projects?.map(p => (
          <button
            key={p.id}
            onClick={() => { setActiveProject(p.id); closeDrawer() }}
            title={collapsed ? p.name : undefined}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: collapsed ? 0 : 8,
              padding: collapsed ? '8px 0' : isMobile ? '10px 10px' : '7px 10px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              borderRadius: 6,
              background: activeProjectId === p.id ? 'var(--surface2)' : 'transparent',
              color: activeProjectId === p.id ? 'var(--text)' : 'var(--text-muted)',
              fontWeight: activeProjectId === p.id ? 600 : 400,
              transition: 'background 0.15s',
              marginBottom: 1,
            }}
          >
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: p.color, flexShrink: 0,
            }} />
            {!collapsed && (
              <>
                <span style={{
                  flex: 1, textAlign: 'left', overflow: 'hidden',
                  textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13,
                }}>
                  {p.name}
                </span>
                {activeProjectId === p.id && <ChevronRight size={12} style={{ flexShrink: 0 }} />}
              </>
            )}
          </button>
        ))}
      </div>
    </aside>
  )

  if (!isMobile) return aside

  // Mobile: drawer over a dimmed backdrop
  return (
    <div
      onMouseDown={e => { if (e.target === e.currentTarget) setSidebarOpen(false) }}
      style={{
        position: 'fixed', inset: 0, zIndex: 900,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
      }}
    >
      {aside}
    </div>
  )
}
