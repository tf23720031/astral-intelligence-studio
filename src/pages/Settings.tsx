import { AlertTriangle, CheckCircle2, Download, HardDrive, KeyRound, Loader2, PlugZap, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useStudio } from '../store/useStudio'
import type { AdapterInfo } from '../types'
import { Avatar } from '../components/Portrait'
import { Confirm, Field, PageHeader, Segmented, Tabs, Toggle } from '../components/ui'
import { cn, download, relTime } from '../lib/utils'

type Tab = 'general' | 'cli' | 'live2d' | 'data' | 'arch'

function AdapterCard({ a }: { a: AdapterInfo }) {
  const { members, testAdapter, updateAdapter } = useStudio()
  const [busy, setBusy] = useState(false)
  const [endpoint, setEndpoint] = useState('http://127.0.0.1:11434')
  const owners = members.filter((m) => a.memberIds.includes(m.id) || (a.kind === 'local-model' && m.isLocal))
  const yn = (v: boolean | null | string) => v === null || v === 'unknown' ? <span className="text-muted">未偵測</span> : v === true || v === 'yes' ? <span className="text-ok">是</span> : v === 'partial' ? <span className="text-warn">部分</span> : <span className="text-muted">否</span>
  return (
    <div className={cn('card p-5', a.pending && 'border-berry/40')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><PlugZap size={16} className="text-gold" /><span className="font-serif text-[16px]">{a.name}</span>{a.pending && <span className="chip border-berry/60 text-berry">待確認介面</span>}</div>
          <div className="flex items-center gap-1.5 mt-1.5">{owners.map((m) => <span key={m.id} className="chip"><Avatar member={m} size={14} ring={false} />{m.name}</span>)}{!owners.length && <span className="text-[11.5px] text-muted">尚無成員使用</span>}</div>
        </div>
        <button className="btn" disabled={busy} onClick={async () => { setBusy(true); await testAdapter(a.kind); setBusy(false) }}>{busy ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}測試連線</button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-2 mt-4 text-[12.5px]">
        <div><div className="label">安裝狀態</div>{yn(a.installed)}</div>
        <div><div className="label">CLI 版本</div>{a.version ?? <span className="text-muted">—</span>}</div>
        <div><div className="label">登入狀態</div>{{ logged_in: '已登入', logged_out: '未登入', unknown: <span className="text-muted">未偵測</span>, pending: <span className="text-berry">待串接</span> }[a.login]}</div>
        <div><div className="label">帳號方案</div>{a.plan ?? <span className="text-muted">—</span>}</div>
        <div><div className="label">可用模型</div>{a.models.length ? a.models.join('、') : <span className="text-muted">—</span>}</div>
        <div><div className="label">額度讀取能力</div>{yn(a.canReadQuota)}</div>
        <div><div className="label">專案任務執行</div>{yn(a.canExecute)}</div>
        <div><div className="label">最近同步</div>{relTime(a.lastSyncAt)}</div>
      </div>
      {a.kind === 'local-model' && (
        <div className="mt-4 flex gap-2 items-end">
          <Field label="本地推論伺服器位址" className="flex-1"><input className="input font-mono text-[12px]" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} /></Field>
          <button className="btn" onClick={() => updateAdapter(a.kind, { plan: `本地執行・${endpoint}` })}>儲存位址</button>
        </div>
      )}
      {a.lastTest && (
        <div className={cn('mt-4 flex gap-2 rounded-lg px-3 py-2 text-[12px]', a.lastTest.ok ? 'bg-ok/10 text-ok' : 'bg-warn/10 text-ink')}>
          {a.lastTest.ok ? <CheckCircle2 size={14} className="shrink-0 mt-0.5" /> : <XCircle size={14} className="shrink-0 mt-0.5 text-warn" />}
          <div><div>{a.lastTest.message}</div><div className="text-muted text-[11px]">{relTime(a.lastTest.at)}</div></div>
        </div>
      )}
      <details className="mt-3 text-[12px]">
        <summary className="cursor-pointer text-muted hover:text-ink">錯誤處理與排查指引</summary>
        <ol className="list-decimal pl-5 mt-2 space-y-1 text-muted">{a.troubleshooting.map((t) => <li key={t}>{t}</li>)}</ol>
      </details>
    </div>
  )
}

