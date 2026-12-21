import type { Project, Task } from '../types'

/** 任務進度只依「已完成步驟」計算；沒有步驟時只有 0 或完成兩種狀態，不虛構百分比 */
export function taskProgress(t: Task) {
  if (!t.steps.length) return { done: t.status === 'done' ? 1 : 0, total: 1, verified: t.status === 'done' ? 1 : 0, pct: t.status === 'done' ? 100 : 0, basis: '無步驟，依完成狀態' }
  const done = t.steps.filter((s) => s.done).length
  const verified = t.steps.filter((s) => s.verified).length
  return { done, total: t.steps.length, verified, pct: Math.round((done / t.steps.length) * 100), basis: `${done}/${t.steps.length} 步驟完成・${verified} 項已驗收` }
}

export function projectProgress(p: Project, tasks: Task[]) {
  const ts = tasks.filter((t) => t.projectId === p.id)
  const total = ts.reduce((a, t) => a + Math.max(1, t.steps.length), 0)
  const done = ts.reduce((a, t) => a + taskProgress(t).done, 0)
  const accepted = p.deliverables.filter((d) => d.status === 'accepted').length
  return { tasks: ts.length, doneTasks: ts.filter((t) => t.status === 'done').length, done, total, pct: total ? Math.round((done / total) * 100) : 0, accepted, deliverables: p.deliverables.length }
}
