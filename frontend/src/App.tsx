import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Sidebar } from './components/layout/Sidebar'
import { Topbar } from './components/layout/Topbar'
import { CommandPalette } from './components/CommandPalette'
import { BoardView } from './views/BoardView'
import { TableView } from './views/TableView'
import { WikiView } from './views/WikiView'
import { GraphView } from './views/GraphView'
import { useAppStore } from './store/app'

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

function MainContent() {
  const { currentView } = useAppStore()
  switch (currentView) {
    case 'board': return <BoardView />
    case 'table': return <TableView />
    case 'wiki':  return <WikiView />
    case 'graph': return <GraphView />
    default:      return <BoardView />
  }
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <CommandPalette />
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        <Topbar />
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          <Sidebar />
          <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <MainContent />
          </main>
        </div>
      </div>
    </QueryClientProvider>
  )
}
