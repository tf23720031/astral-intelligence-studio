import { clsx, type ClassValue } from 'clsx'
import { useEffect, useState } from 'react'

export const cn = (...c: ClassValue[]) => clsx(c)

/** 敏感憑證遮蔽：執行紀錄中不得顯示任何金鑰、權杖或密碼 */
const SECRET_PATTERNS: RegExp[] = [
  /\b(sk|pk|rk)-[A-Za-z0-9_-]{8,}/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b(api[_-]?key|token|secret|password|passwd|cookie|session[_-]?id)\s*[:=]\s*["']?[^\s"']+/gi,
  /\bgh[pousr]_[A-Za-z0-9]{16,}/g,
  /\bAIza[0-9A-Za-z_-]{20,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g,
]
export function redact(text: string): string {
  let t = text
  for (const re of SECRET_PATTERNS) t = t.replace(re, (m) => {
    const k = m.match(/^(api[_-]?key|token|secret|password|passwd|cookie|session[_-]?id)/i)
    return k ? `${k[0]}=［已遮蔽］` : '［已遮蔽的憑證］'
  })
  return t
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), intervalMs); return () => clearInterval(t) }, [intervalMs])
  return now
}

export function countdown(targetIso: string | null, now = Date.now()): string {
  if (!targetIso) return '—'
  let s = Math.max(0, Math.floor((new Date(targetIso).getTime() - now) / 1000))
  const d = Math.floor(s / 86400); s -= d * 86400
  const h = Math.floor(s / 3600); s -= h * 3600
  const m = Math.floor(s / 60); s -= m * 60
  if (d > 0) return `${d} 天 ${h} 小時`
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function relTime(isoStr: string | null, now = Date.now()): string {
  if (!isoStr) return '從未'
  const diff = (now - new Date(isoStr).getTime()) / 1000
  const fut = diff < 0; const a = Math.abs(diff)
  const v = a < 60 ? '剛剛' : a < 3600 ? `${Math.floor(a / 60)} 分鐘` : a < 86400 ? `${Math.floor(a / 3600)} 小時` : `${Math.floor(a / 86400)} 天`
  if (v === '剛剛') return v
  return fut ? `${v}後` : `${v}前`
}

export const fmtTime = (isoStr: string) => new Date(isoStr).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false })
export const fmtDate = (isoStr: string) => new Date(isoStr).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })
export const fmtDateTime = (isoStr: string) => new Date(isoStr).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
export const fmtFull = (isoStr: string) => new Date(isoStr).toLocaleString('zh-TW', { hour12: false })

export function download(filename: string, content: string, type = 'text/plain') {
  const blob = new Blob([content], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
