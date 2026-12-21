import type { DataSource, LogKind, MeetingMode, MemberState, MemoryType, Permission, Priority, RepeatRule, TaskMode, TaskStatus } from '../types'

export const STATE_LABEL: Record<MemberState, string> = {
  idle: '閒置', working: '工作中', thinking: '思考中', meeting: '會議中', researching: '研究中',
  done: '剛完成', failed: '工作失敗', waiting_quota: '等待額度', offline: '未連線',
}
export const STATE_TONE: Record<MemberState, string> = {
  idle: 'bg-silver', working: 'bg-ok', thinking: 'bg-lav', meeting: 'bg-gold', researching: 'bg-gemini',
  done: 'bg-ok', failed: 'bg-danger', waiting_quota: 'bg-warn', offline: 'bg-muted/40',
}

export const SOURCE_LABEL: Record<DataSource, string> = {
  live: '即時資料', cached: '快取資料', demo: '示範資料', logged_out: '未登入', disconnected: '未連線', unreadable: '無法讀取', pending_integration: '待串接',
}
export const SOURCE_TONE: Record<DataSource, string> = {
  live: 'text-ok border-ok/50', cached: 'text-gold border-gold/50', demo: 'text-lav border-lav/70', logged_out: 'text-warn border-warn/50',
  disconnected: 'text-muted border-line', unreadable: 'text-danger border-danger/50', pending_integration: 'text-berry border-berry/60',
}

export const STATUS_COLUMNS: { id: TaskStatus; label: string; hint: string }[] = [
  { id: 'todo', label: '待處理', hint: '已建立，尚未開始' },
  { id: 'unassigned', label: '等待分配', hint: '尚未指派成員' },
  { id: 'running', label: '執行中', hint: '' },
  { id: 'blocked_dep', label: '等待依賴', hint: '前置任務未完成' },
  { id: 'ai_review', label: 'AI 審查中', hint: '' },
  { id: 'human_review', label: '等待人工審核', hint: '需要您確認' },
  { id: 'waiting_quota', label: '等待額度恢復', hint: '' },
  { id: 'done', label: '已完成', hint: '' },
  { id: 'failed', label: '執行失敗', hint: '' },
]
export const STATUS_LABEL = Object.fromEntries(STATUS_COLUMNS.map((c) => [c.id, c.label])) as Record<TaskStatus, string>

export const MODE_LABEL: Record<TaskMode, string> = {
  single: '單一 AI 執行', parallel: '多 AI 平行執行', relay: '多 AI 接力執行', independent_proposals: '多 AI 獨立提案',
  cross_review: '多 AI 交叉審查', orchestrated: '主代理統籌子代理', auto: '自動選擇合適 AI',
}
export const PRIORITY_LABEL: Record<Priority, string> = { low: '低', normal: '一般', high: '高', urgent: '緊急' }
export const PRIORITY_TONE: Record<Priority, string> = { low: 'text-muted', normal: 'text-ink/70', high: 'text-warn', urgent: 'text-danger' }

export const MEETING_MODE_LABEL: Record<MeetingMode, string> = {
  brainstorm: '腦力激盪', free: '自由討論', debate: '多方辯論', project_review: '專案審查', code_review: '程式碼審查',
  research_verify: '研究查證', vote: '方案投票與比較', moderated_summary: '主持人總結',
}

export const MEMORY_TYPE_LABEL: Record<MemoryType, string> = {
  user_pref: '使用者偏好', global_rule: '全域工作規則', project_context: '專案背景', tech_spec: '技術規範', decision: '重要決策',
  handoff: '工作交接', doc_knowledge: '文件知識', task_result: '任務成果', meeting_conclusion: '會議結論',
}

export const PERMISSION_LABEL: Record<Permission, string> = {
  read_files: '讀取檔案', write_files: '修改檔案', run_commands: '執行指令', run_tests: '執行測試', git_commit: 'Git 提交',
  network: '網路存取', read_memory: '讀取共用記憶', write_memory: '寫入共用記憶', dispatch_subagents: '派發子代理', schedule: '建立排程',
}

export const REPEAT_LABEL: Record<RepeatRule, string> = { once: '單次', daily: '每日', weekly: '每週', monthly: '每月', custom: '自訂週期' }

export const LOG_KIND_LABEL: Record<LogKind, string> = {
  reply: 'AI 回覆', tool_call: '工具呼叫', command: '指令執行', file_read: '檔案讀取', file_write: '檔案修改', test: '程式測試',
  handoff: '任務交接', quota: '額度更新', error: '錯誤', warning: '警告', await_human: '等待人工確認', system: '系統',
}
export const LOG_KIND_TONE: Record<LogKind, string> = {
  reply: 'text-[#C9C3DA]', tool_call: 'text-[#9CC3E4]', command: 'text-[#E7C08B]', file_read: 'text-[#A9B3C2]', file_write: 'text-[#D4A35E]',
  test: 'text-[#8FCDB7]', handoff: 'text-[#C7B2DE]', quota: 'text-[#BCA17C]', error: 'text-[#E58C8C]', warning: 'text-[#E3B873]', await_human: 'text-[#E392AC]', system: 'text-[#8A8796]',
}
