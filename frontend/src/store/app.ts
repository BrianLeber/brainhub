import { create } from 'zustand'

type View = 'board' | 'table' | 'wiki' | 'graph'

interface AppState {
  activeProjectId: string | null
  activeNodeId: string | null
  currentView: View
  sidebarOpen: boolean
  paletteOpen: boolean
  setActiveProject: (id: string | null) => void
  setActiveNode: (id: string | null) => void
  setView: (v: View) => void
  toggleSidebar: () => void
  setPaletteOpen: (open: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  activeProjectId: null,
  activeNodeId: null,
  currentView: 'board',
  sidebarOpen: true,
  paletteOpen: false,
  setActiveProject: (id) => set({ activeProjectId: id, activeNodeId: null }),
  setActiveNode: (id) => set({ activeNodeId: id }),
  setView: (v) => set({ currentView: v }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setPaletteOpen: (open) => set({ paletteOpen: open }),
}))
