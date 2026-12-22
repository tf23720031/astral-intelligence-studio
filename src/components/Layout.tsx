import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity, BarChart3, Bell, BookOpen, CalendarClock, ChevronLeft, ChevronRight, CircleStop, FolderKanban, FolderOpen,
  LayoutDashboard, ListChecks, Moon, Pause, PanelRightClose, PanelRightOpen, Play, Plus, Search, Settings, Sun, Users,
  Workflow, MessagesSquare, MessageCircle, Wifi, X, Menu,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import { useRuntime } from '../services/studioRuntime'
import { useTransient } from '../store/useTransient'
import { cn, relTime } from '../lib/utils'
import { STATE_LABEL } from '../lib/labels'
import { Avatar } from './Portrait'
import { LogStream } from './LogStream'
import { Confirm, Sigil, StateDot } from './ui'
import { lowestQuota } from './QuotaPanel'

export const NAV = [
  { to: '/', label: '工作室總覽', icon: LayoutDashboard, en: 'Atelier' },
  { to: '/chat', label: 'AI 聊天室', icon: MessageCircle, en: 'Live chat' },
  { to: '/team', label: 'AI 團隊', icon: Users, en: 'Ensemble' },
  { to: '/projects', label: '專案管理', icon: FolderKanban, en: 'Projects' },
  { to: '/tasks', label: '任務管理', icon: ListChecks, en: 'Commissions' },
  { to: '/meeting', label: 'AI 會議室', icon: MessagesSquare, en: 'Council' },
  { to: '/workflows', label: '自動化工作流', icon: Workflow, en: 'Orrery' },
  { to: '/schedule', label: '排程中心', icon: CalendarClock, en: 'Almanac' },
  { to: '/memory', label: '共用記憶', icon: BookOpen, en: 'Archive' },
  { to: '/files', label: '檔案管理', icon: FolderOpen, en: 'Cabinet' },
  { to: '/usage', label: '使用量分析', icon: BarChart3, en: 'Ledger' },
  { to: '/activity', label: '活動紀錄', icon: Activity, en: 'Chronicle' },
  { to: '/settings', label: '系統設定', icon: Settings, en: 'Settings' },
]

