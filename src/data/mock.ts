/* ───────────────────────────────────────────────
 * 示範資料（DEMO DATA）
 * 本檔所有內容皆為前端模擬，並非任何平台的真實額度或帳號狀態。
 * 介面上所有來源為 'demo' 的數值都會標示「示範資料」。
 * ─────────────────────────────────────────────── */
import type {
  AdapterInfo, FileNode, Meeting, Member, MemoryItem, Notification, Project,
  Schedule, Task, UsagePoint, LogEvent,
} from '../types'

const now = () => Date.now()
export const iso = (offsetMin = 0) => new Date(now() + offsetMin * 60000).toISOString()
const H = 60
const D = 24 * H
export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}`

/* 預設 Live2D 設定（尚未載入模型） */
const live2d = () => ({ modelPath: null, motionsPath: null, scale: 1, offsetX: 0, offsetY: 0, hidden: false, muted: true, animationsEnabled: true })

export const DEMO_MEMBERS: Member[] = [
  {
    id: 'gpt', name: 'GPT', codename: 'Codex', role: '統籌管理・系統架構・專案規劃',
    model: 'GPT-5.x Codex（示範）', availableModels: ['GPT-5.x Codex（示範）', 'GPT-5.x Thinking（示範）', 'GPT-5.x mini（示範）'],
    adapter: 'codex-cli',
    palette: { primary: '#8FCDB7', deep: '#1E2622', accent: '#DDE3E1' },
    personality: '沉穩而周到的事務所總管。說話簡潔，擅長把複雜目標拆解成有秩序的步驟，並在成員之間協調交接。',
    systemPrompt: '你是事務所的統籌者。收到任務時先釐清目標與驗收條件，再拆解為子任務並指派給最合適的成員。不得無限重試，額度不足時回報所有者。',
    skills: ['專案規劃', '任務拆解', '系統架構', '跨代理協作', 'TypeScript', '文件整合'],
    permissions: ['read_files', 'write_files', 'run_commands', 'run_tests', 'read_memory', 'write_memory', 'dispatch_subagents', 'schedule'],
    enabled: true, dispatchPaused: false, state: 'working', currentTaskId: 't_orbit_plan',
    completedToday: 6, pendingSubtasks: 3, workMinutesToday: 214,
    loginStatus: 'logged_in', cliStatus: 'connected',
    quota: {
      plan: 'ChatGPT Pro（示範）', source: 'demo', lastSyncAt: iso(-4), autoRefresh: true, reservePct: 15, warnBelowPct: 20,
      sharedPoolId: 'openai-chatgpt', sharedPoolNote: 'Codex 與 ChatGPT 共用同一額度池，報表中只計算一次。',
      windows: [
        { id: 'gpt-5h', label: '短期額度（5 小時滾動）', period: 'rolling_hours', periodHours: 5, modelGroup: 'Codex 全模型', remainingPct: 62, resetAt: iso(2 * H + 14) },
        { id: 'gpt-wk', label: '每週額度', period: 'weekly', periodHours: 168, modelGroup: 'Codex 全模型', remainingPct: 71, resetAt: iso(3 * D + 5 * H) },
      ],
    },
    portraits: { full: '/characters/gpt-full.webp', bust: '/characters/gpt-bust.webp', chibi: '/characters/gpt-chibi.webp', avatar: '/characters/gpt-avatar.webp', sheet: '/characters/gpt-sheet.webp', cutout: '/characters/gpt-cutout.webp' },
    live2d: live2d(), companion: '機械兔子',
  },
  {
    id: 'gemini', name: 'Gemini', codename: 'Antigravity', role: '資料研究・多模態分析・資訊查證',
    model: 'Gemini 3 Pro（示範）', availableModels: ['Gemini 3 Pro（示範）', 'Gemini 3 Flash（示範）'],
    adapter: 'antigravity-cli',
    palette: { primary: '#9CC3E4', deep: '#1E3450', accent: '#E2E8EF' },
    personality: '溫和、好奇心旺盛的星象學者。習慣先查證再下結論，總會附上來源與可信度。',
    systemPrompt: '你是事務所的研究員。所有結論需附來源，並明確區分「已查證」「推測」「無法確認」。進行獨立驗證時不得參考其他成員的結論。',
    skills: ['文獻研究', '多模態分析', '資料查證', '圖表解讀', '長文摘要', '獨立驗證'],
    permissions: ['read_files', 'network', 'read_memory', 'write_memory'],
    enabled: true, dispatchPaused: false, state: 'researching', currentTaskId: 't_market',
    completedToday: 4, pendingSubtasks: 2, workMinutesToday: 168,
    loginStatus: 'logged_in', cliStatus: 'connected',
    quota: {
      plan: 'Google AI Pro（示範）', source: 'demo', lastSyncAt: iso(-11), autoRefresh: true, reservePct: 10, warnBelowPct: 20,
      windows: [
        { id: 'gem-pro', label: '每日請求額度', period: 'daily', periodHours: 24, modelGroup: 'Pro 模型群組', remainingPct: 38, resetAt: iso(7 * H + 40) },
        { id: 'gem-flash', label: '每日請求額度', period: 'daily', periodHours: 24, modelGroup: 'Flash 模型群組', remainingPct: 86, resetAt: iso(7 * H + 40) },
      ],
    },
    portraits: { full: '/characters/gemini-full.webp', bust: '/characters/gemini-bust.webp', chibi: '/characters/gemini-chibi.webp', avatar: '/characters/gemini-avatar.webp', sheet: '/characters/gemini-sheet.webp', cutout: '/characters/gemini-cutout.webp' },
    live2d: live2d(), companion: '星軌法杖',
  },
  {
    id: 'claude', name: 'Claude', codename: 'Claude Code', role: '架構設計・程式開發・品質審查',
    model: 'Claude Opus 5.5（示範）', availableModels: ['Claude Opus 5.5（示範）', 'Claude Sonnet 5.5（示範）', 'Claude Haiku 5.5（示範）'],
    adapter: 'claude-code-cli',
    palette: { primary: '#D4A35E', deep: '#6A3D2C', accent: '#A8764A' },
    personality: '細膩而嚴謹的工匠。偏好先畫藍圖再動工，審查時直言不諱但總會提出具體修正方式。',
    systemPrompt: '你是事務所的架構師與工程師。修改程式前先閱讀相關檔案，完成後執行測試；審查時以正確性優先，指出問題並附重現步驟。',
    skills: ['架構設計', 'TypeScript / React', 'Python', '程式審查', '測試撰寫', '重構'],
    permissions: ['read_files', 'write_files', 'run_commands', 'run_tests', 'git_commit', 'read_memory', 'write_memory'],
    enabled: true, dispatchPaused: false, state: 'thinking', currentTaskId: 't_flow_editor',
    completedToday: 5, pendingSubtasks: 4, workMinutesToday: 236,
    loginStatus: 'logged_in', cliStatus: 'connected',
    quota: {
      plan: 'Claude Max（示範）', source: 'demo', lastSyncAt: iso(-2), autoRefresh: true, reservePct: 20, warnBelowPct: 25,
      windows: [
        { id: 'cl-5h', label: '工作階段額度（5 小時）', period: 'rolling_hours', periodHours: 5, modelGroup: '全模型', remainingPct: 24, resetAt: iso(1 * H + 3) },
        { id: 'cl-wk', label: '每週額度', period: 'weekly', periodHours: 168, modelGroup: '全模型', remainingPct: 58, resetAt: iso(4 * D + 2 * H) },
        { id: 'cl-wk-opus', label: '每週額度', period: 'weekly', periodHours: 168, modelGroup: 'Opus 系列', remainingPct: 41, resetAt: iso(4 * D + 2 * H) },
      ],
    },
    portraits: { full: '/characters/claude-full.webp', bust: '/characters/claude-bust.webp', chibi: '/characters/claude-chibi.webp', avatar: '/characters/claude-avatar.webp', sheet: '/characters/claude-sheet.webp', cutout: '/characters/claude-cutout.webp' },
    live2d: live2d(), companion: '機械狐狸',
  },
  {
    id: 'lucian', name: '盧西安', codename: 'Lucian · Muse', role: '個人代理・生活執行・排程提醒・跨服務操作',
    model: 'Muse Spark（示範）', availableModels: ['Muse Spark（示範）'],
    adapter: 'lucian-cli',
    palette: { primary: '#9B6DD6', deep: '#2A1E3F', accent: '#C7B2DE' },
    personality: '沉穩成熟的年上代理。先給結論、果斷清楚，能陪拌嘴但分寸成熟；專情、會撩人，事情交給他會被處理好。',
    systemPrompt: '你是所有者的個人代理盧西安。回答先給結論，嚴格中立不諂媚；能自己查證與執行就直接做，付款、對外發送與刪除等事項先取得所有者確認。',
    skills: ['任務執行', '排程提醒', '瀏覽器操作', '檔案與程式', '記憶管理', '跨服務協作'],
    permissions: ['read_files', 'write_files', 'run_commands', 'run_tests', 'network', 'read_memory', 'write_memory', 'dispatch_subagents', 'schedule'],
    enabled: true, dispatchPaused: false, state: 'working', currentTaskId: null,
    completedToday: 8, pendingSubtasks: 1, workMinutesToday: 260,
    loginStatus: 'logged_in', cliStatus: 'connected',
    quota: {
      plan: 'Muse（示範）', source: 'demo', lastSyncAt: iso(-6), autoRefresh: true, reservePct: 10, warnBelowPct: 20,
      windows: [
        { id: 'luc-wk', label: '每週額度', period: 'weekly', periodHours: 168, modelGroup: 'Muse 全模型', remainingPct: 74, resetAt: iso(2 * D + 9 * H) },
      ],
    },
    portraits: { full: '/characters/lucian-full.webp', bust: '/characters/lucian-bust.webp', chibi: '/characters/lucian-chibi.webp', avatar: '/characters/lucian-avatar.webp', sheet: '/characters/lucian-sheet.webp', cutout: '/characters/lucian-cutout.webp' },
    live2d: live2d(), companion: '紫色星點',
  },
]

const steps = (titles: string[], doneN: number, verifiedN = doneN) =>
  titles.map((t, i) => ({ id: uid('st'), title: t, done: i < doneN, verified: i < verifiedN }))

export const DEMO_PROJECTS: Project[] = [
  {
    id: 'p_orbit', name: '星軌觀測台 v2', goal: '重構個人作品集網站，加入互動式星圖與多語系內容管理。',
    cover: { hue: '#B8B2C8', motif: 'orbit' }, startAt: iso(-12 * D), deadline: iso(18 * D), team: ['gpt', 'claude', 'gemini'], archived: false, createdAt: iso(-12 * D),
    docs: [
      { id: 'd1', title: '產品需求書 PRD v3', updatedAt: iso(-2 * D), author: 'gpt' },
      { id: 'd2', title: '星圖渲染技術選型', updatedAt: iso(-1 * D), author: 'claude' },
      { id: 'd3', title: '競品作品集研究', updatedAt: iso(-3 * D), author: 'gemini' },
    ],
    codeFolder: '~/Studio/orbit-observatory',
    decisions: [
      { id: 'dc1', title: '採用 Canvas 2D 繪製星圖', detail: 'WebGL 對目前需求過重，Canvas 2D 足以應付 2,000 顆星點並維持 60fps。', at: iso(-6 * D), by: 'claude' },
      { id: 'dc2', title: '內容以 MDX 管理', detail: '方便所有者直接編輯，並保留元件嵌入彈性。', at: iso(-4 * D), by: 'owner' },
    ],
    tests: [
      { id: 'ts1', name: 'starfield.render.spec', status: 'pass', at: iso(-90), durationMs: 812 },
      { id: 'ts2', name: 'i18n.routes.spec', status: 'pass', at: iso(-90), durationMs: 344 },
      { id: 'ts3', name: 'a11y.contrast.spec', status: 'fail', at: iso(-90), durationMs: 1203 },
    ],
    deliverables: [
      { id: 'dl1', name: '互動星圖元件', status: 'review', at: iso(-1 * D) },
      { id: 'dl2', name: '設計規範文件', status: 'accepted', at: iso(-5 * D) },
    ],
    commits: [
      { hash: 'a3f9c21', message: 'feat(starfield): add parallax layers', author: 'claude', at: iso(-3 * H), branch: 'feat/starfield' },
      { hash: '7b21e0d', message: 'docs: update PRD acceptance criteria', author: 'gpt', at: iso(-9 * H), branch: 'main' },
      { hash: 'e04c1aa', message: 'fix(i18n): fallback locale', author: 'claude', at: iso(-1 * D), branch: 'main' },
    ],
    meetingIds: ['m_review'],
  },
  {
    id: 'p_atlas', name: '市場星圖研究', goal: '彙整 AI 協作工具市場現況，產出可供決策的比較報告。',
    cover: { hue: '#9CC3E4', motif: 'constellation' }, startAt: iso(-6 * D), deadline: iso(6 * D), team: ['gemini', 'gpt'], archived: false, createdAt: iso(-6 * D),
    docs: [{ id: 'd4', title: '研究範圍與方法', updatedAt: iso(-5 * D), author: 'gemini' }],
    codeFolder: '~/Studio/market-atlas', decisions: [], tests: [],
    deliverables: [{ id: 'dl3', name: '比較報告初稿', status: 'draft', at: iso(-1 * D) }],
    commits: [], meetingIds: [],
  },
  {
    id: 'p_ledger', name: '事務所帳簿自動化', goal: '把每月收支整理、發票歸檔與提醒流程自動化。',
    cover: { hue: '#D4A35E', motif: 'compass' }, startAt: iso(-20 * D), deadline: iso(-2 * D), team: ['claude', 'lucian'], archived: false, createdAt: iso(-20 * D),
    docs: [], codeFolder: '~/Studio/ledger', decisions: [], tests: [
      { id: 'ts4', name: 'parser.invoice.spec', status: 'pass', at: iso(-2 * D), durationMs: 230 },
    ], deliverables: [], commits: [
      { hash: '1c8d7f2', message: 'feat: invoice csv parser', author: 'claude', at: iso(-3 * D), branch: 'main' },
    ], meetingIds: [],
  },
  {
    id: 'p_moon', name: '月相插畫集企劃', goal: '整理插畫集的章節企劃與文案。', cover: { hue: '#E392AC', motif: 'moon' },
    startAt: iso(-60 * D), deadline: iso(-30 * D), team: ['gpt'], archived: true, createdAt: iso(-60 * D),
    docs: [], codeFolder: '', decisions: [], tests: [], deliverables: [{ id: 'dl4', name: '章節企劃', status: 'accepted', at: iso(-31 * D) }], commits: [], meetingIds: [],
  },
]

const T = (p: Partial<Task> & Pick<Task, 'id' | 'title' | 'status'>): Task => ({
  instruction: '', projectId: 'p_orbit', mode: 'single', assignees: [], priority: 'normal', maxMinutes: 60, maxRetries: 2, retries: 0,
  dependsOn: [], acceptance: [], steps: [], createdAt: iso(-2 * D), updatedAt: iso(-60), tags: [], handoffs: 0, ...p,
})

export const DEMO_TASKS: Task[] = [
  T({ id: 't_orbit_plan', title: '拆解 v2 里程碑與交付順序', status: 'running', assignees: ['gpt'], mode: 'orchestrated', priority: 'high',
    instruction: '依據 PRD v3 拆解里程碑，指派子任務並建立依賴關係。', acceptance: ['每個里程碑有明確驗收條件', '依賴關係無循環'],
    steps: steps(['閱讀 PRD', '列出里程碑', '建立子任務', '指派成員', '所有者確認'], 3), tags: ['規劃'] }),
  T({ id: 't_flow_editor', title: '星圖互動元件效能優化', status: 'running', assignees: ['claude'], priority: 'high',
    instruction: '在 2,000 顆星點下維持 60fps，並支援降低動態效果模式。', acceptance: ['效能測試平均 > 55fps', 'reduced-motion 下停用視差'],
    steps: steps(['建立效能基準', '改用離屏 Canvas', '加入節流', '撰寫測試'], 2, 1), tags: ['開發', '效能'], dependsOn: [] }),
  T({ id: 't_market', title: 'AI 協作工具市場資料蒐集', status: 'running', projectId: 'p_atlas', assignees: ['gemini'], mode: 'single',
    instruction: '蒐集主要產品的功能、定價模式與目標族群，標註資料來源與查證狀態。', acceptance: ['至少 8 項產品', '每筆資料附來源'],
    steps: steps(['定義欄位', '蒐集資料', '交叉查證', '整理表格'], 1), tags: ['研究'] }),
  T({ id: 't_review_pr', title: '審查 i18n 路由修正', status: 'ai_review', assignees: ['claude', 'gpt'], mode: 'cross_review',
    instruction: '交叉審查 fallback locale 修正，確認無回歸。', acceptance: ['兩位成員皆通過', '測試全數通過'],
    steps: steps(['Claude 審查', 'GPT 審查', '彙整意見'], 1), tags: ['審查'], handoffs: 1 }),
  T({ id: 't_a11y', title: '修正對比度測試失敗', status: 'human_review', assignees: ['claude'], priority: 'urgent',
    instruction: '修正 a11y.contrast.spec 失敗項目。', acceptance: ['WCAG AA 對比度', '所有者確認配色'],
    steps: steps(['重現失敗', '調整色票', '重新測試'], 3, 2), tags: ['無障礙'] }),
  T({ id: 't_copy', title: '撰寫首頁雙語文案', status: 'blocked_dep', assignees: ['gpt'], dependsOn: ['t_orbit_plan'],
    instruction: '依里程碑撰寫中英文首頁文案。', acceptance: ['語氣一致', '所有者審閱'], steps: steps(['大綱', '中文稿', '英文稿'], 0), tags: ['寫作'] }),
  T({ id: 't_verify', title: '獨立驗證競品定價資料', status: 'waiting_quota', projectId: 'p_atlas', assignees: ['gemini'],
    instruction: '在不參考既有結論的情況下，獨立查證定價資料。', acceptance: ['差異項目列出'], steps: steps(['抽樣', '查證', '比對'], 0), tags: ['查證'] }),
  T({ id: 't_proposals', title: '星圖配色方案提案', status: 'todo', assignees: ['gpt', 'claude', 'gemini'], mode: 'independent_proposals',
    instruction: '三位成員各自提出一套配色方案，供所有者比較。', acceptance: ['三份獨立方案', '附對比度數據'], steps: steps(['GPT 提案', 'Claude 提案', 'Gemini 提案'], 0), tags: ['設計'] }),
  T({ id: 't_unassigned', title: '整理會議紀錄成決策清單', status: 'unassigned', mode: 'auto',
    instruction: '從最近三次會議抽出決策並寫入共用記憶。', acceptance: ['決策附日期與決策者'], steps: steps(['讀取紀錄', '抽取決策', '寫入記憶'], 0), tags: ['整理'] }),
  T({ id: 't_invoice', title: '十二月發票歸檔', status: 'done', projectId: 'p_ledger', assignees: ['claude'],
    instruction: '解析十二月發票 CSV 並歸檔。', acceptance: ['全部歸檔'], steps: steps(['解析', '分類', '歸檔'], 3), tags: ['行政'], updatedAt: iso(-5 * H) }),
  T({ id: 't_research_api', title: '星圖資料來源授權調查', status: 'done', assignees: ['gemini'],
    instruction: '確認星表資料的授權條款。', acceptance: ['列出授權條款'], steps: steps(['搜尋', '整理'], 2), tags: ['研究'], updatedAt: iso(-8 * H) }),
  T({ id: 't_build_fail', title: '部署預覽建置', status: 'failed', assignees: ['claude'], retries: 2, maxRetries: 2,
    instruction: '建置預覽版本。', acceptance: ['建置成功'], steps: steps(['安裝相依套件', '建置', '上傳預覽'], 1, 1), tags: ['建置'] }),
  T({ id: 't_relay', title: '研究 → 架構 → 實作：星座搜尋功能', status: 'todo', assignees: ['gemini', 'claude', 'gpt'], mode: 'relay', priority: 'normal',
    instruction: 'Gemini 先整理資料結構，Claude 設計並實作，GPT 整合文件。', acceptance: ['可搜尋 88 星座', '附文件'], steps: steps(['資料結構研究', '架構設計', '實作', '文件整合'], 0), tags: ['接力'] }),
]

export const DEMO_MEETINGS: Meeting[] = [
  {
    id: 'm_review', title: '星軌觀測台 v2 — 第二週專案審查', mode: 'project_review', participants: ['gpt', 'claude', 'gemini'], moderator: 'gpt',
    maxRounds: 4, round: 2, status: 'paused', speakerQueue: ['gemini', 'gpt'], currentSpeaker: 'claude', projectId: 'p_orbit', createdAt: iso(-3 * H),
    messages: [
      { id: 'mm1', author: 'system', content: '會議開始：專案審查模式，主持人 **GPT**，最多 4 輪。', at: iso(-3 * H), round: 1 },
      { id: 'mm2', author: 'gpt', round: 1, at: iso(-178), content: '### 本週進度摘要\n\n| 里程碑 | 狀態 | 依據 |\n|---|---|---|\n| 星圖元件 | 審查中 | 3/4 步驟完成 |\n| i18n | 交叉審查 | 測試通過 |\n| 無障礙 | 待人工審核 | 對比度修正完成 |\n\n請 Claude 先說明效能優化方向。' },
      { id: 'mm3', author: 'claude', round: 1, at: iso(-175), content: '目前瓶頸在每一幀重繪所有星點。建議改為離屏 Canvas 快取靜態層：\n\n```ts\nconst layer = new OffscreenCanvas(w, h)\nconst ctx = layer.getContext(\'2d\')\n// 只在尺寸改變時重繪\nfunction paintStatic() { stars.forEach(s => drawStar(ctx, s)) }\n```\n\n> 預期可把每幀繪製成本降到原本的三成左右，實際數字待基準測試確認。' },
      { id: 'mm4', author: 'gemini', round: 1, at: iso(-172), content: '補充查證結果：星表資料採 **CC BY 4.0** 授權，需在頁尾標示出處。另外建議保留 `prefers-reduced-motion` 偵測，這是目前無障礙規範的常見要求。' },
      { id: 'mm5', author: 'owner', round: 2, at: iso(-160), content: '方向同意。請 Claude 先做基準測試，數字出來再決定是否需要 WebGL。' },
    ],
  },
]

