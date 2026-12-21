/* 前端模擬器：在示範模式下產生執行紀錄與狀態變化，所有事件皆標記 simulated: true */
import { useEffect } from 'react'
import { useStudio } from '../store/useStudio'
import type { LogKind } from '../types'

const LINES: Record<string, { kind: LogKind; msg: string; detail?: string }[]> = {
  gpt: [
    { kind: 'reply', msg: '已更新里程碑依賴圖，等待 Claude 回報效能基準。' },
    { kind: 'tool_call', msg: 'planner.split(milestone="M2", maxSubtasks=5)' },
    { kind: 'file_read', msg: '讀取 docs/PRD-v3.md#驗收條件' },
    { kind: 'handoff', msg: '將「首頁文案」子任務排入佇列，待依賴完成後交接' },
    { kind: 'command', msg: '$ git log --oneline -5', detail: 'a3f9c21 feat(starfield): add parallax layers' },
  ],
  claude: [
    { kind: 'command', msg: '$ npm run bench -- starfield', detail: 'avg 52.7fps · p95 47.9fps' },
    { kind: 'file_write', msg: '修改 src/Starfield.tsx（+18 −6）' },
    { kind: 'test', msg: '$ npm test -- starfield', detail: '✓ 12 passed · 0 failed' },
    { kind: 'reply', msg: '離屏快取已生效，正在驗證 reduced-motion 分支。' },
    { kind: 'file_read', msg: '讀取 src/hooks/useReducedMotion.ts' },
  ],
  gemini: [
    { kind: 'tool_call', msg: 'web.fetch(官方定價頁)', detail: '來源已記錄，查證狀態：已查證' },
    { kind: 'reply', msg: '第 6 項產品資料完成，定價模式為訂閱制（已查證）。' },
    { kind: 'file_write', msg: '更新 research/sources.md（+3 列）' },
    { kind: 'warning', msg: 'Pro 模型群組每日額度低於 40%（示範資料），改用 Flash 進行初步整理' },
  ],
}

export function useSimulator() {
  useEffect(() => {
    const tick = () => {
      const s = useStudio.getState()
      if (s.ui.paused || s.ui.emergency || s.ui.liveMonitor) return
      const active = s.members.filter((m) => m.enabled && !m.dispatchPaused && ['working', 'thinking', 'researching'].includes(m.state))
      if (!active.length) return
      const m = active[Math.floor(Math.random() * active.length)]
      const pool = LINES[m.id] ?? [{ kind: 'reply' as LogKind, msg: `${m.name} 正在處理任務` }]
      const line = pool[Math.floor(Math.random() * pool.length)]
      s.log({ kind: line.kind, memberId: m.id, taskId: m.currentTaskId ?? undefined, message: line.msg, detail: line.detail })

      // 偶爾切換思考／工作狀態，讓角色狀態有變化
      if (Math.random() < 0.25) {
        const next = m.id === 'gemini' ? (m.state === 'researching' ? 'thinking' : 'researching') : m.state === 'working' ? 'thinking' : 'working'
        s.updateMember(m.id, { state: next })
      }
    }
    const t = setInterval(tick, 6500)
    return () => clearInterval(t)
  }, [])
}
