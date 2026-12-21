import { useEffect, useState, lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { useStudio } from './store/useStudio'
import { useTransient } from './store/useTransient'
import { useSimulator } from './services/simulator'
import { useQuotaMonitor } from './services/monitor'
import { ActivityPanel, CommandSearch, PageTransition, Sidebar, Topbar } from './components/Layout'
import { Starfield } from './components/Starfield'
import { ScrollFX } from './components/ScrollFX'
import { TaskEditor } from './components/TaskEditor'
import { ChatDrawer, Celebration } from './components/ChatDrawer'
import { Skeleton } from './components/ui'
import Dashboard from './pages/Dashboard'

const LiveChat = lazy(() => import('./pages/LiveChat'))
const Team = lazy(() => import('./pages/Team'))
const MemberDetail = lazy(() => import('./pages/MemberDetail'))
const Projects = lazy(() => import('./pages/Projects'))
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Meeting = lazy(() => import('./pages/Meeting'))
const Workflows = lazy(() => import('./pages/Workflows'))
const Schedule = lazy(() => import('./pages/Schedule'))
const Memory = lazy(() => import('./pages/Memory'))
const Files = lazy(() => import('./pages/Files'))
const Usage = lazy(() => import('./pages/Usage'))
const ActivityPage = lazy(() => import('./pages/Activity'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const NotFound = lazy(() => import('./pages/NotFound'))

function Loading() {
  return <div className="space-y-4" aria-busy="true"><Skeleton className="h-8 w-64" /><Skeleton className="h-40 w-full" /><div className="grid grid-cols-3 gap-4"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div></div>
}

function Shell() {
  const ui = useStudio((s) => s.ui)
  const { taskEditor, closeTaskEditor } = useTransient()
  const [mobileNav, setMobileNav] = useState(false)
  const loc = useLocation()
  useSimulator()
  useQuotaMonitor()
  useEffect(() => {
    document.documentElement.classList.toggle('dark', ui.theme === 'dark')
    document.documentElement.classList.toggle('reduce-motion', ui.reducedMotion)
  }, [ui.theme, ui.reducedMotion])
  useEffect(() => setMobileNav(false), [loc.pathname])
  const wide = loc.pathname.startsWith('/workflows') || loc.pathname === '/chat'

  return (
    <MotionConfig reducedMotion={ui.reducedMotion ? 'always' : 'never'}>
      <div className="paper-grain relative flex min-h-screen">
        <Starfield />
        <ScrollFX />
        <Sidebar mobileOpen={mobileNav} onClose={() => setMobileNav(false)} />
        <div className="relative z-10 flex-1 min-w-0 flex flex-col">
          <Topbar onMenu={() => setMobileNav(true)} />
          {ui.liveMonitor && <div className="border-b border-line bg-raised/80 px-4 py-2 text-[12px] text-muted">真實額度監控 · AI 聊天室使用真實 CLI；既有任務看板、會議、角色對話與工作流仍為示範。</div>}
          <main className={wide ? 'flex-1 p-4 md:p-6' : 'flex-1 p-4 md:p-7 xl:p-9 max-w-[1680px] w-full mx-auto'}>
            <Suspense fallback={<Loading />}>
              <PageTransition>
                <Routes location={loc}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/chat" element={<LiveChat />} />
                  <Route path="/team" element={<Team />} />
                  <Route path="/team/:id" element={<MemberDetail />} />
                  <Route path="/projects" element={<Projects />} />
                  <Route path="/projects/:id" element={<ProjectDetail />} />
                  <Route path="/tasks" element={<Tasks />} />
                  <Route path="/meeting" element={<Meeting />} />
                  <Route path="/workflows" element={<Workflows />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/memory" element={<Memory />} />
                  <Route path="/files" element={<Files />} />
                  <Route path="/usage" element={<Usage />} />
                  <Route path="/activity" element={<ActivityPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </PageTransition>
            </Suspense>
          </main>
        </div>
        <ActivityPanel />
      </div>
      <TaskEditor open={taskEditor.open} onClose={closeTaskEditor} task={taskEditor.task} defaults={taskEditor.defaults} />
      <CommandSearch />
      <ChatDrawer />
      <Celebration />
    </MotionConfig>
  )
}

export default function App() {
  return <BrowserRouter><Shell /></BrowserRouter>
}
