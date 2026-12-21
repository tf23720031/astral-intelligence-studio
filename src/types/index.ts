/* ───────────────────────────────────────────────
 * AI 星穹事務所 — 核心型別定義
 * 所有資料目前皆為前端模擬資料（DEMO），見 src/data/mock.ts
 * ─────────────────────────────────────────────── */

export type MemberId = string
export type ThemeMode = 'light' | 'dark'
export type ViewMode = 'immersive' | 'compact'

/** 角色狀態：對應未來 Live2D 動作組 */
export type MemberState =
  | 'idle' | 'working' | 'thinking' | 'meeting' | 'researching'
  | 'done' | 'failed' | 'waiting_quota' | 'offline'

/** 資料來源狀態：嚴格區分，未取得實際資料時不得顯示虛構真實餘額 */
export type DataSource = 'live' | 'cached' | 'demo' | 'logged_out' | 'disconnected' | 'unreadable' | 'pending_integration'

export type AdapterKind = 'codex-cli' | 'claude-code-cli' | 'antigravity-cli' | 'gpt-dot-pending' | 'local-model'

export type Permission =
  | 'read_files' | 'write_files' | 'run_commands' | 'run_tests' | 'git_commit'
  | 'network' | 'read_memory' | 'write_memory' | 'dispatch_subagents' | 'schedule'

export interface QuotaWindow {
  id: string
  label: string                 // 例：5 小時短期額度、每週額度
  period: 'rolling_hours' | 'daily' | 'weekly' | 'monthly' | 'custom'
  periodHours: number
  modelGroup: string            // 例：GPT-5 系列、Opus 系列
  /** null = 無法取得，不得自行編造 */
  remainingPct: number | null
  resetAt: string | null        // ISO
}

export interface QuotaInfo {
  plan: string
  source: DataSource
  lastSyncAt: string | null
  autoRefresh: boolean
  reservePct: number            // 額度保留設定
  warnBelowPct: number
  /** 共用額度池：ChatGPT 與 Codex 共用時只計一次 */
  sharedPoolId?: string
  sharedPoolNote?: string
  windows: QuotaWindow[]
}

export interface Live2DConfig {
  modelPath: string | null      // 未來 .model3.json 路徑
  motionsPath: string | null
  scale: number
  offsetX: number
  offsetY: number
  hidden: boolean
  muted: boolean
  animationsEnabled: boolean
}

export interface Member {
  id: MemberId
  name: string
  codename: string
  role: string
  model: string
  availableModels: string[]
  adapter: AdapterKind
  palette: { primary: string; deep: string; accent: string }
  personality: string
  systemPrompt: string
  skills: string[]
  permissions: Permission[]
  enabled: boolean
  dispatchPaused: boolean
  state: MemberState
  currentTaskId: string | null
  completedToday: number
  pendingSubtasks: number
  workMinutesToday: number
  loginStatus: 'logged_in' | 'logged_out' | 'unknown' | 'pending'
  cliStatus: 'connected' | 'disconnected' | 'pending' | 'error'
  quota: QuotaInfo
  portraits: { full?: string; bust?: string; chibi?: string; avatar?: string; sheet?: string; cutout?: string }
  customPortrait?: string       // 使用者上傳替換（dataURL）
  live2d: Live2DConfig
  isPlaceholder?: boolean
  isLocal?: boolean
  companion?: string            // 機械兔子、機械狐狸…
}

export type TaskStatus =
  | 'todo' | 'unassigned' | 'running' | 'blocked_dep' | 'ai_review'
  | 'human_review' | 'waiting_quota' | 'done' | 'failed'

export type TaskMode =
  | 'single' | 'parallel' | 'relay' | 'independent_proposals'
  | 'cross_review' | 'orchestrated' | 'auto'

export type Priority = 'low' | 'normal' | 'high' | 'urgent'

export interface TaskStep { id: string; title: string; done: boolean; verified?: boolean }

export interface Task {
  id: string
  title: string
  instruction: string
  projectId: string | null
  mode: TaskMode
  assignees: MemberId[]
  model?: string
  priority: Priority
  status: TaskStatus
  maxMinutes: number
  maxRetries: number
  retries: number
  dependsOn: string[]
  acceptance: string[]
  steps: TaskStep[]
  createdAt: string
  updatedAt: string
  dueAt?: string
  tags: string[]
  handoffs: number
}

