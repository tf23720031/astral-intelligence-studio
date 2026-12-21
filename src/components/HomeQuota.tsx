import { Clock3, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Member, QuotaWindow } from '../types'
import { Avatar } from './Portrait'
import { Bar, SourceBadge } from './ui'
import { countdown, fmtDateTime, fmtTime, useNow, cn } from '../lib/utils'
import { quotaReadable } from './QuotaPanel'

type WindowKind = 'short' | 'weekly'
const matches = (w: QuotaWindow, kind: WindowKind) => kind === 'short'
  ? w.periodHours === 5 || (w.period === 'rolling_hours' && /5\s*小時|five.hour/i.test(w.label))
  : w.period === 'weekly' || w.periodHours === 168

/** Always show the requested periods, even if a provider only reports one.
 * Multiple model pools are separate measurements; never add or average them. */
function PeriodRow({ member, kind, now }: { member: Member; kind: WindowKind; now: number }) {
  const title = kind === 'short' ? '5 小時額度' : '每週額度'
  const windows = quotaReadable(member) ? member.quota.windows.filter(w => matches(w, kind)) : []
  if (!windows.length) {
    return <div className="space-y-1.5" data-quota-period={kind}>
      <div className="flex justify-between items-center gap-2"><span className="text-[12px] font-medium">{title}</span><span className="text-[11px] text-muted">{quotaReadable(member) ? '未提供' : '尚無資料'}</span></div>
      <Bar value={null} height={7} />
      <div className="text-[11px] text-muted">{quotaReadable(member) ? '此平台未回傳這個週期' : '等待額度同步'}</div>
    </div>
  }
  return <div className="space-y-2" data-quota-period={kind}>{windows.map(w => {
    const timestamp = w.resetAt ? Date.parse(w.resetAt) : NaN
    const expired = member.quota.source !== 'demo' && Number.isFinite(timestamp) && timestamp <= now
    const value = !expired && typeof w.remainingPct === 'number' && Number.isFinite(w.remainingPct) && w.remainingPct >= 0 && w.remainingPct <= 100 ? w.remainingPct : null
    const warn = value !== null && value < member.quota.warnBelowPct
    return <div key={w.id} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0"><div className="text-[12px] font-medium">{title}</div>{windows.length > 1 && <div className="text-[10px] text-muted truncate" title={w.modelGroup}>{w.modelGroup}</div>}</div>
        <span className={cn('whitespace-nowrap shrink-0 text-[11px] text-muted', warn && 'text-danger')}>{value !== null ? <><span className="font-display text-[21px] font-semibold leading-none tabular-nums" style={{ color: warn ? 'rgb(var(--danger))' : 'rgb(var(--ink))' }}>{value}%</span> 剩餘</> : expired ? '待重新同步' : '未取得'}</span>
      </div>
      <div role="progressbar" aria-label={member.name + ' ' + title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? undefined} aria-valuetext={value === null ? '無有效資料' : '剩餘 ' + value + '%'}><Bar value={value} color={member.palette.primary} warn={warn} height={7} /></div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10.5px] text-muted">
        <span className="inline-flex items-center gap-1 tabular-nums"><Clock3 size={10} />重置 {Number.isFinite(timestamp) && w.resetAt ? fmtDateTime(w.resetAt) : '未提供'}</span>
        {Number.isFinite(timestamp) && timestamp > now && <span className="tabular-nums text-ink/75">剩 {countdown(w.resetAt, now)}</span>}
        {expired && <span>已到重置時間</span>}
      </div>
    </div>
  })}</div>
}

export function HomeQuota({ member, compact = false }: { member: Member; compact?: boolean }) {
  const now = useNow(1000)
  return <div className={cn('min-w-0 space-y-3', compact ? '' : 'card px-4 py-3.5 border-t-2')} style={compact ? undefined : {borderTopColor: member.palette.primary}}>
    {!compact && <div className="flex items-center gap-2.5">
      <Avatar member={member} size={34} />
      <div className="flex-1 min-w-0"><Link className="font-serif text-[15px] hover:text-gold" to={'/team/' + member.id}>{member.name}</Link><div className="text-[11px] text-muted truncate">{member.quota.plan || member.codename}</div></div>
      <SourceBadge source={member.quota.source} />
    </div>}
    <PeriodRow member={member} kind="short" now={now} />
    <PeriodRow member={member} kind="weekly" now={now} />
    <div className="flex items-center justify-between flex-wrap gap-1 text-[10.5px] text-muted">
      {compact && <SourceBadge source={member.quota.source} />}
      <span>{member.quota.lastSyncAt ? '更新 ' + fmtTime(member.quota.lastSyncAt) : '尚未同步'}</span>
      <Link to={'/team/' + member.id} className="hover:text-gold">詳細額度 ↗</Link>
    </div>
  </div>
}

export function QuotaRefresh({ busy, refresh, disabled }: { busy: boolean; refresh: () => void; disabled?: boolean }) {
  return <button className="btn text-[12px]" onClick={refresh} disabled={busy || disabled}><RefreshCw size={14} className={busy ? 'animate-spin' : ''} />{busy ? '同步中…' : '更新額度'}</button>
}
