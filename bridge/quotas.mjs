// Provider data normalization: only expose measured values; never infer 100% from missing fields.
const number = (v) => typeof v === 'number' && Number.isFinite(v) ? v : null
const pct = (v) => {
  const n = typeof v === "string" && /^\d+(?:\.\d+)?%$/.test(v.trim()) ? Number.parseFloat(v) : v
  return number(n) !== null && n >= 0 && n <= 100 ? Math.round(n * 10) / 10 : null
}
const string = (v) => typeof v === 'string' && v.length < 160 ? v : null
export function resetISO(v) {
  if (typeof v !== 'string' && typeof v !== 'number') return null
  const d = typeof v === 'number' ? new Date(v < 1e12 ? v * 1000 : v) : new Date(v)
  return Number.isFinite(d.getTime()) ? d.toISOString() : null
}
function period(hours) {
  return hours === 24 ? 'daily' : hours === 168 ? 'weekly' : hours === 720 ? 'monthly' : hours > 0 && hours < 24 ? 'rolling_hours' : 'custom'
}
function windowOf(id, group, label, remaining, reset, hours = 0) {
  if (remaining == null) return null
  return { id, modelGroup: group, label, period: period(hours), periodHours: hours, remainingPct: remaining, resetAt: resetISO(reset) }
}
export function codexWindows(response) {
  const entries = response?.rateLimitsByLimitId && Object.keys(response.rateLimitsByLimitId).length
    ? Object.entries(response.rateLimitsByLimitId)
    : response?.rateLimits ? [[response.rateLimits.limitId || 'codex', response.rateLimits]] : []
  return entries.flatMap(([id, bucket]) => ['primary', 'secondary'].map((slot) => {
    const item = bucket?.[slot]
    const used = pct(item?.usedPercent)
    const hours = number(item?.windowDurationMins) !== null ? item.windowDurationMins / 60 : 0
    const group = string(bucket?.limitName) || id
    return windowOf('live:codex:' + id + ':' + slot, group, hours ? hours + ' 小時額度' : '額度限制', used == null ? null : pct(100 - used), item?.resetsAt, hours)
  }).filter(Boolean))
}
export function claudeWindows(rateLimits, now = Date.now()) {
  return [['five_hour', 5], ['seven_day', 168]].map(([key, hours]) => {
    const item = rateLimits?.[key]
    const used = pct(item?.used_percentage)
    const resetAt = resetISO(item?.resets_at)
    if (!resetAt || Date.parse(resetAt) <= now) return null
    return windowOf('live:claude:' + key, 'Claude 帳號', hours === 5 ? '5 小時額度' : '每週額度', used == null ? null : pct(100 - used), resetAt, hours)
  }).filter(Boolean)
}
// Antigravity's usage command has a structured envelope in newer CLI releases.
// remaining_fraction is a documented-by-output ratio (0..1) only in these quota buckets;
// never interpret arbitrary fractions, counts, token or credit fields as percentages.
export function agyWindows(response) {
  if (response?.command?.name === 'usage' && Array.isArray(response.command.data?.groups)) {
    if (response.status !== 'SUCCESS') return []
    const seen = new Set()
    return response.command.data.groups.flatMap(group => {
      if (!Array.isArray(group?.buckets)) return []
      return group.buckets.flatMap(bucket => {
        const fraction = number(bucket?.remaining_fraction)
        const reset = resetISO(bucket?.reset_time)
        const id = string(bucket?.id)
        const name = string(group?.name)
        if (fraction === null || fraction < 0 || fraction > 1 || !reset || !id || !name) return []
        const stableId = 'live:agy:' + encodeURIComponent(name) + ':' + encodeURIComponent(id)
        if (seen.has(stableId)) return []
        seen.add(stableId)
        const hours = bucket.window === 'weekly' ? 168 : bucket.window === 'daily' ? 24 : 0
        const label = hours === 168 ? '每週額度' : hours === 24 ? '每日額度' : string(bucket.name) || '額度限制'
        return [windowOf(stableId, name, label, pct(fraction * 100), reset, hours)]
      })
    })
  }
  // Legacy shapes: only explicit percent fields; unknown shapes stay unreadable.
  const windows = []
  function walk(value, ancestors = [], depth = 0) {
    if (!value || typeof value !== 'object' || depth > 8) return
    if (Array.isArray(value)) { value.forEach((item, i) => walk(item, [...ancestors, String(i)], depth + 1)); return }
    const explicit = value.remainingPercent ?? value.remainingPercentage ?? value.remaining_percent ?? value.remaining_percentage ?? value.remainingPct ?? (typeof value.remaining === "string" && value.remaining.endsWith("%") ? value.remaining : undefined)
    const used = value.usedPercent ?? value.usedPercentage ?? value.used_percent ?? value.used_percentage ?? (typeof value.used === "string" && value.used.endsWith("%") ? value.used : undefined)
    const remaining = pct(explicit) ?? (pct(used) == null ? null : pct(100 - pct(used)))
    const reset = value.resetsAt ?? value.resetAt ?? value.resetTime ?? value.resets_at ?? value.reset_at ?? value.reset_time
    const hours = number(value.windowDurationMins) !== null ? value.windowDurationMins / 60 : number(value.periodHours) ?? 0
    const group = string(value.modelGroup) || string(value.model_group) || string(value.group) || string(value.model) || string(value.name) || ancestors.filter(k => !/^\d+$/.test(k)).at(-1) || 'Antigravity'
    const label = string(value.limitName) || string(value.limit_name) || string(value.label) || (hours ? hours + ' 小時額度' : '額度限制')
    // A quota must have a reset or an explicit time window; ignore unrelated context-percent fields.
    if (remaining !== null && (resetISO(reset) || hours > 0)) {
      windows.push(windowOf('live:agy:' + ancestors.join('/'), group, label, remaining, reset, hours))
      return
    }
    Object.entries(value).forEach(([key, child]) => walk(child, [...ancestors, key], depth + 1))
  }
  walk(response)
  return windows.filter(Boolean)
}
