import { motion } from 'framer-motion'
import gsap from 'gsap'
import { ArrowUpRight, CalendarClock, CheckCircle2, Clock, GripVertical, Hourglass, MessageCircle, Send, Sparkles, UserCheck } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import type { Member } from '../types'
import { Avatar, Portrait } from '../components/Portrait'
import { Desk, StudioBackdrop } from '../components/StudioScene'
import { Bar, DemoStamp, EmptyState, Segmented, SourceBadge, StateDot } from '../components/ui'
import { lowestQuota, quotaReadable } from '../components/QuotaPanel'
import { LOG_KIND_LABEL, STATE_LABEL, STATUS_LABEL, REPEAT_LABEL } from '../lib/labels'
import { cn, countdown, fmtDateTime, fmtTime, relTime, useNow } from '../lib/utils'
import { projectProgress } from '../lib/progress'
import { parseInstruction } from '../lib/dispatch'

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? '夜深了，星辰仍在運轉' : h < 11 ? '早安，事務所已點亮晨燈' : h < 14 ? '午安，今日的星盤正在推進' : h < 18 ? '午後好，委託持續進行中' : '晚安，夜間星象圖書館開館'
}

/* ────────── 角色工作站（沉浸式） ────────── */
function Station({ m, i }: { m: Member; i: number }) {
  const now = useNow(1000)
  const tasks = useStudio((s) => s.tasks)
  const openChat = useTransient((s) => s.openChat)
  const t = tasks.find((x) => x.id === m.currentTaskId)
  const first = m.quota.windows[0]
  const low = lowestQuota(m)
  const active = ['working', 'thinking', 'researching', 'meeting'].includes(m.state)
  if (m.live2d.hidden) return (
    <div className="flex flex-col items-center justify-end h-full text-muted text-[12px]">
      <div className="rounded-lg border border-dashed border-line px-3 py-2">{m.name} 的角色已隱藏</div>
    </div>
  )
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15 + i * .12, duration: .6, ease: [.2, .7, .2, 1] }}
      className="relative flex flex-col items-center group">
      {/* 光暈：發言或工作時高亮 */}
      <div className={cn('absolute bottom-[150px] w-[220px] h-[220px] rounded-full blur-3xl transition-opacity duration-700', active ? 'opacity-60' : 'opacity-20')} style={{ background: m.palette.primary }} />
      <button onClick={() => openChat(m.id)} className="relative z-10 outline-none focus-visible:ring-2 ring-gold/50 rounded-xl" aria-label={`開啟 ${m.name} 對話`}>
        <div className={cn('relative h-[300px] xl:h-[330px] transition-transform duration-500 group-hover:-translate-y-1.5', m.live2d.animationsEnabled && 'anim-breathe')}
          style={{ animationDelay: `${i * -2}s`, transform: `scale(${m.live2d.scale})`, transformOrigin: 'bottom center' }}>
          {(m.customPortrait ?? m.portraits.full) ? (
            <img src={m.customPortrait ?? m.portraits.full} alt={`${m.name} 全身立繪`} draggable={false}
              className={cn('portrait-img portrait-station h-full w-auto mx-auto select-none', m.state === 'offline' && 'grayscale opacity-60', m.state === 'waiting_quota' && 'opacity-80')} />
          ) : <Portrait member={m} variant="full" framed={false} className="h-full w-full" />}
        </div>
        <span className="absolute top-2 right-0 translate-x-1/2 opacity-0 group-hover:opacity-100 transition chip bg-surface border-gold/60 text-ink"><MessageCircle size={11} />對話</span>
      </button>
      <Desk color={m.palette.primary} />
      {/* 名牌 */}
      <div className="relative z-10 -mt-2 w-[min(100%,250px)] card card-ornament px-3.5 py-3 text-left">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-display italic text-[12px] leading-none" style={{ color: m.palette.deep === '#1E2622' ? undefined : undefined }}>{m.codename}</div>
            <Link to={`/team/${m.id}`} className="font-serif text-[16px] hover:text-gold transition">{m.name}</Link>
          </div>
          <span className="flex items-center gap-1.5 text-[11.5px]"><StateDot state={m.state} />{STATE_LABEL[m.state]}</span>
        </div>
        <div className="text-[11px] text-muted truncate">{m.model}</div>
        <div className="hairline my-2" />
        <div className="text-[12px] truncate" title={t?.title}>{t ? t.title : <span className="text-muted">無進行中任務</span>}</div>
        {quotaReadable(m) && first ? (
          <div className="mt-2">
            <div className="flex justify-between text-[11px]"><span className="text-muted">剩餘額度</span><span className="tabular-nums">{first.remainingPct}%</span></div>
            <Bar value={first.remainingPct} color={m.palette.primary} warn={low != null && low < m.quota.warnBelowPct} height={4} className="mt-1" />
            <div className="flex justify-between text-[10.5px] text-muted mt-1"><span>恢復 {countdown(first.resetAt, now)}</span>{m.quota.source === 'demo' && <span className="text-lav">示範資料</span>}</div>
          </div>
        ) : <div className="mt-2 flex justify-between items-center text-[11px] text-muted">額度<SourceBadge source={m.quota.source} /></div>}
        <div className="grid grid-cols-2 gap-2 mt-2 text-[11px]">
          <div className="rounded-md bg-ink/[.04] px-2 py-1"><span className="text-muted">待處理子任務</span><div className="font-display text-[16px] leading-none mt-0.5">{m.pendingSubtasks}</div></div>
          <div className="rounded-md bg-ink/[.04] px-2 py-1"><span className="text-muted">今日完成</span><div className="font-display text-[16px] leading-none mt-0.5">{m.completedToday}</div></div>
        </div>
      </div>
    </motion.div>
  )
}