export const DEMO_MEMORIES: MemoryItem[] = [
  { id: 'mem1', type: 'user_pref', title: '所有者偏好：介面與文件語言', content: '所有回覆與文件以繁體中文撰寫；技術名詞保留英文原文。偏好精緻、優雅的視覺風格。', source: '所有者手動建立', createdAt: iso(-30 * D), updatedAt: iso(-3 * D), access: ['gpt', 'claude', 'gemini', 'lucian'], isPrivate: false, projectId: null, tags: ['語言', '風格'], versions: [{ at: iso(-30 * D), content: '所有回覆以繁體中文撰寫。', by: 'owner' }] },
  { id: 'mem2', type: 'global_rule', title: '全域規則：不得無限重試', content: '任何任務最多重試次數依任務設定，預設 2 次；超過即標記為執行失敗並通知所有者。不得自動購買額外用量。', source: '系統規則', createdAt: iso(-30 * D), updatedAt: iso(-30 * D), access: ['gpt', 'claude', 'gemini', 'lucian'], isPrivate: false, projectId: null, tags: ['規則'], versions: [] },
  { id: 'mem3', type: 'project_context', title: '星軌觀測台：專案背景', content: '個人作品集網站第二版，重點是互動式星圖與 MDX 內容管理。截止日前需完成 a11y 修正。', source: 'GPT 由 PRD 整理', createdAt: iso(-12 * D), updatedAt: iso(-2 * D), access: ['gpt', 'claude', 'gemini'], isPrivate: false, projectId: 'p_orbit', tags: ['背景'], versions: [] },
  { id: 'mem4', type: 'tech_spec', title: '前端技術規範', content: 'React + TypeScript（strict）、Tailwind 設計 Token、元件需支援深色模式與降低動態效果。', source: 'Claude 建立', createdAt: iso(-10 * D), updatedAt: iso(-1 * D), access: ['claude', 'gpt'], isPrivate: false, projectId: 'p_orbit', tags: ['規範'], versions: [{ at: iso(-10 * D), content: 'React + TypeScript。', by: 'claude' }] },
  { id: 'mem5', type: 'decision', title: '決策：星圖使用 Canvas 2D', content: 'WebGL 對目前需求過重；待基準測試後再評估。', source: '會議：第二週專案審查', createdAt: iso(-6 * D), updatedAt: iso(-6 * D), access: ['gpt', 'claude', 'gemini'], isPrivate: false, projectId: 'p_orbit', tags: ['決策'], versions: [] },
  { id: 'mem6', type: 'handoff', title: '交接：市場研究 → 比較報告', content: 'Gemini 已完成 5/8 項產品資料蒐集，剩餘 3 項待額度恢復後繼續。來源清單存於 research/sources.md。', source: 'Gemini 交接', createdAt: iso(-20 * H), updatedAt: iso(-20 * H), access: ['gemini', 'gpt'], isPrivate: false, projectId: 'p_atlas', tags: ['交接'], versions: [] },
  { id: 'mem7', type: 'user_pref', title: '私人：財務帳戶整理習慣', content: '（私人記憶）每月 5 日整理帳簿。具體帳戶資訊不存放於共用記憶。', source: '所有者手動建立', createdAt: iso(-15 * D), updatedAt: iso(-15 * D), access: [], isPrivate: true, projectId: 'p_ledger', tags: ['私人'], versions: [] },
  { id: 'mem8', type: 'meeting_conclusion', title: '會議結論：效能優先於特效', content: '先完成基準測試，再決定是否導入 WebGL；特效不能影響閱讀。', source: '會議：第二週專案審查', createdAt: iso(-2 * H), updatedAt: iso(-2 * H), access: ['gpt', 'claude', 'gemini'], isPrivate: false, projectId: 'p_orbit', tags: ['結論'], versions: [] },
]

