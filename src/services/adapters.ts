/* ───────────────────────────────────────────────
 * CLI Adapter 架構（預留）
 *
 * 前端不直接執行 CLI。未來架構：
 *   React 前端 ⇄ WebSocket ⇄ 本機 Bridge（Electron main / Node.js / Python FastAPI）
 *                                   └─ subprocess 呼叫官方 CLI（codex / claude / antigravity）
 *                                   └─ SQLite 本機資料庫
 *
 * 原則：
 *  - 使用各服務官方帳號登入機制，不要求 API Key。
 *  - 不讀取或擷取瀏覽器 Cookie。
 *  - 前端不儲存明文登入憑證。
 *  - 額度無法讀取時回傳 source: 'unreadable'，不得估算。
 * ─────────────────────────────────────────────── */
import type { AdapterKind, QuotaInfo } from '../types'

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

/** 本機 Bridge 連線（預留）。目前前端模式永遠回報未連線。 */
export class BridgeClient {
  url: string
  socket: WebSocket | null = null
  constructor(url = 'ws://127.0.0.1:7820') { this.url = url }
  get connected() { return this.socket?.readyState === WebSocket.OPEN }
  connect(): Promise<boolean> {
    // 預留：實作時建立 WebSocket 並做握手與版本協商
    return Promise.resolve(false)
  }
}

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
