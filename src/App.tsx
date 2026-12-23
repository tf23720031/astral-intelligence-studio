import { useEffect, useState, lazy, Suspense } from "react"
import { useTransient } from "./store/useTransient"
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { useStudio } from './store/useStudio'
import { useRuntimeMonitor, useRuntime } from './services/studioRuntime'
import { useLiveChat } from './services/liveChat'
import { useQuotaMonitor } from './services/monitor'
import { ActivityPanel, CommandSearch, PageTransition, Sidebar, Topbar } from './components/Layout'
import { Starfield } from './components/Starfield'
import { ScrollFX } from './components/ScrollFX'
import { Celebration } from './components/ChatDrawer'
import { Skeleton } from './components/ui'
import Dashboard from './pages/Dashboard'

const LiveWorkspace = lazy(() => import('./pages/LiveWorkspace'))
const LiveChat = lazy(() => import('./pages/LiveChat'))
const LiveCouncil = lazy(() => import('./pages/LiveCouncil'))
const Team = lazy(() => import('./pages/Team'))
const MemberDetail = lazy(() => import('./pages/MemberDetail'))
const ActivityPage = lazy(() => import('./pages/Activity'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const NotFound = lazy(() => import('./pages/NotFound'))

function Loading() {
  return <div className="space-y-4" aria-busy="true"><Skeleton className="h-8 w-64" /><Skeleton className="h-40 w-full" /><div className="grid grid-cols-3 gap-4"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div></div>
}

function Shell() {
  const ui = useStudio((s) => s.ui)
  const { taskEditor, closeTaskEditor, chatMemberId, openChat } = useTransient()
  const nav=useNavigate()
  const online=useRuntime(s=>s.online)
  const remote=location.hostname.endsWith('.ts.net')
  useEffect(()=>{let timer:number;let alive=true;const poll=async()=>{await useLiveChat.getState().refresh();if(alive)timer=window.setTimeout(poll,2000)};void poll();return()=>{alive=false;clearTimeout(timer)}},[])
  const [mobileNav, setMobileNav] = useState(false)
  const loc = useLocation()
  useRuntimeMonitor()
  useEffect(()=>{if(taskEditor.open){nav('/tasks?instruction='+encodeURIComponent(taskEditor.task?.instruction??taskEditor.defaults?.instruction??''));closeTaskEditor()}},[taskEditor.open])
  useEffect(()=>{if(chatMemberId){nav('/chat');openChat(null)}},[chatMemberId])
  useQuotaMonitor()
  useEffect(() => {
    document.documentElement.classList.toggle('dark', ui.theme === 'dark')
    document.documentElement.classList.toggle('reduce-motion', ui.reducedMotion)
  }, [ui.theme, ui.reducedMotion])
  useEffect(() => setMobileNav(false), [loc.pathname])
  const wide = loc.pathname.startsWith('/workflows') || loc.pathname === '/chat' || loc.pathname === '/meeting'

  return (
    <MotionConfig reducedMotion={ui.reducedMotion ? 'always' : 'never'}>
      <div className="paper-grain relative flex min-h-screen">
        <Starfield />
        <ScrollFX />
        <Sidebar mobileOpen={mobileNav} onClose={() => setMobileNav(false)} />
        <div className="relative z-10 flex-1 min-w-0 flex flex-col">
          <Topbar onMenu={() => setMobileNav(true)} />
          <div className="border-b border-line bg-raised/80 px-4 py-2 text-[12px] text-muted">{online ? (remote?'私人遠端已連線 · 任務在主機執行':'本機服務已連線 · 真實任務與排程於背景執行') : '主機未連線 · 請檢查電腦、服務與私人網路'}</div>
          <main className={wide ? 'flex-1 p-4 md:p-6' : 'flex-1 p-4 md:p-7 xl:p-9 max-w-[1680px] w-full mx-auto'}>
            <Suspense fallback={<Loading />}>
              <PageTransition>
                <Routes location={loc}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/chat" element={<LiveChat />} />
                  <Route path="/team" element={<Team />} />
                  <Route path="/team/:id" element={<MemberDetail />} />
                  <Route path="/projects" element={<LiveWorkspace />} />
                  <Route path="/projects/:id" element={<LiveWorkspace />} />
                  <Route path="/tasks" element={<LiveWorkspace />} />
                  <Route path="/meeting" element={<LiveCouncil />} />
                  <Route path="/workflows" element={<LiveWorkspace />} />
                  <Route path="/schedule" element={<LiveWorkspace />} />
                  <Route path="/memory" element={<LiveWorkspace />} />
                  <Route path="/files" element={<LiveWorkspace />} />
                  <Route path="/usage" element={<LiveWorkspace />} />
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

      <CommandSearch />
      <Celebration />
    </MotionConfig>
  )
}

export default function App() {
  return <BrowserRouter><Shell /></BrowserRouter>
}
