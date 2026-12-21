import { AlertTriangle, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useStudio } from '../store/useStudio'
import type { RepeatRule, Schedule } from '../types'
import { Avatar } from '../components/Portrait'
import { Confirm, EmptyState, Field, Modal, PageHeader, Segmented, Toggle } from '../components/ui'
import { REPEAT_LABEL } from '../lib/labels'
import { cn, fmtTime } from '../lib/utils'

type View = 'month' | 'week' | 'day' | 'timeline'
const DAY = 864e5
const WD = ['日', '一', '二', '三', '四', '五', '六']
const sod = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }

/** 展開重複規則，回傳區間內所有發生時間 */
function occurrences(s: Schedule, from: Date, to: Date): Date[] {
  const start = new Date(s.startAt)
  const out: Date[] = []
  if (s.repeat === 'once') return start >= from && start < to ? [start] : []
  const at = (d: Date) => { const x = new Date(d); x.setHours(start.getHours(), start.getMinutes(), 0, 0); return x }
  for (let d = sod(from); d < to; d = new Date(d.getTime() + DAY)) {
    if (d < sod(start)) continue
    const days = Math.round((sod(d).getTime() - sod(start).getTime()) / DAY)
    const ok = s.repeat === 'daily' ? true
      : s.repeat === 'weekly' ? (s.weekdays?.length ? s.weekdays.includes(d.getDay()) : d.getDay() === start.getDay())
        : s.repeat === 'monthly' ? d.getDate() === start.getDate()
          : days % Math.max(1, Number(s.customCron) || 1) === 0
    if (ok) out.push(at(d))
  }
  return out
}

function Editor({ open, onClose, sched }: { open: boolean; onClose: () => void; sched: Schedule | null }) {
  const { members, addSchedule, updateSchedule, notify } = useStudio()
  const toLocal = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }
  const init = (): Omit<Schedule, 'id'> => sched ?? {
    title: '', content: '', memberId: 'gpt', startAt: new Date(Date.now() + 3600e3).toISOString(), endAt: new Date(Date.now() + 5400e3).toISOString(),
    repeat: 'once', condition: '無', requireApproval: false, onQuotaLow: 'pause', maxRetries: 1, notifyOnDone: true, enabled: true, weekdays: [],
  }
  const [f, setF] = useState(init)
  useEffect(() => { if (open) setF(init()) }, [open, sched?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!f.title.trim()) return
    if (new Date(f.endAt) <= new Date(f.startAt)) { notify({ title: '時間設定有誤', body: '結束時間必須晚於開始時間。', level: 'warning' }); return }
    if (sched) updateSchedule(sched.id, f); else addSchedule(f)
    notify({ title: sched ? '排程已更新' : '排程已建立', body: `${f.title}（前端模擬，關閉應用程式後不會執行）`, level: 'success' }); onClose()
  }
  const m = members.find((x) => x.id === f.memberId)
  return (
    <Modal open={open} onClose={onClose} eyebrow="Almanac" title={sched ? '編輯排程' : '建立排程'} width={640}
      footer={<><button className="btn" onClick={onClose}>取消</button><button className="btn btn-primary" onClick={save} disabled={!f.title.trim()}>儲存</button></>}>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="排程名稱" className="sm:col-span-2"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="任務內容" className="sm:col-span-2"><textarea className="input min-h-[64px]" value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /></Field>
        <Field label="執行 AI"><select className="input" value={f.memberId} onChange={(e) => setF({ ...f, memberId: e.target.value })}>{members.map((x) => <option key={x.id} value={x.id}>{x.name}{x.cliStatus === 'pending' ? '（待串接）' : ''}</option>)}</select></Field>
        <Field label="重複規則"><select className="input" value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value as RepeatRule })}>{Object.entries(REPEAT_LABEL).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></Field>
        <Field label="開始時間"><input type="datetime-local" className="input" value={toLocal(f.startAt)} onChange={(e) => setF({ ...f, startAt: new Date(e.target.value).toISOString() })} /></Field>
        <Field label="結束時間"><input type="datetime-local" className="input" value={toLocal(f.endAt)} onChange={(e) => setF({ ...f, endAt: new Date(e.target.value).toISOString() })} /></Field>
        {f.repeat === 'weekly' && <Field label="每週執行日" className="sm:col-span-2"><div className="flex gap-1.5">{WD.map((w, i) => <button key={i} onClick={() => setF({ ...f, weekdays: f.weekdays?.includes(i) ? f.weekdays.filter((x) => x !== i) : [...(f.weekdays ?? []), i] })} className={cn('w-9 h-9 rounded-full border text-[12.5px]', f.weekdays?.includes(i) ? 'bg-ink text-bg border-ink' : 'border-line')}>{w}</button>)}</div></Field>}
        {f.repeat === 'custom' && <Field label="每幾天執行一次"><input type="number" min={1} max={365} className="input" value={f.customCron ?? '2'} onChange={(e) => setF({ ...f, customCron: e.target.value })} /></Field>}
        <Field label="執行條件"><input className="input" value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })} placeholder="例如：短期額度 > 40%" /></Field>
        <Field label="額度不足時"><select className="input" value={f.onQuotaLow} onChange={(e) => setF({ ...f, onQuotaLow: e.target.value as Schedule['onQuotaLow'] })}><option value="pause">暫停等待</option><option value="handoff">轉交其他成員</option><option value="skip">略過本次</option></select></Field>
        <Field label="失敗重試次數" hint="上限 5 次"><input type="number" min={0} max={5} className="input" value={f.maxRetries} onChange={(e) => setF({ ...f, maxRetries: Math.max(0, Math.min(5, Number(e.target.value))) })} /></Field>
        <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
          <Toggle checked={f.requireApproval} onChange={(v) => setF({ ...f, requireApproval: v })} label="需要人工審核" />
          <Toggle checked={f.notifyOnDone} onChange={(v) => setF({ ...f, notifyOnDone: v })} label="完成時通知" />
          <Toggle checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label="啟用" />
        </div>
        {m?.cliStatus === 'pending' && <div className="sm:col-span-2 text-[12px] text-berry">此成員待串接，排程會保留但不會執行。</div>}
      </div>
    </Modal>
  )
}