export function Sidebar({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) {
  const { ui, setUI, tasks } = useStudio()
  const collapsed = ui.sidebarCollapsed && !mobileOpen
  const waiting = tasks.filter((t) => t.status === 'human_review').length
  return (
    <>
      {mobileOpen && <div className="fixed inset-0 bg-ink/30 z-40 lg:hidden" onClick={onClose} />}
      <aside className={cn('fixed lg:sticky top-0 z-50 h-screen shrink-0 flex flex-col border-r border-line/70 bg-surface/95 backdrop-blur-sm transition-[width,transform] duration-300',
        collapsed ? 'w-[72px]' : 'w-[232px]', mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0')}>
        <div className={cn('flex items-center gap-2.5 h-[64px] px-4 border-b border-line/60', collapsed && 'justify-center px-0')}>
          <Sigil size={34} spin={!ui.reducedMotion} />
          {!collapsed && (
            <div className="leading-tight">
              <div className="font-serif text-[15px] tracking-[.12em]">星穹事務所</div>
              <div className="font-display italic text-[11.5px] text-muted">Astral Intelligence Studio</div>
            </div>
          )}
        </div>
        <nav className="flex-1 overflow-y-auto scroll-thin py-3 px-2.5 space-y-0.5" aria-label="主要導覽">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={onClose} title={collapsed ? n.label : undefined}
              className={({ isActive }) => cn('group relative flex items-center gap-3 rounded-lg h-10 text-[13.5px] transition',
                collapsed ? 'justify-center' : 'px-3', isActive ? 'text-ink bg-ink/[.05]' : 'text-muted hover:text-ink hover:bg-ink/[.03]')}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-mark" className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-gold" />}
                  <n.icon size={17} strokeWidth={1.5} />
                  {!collapsed && <span className="flex-1">{n.label}</span>}
                  {!collapsed && n.to === '/tasks' && waiting > 0 && <span className="chip h-[18px] border-gold/60 text-gold">{waiting}</span>}
                  {!collapsed && isActive && <span className="font-display italic text-[11px] text-gold">{n.en}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="p-2.5 border-t border-line/60">
          <button className={cn('btn btn-ghost w-full', collapsed && 'btn-icon')} onClick={() => setUI({ sidebarCollapsed: !ui.sidebarCollapsed })} aria-label={collapsed ? '展開導覽列' : '收合導覽列'}>
            {collapsed ? <ChevronRight size={15} /> : <><ChevronLeft size={15} /><span className="text-[12px] text-muted">收合導覽</span></>}
          </button>
        </div>
      </aside>
    </>
  )
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { ui, toggleTheme,  notifications, members, setUI } = useStudio()
  const { openTaskEditor, setSearch } = useTransient()
  const [notifOpen, setNotifOpen] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)
  const unread = notifications.filter((n) => !n.read).length
  const nav = useNavigate()
  const {online,action}=useRuntime()
  const control=(b:Record<string,unknown>)=>void action(b).catch(e=>useStudio.getState().notify({title:'操作未成功',body:e.message,level:'error'}))
  const connected = members.filter((m) => m.cliStatus === 'connected').length

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true) }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); openTaskEditor() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [setSearch, openTaskEditor])

  return (
    <header className="sticky top-0 z-30 h-[64px] flex items-center gap-2 px-4 md:px-6 border-b border-line/60 bg-bg/85 backdrop-blur-md">
      <button className="btn btn-ghost btn-icon lg:hidden" onClick={onMenu} aria-label="開啟導覽"><Menu size={17} /></button>
      <button onClick={() => setSearch(true)} className="flex items-center gap-2 h-9 flex-1 min-w-0 max-w-[420px] rounded-full border border-line bg-raised/70 px-3.5 text-[13px] text-muted hover:border-gold transition">
        <Search size={14} /><span className="flex-1 text-left truncate">搜尋任務、專案、成員、記憶…</span>
        <kbd className="hidden md:inline font-mono text-[10.5px] border border-line rounded px-1.5">Ctrl K</kbd>
      </button>
      <button className="btn btn-primary hidden sm:inline-flex" onClick={() => openTaskEditor()}><Plus size={14} />快速建立任務</button>
      <button className="btn btn-primary btn-icon sm:hidden" onClick={() => openTaskEditor()} aria-label="快速建立任務"><Plus size={14} /></button>

      <div className="flex-1 max-sm:hidden" />

      <div className="hidden 2xl:flex items-center gap-2 h-8 rounded-full border border-line px-3 text-[12px] whitespace-nowrap" title={ui.liveMonitor ? "連線數為本機 CLI 已登入狀態" : "前端示範模式：成員連線狀態為示範資料"}>
        <Wifi size={13} className="text-lav" />
        <span className="text-muted">{ui.liveMonitor ? "真實額度" : "示範模式"}</span>
        <span className="text-line">|</span>
        <span>{connected}/{members.length} 成員</span>
        <span className="text-muted">· {online ? "背景服務" : "Bridge 未連線"}</span>
      </div>

      {ui.emergency ? (
        <button className="btn btn-danger" onClick={()=>control({action:"control.release"})}><CircleStop size={14} />解除緊急停止</button>
      ) : (
        <>
          <button className={cn('btn hidden sm:inline-flex', ui.paused && 'btn-gold')} onClick={() => control({action:"control.pause",paused:!ui.paused})} title={ui.paused ? '恢復所有工作' : '暫停所有工作'}>
            {ui.paused ? <Play size={14} /> : <Pause size={14} />}<span className="hidden md:inline">{ui.paused ? '恢復工作' : '暫停全部'}</span>
          </button>
          <button className="btn btn-danger max-sm:w-8 max-sm:px-0" onClick={() => setConfirmStop(true)} title="緊急停止" aria-label="緊急停止"><CircleStop size={14} /><span className="hidden md:inline">緊急停止</span></button>
        </>
      )}

      <div className="relative">
        <button className="btn btn-ghost btn-icon relative" onClick={() => setNotifOpen((v) => !v)} aria-label="通知中心">
          <Bell size={16} />
          {unread > 0 && <span className="absolute top-1 right-1 min-w-[15px] h-[15px] rounded-full bg-gold text-[9.5px] text-ink grid place-items-center px-1">{unread}</span>}
        </button>
        <AnimatePresence>
          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                className="absolute right-0 top-11 z-50 w-[min(340px,calc(100vw-2rem))] card card-ornament shadow-lift p-3">
                <div className="flex items-center justify-between mb-2 px-1">
                  <div className="font-serif text-[14px]">通知中心</div>
                  <div className="flex gap-1"><button className="btn btn-ghost h-7 text-[11.5px]" onClick={()=>control({action:'notifications.read'})}>全部已讀</button><button className="btn btn-ghost h-7 text-[11.5px]" onClick={()=>control({action:'notifications.clear'})}>清空</button></div>
                </div>
                <div className="max-h-[380px] overflow-y-auto scroll-thin space-y-1">
                  {notifications.length === 0 && <div className="text-center text-muted text-[12.5px] py-8">目前沒有通知</div>}
                  {notifications.map((n) => (
                    <button key={n.id} onClick={() => { control({action:"notifications.read",id:n.id}); if (n.link) nav(n.link); setNotifOpen(false) }}
                      className={cn('w-full text-left rounded-lg px-3 py-2 hover:bg-ink/[.04] transition', !n.read && 'bg-gold/[.07]')}>
                      <div className="flex items-center gap-2">
                        <span className={cn('w-1.5 h-1.5 rounded-full', { info: 'bg-lav', success: 'bg-ok', warning: 'bg-warn', error: 'bg-danger' }[n.level])} />
                        <span className="text-[13px] flex-1">{n.title}</span>
                        <span className="text-[10.5px] text-muted">{relTime(n.at)}</span>
                      </div>
                      <div className="text-[12px] text-muted mt-0.5 pl-3.5">{n.body}</div>
                    </button>
                  ))}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
      <button className="btn btn-ghost btn-icon max-sm:hidden" onClick={toggleTheme} aria-label="切換主題">{ui.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}</button>
      <button className="btn btn-ghost btn-icon hidden lg:inline-flex" onClick={() => setUI({ rightPanelOpen: !ui.rightPanelOpen })} aria-label="切換即時監控面板">
        {ui.rightPanelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
      </button>

      <Confirm open={confirmStop} onClose={() => setConfirmStop(false)} title="執行緊急停止？" danger confirmText="立即停止"
        body={<>將停止所有執行中、排隊及待核准任務，並暫停後續排程；已產出檔案不會回復。</>}
        onConfirm={()=>control({action:"control.stop"})} />
    </header>
  )
}

