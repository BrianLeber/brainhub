import { useState, useEffect, useCallback } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Link from '@tiptap/extension-link'
import { Plus, FileText, Save, ChevronLeft, Menu } from 'lucide-react'
import { useAppStore } from '../../store/app'
import { useNodes, useNode, useUpdateNode, useCreateNode } from '../../api/hooks'
import type { NodeSummary } from '../../api/types'

function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < breakpoint)
  useEffect(() => {
    const fn = () => setIsMobile(window.innerWidth < breakpoint)
    window.addEventListener('resize', fn)
    return () => window.removeEventListener('resize', fn)
  }, [breakpoint])
  return isMobile
}

const TIPTAP_EXTENSIONS = [
  StarterKit,
  Highlight,
  TaskList,
  TaskItem.configure({ nested: true }),
  Link.configure({ openOnClick: false }),
]

function DocList({ onSelect, selectedId }: { onSelect: (id: string) => void; selectedId: string | null }) {
  const { activeProjectId } = useAppStore()
  const { data: result } = useNodes({ project_id: activeProjectId || undefined, type: 'doc', limit: 200 })
  const createNode = useCreateNode()
  const isMobile = useIsMobile()

  const docs = (result?.nodes as unknown as NodeSummary[]) || []

  const handleNew = async () => {
    const n = await createNode.mutateAsync({
      type: 'doc',
      title: 'Untitled',
      project_id: activeProjectId || undefined,
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
    })
    onSelect(n.id)
  }

  return (
    <div style={{
      width: isMobile ? '100%' : 220,
      borderRight: isMobile ? 'none' : '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', flexShrink: 0, background: 'var(--surface)',
    }}>
      <div style={{ padding: '12px 12px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontWeight: 600, fontSize: 13 }}>Docs</span>
        <button onClick={handleNew} style={{ color: 'var(--text-muted)', display: 'flex' }} title="New doc">
          <Plus size={15} />
        </button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
        {docs.map(doc => (
          <button
            key={doc.id}
            onClick={() => onSelect(doc.id)}
            style={{
              width: '100%', textAlign: 'left', padding: '7px 10px', borderRadius: 6,
              background: selectedId === doc.id ? 'var(--surface2)' : 'transparent',
              color: selectedId === doc.id ? 'var(--text)' : 'var(--text-muted)',
              display: 'flex', alignItems: 'center', gap: 8, fontWeight: selectedId === doc.id ? 600 : 400,
            }}
          >
            <FileText size={13} />
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {doc.title || '(Untitled)'}
            </span>
          </button>
        ))}
        {docs.length === 0 && (
          <div style={{ padding: '16px 8px', color: 'var(--text-muted)', fontSize: 12, textAlign: 'center' }}>
            No docs yet.<br />Click + to create one.
          </div>
        )}
      </div>
    </div>
  )
}

function Editor({ nodeId, onBack }: { nodeId: string; onBack?: () => void }) {
  const { data: node } = useNode(nodeId)
  const updateNode = useUpdateNode()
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
    if (editor && node.content) {
      editor.commands.setContent(node.content as any)
    }
  }, [node?.id, editor])

  const save = useCallback(async () => {
    if (!node || !editor) return
    await updateNode.mutateAsync({
      id: nodeId,
      title,
      content: editor.getJSON(),
    })
    setSaved(true)
  }, [node, editor, title, nodeId, updateNode])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [save])

  if (!node) return <div style={{ padding: 32, color: 'var(--text-muted)' }}>Loading…</div>

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Doc header */}
      <div style={{ padding: `16px ${isMobile ? 14 : 32}px 0`, borderBottom: '1px solid var(--border)', display: 'flex',
                    alignItems: 'center', gap: 12, flexShrink: 0 }}>
        {onBack && (
          <button
            onClick={onBack}
            style={{ display: 'flex', alignItems: 'center', color: 'var(--text-muted)',
                     padding: '4px 6px', borderRadius: 5, flexShrink: 0 }}
          >
            <ChevronLeft size={18} />
          </button>
        )}
        <input
          value={title}
          onChange={e => { setTitle(e.target.value); setSaved(false) }}
          style={{ flex: 1, fontSize: 22, fontWeight: 700, background: 'transparent',
                   border: 'none', padding: '8px 0', borderRadius: 0, color: 'var(--text)' }}
          placeholder="Untitled"
        />
        <button
          onClick={save}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 12px', borderRadius: 6,
            background: saved ? 'var(--surface2)' : 'var(--accent)',
            color: saved ? 'var(--text-muted)' : '#fff',
            fontWeight: 600, fontSize: 12, transition: 'all 0.2s',
          }}
        >
          <Save size={13} /> {saved ? 'Saved' : 'Save'}
        </button>
      </div>

      {/* TipTap editor */}
      <div style={{ flex: 1, overflowY: 'auto', padding: `16px ${isMobile ? 14 : 32}px 32px` }}>
        <style>{`
          .tiptap { outline: none; min-height: 400px; line-height: 1.7; }
          .tiptap h1 { font-size: 1.8em; font-weight: 700; margin: 1em 0 0.5em; color: var(--text); }
          .tiptap h2 { font-size: 1.4em; font-weight: 600; margin: 1em 0 0.4em; color: var(--text); }
          .tiptap h3 { font-size: 1.15em; font-weight: 600; margin: 0.8em 0 0.3em; color: var(--text); }
          .tiptap p { margin: 0 0 0.6em; color: var(--text); }
          .tiptap a { color: var(--accent); }
          .tiptap code { background: var(--surface2); padding: 1px 5px; border-radius: 4px; font-size: 0.87em; }
          .tiptap pre { background: var(--surface2); padding: 12px 16px; border-radius: 8px; overflow-x: auto; margin: 0.8em 0; }
          .tiptap pre code { background: none; padding: 0; }
          .tiptap blockquote { border-left: 3px solid var(--accent); padding-left: 12px; color: var(--text-muted); margin: 0.8em 0; }
          .tiptap ul, .tiptap ol { padding-left: 1.4em; margin: 0.4em 0; }
          .tiptap li { margin: 0.2em 0; }
          .tiptap mark { background: #f59e0b44; padding: 0 2px; border-radius: 2px; }
          .tiptap ul[data-type="taskList"] { list-style: none; padding-left: 0; }
          .tiptap ul[data-type="taskList"] li { display: flex; align-items: flex-start; gap: 8px; }
          .tiptap ul[data-type="taskList"] li > label { margin-top: 3px; }
          .tiptap hr { border: none; border-top: 1px solid var(--border); margin: 1.5em 0; }
        `}</style>
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

