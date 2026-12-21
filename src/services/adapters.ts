/* ───────────────────────────────────────────────
 * CLI Adapter 架構（預留）
 *
 * 前端不直接執行 CLI。未來架構：
 *   React 前端 ⇄ Vite HTTP proxy ⇄ 本機 Bridge（專案任務執行尚未整合）
 *                                   └─ subprocess 呼叫官方 CLI（codex / claude / antigravity）
 *                                   └─ SQLite 本機資料庫
 *
 * 原則：
 *  - 使用各服務官方帳號登入機制，不要求 API Key。
 *  - 不讀取或擷取瀏覽器 Cookie。
 *  - 前端不儲存明文登入憑證。
 *  - 額度無法讀取時回傳 source: 'unreadable'，不得估算。
 * ─────────────────────────────────────────────── */
import type { AdapterKind, AdapterInfo, QuotaInfo, QuotaWindow } from '../types'

export interface CliProbe { installed: boolean; version: string | null; login: 'logged_in' | 'logged_out' | 'unknown'; plan: string | null; models: string[] }
export interface ExecRequest { taskId: string; prompt: string; cwd?: string; model?: string; maxMinutes: number; maxRetries: number }
export type ExecEvent =
  | { type: 'text'; text: string }
  | { type: 'tool_call'; name: string; args: string }
  | { type: 'command'; cmd: string; exitCode?: number }
  | { type: 'file'; op: 'read' | 'write'; path: string }
  | { type: 'await_human'; reason: string }
  | { type: 'done'; ok: boolean; summary: string }

export interface CliAdapter {
  kind: AdapterKind
  probe(): Promise<CliProbe>
  readQuota(): Promise<QuotaInfo | { source: 'unreadable' | 'logged_out' | 'disconnected'; reason: string }>
  execute(req: ExecRequest, onEvent: (e: ExecEvent) => void, signal: AbortSignal): Promise<void>
  login(): Promise<void>          // 觸發官方 CLI 登入流程（由後端開啟官方頁面）
}

/** 本機監控 Bridge：此介面只讀取狀態與額度；文字聊天由 liveChat 服務獨立處理。 */
export const MONITORED_ADAPTERS = ['codex-cli', 'claude-code-cli', 'antigravity-cli'] as const
export type MonitoredAdapter = typeof MONITORED_ADAPTERS[number]
export function isMonitored(kind: string): kind is MonitoredAdapter {
  return (MONITORED_ADAPTERS as readonly string[]).includes(kind)
}
export interface BridgeSnapshot extends Pick<AdapterInfo, 'installed' | 'version' | 'login' | 'plan' | 'models' | 'canReadQuota' | 'canExecute' | 'lastSyncAt'> {
  source: 'live' | 'cached' | 'logged_out' | 'disconnected' | 'unreadable'
  windows: QuotaWindow[]
  reason: string
}

export function disconnectedSnapshot(): BridgeSnapshot {
  return { installed: null, version: null, login: 'unknown', plan: null, models: [], canReadQuota: 'unknown', canExecute: 'no', lastSyncAt: null, source: 'disconnected', windows: [], reason: '本機 Bridge 未連接。請另開終端機執行 npm run bridge，並由 localhost:5173 開啟工作站。' }
}
export async function readBridgeStatus(kind: MonitoredAdapter): Promise<BridgeSnapshot> {
  try {
    const res = await fetch('/api/bridge/status/' + kind, { cache: 'no-store', signal: AbortSignal.timeout(40000) })
    if (!res.ok) return disconnectedSnapshot()
    const json = await res.json() as BridgeSnapshot
    if (!['live','cached','logged_out','disconnected','unreadable'].includes(json.source) || !Array.isArray(json.windows) || typeof json.reason !== 'string') return disconnectedSnapshot()
    return json
  } catch { return disconnectedSnapshot() }
}
export class BridgeClient {
  async connect(): Promise<boolean> {
    try {
      const response = await fetch('/api/bridge/health', { cache: 'no-store', signal: AbortSignal.timeout(3000) })
      return response.ok && (await response.json()).service === 'astral-bridge'
    } catch { return false }
  }
}

/** 專案任務執行、登入及任務事件仍保留介面；本 Adapter 不呼叫模型任務。 */
/** 未串接時的安全預設：所有呼叫皆回報無法使用，不產生假資料。 */
export class UnavailableAdapter implements CliAdapter {
  kind: AdapterKind
  reason: string
  constructor(kind: AdapterKind, reason: string) { this.kind = kind; this.reason = reason }
  async probe(): Promise<CliProbe> { return { installed: false, version: null, login: 'unknown', plan: null, models: [] } }
  async readQuota() { return { source: 'disconnected' as const, reason: this.reason } }
  async execute(): Promise<void> { throw new Error(this.reason) }
  async login(): Promise<void> { throw new Error(this.reason) }
}

export const ADAPTER_REGISTRY: Record<AdapterKind, CliAdapter> = {
  'codex-cli': new UnavailableAdapter('codex-cli', '本機 Bridge 未啟動'),
  'claude-code-cli': new UnavailableAdapter('claude-code-cli', '本機 Bridge 未啟動'),
  'antigravity-cli': new UnavailableAdapter('antigravity-cli', '本機 Bridge 未啟動'),
  'gpt-dot-pending': new UnavailableAdapter('gpt-dot-pending', 'GPT Dot 官方 CLI 串接方式尚未確認'),
  'local-model': new UnavailableAdapter('local-model', '尚未設定本地推論伺服器'),
}
