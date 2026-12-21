import { AlertTriangle, Info, RefreshCw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStudio } from '../store/useStudio'
import type { Member, QuotaWindow } from '../types'
import { cn, countdown, fmtTime, relTime, useNow } from '../lib/utils'
import { Bar, SourceBadge, Toggle } from './ui'

const PERIOD_LABEL: Record<QuotaWindow['period'], string> = { rolling_hours: '滾動週期', daily: '每日', weekly: '每週', monthly: '每月', custom: '自訂' }

/** 額度數值只在來源為 live／cached／demo 時顯示；其他狀態一律不顯示數字 */
export const quotaReadable = (m: Member) => ['live', 'cached', 'demo'].includes(m.quota.source)
export const lowestQuota = (m: Member) => {
  if (!quotaReadable(m)) return null
  const v = m.quota.windows.map((w) => w.remainingPct).filter((x): x is number => x != null)
  return v.length ? Math.min(...v) : null
}

export function QuotaCompact({ member }: { member: Member }) {
  const now = useNow(1000)
  const readable = quotaReadable(member)
  const low = lowestQuota(member)
  if (!readable || !member.quota.windows.length) {
    return <div className="flex items-center justify-between text-[11.5px] text-muted"><span>額度</span><SourceBadge source={member.quota.source} /></div>
  }
  return (
    <div className="space-y-2">
      {member.quota.windows.slice(0, 2).map((w) => (
        <div key={w.id} className="space-y-1">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-muted truncate">{w.label}</span>
            <span className="tabular-nums shrink-0">{w.remainingPct ?? '—'}%<span className="text-muted"> 剩餘</span></span>
          </div>
          <Bar value={w.remainingPct} color={member.palette.primary} warn={low != null && low < member.quota.warnBelowPct} height={4} />
          <div className="flex items-center justify-between text-[10.5px] text-muted">
            <span>重置 {countdown(w.resetAt, now)}</span>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between"><SourceBadge source={member.quota.source} />{member.quota.windows.length > 2 && <span className="text-[10px] text-muted">另有 {member.quota.windows.length - 2} 組・查看成員詳情</span>}</div>
    </div>
  )
}

export function QuotaPanel({ member, showHistory = true }: { member: Member; showHistory?: boolean }) {
  const now = useNow(1000)
  const refreshQuota = useStudio((s) => s.refreshQuota)
  const updateMember = useStudio((s) => s.updateMember)
  const history = useStudio((s) => s.quotaHistory)
  const [busy, setBusy] = useState(false)
  const q = member.quota
  const readable = quotaReadable(member)
  const low = lowestQuota(member)

  const refresh = async () => { setBusy(true); await refreshQuota(member.id); setBusy(false) }
  const setQ = (p: Partial<typeof q>) => updateMember(member.id, { quota: { ...q, ...p } })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
        <Row k="訂閱方案" v={q.plan} />
        <Row k="模型" v={member.model} />
        <Row k="帳號登入" v={{ logged_in: '已登入', logged_out: '未登入', unknown: '未知', pending: '待串接' }[member.loginStatus]} />
        <Row k="CLI 連線" v={{ connected: '已連線', disconnected: '未連線', pending: '待串接', error: '錯誤' }[member.cliStatus] + (q.source === 'demo' && member.cliStatus === 'connected' ? '（示範）' : '')} />
        <Row k="資料來源" v={<SourceBadge source={q.source} />} />
        <Row k="最近同步" v={q.lastSyncAt ? `${relTime(q.lastSyncAt, now)}・${fmtTime(q.lastSyncAt)}` : '從未'} />
      </div>

      {q.sharedPoolNote && (
        <div className="flex gap-2 rounded-lg border border-line/70 bg-raised/60 px-3 py-2 text-[12px] text-muted">
          <Info size={14} className="shrink-0 mt-0.5 text-gold" />{q.sharedPoolNote}
        </div>
      )}

      {readable && low != null && low < q.warnBelowPct && (
        <div className="flex gap-2 rounded-lg border border-danger/40 bg-danger/5 px-3 py-2 text-[12px] text-danger">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />額度不足警告：最低剩餘 {low}%，低於門檻 {q.warnBelowPct}%。{q.source === 'demo' && '（示範資料）'}
        </div>
      )}

      {!readable && (
        <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[12.5px] text-muted">
          {q.source === 'pending_integration' ? '官方 CLI 串接方式尚未確認，無法取得額度資料。' :
            q.source === 'logged_out' ? '帳號未登入，請透過官方 CLI 登入。' :
              q.source === 'unreadable' ? 'CLI 已連線，但無法讀取額度。不顯示估算值。' : '未連線，無額度資料。'}
        </div>
      )}

      {readable && (
        <div className="space-y-3">
          {q.windows.map((w) => {
            const warn = w.remainingPct != null && w.remainingPct < q.warnBelowPct
            const hist = history[w.id] ?? []
            return (
              <div key={w.id} className="rounded-xl border border-line/60 bg-raised/50 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] truncate">{w.label}</div>
                    <div className="text-[11px] text-muted">{w.modelGroup}・{PERIOD_LABEL[w.period]}{w.period === 'rolling_hours' ? ` ${w.periodHours} 小時` : ''}</div>
                  </div>
                  <div className="text-right">
                    <div className={cn('font-display text-[22px] leading-none tabular-nums', warn && 'text-danger')}>{w.remainingPct ?? '—'}<span className="text-[12px]">%</span></div>
                    <div className="text-[10.5px] text-muted">剩餘・已用 {w.remainingPct != null ? 100 - w.remainingPct : '—'}%</div>
                  </div>
                </div>
                <div className="relative mt-2">
                  <Bar value={w.remainingPct} color={member.palette.primary} warn={warn} />
                  {q.reservePct > 0 && <div className="absolute top-[-2px] bottom-[-2px] w-px bg-ink/50" style={{ left: `${q.reservePct}%` }} title={`保留 ${q.reservePct}%`} />}
                </div>
                <div className="flex justify-between text-[11px] text-muted mt-1.5">
                  <span>重置倒數 <span className="tabular-nums text-ink/80">{countdown(w.resetAt, now)}</span></span>
                  <span>{w.resetAt ? new Date(w.resetAt).toLocaleString('zh-TW', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) : '—'}</span>
                </div>
                {showHistory && hist.length > 1 && (
                  <div className="h-14 mt-2 -mx-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={hist.map((h) => ({ t: fmtTime(h.at), v: h.pct }))} margin={{ top: 2, right: 2, left: 2, bottom: 0 }}>
                        <defs><linearGradient id={`g-${w.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={member.palette.primary} stopOpacity={.35} /><stop offset="1" stopColor={member.palette.primary} stopOpacity={0} /></linearGradient></defs>
                        <XAxis dataKey="t" hide /><YAxis domain={[0, 100]} hide />
                        <Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 8, fontSize: 11 }} formatter={(v) => [`${v}%`, '剩餘']} />
                        <Area type="monotone" dataKey="v" stroke={member.palette.primary} strokeWidth={1.4} fill={`url(#g-${w.id})`} isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-4">
          <Toggle checked={q.autoRefresh} onChange={(v) => setQ({ autoRefresh: v })} label="自動更新" disabled={q.source === 'pending_integration' || member.isLocal} />
          <label className="flex items-center gap-1.5 text-[12px] text-muted">保留
            <input type="number" min={0} max={80} value={q.reservePct} onChange={(e) => setQ({ reservePct: Number(e.target.value) })} className="input h-7 w-14 px-2" />%
          </label>
          <label className="flex items-center gap-1.5 text-[12px] text-muted">警告
            <input type="number" min={0} max={90} value={q.warnBelowPct} onChange={(e) => setQ({ warnBelowPct: Number(e.target.value) })} className="input h-7 w-14 px-2" />%
          </label>
        </div>
        <button className="btn" onClick={refresh} disabled={busy}><RefreshCw size={13} className={busy ? 'animate-spin' : ''} />手動更新</button>
      </div>
    </div>
  )
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 border-b border-dashed border-line/60 py-1"><span className="text-muted">{k}</span><span className="text-right truncate">{v}</span></div>
}
