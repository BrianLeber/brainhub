import { useCallback, useEffect, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import { X, Save, Trash2, FileText } from 'lucide-react'
import { TIPTAP_EXTENSIONS } from '../../lib/tiptap'
import { useNode, useUpdateNode, useDeleteNode, useProject } from '../../api/hooks'
import { useAppStore } from '../../store/app'
import { useIsMobile } from '../../lib/useIsMobile'

export function NodePanel({ nodeId, onClose }: { nodeId: string; onClose: () => void }) {
  const { data: node } = useNode(nodeId)
  const { activeProjectId, setActiveNode, setView } = useAppStore()
  const { data: project } = useProject(node?.project_id || activeProjectId || '')
  const updateNode = useUpdateNode()
  const deleteNode = useDeleteNode()

  const [title, setTitle] = useState('')
  const [saved, setSaved] = useState(true)
  const isMobile = useIsMobile()

  const editor = useEditor({
    extensions: TIPTAP_EXTENSIONS,
    content: null,
    onUpdate: () => setSaved(false),
  })

  useEffect(() => {
    if (!node) return
    setTitle(node.title || '')
    setSaved(true)
    if (editor) {
      editor.commands.setContent((node.content as any) || '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node?.id, editor])

  const save = useCallback(async () => {
    if (!node || !editor) return
    await updateNode.mutateAsync({ id: nodeId, title, content: editor.getJSON() })
    setSaved(true)
  }, [node, editor, title, nodeId, updateNode])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save() }
      if (e.key === 'Escape') {
        // First Esc inside the editor just leaves it; the editor preventDefaults Esc
        if (editor?.isFocused) { editor.commands.blur(); return }
        // Don't react to Escapes another layer (e.g. command palette) already handled
        if (!e.defaultPrevented) onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [save, onClose, editor])

  const setStatus = async (status: string) => {
    await updateNode.mutateAsync({ id: nodeId, status })
  }

  const remove = async () => {
    if (!window.confirm(`Delete "${node?.title || 'this card'}"?`)) return
    await deleteNode.mutateAsync(nodeId)
    onClose()
  }

  const openInWiki = () => {
    setActiveNode(nodeId)
    setView('wiki')
  }

  return (
    <aside style={isMobile ? {
      // Mobile: full-screen overlay instead of a docked panel
      position: 'fixed', inset: 0, zIndex: 800,
      background: 'var(--surface)',
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
    } : {
      width: 400, flexShrink: 0, height: '100%',
      background: 'var(--surface)', borderLeft: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
    }}>
      {!node ? (
        <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading…</div>
      ) : (
        <>
          {/* Header row: status select + actions */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '10px 14px', borderBottom: '1px solid var(--border)', flexShrink: 0,
          }}>
            <select
              value={node.status || ''}
              onChange={e => setStatus(e.target.value)}
              style={{ fontSize: 12, padding: '4px 8px' }}
            >
              {!node.status && <option value="">no status</option>}
              {(project?.board_columns || []).map(c => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
            <span style={{
              fontSize: 10, fontWeight: 600, textTransform: 'uppercase',
              color: 'var(--text-muted)', background: 'var(--surface2)',
              padding: '2px 6px', borderRadius: 4,
            }}>
              {node.type}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
              <button onClick={openInWiki} title="Open in Wiki"
                style={{ color: 'var(--text-muted)', display: 'flex', padding: 5, borderRadius: 5 }}>
                <FileText size={15} />
              </button>
              <button onClick={remove} title="Delete card"
                style={{ color: 'var(--text-muted)', display: 'flex', padding: 5, borderRadius: 5 }}>
                <Trash2 size={15} />
              </button>
              <button onClick={onClose} title="Close panel"
                style={{ color: 'var(--text-muted)', display: 'flex', padding: 5, borderRadius: 5 }}>
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Title */}
          <div style={{ padding: '12px 16px 0', flexShrink: 0 }}>
            <textarea
              value={title}
              onChange={e => { setTitle(e.target.value); setSaved(false) }}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save() } }}
              rows={Math.min(3, Math.max(1, Math.ceil(title.length / 38)))}
              placeholder="Untitled"
              style={{
                width: '100%', fontSize: 17, fontWeight: 600, background: 'transparent',
                border: 'none', padding: 0, borderRadius: 0, color: 'var(--text)',
                resize: 'none', lineHeight: 1.35,
              }}
            />
            {node.tags.length > 0 && (
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
                {node.tags.map(t => (
                  <span key={t.id} style={{
                    fontSize: 11, padding: '1px 7px', borderRadius: 10,
                    background: t.color + '33', color: t.color, fontWeight: 500,
                  }}>{t.name}</span>
                ))}
              </div>
            )}
          </div>

          {/* Description editor */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px 16px' }}>
            <div style={{
              fontSize: 10, fontWeight: 700, color: 'var(--text-muted)',
              textTransform: 'uppercase', letterSpacing: '0.1em', margin: '6px 0 8px',
            }}>
              Description
            </div>
            <style>{`
              .node-panel-editor .tiptap { outline: none; min-height: 140px; line-height: 1.6; font-size: 13px; }
              .node-panel-editor .tiptap p { margin: 0 0 0.5em; color: var(--text); }
              .node-panel-editor .tiptap h1, .node-panel-editor .tiptap h2, .node-panel-editor .tiptap h3
                { font-weight: 600; margin: 0.8em 0 0.3em; color: var(--text); }
              .node-panel-editor .tiptap code { background: var(--surface2); padding: 1px 5px; border-radius: 4px; font-size: 0.87em; }
              .node-panel-editor .tiptap pre { background: var(--surface2); padding: 10px 12px; border-radius: 8px; overflow-x: auto; margin: 0.6em 0; }
              .node-panel-editor .tiptap ul, .node-panel-editor .tiptap ol { padding-left: 1.2em; margin: 0 0 0.5em; }
              .node-panel-editor .tiptap li { margin: 0.15em 0; }
              .node-panel-editor .tiptap ul[data-type="taskList"] { list-style: none; padding-left: 0; }
              .node-panel-editor .tiptap ul[data-type="taskList"] li { display: flex; align-items: flex-start; gap: 8px; }
            `}</style>
            <div className="node-panel-editor">
              <EditorContent editor={editor} />
            </div>
          </div>

          {/* Footer: save + meta */}
          <div style={{
            borderTop: '1px solid var(--border)', padding: '10px 16px', flexShrink: 0,
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <button
              onClick={save}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px',
                borderRadius: 6, fontWeight: 600, fontSize: 12, transition: 'all 0.2s',
                background: saved ? 'var(--surface2)' : 'var(--accent)',
                color: saved ? 'var(--text-muted)' : '#fff',
              }}
            >
              <Save size={13} /> {saved ? 'Saved' : 'Save'}
            </button>
            <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
              Updated {new Date(node.updated_at).toLocaleDateString()}
            </span>
          </div>
        </>
      )}
    </aside>
  )
}