export function WikiView() {
  const { activeNodeId, setActiveNode } = useAppStore()
  const [selectedId, setSelectedId] = useState<string | null>(activeNodeId)
  const [showList, setShowList] = useState(true)
  const isMobile = useIsMobile()

  // Follow global navigation (topbar search, command palette) after mount
  useEffect(() => {
    if (activeNodeId) setSelectedId(activeNodeId)
  }, [activeNodeId])

  const handleSelect = (id: string) => {
    setSelectedId(id)
    setActiveNode(id)
    if (isMobile) setShowList(false)
  }

  const showDocList = isMobile ? showList : true
  const showEditor = isMobile ? !showList : true

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden', position: 'relative' }}>
      {showDocList && (
        <DocList onSelect={handleSelect} selectedId={selectedId} />
      )}
      {showEditor && (
        selectedId ? (
          <Editor
            key={selectedId}
            nodeId={selectedId}
            onBack={isMobile ? () => setShowList(true) : undefined}
          />
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'var(--text-muted)', flexDirection: 'column', gap: 8 }}>
            <FileText size={40} />
            <span>Select or create a document</span>
          </div>
        )
      )}
      {/* Mobile: toggle button when viewing a doc */}
      {isMobile && !showList && (
        <button
          onClick={() => setShowList(true)}
          title="Show document list"
          style={{
            position: 'absolute', top: 12, left: 12, zIndex: 10,
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 10px', borderRadius: 6,
            background: 'var(--surface2)', color: 'var(--text-muted)',
            border: '1px solid var(--border)', fontSize: 12,
          }}
        >
          <Menu size={14} /> Docs
        </button>
      )}
    </div>
  )
}
