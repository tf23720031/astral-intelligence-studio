import { ArrowUpRight, CalendarClock, CheckCircle2, Clock, GripVertical, Hourglass, MessageCircle, Send, Sparkles, UserCheck } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import type { Member } from '../types'
import { Avatar, Portrait } from '../components/Portrait'
import { AstralStage } from '../components/AstralStage'
import { Bar, DemoStamp, EmptyState, Segmented, SourceBadge, StateDot } from '../components/ui'
import { lowestQuota, quotaReadable } from '../components/QuotaPanel'
import { HomeQuota, QuotaRefresh } from '../components/HomeQuota'
import { useLiveChat } from '../services/liveChat'
import { isMonitored, MONITORED_ADAPTERS } from '../services/adapters'
import { LOG_KIND_LABEL, STATE_LABEL, STATUS_LABEL, REPEAT_LABEL } from '../lib/labels'
import { cn, fmtDateTime, fmtTime, relTime } from '../lib/utils'
import { projectProgress } from '../lib/progress'
import { parseInstruction } from '../lib/dispatch'

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? '夜深了，星辰仍在運轉' : h < 11 ? '早安，事務所已點亮晨燈' : h < 14 ? '午安，今日的星盤正在推進' : h < 18 ? '午後好，委託持續進行中' : '晚安，夜間星象圖書館開館'
}

/* ────────── 角色檔案卡（沉浸式舞台下方） ────────── */
function Dossier({ m, i }: { m: Member; i: number }) {
  const tasks = useStudio((s) => s.tasks)
  const openChat = useTransient((s) => s.openChat)
  const live = useStudio(s => s.ui.liveMonitor)
  const chat = useLiveChat(s => isMonitored(m.adapter) ? s.lanes[m.adapter] : undefined)
  const t = tasks.find((x) => x.id === m.currentTaskId)
  return (
    <article data-reveal="tilt" data-reveal-delay={i * .12} className="relative group">
      <div className="absolute -inset-px poly-cut" style={{ background: `linear-gradient(135deg, ${m.palette.primary}, transparent 45%, ${m.palette.accent}88)` }} />
      <div className="relative poly-cut bg-surface p-4 pl-[108px] min-h-[188px] overflow-hidden">
        {/* 頭像以菱形裁切，跨越卡片邊界 */}
        <div className="absolute left-3 top-4 w-[84px] h-[84px] poly-hex overflow-hidden transition-transform duration-700 group-hover:rotate-[8deg]" style={{ background: m.palette.primary }}>
          <Portrait member={m} variant="avatar" framed={false} className="absolute inset-[3px] poly-hex" />
        </div>
        <div className="absolute left-3 top-[100px] w-[84px] text-center font-display text-[34px] leading-none text-outline-ink select-none">0{i + 1}</div>
        <span className="absolute right-0 top-0 w-24 h-24 poly-tri opacity-[.12] rotate-180" style={{ background: m.palette.primary }} />
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-display italic text-[12px] leading-none text-gold">{m.codename}</div>
            <Link to={`/team/${m.id}`} className="font-serif text-[18px] hover:text-gold transition">{m.name}</Link>
            <div className="text-[11px] text-muted truncate flex items-center gap-2">{m.model}<span className="flex items-center gap-1 text-ink whitespace-nowrap"><StateDot state={m.state} />{STATE_LABEL[m.state]}</span></div>
          </div>
        </div>
        <div className="hairline my-2" />
        <div className="text-[12px] truncate" title={t?.title}>{chat?.job ? <span className="text-ok">聊天室回覆中</span> : t ? <>{live && <span className="text-muted">示範・</span>}{t.title}</> : <span className="text-muted">無進行中任務</span>}</div>

        <div className="flex items-end gap-4 mt-2.5 -ml-[96px] pl-1 text-[11px] whitespace-nowrap">
          <span className="text-muted flex flex-col leading-tight">待處理子任務<b className="font-display text-[20px] font-normal text-ink tabular-nums" data-count>{m.pendingSubtasks}</b></span>
          <span className="text-muted flex flex-col leading-tight">今日完成<b className="font-display text-[20px] font-normal text-ink tabular-nums" data-count>{m.completedToday}</b></span>
          {live ? <Link to="/chat" className="btn h-7 text-[12px] ml-auto"><MessageCircle size={12} />對話</Link> : <button className="btn h-7 text-[12px] ml-auto" onClick={() => openChat(m.id)}><MessageCircle size={12} />對話</button>}
        </div>
      </div>
    </article>
  )
}