export function ActivityPanel() {
  const { ui, setUI, members, tasks } = useStudio()
  const openChat = useTransient((s) => s.openChat)
  const dragging = useRef(false)
  const hideOnRoute = useLocation().pathname.startsWith('/workflows')

  useEffect(() => {
    const move = (e: MouseEvent) => { if (dragging.current) setUI({ rightPanelWidth: Math.max(280, Math.min(560, window.innerWidth - e.clientX)) }) }
    const up = () => { dragging.current = false; document.body.style.cursor = '' }
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up)
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
  }, [setUI])

  if (!ui.rightPanelOpen || hideOnRoute) return null
  return (
    <aside className="hidden lg:flex sticky top-0 h-screen shrink-0 border-l border-line/70 bg-surface/90 backdrop-blur-sm flex-col relative z-20" style={{ width: ui.rightPanelWidth }}>
      <div className="absolute left-[-3px] top-0 bottom-0 w-[6px] cursor-col-resize hover:bg-gold/30 transition" onMouseDown={() => { dragging.current = true; document.body.style.cursor = 'col-resize' }} title="拖曳調整寬度" />
      <div className="h-[64px] flex items-center justify-between px-4 border-b border-line/60">
        <div>
          <div className="eyebrow leading-none">Live observatory</div>
          <div className="font-serif text-[14px] mt-0.5">即時活動與執行紀錄</div>
        </div>
        <button className="btn btn-ghost btn-icon" onClick={() => setUI({ rightPanelOpen: false })} aria-label="收合面板"><X size={15} /></button>
      </div>
      <div className="p-3 space-y-1 border-b border-line/60">
        {members.map((m) => {
          const t = tasks.find((x) => x.id === m.currentTaskId)
          const q = lowestQuota(m)
          return (
            <button key={m.id} onClick={() => openChat(m.id)} className="w-full flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-ink/[.04] transition text-left">
              <Avatar member={m} size={28} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-[12.5px]"><span>{m.name}</span><StateDot state={m.state} /><span className="text-muted text-[11px]">{STATE_LABEL[m.state]}</span></div>
                <div className="text-[11px] text-muted truncate">{t?.title ?? (m.cliStatus === 'pending' ? '待串接' : '無進行中任務')}</div>
              </div>
              <span className="text-[11px] tabular-nums text-muted">{q != null ? `${q}%` : '—'}</span>
            </button>
          )
        })}
      </div>
      {ui.paused && <div className="mx-3 mt-3 rounded-lg border border-gold/50 bg-gold/10 text-[12px] px-3 py-2">{ui.emergency ? '已送出緊急停止，不再派發新工作。' : '新任務已暫停，已開始的工作仍可能完成。'}</div>}
      <div className="flex-1 min-h-0 p-3"><LogStream compact className="h-full" /></div>
    </aside>
  )
}