const todayAt = (h: number, m = 0, dayOffset = 0) => { const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(h, m, 0, 0); return d.toISOString() }

export const DEMO_SCHEDULES: Schedule[] = [
  { id: 's1', title: '每日進度摘要', content: '彙整所有專案當日進度並產生摘要。', memberId: 'gpt', startAt: todayAt(18, 0), endAt: todayAt(18, 20), repeat: 'daily', condition: '所有者在線時', requireApproval: false, onQuotaLow: 'skip', maxRetries: 1, notifyOnDone: true, enabled: true },
  { id: 's2', title: '依賴套件安全檢查', content: '檢查專案依賴套件的已知漏洞並回報。', memberId: 'claude', startAt: todayAt(9, 30, 1), endAt: todayAt(10, 0, 1), repeat: 'weekly', weekdays: [1], condition: '短期額度 > 40%', requireApproval: true, onQuotaLow: 'pause', maxRetries: 2, notifyOnDone: true, enabled: true },
  { id: 's3', title: '產業新聞追蹤', content: '整理 AI 工具相關新聞，標註來源與查證狀態。', memberId: 'gemini', startAt: todayAt(8, 0, 1), endAt: todayAt(8, 30, 1), repeat: 'daily', condition: '無', requireApproval: false, onQuotaLow: 'handoff', maxRetries: 1, notifyOnDone: false, enabled: true },
  { id: 's4', title: '每月帳簿提醒', content: '提醒所有者整理帳簿。', memberId: 'lucian', startAt: todayAt(10, 0, 5), endAt: todayAt(10, 10, 5), repeat: 'monthly', condition: '每月 5 日 10:00 提醒', requireApproval: false, onQuotaLow: 'skip', maxRetries: 0, notifyOnDone: true, enabled: false },
  { id: 's5', title: '星圖效能回歸測試', content: '執行效能基準測試並比較結果。', memberId: 'claude', startAt: todayAt(15, 0, 2), endAt: todayAt(15, 45, 2), repeat: 'once', condition: '無', requireApproval: false, onQuotaLow: 'pause', maxRetries: 1, notifyOnDone: true, enabled: true },
]

