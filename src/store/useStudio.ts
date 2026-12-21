import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Edge, Node } from '@xyflow/react'
import type {
  AdapterInfo, FileNode, LogEvent, Meeting, Member, MemoryItem, Notification, Project, Schedule, Task,
  TaskStatus, ThemeMode, ViewMode, ChatMessage, UsagePoint,
} from '../types'
import {
  DEMO_ADAPTERS, DEMO_FILES, DEMO_LOGS, DEMO_MEETINGS, DEMO_MEMBERS, DEMO_MEMORIES, DEMO_NOTIFICATIONS,
  DEMO_PROJECTS, DEMO_SCHEDULES, DEMO_TASKS, buildUsage, iso, uid,
} from '../data/mock'
import { redact } from '../lib/utils'
import { WORKFLOW_TEMPLATES } from '../data/workflowTemplates'
import { isMonitored, MONITORED_ADAPTERS, readBridgeStatus } from '../services/adapters'

export interface WorkflowRun { id: string; at: string; mode: 'simulate' | 'step'; status: 'success' | 'failed' | 'stopped'; steps: { nodeId: string; label: string; ok: boolean; note: string }[] }
export interface WorkflowDoc { id: string; name: string; description: string; nodes: Node[]; edges: Edge[]; updatedAt: string; runs: WorkflowRun[] }

interface UIState {
  theme: ThemeMode
  sidebarCollapsed: boolean
  rightPanelOpen: boolean
  rightPanelWidth: number
  viewMode: ViewMode
  reducedMotion: boolean
  starfield: boolean
  paused: boolean
  emergency: boolean
  autoScroll: boolean
  liveMonitor: boolean
}

interface StudioState {
  ui: UIState
  members: Member[]
  projects: Project[]
  tasks: Task[]
  meetings: Meeting[]
  memories: MemoryItem[]
  schedules: Schedule[]
  files: FileNode[]
  logs: LogEvent[]
  notifications: Notification[]
  adapters: AdapterInfo[]
  usage: UsagePoint[]
  workflows: WorkflowDoc[]
  quotaHistory: Record<string, { at: string; pct: number }[]>
  memberChats: Record<string, ChatMessage[]>
  sendMemberChat: (memberId: string, content: string, author: string) => void
  clearMemberChat: (memberId: string) => void

  setUI: (p: Partial<UIState>) => void
  toggleTheme: () => void
  pauseAll: (v: boolean) => void
  emergencyStop: () => void
  releaseEmergency: () => void

  updateMember: (id: string, p: Partial<Member>) => void
  addMember: (m: Member) => void
  removeMember: (id: string) => void
  refreshQuota: (id: string) => Promise<void>
  setMonitorMode: (live: boolean) => void
  syncAdapter: (kind: string, manual?: boolean) => Promise<void>

  addTask: (t: Partial<Task> & { title: string }) => string
  updateTask: (id: string, p: Partial<Task>) => void
  moveTask: (id: string, status: TaskStatus) => void
  deleteTask: (id: string) => void
  toggleStep: (taskId: string, stepId: string) => void

  addProject: (p: Partial<Project> & { name: string }) => string
  updateProject: (id: string, p: Partial<Project>) => void
  deleteProject: (id: string) => void
  duplicateProject: (id: string) => string

  createMeeting: (m: Partial<Meeting> & { title: string }) => string
  updateMeeting: (id: string, p: Partial<Meeting>) => void
  addMessage: (meetingId: string, msg: Omit<ChatMessage, 'id' | 'at'>) => void
  deleteMeeting: (id: string) => void

  addMemory: (m: Partial<MemoryItem> & { title: string }) => void
  updateMemory: (id: string, p: Partial<MemoryItem>, by?: string) => void
  deleteMemory: (id: string) => void

  addSchedule: (s: Omit<Schedule, 'id'>) => void
  updateSchedule: (id: string, p: Partial<Schedule>) => void
  deleteSchedule: (id: string) => void

  addFile: (f: Omit<FileNode, 'id' | 'updatedAt'>) => void
  updateFile: (id: string, p: Partial<FileNode>) => void
  deleteFile: (id: string) => void