/* 全域搜尋 */
export function CommandSearch() {
  const { searchOpen, setSearch, openTaskEditor } = useTransient()
  const { tasks, projects, members, memories, meetings } = useStudio()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const nav = useNavigate()
  useEffect(() => { if (searchOpen) { setQ(''); setIdx(0) } }, [searchOpen])

  const results = useMemo(() => {
    const k = q.trim().toLowerCase()
    const r: { group: string; label: string; sub?: string; go: () => void; icon?: ReactNode }[] = []
    NAV.forEach((n) => (!k || n.label.includes(k) || n.en.toLowerCase().includes(k)) && r.push({ group: '頁面', label: n.label, sub: n.en, go: () => nav(n.to), icon: <n.icon size={14} /> }))
    if (k) {
      members.forEach((m) => `${m.name} ${m.codename} ${m.role}`.toLowerCase().includes(k) && r.push({ group: '成員', label: `${m.name}・${m.codename}`, sub: m.role, go: () => nav(`/team/${m.id}`), icon: <Avatar member={m} size={18} ring={false} /> }))
      projects.forEach((p) => `${p.name} ${p.goal}`.toLowerCase().includes(k) && r.push({ group: '專案', label: p.name, sub: p.goal, go: () => nav(`/projects/${p.id}`) }))
      tasks.forEach((t) => `${t.title} ${t.instruction}`.toLowerCase().includes(k) && r.push({ group: '任務', label: t.title, sub: t.instruction, go: () => openTaskEditor(t) }))
      memories.forEach((m) => `${m.title} ${m.content}`.toLowerCase().includes(k) && r.push({ group: '記憶', label: m.title, sub: m.isPrivate ? '私人記憶' : m.content, go: () => nav(`/memory?id=${m.id}`) }))
      meetings.forEach((m) => m.title.toLowerCase().includes(k) && r.push({ group: '會議', label: m.title, go: () => nav(`/meeting?id=${m.id}`) }))
      r.push({ group: '動作', label: `以「${q}」建立新任務`, go: () => openTaskEditor(null, { instruction: q, title: q.slice(0, 40) }), icon: <Plus size={14} /> })
    }
    return r.slice(0, 40)
  }, [q, tasks, projects, members, memories, meetings, nav, openTaskEditor])

  const run = (i: number) => { results[i]?.go(); setSearch(false) }

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div className="fixed inset-0 z-[90] flex items-start justify-center pt-[12vh] px-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={() => setSearch(false)} />
          <motion.div initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative card card-ornament w-full max-w-[620px] shadow-lift overflow-hidden">
            <div className="flex items-center gap-2 px-4 h-14 border-b border-line/60">
              <Search size={16} className="text-gold" />
              <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setIdx(0) }} placeholder="搜尋或輸入指令…"
                onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(results.length - 1, i + 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)) } if (e.key === 'Enter') run(idx); if (e.key === 'Escape') setSearch(false) }}
                className="flex-1 bg-transparent outline-none text-[15px] placeholder:text-muted" />
              <kbd className="font-mono text-[10.5px] border border-line rounded px-1.5 text-muted">Esc</kbd>
            </div>
            <div className="max-h-[52vh] overflow-y-auto scroll-thin p-2">
              {results.length === 0 && <div className="text-center text-muted text-[13px] py-10">找不到符合的結果</div>}
              {results.map((r, i) => (
                <div key={i}>
                  {(i === 0 || results[i - 1].group !== r.group) && <div className="label px-3 pt-2 pb-1">{r.group}</div>}
                  <button onMouseEnter={() => setIdx(i)} onClick={() => run(i)} className={cn('w-full flex items-center gap-3 text-left rounded-lg px-3 py-2', i === idx && 'bg-gold/[.12]')}>
                    <span className="text-muted w-4 grid place-items-center">{r.icon}</span>
                    <span className="text-[13.5px]">{r.label}</span>
                    {r.sub && <span className="text-[11.5px] text-muted truncate flex-1">{r.sub}</span>}
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function PageTransition({ children }: { children: ReactNode }) {
  const loc = useLocation()
  const rm = useStudio((s) => s.ui.reducedMotion)
  return (
    <AnimatePresence mode="wait">
      <motion.div key={loc.pathname} initial={rm ? false : { opacity: 0, y: 10, filter: 'blur(3px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={rm ? undefined : { opacity: 0, y: -6 }}
        transition={{ duration: .35, ease: [.2, .7, .2, 1] }}>
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