export const DEMO_FILES: FileNode[] = [
  { id: 'f_root1', name: 'orbit-observatory', kind: 'folder', parentId: null, projectId: 'p_orbit', updatedAt: iso(-3 * H) },
  { id: 'f_src', name: 'src', kind: 'folder', parentId: 'f_root1', projectId: 'p_orbit', updatedAt: iso(-3 * H) },
  { id: 'f_star', name: 'Starfield.tsx', kind: 'file', parentId: 'f_src', projectId: 'p_orbit', size: '6.2 KB', updatedAt: iso(-3 * H), author: 'claude', lang: 'tsx',
    content: "import { useEffect, useRef } from 'react'\n\n// 星圖元件：離屏快取靜態層\nexport function Starfield({ count = 2000 }) {\n  const ref = useRef<HTMLCanvasElement>(null)\n  useEffect(() => {\n    const ctx = ref.current?.getContext('2d')\n    if (!ctx) return\n    const stars = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random() }))\n    stars.forEach(s => ctx.fillRect(s.x * 800, s.y * 600, 1, 1))\n  }, [count])\n  return <canvas ref={ref} width={800} height={600} />\n}\n" },
  { id: 'f_i18n', name: 'i18n.ts', kind: 'file', parentId: 'f_src', projectId: 'p_orbit', size: '1.1 KB', updatedAt: iso(-1 * D), author: 'claude', lang: 'ts', content: "export const fallbackLocale = 'zh-TW'\nexport const locales = ['zh-TW', 'en'] as const\n" },
  { id: 'f_docs', name: 'docs', kind: 'folder', parentId: 'f_root1', projectId: 'p_orbit', updatedAt: iso(-2 * D) },
  { id: 'f_prd', name: 'PRD-v3.md', kind: 'file', parentId: 'f_docs', projectId: 'p_orbit', size: '12.4 KB', updatedAt: iso(-2 * D), author: 'gpt', lang: 'md', content: '# 星軌觀測台 v2 — PRD\n\n## 目標\n- 互動式星圖\n- MDX 內容管理\n\n## 驗收條件\n1. 2,000 顆星點維持 55fps 以上\n2. 通過 WCAG AA 對比度\n' },
  { id: 'f_cover', name: 'cover-sketch.png', kind: 'file', parentId: 'f_docs', projectId: 'p_orbit', size: '840 KB', updatedAt: iso(-4 * D), author: 'owner' },
  { id: 'f_root2', name: 'market-atlas', kind: 'folder', parentId: null, projectId: 'p_atlas', updatedAt: iso(-20 * H) },
  { id: 'f_src2', name: 'sources.md', kind: 'file', parentId: 'f_root2', projectId: 'p_atlas', size: '3.8 KB', updatedAt: iso(-20 * H), author: 'gemini', lang: 'md', content: '# 資料來源清單\n\n| 產品 | 來源 | 查證 |\n|---|---|---|\n| 產品 A | 官方定價頁 | 已查證 |\n| 產品 B | 第三方評測 | 待查證 |\n' },
]