  log: (e: Omit<LogEvent, 'id' | 'at' | 'simulated'> & { simulated?: boolean }) => void
  clearLogs: () => void

  notify: (n: Omit<Notification, 'id' | 'at' | 'read'>) => void
  markRead: (id?: string) => void
  clearNotifications: () => void

  updateAdapter: (kind: string, p: Partial<AdapterInfo>) => void
  testAdapter: (kind: string) => Promise<void>

  saveWorkflow: (w: Omit<WorkflowDoc, 'updatedAt' | 'runs'> & { runs?: WorkflowRun[] }) => void
  deleteWorkflow: (id: string) => void
  addWorkflowRun: (id: string, run: WorkflowRun) => void

  resetDemo: () => void
}

const initialUI: UIState = {
  theme: 'light', sidebarCollapsed: false, rightPanelOpen: true, rightPanelWidth: 320, viewMode: 'immersive',
  reducedMotion: false, starfield: true, paused: false, emergency: false, autoScroll: true, liveMonitor: true,
}

function seedQuotaHistory(members: Member[]) {
  const h: Record<string, { at: string; pct: number }[]> = {}
  members.forEach((m, mi) => m.quota.windows.forEach((w, wi) => {
    if (w.remainingPct == null) return
    const arr: { at: string; pct: number }[] = []
    let v = 100
    for (let i = 23; i >= 0; i--) {
      v = i % 6 === 0 && i !== 0 ? Math.min(100, v + 45) : Math.max(5, v - ((mi + wi + i) % 5) * 2.2 - 1)
      arr.push({ at: iso(-i * 60), pct: Math.round(i === 0 ? w.remainingPct : v) })
    }
    h[w.id] = arr
  }))
  return h
}

