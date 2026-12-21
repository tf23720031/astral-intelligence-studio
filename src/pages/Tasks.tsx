import { AnimatePresence, motion } from 'framer-motion'
import { Clock, Copy, GitBranch, Link2, MoreHorizontal, Pencil, Play, Plus, RefreshCw, Repeat, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import type { Task, TaskStatus } from '../types'
import { Avatar } from '../components/Portrait'
import { Bar, Confirm, PageHeader, Segmented } from '../components/ui'
import { MODE_LABEL, PRIORITY_LABEL, PRIORITY_TONE, STATUS_COLUMNS, STATUS_LABEL } from '../lib/labels'
import { cn, relTime } from '../lib/utils'
import { taskProgress } from '../lib/progress'

export function TaskCard({ t, onDragStart, compact }: { t: Task; onDragStart?: (id: string) => void; compact?: boolean }) {
  const { members, tasks, toggleStep, moveTask, updateTask, deleteTask, addTask, notify } = useStudio()
  const { openTaskEditor, fireCelebrate } = useTransient()
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const pr = taskProgress(t)
  const deps = t.dependsOn.map((d) => tasks.find((x) => x.id === d)).filter(Boolean) as Task[]
  const canRetry = t.status === 'failed' && t.retries < t.maxRetries

  const complete = () => {
    if (t.steps.some((s) => !s.done)) { notify({ title: '尚有未完成步驟', body: '請先完成所有步驟或驗收條件。', level: 'warning' }); return }
    moveTask(t.id, 'done'); fireCelebrate()
  }

  return (
    <div draggable={!!onDragStart} onDragStart={(e) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; onDragStart?.(t.id) }}>
    <motion.div layout="position"
      className={cn('group relative rounded-xl border border-line/70 bg-raised/90 p-3 shadow-[0_1px_0_rgb(var(--line)/.6)] hover:border-gold/60 transition-colors', onDragStart && 'cursor-grab active:cursor-grabbing')}>
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10.5px] mb-1">
            <span className={cn('font-medium', PRIORITY_TONE[t.priority])}>{PRIORITY_LABEL[t.priority]}</span>
            <span className="text-muted">・{MODE_LABEL[t.mode]}</span>
          </div>
          <button className="text-left text-[13px] leading-snug hover:text-gold transition" onClick={() => setOpen((v) => !v)}>{t.title}</button>
        </div>
        <div className="relative">
          <button className="btn btn-ghost btn-icon h-6 w-6 opacity-60 group-hover:opacity-100" onClick={() => setMenu((v) => !v)} aria-label="任務選單"><MoreHorizontal size={14} /></button>
          <AnimatePresence>{menu && (<>
            <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
            <motion.div initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="absolute right-0 top-7 z-40 w-44 card p-1 shadow-lift text-[12.5px]">
              {[
                { i: Pencil, l: '編輯任務', f: () => openTaskEditor(t) },
                { i: Play, l: '開始執行', f: () => moveTask(t.id, 'running'), hide: t.status === 'running' || !t.assignees.length },
                { i: Copy, l: '複製任務', f: () => addTask({ ...t, id: undefined as unknown as string, title: `${t.title}（副本）`, status: 'todo', retries: 0, steps: t.steps.map((s) => ({ ...s, done: false, verified: false })) }) },
                { i: Trash2, l: '刪除', f: () => setConfirm(true), danger: true },
              ].filter((x) => !x.hide).map((x) => (
                <button key={x.l} onClick={() => { setMenu(false); x.f() }} className={cn('w-full flex items-center gap-2 rounded-md px-2.5 h-8 hover:bg-ink/[.05]', x.danger && 'text-danger')}><x.i size={13} />{x.l}</button>
              ))}
            </motion.div></>)}
          </AnimatePresence>
        </div>
      </div>
      {!compact && (
        <>
          <div className="mt-2.5">
            <div className="flex justify-between text-[10.5px] text-muted mb-1"><span>{pr.done}/{pr.total} 步驟</span>{pr.verified > 0 && <span>{pr.verified} 已驗收</span>}</div>
            <Bar value={pr.pct} height={3} />
          </div>
          <div className="flex items-center justify-between mt-2.5">
            <div className="flex -space-x-1.5">{t.assignees.map((id) => { const m = members.find((x) => x.id === id); return m ? <Avatar key={id} member={m} size={20} /> : null })}{!t.assignees.length && <span className="text-[11px] text-muted">未指派</span>}</div>
            <div className="flex items-center gap-2 text-[10.5px] text-muted">
              {deps.length > 0 && <span className="flex items-center gap-0.5" title={deps.map((d) => d.title).join('、')}><Link2 size={11} />{deps.length}</span>}
              {t.handoffs > 0 && <span className="flex items-center gap-0.5" title="交接次數"><GitBranch size={11} />{t.handoffs}</span>}
              <span className="flex items-center gap-0.5" title="重試次數"><Repeat size={11} />{t.retries}/{t.maxRetries}</span>
              <span className="flex items-center gap-0.5"><Clock size={11} />{t.maxMinutes}m</span>
            </div>
          </div>
        </>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="pt-3 mt-3 border-t border-line/60 space-y-2.5 text-[12px]">
              {t.instruction && <p className="text-muted leading-relaxed">{t.instruction}</p>}
              {t.steps.length > 0 && <div><div className="label mb-1">步驟</div>{t.steps.map((s) => (
                <label key={s.id} className="flex items-center gap-2 py-0.5 cursor-pointer"><input type="checkbox" checked={s.done} onChange={() => toggleStep(t.id, s.id)} className="accent-[rgb(var(--gold))]" /><span className={s.done ? 'line-through text-muted' : ''}>{s.title}</span>
                  {s.done && <button className={cn('chip h-4 text-[10px] ml-auto', s.verified && 'border-ok/60 text-ok')} onClick={(e) => { e.preventDefault(); updateTask(t.id, { steps: t.steps.map((x) => (x.id === s.id ? { ...x, verified: !x.verified } : x)) }) }}>{s.verified ? '已驗收' : '驗收'}</button>}
                </label>
              ))}</div>}
              {t.acceptance.length > 0 && <div><div className="label mb-1">驗收條件</div><ul className="list-disc pl-4 text-muted">{t.acceptance.map((a) => <li key={a}>{a}</li>)}</ul></div>}
              {deps.length > 0 && <div><div className="label mb-1">前置依賴</div>{deps.map((d) => <div key={d.id} className="flex justify-between"><span>{d.title}</span><span className="text-muted">{STATUS_LABEL[d.status]}</span></div>)}</div>}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {t.status === 'human_review' && <><button className="btn btn-primary h-7 text-[12px]" onClick={complete}>核准完成</button><button className="btn h-7 text-[12px]" onClick={() => moveTask(t.id, 'running')}>退回修改</button></>}
                {t.status === 'running' && <button className="btn h-7 text-[12px]" onClick={() => moveTask(t.id, 'ai_review')}>送交 AI 審查</button>}
                {t.status === 'ai_review' && <button className="btn h-7 text-[12px]" onClick={() => moveTask(t.id, 'human_review')}>送交人工審核</button>}
                {t.status === 'failed' && <button className="btn h-7 text-[12px]" disabled={!canRetry} onClick={() => { updateTask(t.id, { retries: t.retries + 1 }); moveTask(t.id, 'running') }}><RefreshCw size={12} />{canRetry ? `重試（${t.retries + 1}/${t.maxRetries}）` : '已達重試上限'}</button>}
              </div>
              <div className="text-[10.5px] text-muted">更新於 {relTime(t.updatedAt)}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Confirm open={confirm} onClose={() => setConfirm(false)} title="刪除任務？" body={`「${t.title}」將被刪除，依賴它的任務會移除此依賴。`} danger confirmText="刪除" onConfirm={() => deleteTask(t.id)} />
    </motion.div>
    </div>
  )
}

export function Kanban({ tasks, compact }: { tasks: Task[]; compact?: boolean }) {
  const { moveTask } = useStudio()
  const fireCelebrate = useTransient((s) => s.fireCelebrate)
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<TaskStatus | null>(null)
  const drop = (s: TaskStatus) => {
    if (drag) { moveTask(drag, s); if (s === 'done') fireCelebrate() }
    setDrag(null); setOver(null)
  }
  return (
    <div className="flex gap-3 overflow-x-auto scroll-thin pb-3 -mx-1 px-1 snap-x">
      {STATUS_COLUMNS.map((c) => {
        const list = tasks.filter((t) => t.status === c.id)
        return (
          <div key={c.id} onDragOver={(e) => { e.preventDefault(); setOver(c.id) }} onDragLeave={() => setOver(null)} onDrop={() => drop(c.id)}
            className={cn('snap-start shrink-0 w-[272px] rounded-2xl border bg-surface/60 p-2.5 transition min-h-[300px] flex flex-col', over === c.id ? 'border-gold bg-gold/[.06]' : 'border-line/60')}>
            <div className="flex items-center justify-between px-1.5 pt-1 pb-2.5">
              <div className="flex items-center gap-2">
                <span className={cn('w-1.5 h-1.5 rounded-full', { done: 'bg-ok', failed: 'bg-danger', running: 'bg-gold anim-pulse', human_review: 'bg-berry', waiting_quota: 'bg-warn' }[c.id as string] ?? 'bg-silver')} />
                <span className="text-[13px] font-medium">{c.label}</span>
              </div>
              <span className="text-[11px] text-muted tabular-nums">{list.length}</span>
            </div>
            <div className="space-y-2 flex-1">
              {list.map((t) => <TaskCard key={t.id} t={t} onDragStart={setDrag} compact={compact} />)}
              {list.length === 0 && <div className="text-center text-[11.5px] text-muted/70 border border-dashed border-line/70 rounded-xl py-6">{c.hint || '拖曳任務至此'}</div>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Tasks() {
  const { tasks, members, projects } = useStudio()
  const { openTaskEditor } = useTransient()
  const [q, setQ] = useState('')
  const [who, setWho] = useState('all')
  const [proj, setProj] = useState('all')
  const [view, setView] = useState<'board' | 'list'>('board')
  const filtered = useMemo(() => tasks.filter((t) =>
    (who === 'all' || t.assignees.includes(who)) && (proj === 'all' || t.projectId === proj) &&
    (!q || `${t.title} ${t.instruction} ${t.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase()))), [tasks, who, proj, q])

  return (
    <div>
      <PageHeader eyebrow="Commissions" title="任務管理" desc="拖曳卡片以變更狀態。進度依已完成步驟與驗收結果計算；前置依賴未完成的任務無法直接進入執行中。"
        actions={<><Segmented value={view} onChange={setView} options={[{ id: 'board', label: '看板' }, { id: 'list', label: '清單' }]} /><button className="btn btn-primary" onClick={() => openTaskEditor()}><Plus size={14} />建立任務</button></>} />
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative w-[260px]"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-8" placeholder="搜尋任務…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input w-auto" value={who} onChange={(e) => setWho(e.target.value)}><option value="all">全部成員</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <select className="input w-auto" value={proj} onChange={(e) => setProj(e.target.value)}><option value="all">全部專案</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <span className="text-[12px] text-muted self-center ml-auto">{filtered.length} 項任務</span>
      </div>
      {view === 'board' ? <Kanban tasks={filtered} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-[12.5px] min-w-[860px]">
            <thead><tr className="text-left text-muted border-b border-line/70">{['任務', '狀態', '模式', '成員', '優先級', '進度依據', '重試', '更新'].map((h) => <th key={h} className="font-normal px-4 py-2.5">{h}</th>)}</tr></thead>
            <tbody>{filtered.map((t) => (
              <tr key={t.id} className="border-b border-line/40 last:border-0 hover:bg-ink/[.02] cursor-pointer" onClick={() => openTaskEditor(t)}>
                <td className="px-4 py-2.5">{t.title}</td><td className="px-4"><span className="chip">{STATUS_LABEL[t.status]}</span></td><td className="px-4 text-muted">{MODE_LABEL[t.mode]}</td>
                <td className="px-4"><div className="flex -space-x-1">{t.assignees.map((id) => { const m = members.find((x) => x.id === id); return m ? <Avatar key={id} member={m} size={20} /> : null })}</div></td>
                <td className={cn('px-4', PRIORITY_TONE[t.priority])}>{PRIORITY_LABEL[t.priority]}</td><td className="px-4 text-muted">{taskProgress(t).basis}</td><td className="px-4 tabular-nums">{t.retries}/{t.maxRetries}</td><td className="px-4 text-muted">{relTime(t.updatedAt)}</td>
              </tr>
            ))}</tbody>
          </table>
          {filtered.length === 0 && <div className="text-center text-muted py-10 text-[13px]">沒有符合條件的任務</div>}
        </div>
      )}
    </div>
  )
}