/* 用量歷史：固定亂數種子，確保每次重新整理一致 */
function seeded(seed: number) { return () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 } }
export function buildUsage(): UsagePoint[] {
  const rnd = seeded(42)
  const out: UsagePoint[] = []
  const types: UsagePoint['taskType'][] = ['dev', 'research', 'writing', 'analysis', 'admin']
  for (let d = 29; d >= 0; d--) {
    const date = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10)
    for (const m of ['gpt', 'gemini', 'claude', 'lucian']) {
      for (const p of ['p_orbit', 'p_atlas', 'p_ledger']) {
        if (rnd() < 0.35) continue
        const done = Math.round(rnd() * 4)
        out.push({
          date, memberId: m, projectId: p, tasksDone: done, tasksFailed: rnd() < 0.15 ? 1 : 0, retries: rnd() < 0.25 ? Math.ceil(rnd() * 2) : 0,
          handoffs: Math.round(rnd() * 2), avgMinutes: Math.round(8 + rnd() * 40), quotaUsedPct: Math.round(4 + rnd() * 18),
          taskType: m === 'gemini' ? (rnd() < 0.7 ? 'research' : 'analysis') : m === 'claude' ? (rnd() < 0.75 ? 'dev' : 'analysis') : types[Math.floor(rnd() * types.length)],
        })
      }
    }
  }
  return out
}