export interface Project {
  id: string
  name: string
  goal: string
  cover: { hue: string; motif: 'orbit' | 'compass' | 'constellation' | 'moon' | 'prism' }
  deadline: string
  startAt: string
  team: MemberId[]
  archived: boolean
  createdAt: string
  docs: { id: string; title: string; updatedAt: string; author: MemberId | 'owner' }[]
  codeFolder: string
  decisions: { id: string; title: string; detail: string; at: string; by: MemberId | 'owner' }[]
  tests: { id: string; name: string; status: 'pass' | 'fail' | 'skip'; at: string; durationMs: number }[]
  deliverables: { id: string; name: string; status: 'draft' | 'review' | 'accepted'; at: string }[]
  commits: { hash: string; message: string; author: MemberId | 'owner'; at: string; branch: string }[]
  meetingIds: string[]
}

export type MeetingMode =
  | 'brainstorm' | 'free' | 'debate' | 'project_review' | 'code_review'
  | 'research_verify' | 'vote' | 'moderated_summary'

export interface ChatMessage {
  id: string
  author: MemberId | 'owner' | 'system'
  content: string                // Markdown
  at: string
  round: number
  quoteId?: string
  attachments?: { name: string; kind: 'image' | 'file'; url?: string; size: string }[]
  interrupted?: boolean
}

export interface Meeting {
  id: string
  title: string
  mode: MeetingMode
  participants: MemberId[]
  moderator: MemberId | null
  maxRounds: number
  round: number
  status: 'idle' | 'running' | 'paused' | 'ended'
  speakerQueue: MemberId[]
  currentSpeaker: MemberId | null
  messages: ChatMessage[]
  projectId: string | null
  createdAt: string
  conclusion?: string
}

export type MemoryType =
  | 'user_pref' | 'global_rule' | 'project_context' | 'tech_spec' | 'decision'
  | 'handoff' | 'doc_knowledge' | 'task_result' | 'meeting_conclusion'

export interface MemoryVersion { at: string; content: string; by: MemberId | 'owner' }
export interface MemoryItem {
  id: string
  type: MemoryType
  title: string
  content: string
  source: string
  createdAt: string
  updatedAt: string
  access: MemberId[]           // 可存取的 AI
  isPrivate: boolean           // 敏感內容：私人，不預設分享
  projectId: string | null
  tags: string[]
  versions: MemoryVersion[]
}

export type RepeatRule = 'once' | 'daily' | 'weekly' | 'monthly' | 'custom'
export interface Schedule {
  id: string
  title: string
  content: string
  memberId: MemberId
  startAt: string
  endAt: string
  repeat: RepeatRule
  customCron?: string
  weekdays?: number[]
  condition: string
  requireApproval: boolean
  onQuotaLow: 'pause' | 'handoff' | 'skip'
  maxRetries: number
  notifyOnDone: boolean
  enabled: boolean
}

export type LogKind =
  | 'reply' | 'tool_call' | 'command' | 'file_read' | 'file_write' | 'test'
  | 'handoff' | 'quota' | 'error' | 'warning' | 'await_human' | 'system'

export interface LogEvent {
  id: string
  at: string
  kind: LogKind
  memberId: MemberId | 'system' | 'owner'
  taskId?: string
  message: string
  detail?: string
  simulated: boolean
}

export interface Notification {
  id: string
  at: string
  title: string
  body: string
  level: 'info' | 'success' | 'warning' | 'error'
  read: boolean
  link?: string
}

export interface FileNode {
  id: string
  name: string
  kind: 'folder' | 'file'
  parentId: string | null
  projectId: string | null
  size?: string
  updatedAt: string
  author?: MemberId | 'owner'
  content?: string
  lang?: string
}

export interface UsagePoint {
  date: string                 // YYYY-MM-DD
  memberId: MemberId
  projectId: string
  tasksDone: number
  tasksFailed: number
  retries: number
  handoffs: number
  avgMinutes: number
  quotaUsedPct: number         // 該 AI 自身額度百分比，不可跨平台相加
  taskType: 'dev' | 'research' | 'writing' | 'analysis' | 'admin'
}

export interface AdapterInfo {
  kind: AdapterKind
  name: string
  memberIds: MemberId[]
  installed: boolean | null
  version: string | null
  login: 'logged_in' | 'logged_out' | 'unknown' | 'pending'
  plan: string | null
  models: string[]
  canReadQuota: 'yes' | 'partial' | 'no' | 'unknown'
  canExecute: 'yes' | 'no' | 'unknown'
  lastSyncAt: string | null
  lastTest?: { at: string; ok: boolean; message: string }
  troubleshooting: string[]
  pending?: boolean
}