/* ────────── 精簡效率模式 ────────── */
function CompactTeam({ members }: { members: Member[] }) {
  const tasks = useStudio((s) => s.tasks)
  const openChat = useTransient((s) => s.openChat)
  const live = useStudio(s => s.ui.liveMonitor)
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-[12.5px] min-w-[1000px]">
        <thead><tr className="text-left text-muted border-b border-line/70">
          {['成員', '模型', '狀態', '目前任務', '剩餘額度・重置時間', '待處理子任務', '今日完成', ''].map((h) => <th key={h} className="font-normal px-4 py-2.5">{h}</th>)}
        </tr></thead>
        <tbody>
          {members.map((m) => {
            return (
              <tr key={m.id} className="border-b border-line/40 last:border-0 hover:bg-ink/[.02]">
                <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><Avatar member={m} size={30} /><div><div>{m.name}</div><div className="text-[11px] text-muted">{m.codename}</div></div></div></td>
                <td className="px-4 text-muted">{m.model}</td>
                <td className="px-4"><StateDot state={m.state} withLabel /></td>
                <td className="px-4 max-w-[220px] truncate">{tasks.find((t) => t.id === m.currentTaskId)?.title ?? '—'}</td>
                <td className="px-4 py-3 min-w-[240px]">{isMonitored(m.adapter) ? <HomeQuota member={m} compact /> : <SourceBadge source={m.quota.source} />}</td>
                <td className="px-4 tabular-nums">{m.pendingSubtasks}</td>
                <td className="px-4 tabular-nums">{m.completedToday}</td>
                <td className="px-4">{live && isMonitored(m.adapter) ? <Link to="/chat" className="btn h-7 text-[12px]">對話</Link> : <button className="btn h-7 text-[12px]" onClick={() => openChat(m.id)}>對話</button>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="px-4 py-2 text-[11px] text-muted border-t border-line/50">依各成員來源顯示真實、快取或示範額度；莓寶 GPT Dot 待串接。</div>
    </div>
  )
}

/* ────────── Bento 區塊 ────────── */
function Block({ id, title, eyebrow, children, className, action, onDragStart, onDrop }: { id: string; title: string; eyebrow: string; children: ReactNode; className?: string; action?: ReactNode; onDragStart: (id: string) => void; onDrop: (id: string) => void }) {
  const [over, setOver] = useState(false)
  return (
    <section data-bento className={cn('card p-5 flex flex-col min-h-[220px] transition', over && 'ring-2 ring-gold/40', className)}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={() => { setOver(false); onDrop(id) }}>
      <div className="flex items-start justify-between mb-3">
        <div><div className="eyebrow leading-none">{eyebrow}</div><h3 className="font-serif text-[15px] mt-1">{title}</h3></div>
        <div className="flex items-center gap-1">{action}
          <span draggable onDragStart={() => onDragStart(id)} className="cursor-grab text-muted/60 hover:text-gold p-1" title="拖曳以調整區塊位置"><GripVertical size={14} /></span>
        </div>
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </section>
  )
}

const DEFAULT_ORDER = ['command', 'summary', 'projects', 'review', 'availability', 'schedule', 'log']

export default function Dashboard() {
  const { members, tasks, projects, schedules, logs, ui, setUI, addTask, notify, syncAdapter } = useStudio()
  const { openTaskEditor } = useTransient()
  const nav = useNavigate()
  const [order, setOrder] = useState<string[]>(() => { try { const o = JSON.parse(localStorage.getItem('astral:bento') ?? 'null'); return Array.isArray(o) && o.length === DEFAULT_ORDER.length ? o : DEFAULT_ORDER } catch { return DEFAULT_ORDER } })
  const dragId = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [cmd, setCmd] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const refreshAll = async () => {
    setRefreshing(true)
    try { await Promise.all(MONITORED_ADAPTERS.map(kind => syncAdapter(kind, true))) }
    finally { setRefreshing(false) }
  }
  useEffect(() => localStorage.setItem('astral:bento', JSON.stringify(order)), [order])


  const core = members.filter((m) => !m.isPlaceholder && !m.isLocal)
  const extra = members.filter((m) => m.isPlaceholder || m.isLocal)
  const counts = useMemo(() => ({
    running: tasks.filter((t) => t.status === 'running').length, done: tasks.filter((t) => t.status === 'done').length,
    review: tasks.filter((t) => t.status === 'human_review' || t.status === 'ai_review').length,
    waiting: tasks.filter((t) => ['blocked_dep', 'waiting_quota', 'unassigned', 'todo'].includes(t.status)).length,
    failed: tasks.filter((t) => t.status === 'failed').length,
  }), [tasks])
  const upcoming = schedules.filter((s) => s.enabled && new Date(s.endAt).getTime() > Date.now()).sort((a, b) => +new Date(a.startAt) - +new Date(b.startAt)).slice(0, 4)

  const submitCmd = () => {
    if (!cmd.trim()) return
    const p = parseInstruction(cmd)
    addTask({ title: p.title, instruction: cmd, mode: p.mode, assignees: p.suggested.filter((id) => members.find((m) => m.id === id && m.cliStatus !== 'pending')) })
    notify({ title: '已建立任務', body: `「${p.title}」已加入任務看板（前端規則解析）。`, level: 'success', link: '/tasks' })
    setCmd('')
  }

  const swap = (target: string) => {
    const from = dragId.current; dragId.current = null
    if (!from || from === target) return
    setOrder((o) => { const a = [...o]; const i = a.indexOf(from), j = a.indexOf(target); [a[i], a[j]] = [a[j], a[i]]; return a })
  }
  const bp = { onDragStart: (id: string) => (dragId.current = id), onDrop: swap }

  const blocks: Record<string, ReactNode> = {
    command: (
      <Block key="command" id="command" eyebrow="Commission desk" title="全域自然語言任務輸入" className="sm:col-span-2" {...bp}>
        <div className="relative">
          <textarea value={cmd} onChange={(e) => setCmd(e.target.value)} rows={3} placeholder="例如：請 Gemini 查證三個星表資料來源的授權，接力給 Claude 寫成載入模組，最後交叉審查。"
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submitCmd() }}
            className="input resize-none text-[14px] pr-4 pb-12 font-serif leading-relaxed" />
          <div className="absolute left-3 bottom-2.5 flex gap-1.5">
            {['研究並查證', '審查程式碼', '排定每日摘要'].map((s) => <button key={s} className="chip hover:border-gold" onClick={() => setCmd((c) => (c ? c + '，' : '') + s)}>{s}</button>)}
          </div>
          <div className="absolute right-2.5 bottom-2.5 flex gap-1.5">
            <button className="btn h-7 text-[12px]" onClick={() => openTaskEditor(null, { instruction: cmd })}>進階設定</button>
            <button className="btn btn-primary h-7 text-[12px]" onClick={submitCmd} disabled={!cmd.trim()}><Send size={12} />派發</button>
          </div>
        </div>
        <p className="text-[11px] text-muted mt-2">Ctrl/⌘ + Enter 送出。解析與分派目前為前端規則模擬，不會呼叫任何 AI。</p>
      </Block>
    ),
    summary: (
      <Block key="summary" id="summary" eyebrow="Today" title="今日任務摘要" {...bp} action={<Link to="/tasks" className="btn btn-ghost btn-icon h-7"><ArrowUpRight size={14} /></Link>}>
        <div className="grid grid-cols-2 gap-3">
          {[{ k: '執行中', v: counts.running, i: Sparkles }, { k: '已完成', v: counts.done, i: CheckCircle2 }, { k: '審查中', v: counts.review, i: UserCheck }, { k: '等待中', v: counts.waiting, i: Hourglass }].map((x) => (
            <div key={x.k} className="rounded-xl border border-line/60 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[11.5px] text-muted"><x.i size={13} />{x.k}</div>
              <div className="font-display text-[30px] leading-none mt-1 tabular-nums" data-count>{x.v}</div>
            </div>
          ))}
        </div>
        {counts.failed > 0 && <div className="mt-3 text-[12px] text-danger">有 {counts.failed} 項任務執行失敗，需要處理。</div>}
      </Block>
    ),
    projects: (
      <Block key="projects" id="projects" eyebrow="In motion" title="執行中專案" {...bp} action={<Link to="/projects" className="btn btn-ghost btn-icon h-7"><ArrowUpRight size={14} /></Link>}>
        <div className="space-y-3">
          {projects.filter((p) => !p.archived).slice(0, 3).map((p) => {
            const pr = projectProgress(p, tasks)
            return (
              <Link key={p.id} to={`/projects/${p.id}`} className="block group">
                <div className="flex justify-between text-[13px]"><span className="group-hover:text-gold transition">{p.name}</span><span className="text-muted text-[11.5px] tabular-nums">{pr.done}/{pr.total} 步驟</span></div>
                <Bar value={pr.pct} color={p.cover.hue} height={4} className="mt-1.5" />
                <div className="flex justify-between text-[11px] text-muted mt-1"><span>截止 {fmtDateTime(p.deadline)}</span><div className="flex -space-x-1.5">{p.team.map((id) => { const m = members.find((x) => x.id === id); return m ? <Avatar key={id} member={m} size={18} /> : null })}</div></div>
              </Link>
            )
          })}
        </div>
      </Block>
    ),
    review: (
      <Block key="review" id="review" eyebrow="Awaiting you" title="待審核事項" {...bp}>
        {tasks.filter((t) => t.status === 'human_review' || t.status === 'ai_review').length === 0 ? <EmptyState compact title="沒有待審核事項" /> : (
          <div className="space-y-2">
            {tasks.filter((t) => t.status === 'human_review' || t.status === 'ai_review').map((t) => (
              <button key={t.id} onClick={() => openTaskEditor(t)} className="w-full text-left rounded-lg border border-line/60 px-3 py-2 hover:border-gold transition">
                <div className="flex items-center justify-between gap-2"><span className="text-[13px] truncate">{t.title}</span><span className={cn('chip', t.status === 'human_review' && 'border-gold/70 text-gold')}>{STATUS_LABEL[t.status]}</span></div>
                <div className="flex -space-x-1 mt-1.5">{t.assignees.map((id) => { const m = members.find((x) => x.id === id); return m ? <Avatar key={id} member={m} size={18} /> : null })}</div>
              </button>
            ))}
          </div>
        )}
      </Block>
    ),
    availability: (
      <Block key="availability" id="availability" eyebrow="Ensemble" title="AI 團隊整體可用狀態" {...bp} action={!ui.liveMonitor && <DemoStamp />}>
        <div className="space-y-2.5">
          {members.map((m) => {
            const q = lowestQuota(m)
            const available = m.enabled && !m.dispatchPaused && m.cliStatus === 'connected' && q != null && q > m.quota.reservePct
            return (
              <div key={m.id} className="flex items-center gap-2.5">
                <Avatar member={m} size={24} />
                <span className="text-[12.5px] w-14">{m.name}</span>
                <div className="flex-1"><Bar value={quotaReadable(m) ? q : null} color={m.palette.primary} height={4} /></div>
                <span className={cn('text-[11px] w-16 text-right', available ? 'text-ok' : 'text-muted')}>{m.cliStatus === 'pending' ? '待串接' : available ? '額度可用' : m.cliStatus !== 'connected' ? '未連線' : q == null ? '無額度資料' : m.dispatchPaused ? '暫停派發' : '額度保留'}</span>
              </div>
            )
          })}
        </div>
        <p className="text-[11px] text-muted mt-3">各平台額度計算方式不同，此處僅顯示各自的最低剩餘比例，不相加比較。</p>
      </Block>
    ),
    schedule: (
      <Block key="schedule" id="schedule" eyebrow="Almanac" title="即將執行的排程" {...bp} action={<Link to="/schedule" className="btn btn-ghost btn-icon h-7"><ArrowUpRight size={14} /></Link>}>
        {upcoming.length === 0 ? <EmptyState compact title="沒有即將執行的排程" /> : (
          <ol className="relative border-l border-line/70 ml-1.5 space-y-3">
            {upcoming.map((s) => {
              const m = members.find((x) => x.id === s.memberId)
              return (
                <li key={s.id} className="pl-4 relative">
                  <span className="absolute -left-[4.5px] top-1.5 w-2 h-2 rounded-full border border-gold bg-surface" />
                  <div className="text-[13px]">{s.title}</div>
                  <div className="text-[11.5px] text-muted flex items-center gap-1.5"><Clock size={11} />{fmtDateTime(s.startAt)}・{REPEAT_LABEL[s.repeat]}・{m?.name}</div>
                </li>
              )
            })}
          </ol>
        )}
        <p className="text-[11px] text-muted mt-3 flex items-center gap-1"><CalendarClock size={11} />前端排程為模擬狀態，關閉應用程式後不會執行。</p>
      </Block>
    ),
    log: (
      <Block key="log" id="log" eyebrow="Chronicle" title="最新工作紀錄" className="sm:col-span-2" {...bp} action={<Link to="/activity" className="btn btn-ghost btn-icon h-7"><ArrowUpRight size={14} /></Link>}>
        <div className="space-y-1.5">
          {logs.slice(-6).reverse().map((l) => {
            const m = members.find((x) => x.id === l.memberId)
            return (
              <div key={l.id} className="flex items-center gap-2.5 text-[12.5px]">
                <span className="text-muted tabular-nums w-11">{fmtTime(l.at)}</span>
                {m ? <Avatar member={m} size={18} ring={false} /> : <span className="w-[18px] h-[18px] rounded-full border border-line" />}
                <span className="chip h-5 text-[10.5px]">{LOG_KIND_LABEL[l.kind]}</span>
                <span className="truncate flex-1">{l.message}</span>
                <span className="text-[10.5px] text-muted hidden sm:inline">{relTime(l.at)}</span>
              </div>
            )
          })}
        </div>
      </Block>
    ),
  }

  return (
    <div ref={rootRef}>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <div className="eyebrow">{new Date().toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}</div>
          <h1 className="font-serif text-[28px] md:text-[34px] tracking-wide leading-tight">{greeting()}</h1>
          <p className="text-muted text-[13px] mt-1">事務所共有 {members.length} 位成員，{counts.running} 項委託正在進行。</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/chat" className="btn btn-primary"><MessageCircle size={14} />AI 聊天室</Link>
          <Segmented value={ui.viewMode} onChange={(v) => setUI({ viewMode: v })} options={[{ id: 'immersive', label: '沉浸式角色模式' }, { id: 'compact', label: '精簡效率模式' }]} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-baseline gap-2"><h2 className="font-serif text-[16px]">AI 剩餘額度</h2><span className="text-[11px] text-muted">{ui.liveMonitor ? '真實資料・重置為本機時間' : '示範資料'}</span></div>
        <div className="flex items-center gap-2">{!ui.liveMonitor && <Link to="/settings" className="btn text-[12px]">開啟真實監控</Link>}<QuotaRefresh busy={refreshing} refresh={() => void refreshAll()} disabled={!ui.liveMonitor} /></div>
      </div>
      {ui.viewMode === 'immersive' ? (
        <>
          <div className="grid gap-3 md:grid-cols-3 mb-5">
            {(['gemini', 'gpt', 'claude'].map(id => core.find(m => m.id === id)).filter(Boolean) as Member[]).map(m => <HomeQuota key={m.id} member={m} />)}
          </div>
          <AstralStage members={members} />
          <div className="grid gap-4 md:grid-cols-3 mb-6">
            {(['gemini', 'gpt', 'claude'].map((id) => core.find((m) => m.id === id)).filter(Boolean) as Member[]).map((m, i) => <Dossier key={m.id} m={m} i={i} />)}
          </div>
          {extra.length > 0 && (
            <div className="mb-8 flex flex-wrap justify-center gap-2" data-reveal="up">
              {extra.map((m) => (
                <button key={m.id} onClick={() => nav(`/team/${m.id}`)} className="flex items-center gap-2 rounded-full border border-line bg-surface/90 pl-1 pr-3 h-9 text-[12.5px] hover:border-gold transition">
                  <Avatar member={m} size={28} />{m.name}・{m.codename}<span className="chip h-5 border-berry/60 text-berry">{m.cliStatus === 'pending' ? '待串接' : STATE_LABEL[m.state]}</span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : <div className="mb-6"><CompactTeam members={members} /></div>}

      <div className="relative flex items-end gap-4 mb-4 mt-2" data-reveal="clip">
        <span className="font-display text-[64px] leading-none text-outline select-none">II</span>
        <div className="pb-2"><div className="eyebrow">Ledger of the day</div><h2 className="font-serif text-[20px]">今日事務總覽</h2></div>
        <div className="flex-1 hairline mb-4" />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] grid-flow-dense gap-4 md:gap-5">
        {order.map((id) => blocks[id])}
      </div>
    </div>
  )
}