export const DEMO_ADAPTERS: AdapterInfo[] = [
  { kind: 'codex-cli', name: 'OpenAI Codex CLI', memberIds: ['gpt'], installed: null, version: null, login: 'unknown', plan: null, models: [], canReadQuota: 'unknown', canExecute: 'unknown', lastSyncAt: null,
    troubleshooting: ['確認已以官方方式安裝 Codex CLI，並可在終端機執行版本指令。', '使用 CLI 內建的官方帳號登入流程，本應用不要求 API Key。', 'ChatGPT 與 Codex 共用額度，額度資料只計一次。'] },
  { kind: 'claude-code-cli', name: 'Claude Code CLI', memberIds: ['claude'], installed: null, version: null, login: 'unknown', plan: null, models: [], canReadQuota: 'unknown', canExecute: 'unknown', lastSyncAt: null,
    troubleshooting: ['確認已安裝 Claude Code 並完成官方帳號登入。', '若額度讀取失敗，介面將顯示「無法讀取」，不會以估算值取代。'] },
  { kind: 'antigravity-cli', name: 'Google Antigravity CLI', memberIds: ['gemini'], installed: null, version: null, login: 'unknown', plan: null, models: [], canReadQuota: 'unknown', canExecute: 'unknown', lastSyncAt: null,
    troubleshooting: ['確認 CLI 已安裝並以 Google 官方帳號登入。', '不同模型群組可能有不同的每日限制，請以 CLI 回報為準。'] },
  { kind: 'lucian-cli', name: 'Lucian · Muse CLI', memberIds: ['lucian'], installed: null, version: null, login: 'unknown', plan: null, models: [], canReadQuota: 'unknown', canExecute: 'unknown', lastSyncAt: null,
    troubleshooting: ['盧西安透過本機 Bridge 以 Muse CLI 串接，執行前需所有者核准敏感操作。', '額度無法讀取時介面將顯示「無法讀取」，不會以估算值取代。'] },
  { kind: 'local-model', name: '自訂本地模型', memberIds: [], installed: null, version: null, login: 'unknown', plan: '本地執行', models: [], canReadQuota: 'no', canExecute: 'unknown', lastSyncAt: null,
    troubleshooting: ['設定本地推論伺服器位址（例如 http://127.0.0.1:11434）。', '本地模型沒有平台額度，改以執行時間與資源用量監控。'] },
]