function RemoteAccessCard(){
  const [access,setAccess]=useState<{remote:boolean;enabled:boolean;origin:string|null}|null>(null)
  useEffect(()=>{void fetch('/api/bridge/access',{cache:'no-store',signal:AbortSignal.timeout(5000)}).then(r=>r.ok?r.json():null).then(setAccess).catch(()=>{})},[])
  return <section className="card p-5 space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-serif text-[16px]">跨裝置私人連線</h3><span className="chip">{!access?'主機未連線':access.remote?'已授權遠端':access.enabled?'已設定，請確認 Tailscale Serve':'尚未啟用'}</span></div>
    {access?.origin&&<div className="flex flex-wrap items-center gap-2 break-all text-[13px]"><span className="text-gold">{access.origin}</span><button className="btn h-7" onClick={()=>void navigator.clipboard.writeText(access.origin!).catch(()=>{})}>複製網址</button></div>}
    <p className="text-[12px] text-muted">手機、平板與電腦使用同一主機的聊天、任務與專案資料。遠端只允許授權帳號使用文字任務；程式寫入及資料刪除需要回到主機。離線期間無法操作。</p>
    {!access?.remote&&<p className="text-[12px] text-muted">主機 PowerShell 執行 <code>node scripts/remote-setup.mjs</code>，依提示完成 Tailscale 私人連線；關閉遠端請加上 <code>--disable</code> 並重啟工作站。</p>}
    <p className="text-[12px] text-muted">手機瀏覽器選擇「加入主畫面」或「安裝應用程式」即可使用 PWA。</p>
  </section>
}
export default function SettingsPage() {
  const s = useStudio()
  const { ui, setUI, adapters, members, updateMember, resetDemo, notify } = s
  const [tab, setTab] = useState<Tab>('general')
  const [confirmReset, setConfirmReset] = useState(false)
  const imp = useRef<HTMLInputElement>(null)

  const exportData = () => {
    const { members, projects, tasks, meetings, memories, schedules, files, workflows, memberChats } = useStudio.getState()
    // 匯出時移除使用者上傳的圖片以縮小檔案；不包含任何憑證（本應用不保存憑證）
    download(`astral-studio-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ version: 1, members: members.map((m) => ({ ...m, customPortrait: undefined })), projects, tasks, meetings, memories, schedules, files, workflows, memberChats }, null, 2), 'application/json')
  }
  const importData = async (f?: File) => {
    if (!f) return
    try {
      const d = JSON.parse(await f.text())
      if (d.version !== 1 || !Array.isArray(d.members)) throw new Error('格式不符')
      useStudio.setState({ members: d.members, projects: d.projects ?? [], tasks: d.tasks ?? [], meetings: d.meetings ?? [], memories: d.memories ?? [], schedules: d.schedules ?? [], files: d.files ?? [], workflows: d.workflows ?? [], memberChats: d.memberChats ?? {} })
      notify({ title: '已匯入資料', body: f.name, level: 'success' })
    } catch (e) { notify({ title: '匯入失敗', body: String((e as Error).message), level: 'error' }) }
  }

  return (
    <div>
      <PageHeader eyebrow="Settings" title="系統設定" desc="外觀、CLI 連線、角色呈現與本機資料。" />
      <Tabs value={tab} onChange={setTab} className="mb-5" tabs={[{ id: 'general', label: '外觀與動效' }, { id: 'cli', label: 'CLI 連線設定' }, { id: 'live2d', label: '角色與 Live2D' }, { id: 'arch', label: '系統架構' }]} />

      {tab === 'general' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="card p-5 space-y-4">
            <div className="label">主題</div>
            <Segmented value={ui.theme} onChange={(v) => setUI({ theme: v })} options={[{ id: 'light', label: '奶油白事務所' }, { id: 'dark', label: '夜間星象圖書館' }]} />
            <div className="label pt-2">首頁模式</div>
            <Segmented value={ui.viewMode} onChange={(v) => setUI({ viewMode: v })} options={[{ id: 'immersive', label: '沉浸式角色模式' }, { id: 'compact', label: '精簡效率模式' }]} />
          </div>
          <div className="card p-5 space-y-3">
            <div className="label">動態效果</div>
            <Toggle checked={ui.reducedMotion} onChange={(v) => setUI({ reducedMotion: v })} label="降低動態效果（停用過場、星軌與角色浮動）" />
            <Toggle checked={ui.starfield} onChange={(v) => setUI({ starfield: v })} label="背景星塵與星軌" />
            <Toggle checked={ui.rightPanelOpen} onChange={(v) => setUI({ rightPanelOpen: v })} label="顯示右側即時監控面板" />
            <Toggle checked={ui.sidebarCollapsed} onChange={(v) => setUI({ sidebarCollapsed: v })} label="收合左側導覽列" />
            <label className="flex items-center gap-3 text-[13px]">監控面板寬度<input type="range" min={280} max={560} value={ui.rightPanelWidth} onChange={(e) => setUI({ rightPanelWidth: Number(e.target.value) })} className="flex-1 accent-[rgb(var(--gold))]" /><span className="tabular-nums w-12">{ui.rightPanelWidth}px</span></label>
          </div>
        </div>
      )}

      {tab === 'cli' && (
        <div className="space-y-4">
          <RemoteAccessCard />
          <div className="card p-4 flex gap-3 text-[12.5px] leading-relaxed">
            <ShieldCheck size={18} className="text-ok shrink-0 mt-0.5" />
            <div>本應用使用各服務的<strong>官方帳號登入機制</strong>：不要求 API Key、不讀取或擷取瀏覽器 Cookie、不在前端儲存明文登入憑證。本機 Bridge 讀取官方 CLI 安裝、登入及額度狀態，並依使用者手動送出的聊天室訊息執行限制模式的文字對話；登入仍由官方 CLI 處理。</div>
          </div>
          <div className="card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><div className="font-serif text-[16px]">額度監控模式</div><p className="text-[12px] text-muted mt-1">本機 Bridge 每 5 分鐘查詢官方 CLI，會議與任務及排程皆使用真實服務。</p></div><span className="chip text-ok">真實監控</span></div>
            <p className="text-[12px] text-muted">本機需在專案根目錄開啟兩個終端機：<code>npm run bridge</code> 與 <code>npm run dev</code>，再開啟 localhost:5173。每 5 分鐘更新已啟用自動更新的成員。</p>
            <p className="text-[12px] text-muted">Claude 的額度需要選用 README 的 Statusline 快取設定；若未設定或資料逾期，只顯示無法讀取。</p>
            <button className="btn" disabled={!ui.liveMonitor} onClick={() => void Promise.all(['codex-cli', 'claude-code-cli', 'antigravity-cli'].map(kind => s.syncAdapter(kind, true)))}><RefreshCw size={13} />更新所有額度</button>
          </div>
          <div className="grid xl:grid-cols-2 gap-4">{adapters.map((a) => <AdapterCard key={a.kind} a={a} />)}</div>
        </div>
      )}

      {tab === 'live2d' && (
        <div className="space-y-4">
          <div className="card p-4 flex gap-3 text-[12.5px]"><AlertTriangle size={16} className="text-gold shrink-0 mt-0.5" />目前角色以上傳的靜態角色設定圖展示，並非可操控的 Live2D 模型。架構已預留 PixiJS 與 Live2D Cubism SDK 的整合介面（src/services/live2d.ts）。</div>
          <div className="card overflow-x-auto">
            <table className="w-full text-[12.5px] min-w-[760px]">
              <thead><tr className="text-left text-muted border-b border-line/70">{['角色', '模型路徑（*.model3.json）', '動作檔', '縮放', '隱藏', '靜音', '動畫'].map((h) => <th key={h} className="font-normal px-4 py-2.5">{h}</th>)}</tr></thead>
              <tbody>{members.map((m) => { const l = m.live2d; const set = (p: Partial<typeof l>) => updateMember(m.id, { live2d: { ...l, ...p } }); return (
                <tr key={m.id} className="border-b border-line/40 last:border-0">
                  <td className="px-4 py-2.5"><div className="flex items-center gap-2"><Avatar member={m} size={26} />{m.name}</div></td>
                  <td className="px-4"><input className="input h-8 font-mono text-[11.5px]" placeholder="未設定" value={l.modelPath ?? ''} onChange={(e) => set({ modelPath: e.target.value || null })} /></td>
                  <td className="px-4"><input className="input h-8 font-mono text-[11.5px]" placeholder="未設定" value={l.motionsPath ?? ''} onChange={(e) => set({ motionsPath: e.target.value || null })} /></td>
                  <td className="px-4"><input type="range" min={.6} max={1.6} step={.05} value={l.scale} onChange={(e) => set({ scale: Number(e.target.value) })} className="w-24 accent-[rgb(var(--gold))]" /></td>
                  <td className="px-4"><Toggle checked={l.hidden} onChange={(v) => set({ hidden: v })} /></td>
                  <td className="px-4"><Toggle checked={l.muted} onChange={(v) => set({ muted: v })} /></td>
                  <td className="px-4"><Toggle checked={l.animationsEnabled} onChange={(v) => set({ animationsEnabled: v })} /></td>
                </tr>
              ) })}</tbody>
            </table>
          </div>
          <p className="text-[11.5px] text-muted">設定模型路徑不會載入模型：Cubism SDK 尚未整合，畫面仍顯示靜態立繪。</p>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2"><HardDrive size={16} className="text-gold" /><span className="font-serif text-[15px]">本機儲存</span></div>
            <p className="text-[12.5px] text-muted">示範資料與介面設定保存於瀏覽器 localStorage（鍵名 astral-studio:v1）。未來將改由 SQLite 本機資料庫保存。</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={exportData}><Download size={13} />匯出 JSON</button>
              <input ref={imp} type="file" accept="application/json" className="hidden" onChange={(e) => { importData(e.target.files?.[0]); e.target.value = '' }} />
              <button className="btn" onClick={() => imp.current?.click()}><Upload size={13} />匯入 JSON</button>
              <button className="btn btn-danger" onClick={() => setConfirmReset(true)}><RefreshCw size={13} />重設示範資料</button>
            </div>
          </div>
          <div className="card p-5 space-y-2 text-[12.5px]">
            <div className="flex items-center gap-2"><KeyRound size={16} className="text-gold" /><span className="font-serif text-[15px]">憑證與隱私</span></div>
            <ul className="list-disc pl-5 text-muted space-y-1">
              <li>前端不保存任何 API Key、權杖、密碼或 Cookie。</li>
              <li>執行紀錄、會議訊息與對話寫入前會自動遮蔽疑似憑證的字串。</li>
              <li>共用記憶預設為私人，需手動勾選可存取的 AI。</li>
              <li>匯出檔不包含使用者上傳的自訂形象圖片。</li>
            </ul>
          </div>
        </div>
      )}

      {tab === 'arch' && (
        <div className="card p-6">
          <div className="font-serif text-[16px] mb-3">預留整合架構</div>
          <pre className="font-mono text-[12px] leading-relaxed bg-[#191920] text-[#D8D4CB] rounded-xl p-5 overflow-x-auto">{`┌──────────────── Electron 桌面封裝（預留）────────────────┐
│  React + TypeScript + Vite 前端（本專案）                  │
│    ├─ Zustand 狀態　├─ React Flow 工作流　├─ Recharts 報表  │
│    └─ services/adapters.ts ── HTTP proxy ──┐               │
│                                            ▼               │
│  本機 Bridge：Node.js（127.0.0.1:7820，額度＋獨立聊天）│
│    ├─ CLI 狀態監控：codex ／ claude ／ agy          │
│    ├─ 本機持久化排程與記憶                               │
│    ├─ 本地模型：HTTP 推論伺服器                              │
│    ├─ 排程器：尚未整合背景執行                │
│    └─ SQLite：預留，尚未整合                        │
└──────────────────────────────────────────────────────────────┘`}</pre>
          <div className="grid md:grid-cols-3 gap-4 mt-5 text-[12.5px]">
            <div><div className="label mb-1">前端介面</div><span className="font-mono text-muted">CliAdapter・Live2DRenderer・BridgeClient</span></div>
            <div><div className="label mb-1">目前狀態</div><span className="text-muted">本機 Bridge 支援額度監控及獨立文字對話；專案檔案寫入與自動任務執行尚未整合。</span></div>
            <div><div className="label mb-1">資料標示</div><span className="text-muted">即時／快取／示範／未登入／未連線／無法讀取／待串接</span></div>
          </div>
        </div>
      )}
      <Confirm open={confirmReset} onClose={() => setConfirmReset(false)} title="重設示範資料？" body="所有任務、專案、記憶、會議與工作流將還原為初始示範內容，您的修改會遺失。" danger confirmText="重設" onConfirm={() => { resetDemo(); notify({ title: '已重設示範資料', body: '', level: 'info' }) }} />
    </div>
  )
}