/* ────────── 精簡效率模式 ────────── */
function CompactTeam({ members }: { members: Member[] }) {
  const now = useNow(1000)
  const tasks = useStudio((s) => s.tasks)
  const openChat = useTransient((s) => s.openChat)
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-[12.5px] min-w-[860px]">
        <thead><tr className="text-left text-muted border-b border-line/70">
          {['成員', '模型', '狀態', '目前任務', '剩餘額度', '下次恢復', '待處理子任務', '今日完成', ''].map((h) => <th key={h} className="font-normal px-4 py-2.5">{h}</th>)}
        </tr></thead>
        <tbody>
          {members.map((m) => {
            const first = m.quota.windows[0]
            return (
              <tr key={m.id} className="border-b border-line/40 last:border-0 hover:bg-ink/[.02]">
                <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><Avatar member={m} size={30} /><div><div>{m.name}</div><div className="text-[11px] text-muted">{m.codename}</div></div></div></td>
                <td className="px-4 text-muted">{m.model}</td>
                <td className="px-4"><StateDot state={m.state} withLabel /></td>
                <td className="px-4 max-w-[220px] truncate">{tasks.find((t) => t.id === m.currentTaskId)?.title ?? '—'}</td>
                <td className="px-4 w-[150px]">{quotaReadable(m) && first ? <div className="flex items-center gap-2"><Bar value={first.remainingPct} color={m.palette.primary} height={4} /><span className="tabular-nums w-9">{first.remainingPct}%</span></div> : <SourceBadge source={m.quota.source} />}</td>
                <td className="px-4 tabular-nums">{quotaReadable(m) ? countdown(first?.resetAt ?? null, now) : '—'}</td>
                <td className="px-4 tabular-nums">{m.pendingSubtasks}</td>
                <td className="px-4 tabular-nums">{m.completedToday}</td>
                <td className="px-4"><button className="btn h-7 text-[12px]" onClick={() => openChat(m.id)}>對話</button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="px-4 py-2 text-[11px] text-muted border-t border-line/50">額度數值為示範資料；莓寶 GPT Dot 待串接，不顯示額度。</div>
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
  const { members, tasks, projects, schedules, logs, ui, setUI, addTask, notify } = useStudio()
  const { openTaskEditor } = useTransient()
  const nav = useNavigate()
  const [order, setOrder] = useState<string[]>(() => { try { const o = JSON.parse(localStorage.getItem('astral:bento') ?? 'null'); return Array.isArray(o) && o.length === DEFAULT_ORDER.length ? o : DEFAULT_ORDER } catch { return DEFAULT_ORDER } })
  const dragId = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [cmd, setCmd] = useState('')
  useEffect(() => localStorage.setItem('astral:bento', JSON.stringify(order)), [order])

  useLayoutEffect(() => {
    if (ui.reducedMotion || !rootRef.current) return
    const ctx = gsap.context(() => { gsap.from('[data-bento]', { y: 18, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out', delay: .2 }) }, rootRef)
    return () => ctx.revert()
  }, [ui.viewMode]) // eslint-disable-line react-hooks/exhaustive-deps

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
              <div className="font-display text-[30px] leading-none mt-1 tabular-nums">{x.v}</div>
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
      <Block key="availability" id="availability" eyebrow="Ensemble" title="AI 團隊整體可用狀態" {...bp} action={<DemoStamp />}>
        <div className="space-y-2.5">
          {members.map((m) => {
            const q = lowestQuota(m)
            const available = m.enabled && !m.dispatchPaused && m.cliStatus === 'connected' && (q == null || q > m.quota.reservePct)
            return (
              <div key={m.id} className="flex items-center gap-2.5">
                <Avatar member={m} size={24} />
                <span className="text-[12.5px] w-14">{m.name}</span>
                <div className="flex-1"><Bar value={quotaReadable(m) ? q : null} color={m.palette.primary} height={4} /></div>
                <span className={cn('text-[11px] w-16 text-right', available ? 'text-ok' : 'text-muted')}>{m.cliStatus === 'pending' ? '待串接' : available ? '可派發' : m.dispatchPaused ? '暫停派發' : '額度保留'}</span>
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
        <Segmented value={ui.viewMode} onChange={(v) => setUI({ viewMode: v })} options={[{ id: 'immersive', label: '沉浸式角色模式' }, { id: 'compact', label: '精簡效率模式' }]} />
      </div>

      {ui.viewMode === 'immersive' ? (
        <section className="relative card overflow-hidden mb-6 pt-6 pb-5 px-4" aria-label="虛擬工作室">
          <div className="absolute inset-0 opacity-90"><StudioBackdrop /></div>
          <div className="absolute top-4 left-5 z-10">
            <div className="eyebrow">The Atelier</div>
            <div className="font-serif text-[15px]">星象事務所・三席工作站</div>
          </div>
          <div className="absolute top-4 right-5 z-10 flex items-center gap-2">
            <span className="chip bg-surface/80" title="目前為靜態角色設定圖，Live2D 模型尚未載入">靜態立繪・Live2D 預留</span>
          </div>
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-4 xl:gap-10 max-w-[1100px] mx-auto mt-10">
            {core.map((m, i) => <Station key={m.id} m={m} i={i} />)}
          </div>
          {extra.length > 0 && (
            <div className="relative z-10 mt-4 flex flex-wrap justify-center gap-2">
              {extra.map((m) => (
                <button key={m.id} onClick={() => nav(`/team/${m.id}`)} className="flex items-center gap-2 rounded-full border border-line bg-surface/90 pl-1 pr-3 h-9 text-[12.5px] hover:border-gold transition">
                  <Avatar member={m} size={28} />{m.name}・{m.codename}<span className="chip h-5 border-berry/60 text-berry">{m.cliStatus === 'pending' ? '待串接' : STATE_LABEL[m.state]}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : <div className="mb-6"><CompactTeam members={members} /></div>}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] grid-flow-dense gap-4 md:gap-5">
        {order.map((id) => blocks[id])}
      </div>
    </div>
  )
}