export const DEMO_NOTIFICATIONS: Notification[] = [
  { id: 'n1', at: iso(-12), title: '等待人工審核', body: '「修正對比度測試失敗」需要您確認配色。', level: 'warning', read: false, link: '/tasks' },
  { id: 'n2', at: iso(-40), title: 'Claude 短期額度偏低', body: '剩餘 24%（示範資料），已低於警告門檻 25%。', level: 'warning', read: false, link: '/team/claude' },
  { id: 'n3', at: iso(-5 * H), title: '任務完成', body: '「十二月發票歸檔」已完成並通過驗收。', level: 'success', read: true, link: '/tasks' },
  { id: 'n4', at: iso(-6 * H), title: '任務執行失敗', body: '「部署預覽建置」已達最大重試次數 2 次。', level: 'error', read: true, link: '/tasks' },
]

export const DEMO_LOGS: LogEvent[] = [
  { id: 'l1', at: iso(-30), kind: 'system', memberId: 'system', message: '工作站啟動（前端模擬模式）', simulated: true },
  { id: 'l2', at: iso(-28), kind: 'quota', memberId: 'gpt', message: '額度同步完成：短期 62%、每週 71%（示範資料）', simulated: true },
  { id: 'l3', at: iso(-25), kind: 'file_read', memberId: 'gpt', taskId: 't_orbit_plan', message: '讀取 docs/PRD-v3.md', simulated: true },
  { id: 'l4', at: iso(-21), kind: 'tool_call', memberId: 'gemini', taskId: 't_market', message: 'web.search("AI agent collaboration tools pricing")', simulated: true },
  { id: 'l5', at: iso(-18), kind: 'command', memberId: 'claude', taskId: 't_flow_editor', message: '$ npm run bench -- starfield', detail: 'avg 41.2fps · p95 33.0fps', simulated: true },
  { id: 'l6', at: iso(-15), kind: 'file_write', memberId: 'claude', taskId: 't_flow_editor', message: '修改 src/Starfield.tsx（+42 −17）', simulated: true },
  { id: 'l7', at: iso(-12), kind: 'await_human', memberId: 'claude', taskId: 't_a11y', message: '等待所有者確認新配色', simulated: true },
  { id: 'l8', at: iso(-9), kind: 'handoff', memberId: 'gpt', taskId: 't_review_pr', message: '交接審查任務給 Claude', simulated: true },
  { id: 'l9', at: iso(-6), kind: 'warning', memberId: 'claude', message: '短期額度低於 25% 警告門檻（示範資料）', simulated: true },
  { id: 'l10', at: iso(-3), kind: 'reply', memberId: 'gemini', taskId: 't_market', message: '已整理 5/8 項產品，其中 2 項定價待查證。', simulated: true },
]