export default function SchedulePage() {
  const { schedules, members, updateSchedule, deleteSchedule } = useStudio()
  const [view, setView] = useState<View>('month')
  const [cursor, setCursor] = useState(() => sod(new Date()))
  const [edit, setEdit] = useState<Schedule | null | undefined>(undefined)
  const [del, setDel] = useState<Schedule | null>(null)
  const today = sod(new Date())

  const range = useMemo(() => {
    if (view === 'month') { const f = new Date(cursor.getFullYear(), cursor.getMonth(), 1); const s = new Date(f.getTime() - f.getDay() * DAY); return { from: s, to: new Date(s.getTime() + 42 * DAY) } }
    if (view === 'week') { const s = new Date(cursor.getTime() - cursor.getDay() * DAY); return { from: s, to: new Date(s.getTime() + 7 * DAY) } }
    if (view === 'day') return { from: cursor, to: new Date(cursor.getTime() + DAY) }
    return { from: cursor, to: new Date(cursor.getTime() + 14 * DAY) }
  }, [view, cursor])

  const occ = useMemo(() => schedules.flatMap((s) => occurrences(s, range.from, range.to).map((at) => ({ s, at }))).sort((a, b) => +a.at - +b.at), [schedules, range])
  const byDay = (d: Date) => occ.filter((o) => sod(o.at).getTime() === d.getTime())
  const shift = (n: number) => setCursor((c) => view === 'month' ? new Date(c.getFullYear(), c.getMonth() + n, 1) : new Date(c.getTime() + n * (view === 'week' ? 7 : view === 'day' ? 1 : 14) * DAY))
  const mem = (id: string) => members.find((m) => m.id === id)
  const Pill = ({ o }: { o: { s: Schedule; at: Date } }) => { const m = mem(o.s.memberId); return (
    <button onClick={() => setEdit(o.s)} className={cn('w-full text-left rounded-md px-1.5 py-0.5 text-[11px] truncate border-l-2 hover:bg-ink/[.05]', !o.s.enabled && 'opacity-40 line-through')} style={{ borderColor: m?.palette.primary, background: `${m?.palette.primary}1f` }}>
      {fmtTime(o.at.toISOString())} {o.s.title}
    </button>
  ) }
  const title = view === 'month' ? cursor.toLocaleDateString('zh-TW', { year: 'numeric', month: 'long' }) : view === 'day' ? cursor.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' }) : `${range.from.toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })} – ${new Date(range.to.getTime() - DAY).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })}`

  return (
    <div>
      <PageHeader eyebrow="The Almanac" title="排程中心" desc="以月曆、週曆、每日清單與時間軸檢視重複任務。"
        actions={<button className="btn btn-primary" onClick={() => setEdit(null)}><Plus size={14} />建立排程</button>} />
      <div className="flex items-start gap-2 rounded-xl border border-gold/40 bg-gold/[.07] px-4 py-2.5 mb-4 text-[12.5px]">
        <AlertTriangle size={14} className="text-gold mt-0.5 shrink-0" />
        <span>前端排程目前為模擬狀態：尚未實作背景執行服務，關閉應用程式或瀏覽器分頁後，排程<strong className="mx-0.5">不會</strong>繼續執行。未來由本機後端（Electron／Node.js／FastAPI）負責實際排程。</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button className="btn btn-icon" onClick={() => shift(-1)} aria-label="上一頁"><ChevronLeft size={15} /></button>
        <button className="btn" onClick={() => setCursor(view === 'month' ? new Date(today.getFullYear(), today.getMonth(), 1) : today)}>今天</button>
        <button className="btn btn-icon" onClick={() => shift(1)} aria-label="下一頁"><ChevronRight size={15} /></button>
        <h2 className="font-serif text-[18px] ml-2">{title}</h2>
        <div className="ml-auto"><Segmented value={view} onChange={(v) => { setView(v); if (v !== 'month') setCursor(today) }} options={[{ id: 'month', label: '月曆' }, { id: 'week', label: '週曆' }, { id: 'day', label: '每日清單' }, { id: 'timeline', label: '時間軸' }]} /></div>
      </div>

      {view === 'month' && (
        <div className="card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line/60">{WD.map((w) => <div key={w} className="px-3 py-2 text-[11.5px] text-muted">週{w}</div>)}</div>
          <div className="grid grid-cols-7">
            {Array.from({ length: 42 }).map((_, i) => {
              const d = new Date(range.from.getTime() + i * DAY)
              const list = byDay(d)
              const out = d.getMonth() !== cursor.getMonth()
              return (
                <div key={i} className={cn('min-h-[108px] border-b border-r border-line/40 p-1.5 space-y-0.5', out && 'bg-ink/[.02]', (i + 1) % 7 === 0 && 'border-r-0')}>
                  <button onClick={() => { setCursor(d); setView('day') }} className={cn('text-[12px] w-6 h-6 rounded-full grid place-items-center', d.getTime() === today.getTime() ? 'bg-ink text-bg' : out ? 'text-muted/60' : 'hover:bg-ink/[.06]')}>{d.getDate()}</button>
                  {list.slice(0, 3).map((o, j) => <Pill key={j} o={o} />)}
                  {list.length > 3 && <div className="text-[10.5px] text-muted px-1">+{list.length - 3} 項</div>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="card overflow-x-auto">
          <div className="grid grid-cols-[56px_repeat(7,minmax(110px,1fr))] min-w-[860px]">
            <div />{Array.from({ length: 7 }).map((_, i) => { const d = new Date(range.from.getTime() + i * DAY); return <div key={i} className={cn('px-2 py-2 text-[12px] border-b border-line/60', d.getTime() === today.getTime() && 'text-gold')}>週{WD[i]} {d.getDate()}</div> })}
            {Array.from({ length: 24 }).filter((_, h) => h >= 6).map((_, hi) => { const h = hi + 6; return [
              <div key={`h${h}`} className="text-[10.5px] text-muted text-right pr-2 pt-1 border-t border-line/30 h-12">{String(h).padStart(2, '0')}:00</div>,
              ...Array.from({ length: 7 }).map((__, i) => { const d = new Date(range.from.getTime() + i * DAY); return (
                <div key={`${h}-${i}`} className="border-t border-l border-line/30 h-12 p-0.5 space-y-0.5">{byDay(d).filter((o) => o.at.getHours() === h).map((o, j) => <Pill key={j} o={o} />)}</div>
              ) }),
            ] })}
          </div>
        </div>
      )}

      {view === 'day' && (
        <div className="card p-5">
          {byDay(cursor).length === 0 ? <EmptyState title="這天沒有排程" action={<button className="btn" onClick={() => setEdit(null)}><Plus size={13} />建立排程</button>} /> : byDay(cursor).map((o, i) => { const m = mem(o.s.memberId)!; return (
            <div key={i} className="flex items-center gap-4 py-3 border-b border-line/40 last:border-0">
              <div className="w-14 font-display text-[20px] tabular-nums">{fmtTime(o.at.toISOString())}</div>
              <Avatar member={m} size={34} />
              <div className="flex-1 min-w-0"><div className="text-[14px]">{o.s.title}</div><div className="text-[12px] text-muted truncate">{o.s.content}</div>
                <div className="flex flex-wrap gap-1.5 mt-1"><span className="chip">{REPEAT_LABEL[o.s.repeat]}</span><span className="chip">條件：{o.s.condition}</span>{o.s.requireApproval && <span className="chip border-gold/60 text-gold">需人工審核</span>}<span className="chip">重試 {o.s.maxRetries}</span></div></div>
              <Toggle checked={o.s.enabled} onChange={(v) => updateSchedule(o.s.id, { enabled: v })} />
              <button className="btn btn-ghost btn-icon" onClick={() => setEdit(o.s)}><Pencil size={13} /></button>
              <button className="btn btn-ghost btn-icon text-danger" onClick={() => setDel(o.s)}><Trash2 size={13} /></button>
            </div>
          ) })}
        </div>
      )}

      {view === 'timeline' && (
        <div className="card p-5 overflow-x-auto">
          <div className="min-w-[900px]">
            <div className="flex ml-[150px] border-b border-line/60 pb-1">{Array.from({ length: 14 }).map((_, i) => { const d = new Date(range.from.getTime() + i * DAY); return <div key={i} className={cn('flex-1 text-[10.5px] text-center', d.getTime() === today.getTime() ? 'text-gold' : 'text-muted')}>{d.getMonth() + 1}/{d.getDate()}</div> })}</div>
            {schedules.map((s) => { const m = mem(s.memberId); const os = occurrences(s, range.from, range.to); return (
              <div key={s.id} className="flex items-center h-11 border-b border-line/30">
                <div className="w-[150px] shrink-0 flex items-center gap-2 text-[12.5px] truncate pr-2">{m && <Avatar member={m} size={20} ring={false} />}<span className="truncate">{s.title}</span></div>
                <div className="relative flex-1 h-full">{os.map((o, i) => (
                  <button key={i} onClick={() => setEdit(s)} title={o.toLocaleString('zh-TW')} className={cn('absolute top-1/2 -translate-y-1/2 w-3 h-3 rotate-45 border', !s.enabled && 'opacity-30')}
                    style={{ left: `calc(${((o.getTime() - range.from.getTime()) / (14 * DAY)) * 100}% - 6px)`, background: m?.palette.primary, borderColor: 'rgb(var(--surface))' }} />
                ))}</div>
              </div>
            ) })}
          </div>
        </div>
      )}

      <Editor open={edit !== undefined} onClose={() => setEdit(undefined)} sched={edit ?? null} />
      <Confirm open={!!del} onClose={() => setDel(null)} title="刪除排程？" body={`「${del?.title}」及其所有重複項目將被刪除。`} danger confirmText="刪除" onConfirm={() => del && deleteSchedule(del.id)} />
    </div>
  )
}
