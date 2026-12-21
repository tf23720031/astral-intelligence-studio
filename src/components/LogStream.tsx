import { Copy, Download, Pause, Play, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStudio } from '../store/useStudio'
import type { LogKind } from '../types'
import { LOG_KIND_LABEL, LOG_KIND_TONE } from '../lib/labels'
import { cn, download, fmtTime, redact } from '../lib/utils'
import { Confirm } from './ui'

const KINDS = Object.keys(LOG_KIND_LABEL) as LogKind[]

export function LogStream({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { logs, members, ui, setUI, clearLogs, notify } = useStudio()
  const [q, setQ] = useState('')
  const [kinds, setKinds] = useState<LogKind[]>([])
  const [who, setWho] = useState<string>('all')
  const [confirmClear, setConfirmClear] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => logs.filter((l) =>
    (!kinds.length || kinds.includes(l.kind)) && (who === 'all' || l.memberId === who) &&
    (!q || `${l.message} ${l.detail ?? ''}`.toLowerCase().includes(q.toLowerCase()))), [logs, kinds, who, q])
  const shown = compact ? filtered.slice(-80) : filtered

  useEffect(() => { if (ui.autoScroll && ref.current) ref.current.scrollTop = ref.current.scrollHeight }, [shown.length, ui.autoScroll])

  const nameOf = (id: string) => id === 'system' ? 'SYSTEM' : id === 'owner' ? 'OWNER' : members.find((m) => m.id === id)?.name.toUpperCase() ?? id
  const colorOf = (id: string) => members.find((m) => m.id === id)?.palette.primary ?? '#8A8796'
  const asText = () => filtered.map((l) => `[${l.at}] [${LOG_KIND_LABEL[l.kind]}] ${nameOf(l.memberId)}${l.simulated ? ' (模擬)' : ''}: ${redact(l.message)}${l.detail ? `\n    ${redact(l.detail)}` : ''}`).join('\n')

  return (
    <div className={cn('flex flex-col min-h-0', className)}>
      <div className={cn('flex flex-wrap items-center gap-1.5', compact ? 'mb-2' : 'mb-3')}>
        <div className="relative flex-1 min-w-[120px]">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input h-8 pl-7 text-[12px]" placeholder="搜尋紀錄…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {!compact && (
          <select className="input h-8 w-auto text-[12px]" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all">全部來源</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            <option value="system">系統</option><option value="owner">所有者</option>
          </select>
        )}
        <button className="btn btn-icon h-8" title={ui.autoScroll ? '暫停自動捲動' : '恢復自動捲動'} onClick={() => setUI({ autoScroll: !ui.autoScroll })}>{ui.autoScroll ? <Pause size={13} /> : <Play size={13} />}</button>
        <button className="btn btn-icon h-8" title="複製紀錄" onClick={() => { navigator.clipboard?.writeText(asText()); notify({ title: '已複製紀錄', body: `${filtered.length} 筆（已遮蔽敏感憑證）`, level: 'info' }) }}><Copy size={13} /></button>
        <button className="btn btn-icon h-8" title="匯出紀錄" onClick={() => download(`astral-log-${Date.now()}.log`, asText())}><Download size={13} /></button>
        {!compact && <button className="btn btn-icon h-8 btn-danger" title="清除紀錄" onClick={() => setConfirmClear(true)}><Trash2 size={13} /></button>}
      </div>
      <div className="flex flex-wrap gap-1 mb-2">
        {(compact ? (['reply', 'tool_call', 'command', 'error', 'await_human'] as LogKind[]) : KINDS).map((k) => (
          <button key={k} onClick={() => setKinds((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))}
            className={cn('chip h-5 text-[10.5px] transition', kinds.includes(k) ? 'border-gold bg-gold/15 text-ink' : 'hover:border-gold')}>{LOG_KIND_LABEL[k]}</button>
        ))}
      </div>
      <div ref={ref} className="flex-1 min-h-0 overflow-y-auto scroll-thin rounded-xl bg-[#191920] text-[#D8D4CB] font-mono text-[11.5px] leading-[1.55] p-3 border border-black/30"
        onWheel={() => { if (ui.autoScroll && ref.current && ref.current.scrollTop + ref.current.clientHeight < ref.current.scrollHeight - 40) setUI({ autoScroll: false }) }}>
        {shown.length === 0 && <div className="text-[#8A8796] italic">— 沒有符合條件的紀錄 —</div>}
        {shown.map((l) => (
          <div key={l.id} className="group py-[1px]">
            <span className="text-[#6E6B7A]">{fmtTime(l.at)}</span>{' '}
            <span style={{ color: colorOf(l.memberId) }}>{nameOf(l.memberId).padEnd(compact ? 0 : 7)}</span>{' '}
            <span className={LOG_KIND_TONE[l.kind]}>[{LOG_KIND_LABEL[l.kind]}]</span>{' '}
            <span className="whitespace-pre-wrap break-words">{l.message}</span>
            {l.simulated && <span className="text-[#6E6B7A]"> ·模擬</span>}
            {l.detail && <div className="pl-12 text-[#9A97A6] whitespace-pre-wrap">↳ {l.detail}</div>}
          </div>
        ))}
      </div>
      {!ui.autoScroll && <div className="text-[11px] text-muted mt-1">自動捲動已暫停</div>}
      <Confirm open={confirmClear} onClose={() => setConfirmClear(false)} title="清除所有執行紀錄？" body="此操作會清除本機保存的全部紀錄，無法復原。" danger confirmText="清除" onConfirm={clearLogs} />
    </div>
  )
}
