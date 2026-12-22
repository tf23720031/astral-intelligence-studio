/* 智慧分配：依專長與額度建議成員。不自動購買用量、不無限重試。 */
import type { Member, TaskMode } from '../types'
import { lowestQuota } from '../components/QuotaPanel'

export interface DispatchPolicy { preferQuota: boolean; preferSkill: boolean; respectReserve: boolean; onLow: 'pause' | 'handoff' }

const SKILL_HINTS: { re: RegExp; member: string }[] = [
  { re: /研究|查證|資料|蒐集|調查|分析|圖片|影片|來源|新聞/, member: 'gemini' },
  { re: /程式|開發|實作|修正|bug|重構|測試|審查程式|架構設計|code|API|元件/i, member: 'claude' },
  { re: /規劃|統籌|拆解|里程碑|整合|文件|文案|協調|專案/, member: 'gpt' },
  { re: /提醒|行程|排程|每日摘要|追蹤進度/, member: 'lucian' },
]

export function parseInstruction(text: string): { mode: TaskMode; suggested: string[]; title: string } {
  let mode: TaskMode = 'auto'
  if (/交叉審查|互相審查|cross/i.test(text)) mode = 'cross_review'
  else if (/接力|再交給|然後由/.test(text)) mode = 'relay'
  else if (/平行|同時/.test(text)) mode = 'parallel'
  else if (/各自提出|獨立提案|比較方案/.test(text)) mode = 'independent_proposals'
  else if (/統籌|主持|帶領/.test(text)) mode = 'orchestrated'
  const named: string[] = []
  if (/gpt|codex/i.test(text)) named.push('gpt')
  if (/claude/i.test(text)) named.push('claude')
  if (/gemini|antigravity/i.test(text)) named.push('gemini')
  if (/盧西安|lucian/i.test(text)) named.push('lucian')
  const suggested = named.length ? named : Array.from(new Set(SKILL_HINTS.filter((h) => h.re.test(text)).map((h) => h.member)))
  if (named.length === 1 && mode === 'auto') mode = 'single'
  const title = text.split(/[。\n！？]/)[0].slice(0, 40) || '未命名任務'
  return { mode, suggested, title }
}

export function suggestMembers(members: Member[], text: string, policy: DispatchPolicy, count = 1) {
  const { suggested } = parseInstruction(text)
  const candidates = members.filter((m) => m.enabled && !m.dispatchPaused && m.cliStatus !== 'pending')
  const scored = candidates.map((m) => {
    const q = lowestQuota(m)
    const belowReserve = policy.respectReserve && q != null && q <= m.quota.reservePct
    let score = 0
    if (policy.preferSkill && suggested.includes(m.id)) score += 50
    if (policy.preferQuota && q != null) score += q / 2
    if (belowReserve) score -= 200
    return { m, score, q, belowReserve }
  }).sort((a, b) => b.score - a.score)
  return { picks: scored.filter((s) => !s.belowReserve).slice(0, count).map((s) => s.m.id), scored }
}