const seed = () => ({
  members: DEMO_MEMBERS, projects: DEMO_PROJECTS, tasks: DEMO_TASKS, meetings: DEMO_MEETINGS, memories: DEMO_MEMORIES,
  schedules: DEMO_SCHEDULES, files: DEMO_FILES, logs: DEMO_LOGS, notifications: DEMO_NOTIFICATIONS, adapters: DEMO_ADAPTERS,
  usage: buildUsage(), workflows: WORKFLOW_TEMPLATES.slice(0, 2).map((t) => ({ ...t, id: uid('wf'), updatedAt: iso(-60), runs: [] })),
  quotaHistory: seedQuotaHistory(DEMO_MEMBERS),
  memberChats: {
    gpt: [{ id: 'c1', author: 'gpt', content: '所有者您好。今天的里程碑拆解已完成 3/5 步，等待您確認後繼續指派。', at: iso(-50), round: 0 }],
    claude: [{ id: 'c2', author: 'claude', content: '星圖效能基準已建立，目前 avg 41.2fps。我會先做離屏快取再回報。', at: iso(-20), round: 0 }],
  } as Record<string, ChatMessage[]>,
})

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => ({
      ui: initialUI,
      ...seed(),
      members:DEMO_MEMBERS.map(m=>({...m,loginStatus:'unknown',cliStatus:'disconnected',state:'offline',currentTaskId:null,completedToday:0,pendingSubtasks:0,quota:{...m.quota,source:'disconnected',windows:[],lastSyncAt:null}})),adapters:DEMO_ADAPTERS.filter(a=>isMonitored(a.kind)),
      projects: [],tasks: [],meetings: [],memories: [],schedules: [],files: [],logs: [],notifications: [],usage: [],workflows: [],memberChats: {},quotaHistory: {},

      setUI: (p) => set((s) => ({ ui: { ...s.ui, ...p } })),
      toggleTheme: () => set((s) => ({ ui: { ...s.ui, theme: s.ui.theme === 'light' ? 'dark' : 'light' } })),
      pauseAll: (v) => {
        set((s) => ({ ui: { ...s.ui, paused: v } }))
        get().log({ kind: 'system', memberId: 'owner', message: v ? '所有者暫停所有工作（模擬）' : '所有者恢復所有工作（模擬）' })
      },
      emergencyStop: () => {
        set((s) => ({
          ui: { ...s.ui, emergency: true, paused: true },
          members: s.members.map((m) => (m.state === 'offline' ? m : { ...m, state: 'idle' as const })),
          tasks: s.tasks.map((t) => (t.status === 'running' ? { ...t, status: 'todo' as const, updatedAt: iso() } : t)),
        }))
        get().log({ kind: 'error', memberId: 'owner', message: '緊急停止：已中止所有執行中任務並退回待處理（模擬）' })
        get().notify({ title: '已執行緊急停止', body: '所有執行中任務已中止並退回待處理。', level: 'error' })
      },
      releaseEmergency: () => {
        set((s) => ({ ui: { ...s.ui, emergency: false } }))
        get().log({ kind: 'system', memberId: 'owner', message: '解除緊急停止；工作仍維持暫停，需手動恢復' })
      },

      updateMember: (id, p) => set((s) => ({ members: s.members.map((m) => (m.id === id ? { ...m, ...p } : m)) })),
      addMember: (m) => set((s) => ({ members: [...s.members, m] })),
      removeMember: (id) => set((s) => ({ members: s.members.filter((m) => m.id !== id) })),
      setMonitorMode: (live) => {
        if (get().ui.liveMonitor === live) return
        set((s) => ({
          ui: { ...s.ui, liveMonitor: live },
          members: s.members.map((m) => {
            if (!isMonitored(m.adapter)) return m
            const demo = DEMO_MEMBERS.find((d) => d.id === m.id)
            if (!live && demo) return { ...m, model: demo.model, availableModels: demo.availableModels, loginStatus: demo.loginStatus, cliStatus: demo.cliStatus, quota: { ...demo.quota, autoRefresh: m.quota.autoRefresh, reservePct: m.quota.reservePct, warnBelowPct: m.quota.warnBelowPct } }
            return { ...m, model: '尚未偵測模型', availableModels: [], loginStatus: 'unknown' as const, cliStatus: 'disconnected' as const, quota: { ...m.quota, plan: '尚未偵測', source: 'disconnected' as const, windows: [], lastSyncAt: null } }
          }),
          adapters: s.adapters.map((a) => isMonitored(a.kind) ? { ...a, installed: null, version: null, login: 'unknown' as const, plan: null, models: [], canReadQuota: 'unknown' as const, canExecute: 'no' as const, lastSyncAt: null, lastTest: undefined } : a),
        }))
        get().log({ kind: 'system', memberId: 'owner', simulated: false, message: live ? '真實額度監控已啟用。' : '已切換至示範資料模式。' })
        if (live) void Promise.all(MONITORED_ADAPTERS.map(kind => get().syncAdapter(kind)))
      },
      syncAdapter: async (kind, manual = false) => {
        if (!isMonitored(kind)) return
        const liveAtStart = get().ui.liveMonitor
        const r = await readBridgeStatus(kind)
        if (get().ui.liveMonitor !== liveAtStart) return
        const { source, windows, reason, ...info } = r
        const at = iso()
        set((s) => {
          const adapters = s.adapters.map((a) => a.kind === kind ? { ...a, ...info, lastTest: { at, ok: info.installed === true && info.login === 'logged_in', message: reason } } : a)
          if (!s.ui.liveMonitor) return { adapters }
          const qh = { ...s.quotaHistory }
          const members = s.members.map((m): Member => {
            if (m.adapter !== kind) return m
            windows.forEach(w => {
              if (w.remainingPct == null || !info.lastSyncAt) return
              const history = qh[w.id] ?? []
              if (history.at(-1)?.at !== info.lastSyncAt) qh[w.id] = [...history.slice(-47), { at: info.lastSyncAt, pct: w.remainingPct }]
            })
            return { ...m, loginStatus: info.login === 'pending' ? 'unknown' : info.login, cliStatus: info.installed && info.login === 'logged_in' ? 'connected' : 'disconnected', model: info.models[0] ?? '尚未偵測模型', availableModels: info.models, quota: { ...m.quota, source, plan: info.plan ?? '未提供方案', windows, lastSyncAt: info.lastSyncAt } }
          })
          return { adapters, members, quotaHistory: qh }
        })
        if (manual) get().log({ kind: 'quota', memberId: 'system', simulated: false, message: kind + '：' + reason })
      },
      refreshQuota: async (id) => {
        const m = get().members.find((x) => x.id === id)
        if (!m) return
        if (get().ui.liveMonitor && isMonitored(m.adapter)) { await get().syncAdapter(m.adapter, true); return }
        if (m.quota.source === 'pending_integration' || m.isLocal || m.quota.source !== 'demo') {
          get().log({ kind: 'quota', memberId: id, message: `${m.name}：無可用的額度來源（${m.isLocal ? '本地模型無平台額度' : '待串接'}）` })
          return
        }
        await wait(700)
        if (get().ui.liveMonitor) return
        // 示範模式：僅模擬同步時間更新，數值為示範資料的微幅變化
        const windows = m.quota.windows.map((w) => (w.remainingPct == null ? w : { ...w, remainingPct: Math.max(0, Math.min(100, w.remainingPct - Math.round(Math.random() * 2))) }))
        get().updateMember(id, { quota: { ...m.quota, windows, lastSyncAt: iso() } })
        set((s) => {
          const qh = { ...s.quotaHistory }
          windows.forEach((w) => { if (w.remainingPct != null) qh[w.id] = [...(qh[w.id] ?? []).slice(-47), { at: iso(), pct: w.remainingPct }] })
          return { quotaHistory: qh }
        })
        get().log({ kind: 'quota', memberId: id, message: `${m.name} 額度已手動同步（示範資料）` })
      },

      addTask: (t) => {
        const id = uid('t')
        const task: Task = {
          id, instruction: '', projectId: null, mode: 'single', assignees: [], priority: 'normal', status: t.assignees?.length ? 'todo' : 'unassigned',
          maxMinutes: 60, maxRetries: 2, retries: 0, dependsOn: [], acceptance: [], steps: [], createdAt: iso(), updatedAt: iso(), tags: [], handoffs: 0, ...t,
        }
        set((s) => ({ tasks: [task, ...s.tasks] }))
        get().log({ kind: 'system', memberId: 'owner', taskId: id, message: `建立任務「${task.title}」` })
        return id
      },
      updateTask: (id, p) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...p, updatedAt: iso() } : t)) })),
      moveTask: (id, status) => {
        const t = get().tasks.find((x) => x.id === id)
        if (!t || t.status === status) return
        // 依賴檢查：前置任務未完成時不得直接進入執行中
        if (status === 'running') {
          const blocked = t.dependsOn.filter((d) => get().tasks.find((x) => x.id === d)?.status !== 'done')
          if (blocked.length) {
            get().updateTask(id, { status: 'blocked_dep' })
            get().notify({ title: '前置任務未完成', body: `「${t.title}」已移至等待依賴。`, level: 'warning' })
            return
          }
          if (get().ui.paused) { get().notify({ title: '目前已暫停所有工作', body: '請先恢復工作再開始執行任務。', level: 'warning' }); return }
        }
        get().updateTask(id, { status })
        get().log({ kind: status === 'failed' ? 'error' : 'system', memberId: 'owner', taskId: id, message: `任務「${t.title}」移至 ${status}` })
      },
      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id).map((t) => ({ ...t, dependsOn: t.dependsOn.filter((d) => d !== id) })) })),
      toggleStep: (taskId, stepId) => set((s) => ({
        tasks: s.tasks.map((t) => (t.id !== taskId ? t : { ...t, updatedAt: iso(), steps: t.steps.map((st) => (st.id === stepId ? { ...st, done: !st.done, verified: !st.done ? st.verified : false } : st)) })),
      })),

      addProject: (p) => {
        const id = uid('p')
        const proj: Project = {
          id, goal: '', cover: { hue: '#B8B2C8', motif: 'orbit' }, startAt: iso(), deadline: iso(14 * 1440), team: [], archived: false, createdAt: iso(),
          docs: [], codeFolder: '', decisions: [], tests: [], deliverables: [], commits: [], meetingIds: [], ...p,
        }
        set((s) => ({ projects: [proj, ...s.projects] }))
        return id
      },
      updateProject: (id, p) => set((s) => ({ projects: s.projects.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      deleteProject: (id) => set((s) => ({ projects: s.projects.filter((x) => x.id !== id), tasks: s.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)) })),
      duplicateProject: (id) => {
        const p = get().projects.find((x) => x.id === id)
        if (!p) return ''
        const { id: _originalId, ...copy } = p
        void _originalId
        return get().addProject({ ...copy, name: `${p.name}（副本）`, archived: false, createdAt: iso(), commits: [], tests: [] })
      },

      createMeeting: (m) => {
        const id = uid('m')
        const mt: Meeting = {
          id, mode: 'free', participants: ['gpt', 'claude', 'gemini'], moderator: 'gpt', maxRounds: 3, round: 1, status: 'idle',
          speakerQueue: [], currentSpeaker: null, messages: [], projectId: null, createdAt: iso(), ...m,
        }
        set((s) => ({ meetings: [mt, ...s.meetings] }))
        return id
      },
      updateMeeting: (id, p) => set((s) => ({ meetings: s.meetings.map((m) => (m.id === id ? { ...m, ...p } : m)) })),
      addMessage: (meetingId, msg) => set((s) => ({
        meetings: s.meetings.map((m) => (m.id === meetingId ? { ...m, messages: [...m.messages, { ...msg, id: uid('msg'), at: iso(), content: redact(msg.content) }] } : m)),
      })),
      deleteMeeting: (id) => set((s) => ({ meetings: s.meetings.filter((m) => m.id !== id) })),

      addMemory: (m) => set((s) => ({
        memories: [{
          id: uid('mem'), type: 'doc_knowledge', content: '', source: '所有者手動建立', createdAt: iso(), updatedAt: iso(),
          access: [], isPrivate: true, projectId: null, tags: [], versions: [], ...m,
        }, ...s.memories],
      })),
      updateMemory: (id, p, by = 'owner') => set((s) => ({
        memories: s.memories.map((m) => {
          if (m.id !== id) return m
          const versions = p.content != null && p.content !== m.content ? [{ at: m.updatedAt, content: m.content, by: by as MemoryItem['versions'][number]['by'] }, ...m.versions] : m.versions
          return { ...m, ...p, versions, updatedAt: iso() }
        }),
      })),
      deleteMemory: (id) => set((s) => ({ memories: s.memories.filter((m) => m.id !== id) })),

      addSchedule: (sc) => set((s) => ({ schedules: [...s.schedules, { ...sc, id: uid('s') }] })),
      updateSchedule: (id, p) => set((s) => ({ schedules: s.schedules.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      deleteSchedule: (id) => set((s) => ({ schedules: s.schedules.filter((x) => x.id !== id) })),

      addFile: (f) => set((s) => ({ files: [...s.files, { ...f, id: uid('f'), updatedAt: iso() }] })),
      updateFile: (id, p) => set((s) => ({ files: s.files.map((f) => (f.id === id ? { ...f, ...p, updatedAt: iso() } : f)) })),
      deleteFile: (id) => set((s) => {
        const del = new Set([id])
        let grew = true
        while (grew) { grew = false; s.files.forEach((f) => { if (f.parentId && del.has(f.parentId) && !del.has(f.id)) { del.add(f.id); grew = true } }) }
        return { files: s.files.filter((f) => !del.has(f.id)) }
      }),

      log: (e) => set((s) => ({
        logs: [...s.logs, { ...e, id: uid('l'), at: iso(), simulated: e.simulated ?? true, message: redact(e.message), detail: e.detail ? redact(e.detail) : undefined }].slice(-400),
      })),
      clearLogs: () => set({ logs: [] }),

      notify: (n) => set((s) => ({ notifications: [{ ...n, id: uid('n'), at: iso(), read: false }, ...s.notifications].slice(0, 60) })),
      markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (!id || n.id === id ? { ...n, read: true } : n)) })),
      clearNotifications: () => set({ notifications: [] }),

      updateAdapter: (kind, p) => set((s) => ({ adapters: s.adapters.map((a) => (a.kind === kind ? { ...a, ...p } : a)) })),
      testAdapter: async (kind) => {
        if (isMonitored(kind)) { await get().syncAdapter(kind, true); return }
        const a = get().adapters.find((x) => x.kind === kind)
        if (!a) return
        // 前端無法直接偵測本機 CLI；需透過本機後端（Electron / FastAPI / Node）以 subprocess 檢查
        const message = a.pending
          ? 'GPT Dot 官方 CLI 串接方式尚未確認，無法測試連線。'
          : '此 Adapter 尚未實作本機監控。'
        get().updateAdapter(kind, { lastTest: { at: iso(), ok: false, message } })
        get().log({ kind: 'warning', memberId: 'system', message: `${a.name} 連線測試：${message}` })
      },

      saveWorkflow: (w) => set((s) => {
        const exists = s.workflows.some((x) => x.id === w.id)
        const doc: WorkflowDoc = { runs: [], ...s.workflows.find((x) => x.id === w.id), ...w, updatedAt: iso() } as WorkflowDoc
        return { workflows: exists ? s.workflows.map((x) => (x.id === w.id ? doc : x)) : [doc, ...s.workflows] }
      }),
      deleteWorkflow: (id) => set((s) => ({ workflows: s.workflows.filter((w) => w.id !== id) })),
      addWorkflowRun: (id, run) => set((s) => ({ workflows: s.workflows.map((w) => (w.id === id ? { ...w, runs: [run, ...w.runs].slice(0, 20) } : w)) })),

      sendMemberChat: (memberId, content, author) => set((s) => ({
        memberChats: { ...s.memberChats, [memberId]: [...(s.memberChats[memberId] ?? []), { id: uid('c'), author: author as ChatMessage['author'], content: redact(content), at: iso(), round: 0 }] },
      })),
      clearMemberChat: (memberId) => set((s) => ({ memberChats: { ...s.memberChats, [memberId]: [] } })),

      resetDemo: () => set({ ...seed(), ui: { ...get().ui, paused: false, emergency: false, liveMonitor: false } }),
    }),
    {
      name: 'astral-studio:v1',
      storage: createJSONStorage(() => localStorage),
      partialize: s=>({ui:s.ui,members:s.members,adapters:s.adapters}),
      version: 4,
      // v2：角色素材更新（新增去背立繪），以內建素材路徑覆蓋舊資料，保留使用者自訂形象
      migrate: (persisted, from) => {
        const st = persisted as StudioState
        if(from<4){try{localStorage.setItem('astral-studio:legacy-backup',JSON.stringify(persisted))}catch{}}
        if (from < 2 && st?.members) st.members = st.members.map((m) => { const d = DEMO_MEMBERS.find((x) => x.id === m.id); return d ? { ...m, portraits: d.portraits } : m })
        if (from < 3) st.ui = { ...initialUI, ...st.ui, liveMonitor: false }
        return st
      },
      merge: (persisted, current) => {
        const st = persisted as Partial<StudioState> | undefined
        const members = (st?.members ?? current.members).filter(m=>isMonitored(m.adapter)).map((m): Member => {
          if (m.quota.source !== 'live' && m.quota.source !== 'cached') return {...m,loginStatus:'unknown',cliStatus:'disconnected',state:'offline',currentTaskId:null,completedToday:0,pendingSubtasks:0,quota:{...m.quota,source:'disconnected',windows:[],lastSyncAt:null}}
          const windows = m.quota.windows.filter(w => !w.resetAt || Date.parse(w.resetAt) > Date.now())
          return { ...m, quota: { ...m.quota, source: windows.length ? 'cached' : 'unreadable', windows } }
        })
        return { ...current, ...st, ui: { ...current.ui, ...st?.ui, liveMonitor:true }, members,adapters:(st?.adapters??current.adapters).filter(a=>isMonitored(a.kind)),projects:[],tasks:[],meetings:[],memories:[],schedules:[],files:[],logs:[],notifications:[],usage:[],workflows:[],memberChats:{},quotaHistory:{} }
      },
    },
  ),
)

export const useMember = (id: string | null | undefined) => useStudio((s) => s.members.find((m) => m.id === id))
