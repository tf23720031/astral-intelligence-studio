import { ArrowUpRight, Cpu, MessageCircle, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import type { AdapterKind, Member } from '../types'
import { Portrait } from '../components/Portrait'
import { Confirm, Field, Modal, PageHeader, SourceBadge, StateDot, Toggle } from '../components/ui'
import { QuotaCompact } from '../components/QuotaPanel'
import { STATE_LABEL } from '../lib/labels'
import { uid } from '../data/mock'
import { cn } from '../lib/utils'

const PALETTES = [
  { primary: '#A7B8A0', deep: '#3D4A3A', accent: '#DCE3D6' }, { primary: '#B9A6CF', deep: '#4A3D5C', accent: '#E4DCEC' },
  { primary: '#C9A68D', deep: '#5A4032', accent: '#EADBCF' }, { primary: '#9AB3BD', deep: '#2F444C', accent: '#D7E3E7' },
]

function AddMember({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addMember, notify } = useStudio()
  const [f, setF] = useState({ name: '', codename: '', role: '', kind: 'local-model' as AdapterKind, model: '', endpoint: 'http://127.0.0.1:11434', palette: 0 })
  const save = () => {
    if (!f.name.trim()) return
    const isLocal = f.kind === 'local-model'
    const m: Member = {
      id: uid('mb'), name: f.name.trim(), codename: f.codename || (isLocal ? 'Local' : 'Custom'), role: f.role || '自訂職務',
      model: f.model || '未設定', availableModels: [f.model || '未設定'], adapter: f.kind, palette: PALETTES[f.palette],
      personality: '', systemPrompt: '', skills: [], permissions: ['read_files', 'read_memory'], enabled: true, dispatchPaused: true,
      state: 'offline', currentTaskId: null, completedToday: 0, pendingSubtasks: 0, workMinutesToday: 0,
      loginStatus: isLocal ? 'unknown' : 'pending', cliStatus: isLocal ? 'disconnected' : 'pending',
      quota: { plan: isLocal ? '本地執行（無平台額度）' : '待確認', source: isLocal ? 'disconnected' : 'pending_integration', lastSyncAt: null, autoRefresh: false, reservePct: 0, warnBelowPct: 20, windows: [] },
      portraits: {}, live2d: { modelPath: null, motionsPath: null, scale: 1, offsetX: 0, offsetY: 0, hidden: false, muted: true, animationsEnabled: true },
      isPlaceholder: true, isLocal,
    }
    addMember(m)
    notify({ title: '已新增成員', body: `${m.name} 已加入團隊，預設暫停派發，連線後再啟用。`, level: 'success' })
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} eyebrow="New member" title="新增 AI 成員" footer={<><button className="btn" onClick={onClose}>取消</button><button className="btn btn-primary" onClick={save} disabled={!f.name.trim()}>新增</button></>}>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="名稱"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="例如：Lumen" /></Field>
        <Field label="代號"><input className="input" value={f.codename} onChange={(e) => setF({ ...f, codename: e.target.value })} /></Field>
        <Field label="職務" className="sm:col-span-2"><input className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder="例如：翻譯與校對" /></Field>
        <Field label="連線類型">
          <select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as AdapterKind })}>
            <option value="local-model">自訂本地模型</option><option value="codex-cli">OpenAI Codex CLI</option><option value="claude-code-cli">Claude Code CLI</option><option value="antigravity-cli">Google Antigravity CLI</option>
          </select>
        </Field>
        <Field label="模型名稱"><input className="input" value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} placeholder="例如：llama-3.1-8b" /></Field>
        {f.kind === 'local-model' && <Field label="推論伺服器位址" hint="僅保存位址，不保存任何憑證" className="sm:col-span-2"><input className="input font-mono" value={f.endpoint} onChange={(e) => setF({ ...f, endpoint: e.target.value })} /></Field>}
        <Field label="代表色" className="sm:col-span-2">
          <div className="flex gap-2">{PALETTES.map((p, i) => <button key={i} onClick={() => setF({ ...f, palette: i })} className="w-8 h-8 rounded-full border-2 transition" style={{ background: p.primary, borderColor: f.palette === i ? 'rgb(var(--ink))' : 'transparent' }} aria-label={`色票 ${i + 1}`} />)}</div>
        </Field>
      </div>
      <p className="text-[11.5px] text-muted mt-3">新成員預設為「暫停派發」，並以預留形象顯示；可在成員頁上傳自訂形象。</p>
    </Modal>
  )
}

export default function Team() {
  const { members, updateMember, removeMember, tasks } = useStudio()
  const openChat = useTransient((s) => s.openChat)
  const [adding, setAdding] = useState(false)
  const [del, setDel] = useState<Member | null>(null)

  return (
    <div>
      <PageHeader eyebrow="The Ensemble" title="AI 團隊" desc="每位成員都是事務所的虛擬員工：擁有自己的職務、個性、權限與額度。點擊卡片進入員工檔案。"
        actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={14} />新增成員</button>} />
      <div className="grid gap-x-5 gap-y-4 grid-cols-[repeat(auto-fill,minmax(270px,1fr))]">
        {members.map((m, i) => {
          const t = tasks.find((x) => x.id === m.currentTaskId)
          return (
            <article key={m.id} data-reveal="tilt" data-reveal-delay={(i % 4) * .1}
              className="card group flex flex-col overflow-visible mt-6">
              <Link to={`/team/${m.id}`} className="relative block h-[300px] -mt-10" aria-label={`${m.name} 員工檔案`}>
                {/* 多邊形碎片背板 */}
                <div className={cn('absolute inset-x-3 top-10 bottom-0 overflow-hidden transition-[clip-path] duration-700', i % 2 ? 'poly-shard-b' : 'poly-shard-a')}
                  style={{ background: `linear-gradient(165deg, ${m.palette.primary}, ${m.palette.deep})` }}>
                  {m.portraits.full && <img src={m.portraits.full} alt="" aria-hidden draggable={false} className="w-full h-full object-cover opacity-40 mix-blend-luminosity scale-110 transition-transform duration-[1.2s] group-hover:scale-125" />}
                  <div className="absolute inset-0 grid-lines opacity-60" />
                  <span className="absolute left-4 bottom-10 font-display text-[72px] leading-none text-white/30 select-none">0{i + 1}</span>
                </div>
                {/* 去背立繪突破框線；無去背素材時以半身像呈現 */}
                {m.portraits.cutout && !m.customPortrait ? (
                  <img src={m.portraits.cutout} alt={`${m.name} 立繪`} draggable={false}
                    className={cn('absolute left-1/2 -translate-x-1/2 bottom-0 h-[100%] w-auto object-contain cutout-shadow hover-pop select-none', !m.enabled && 'grayscale')} />
                ) : (
                  <div className="absolute inset-x-3 top-10 bottom-0 poly-shard-a overflow-hidden">
                    <Portrait member={m} variant="bust" framed={false} className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.04]" imgClassName={!m.enabled ? 'grayscale' : ''} />
                  </div>
                )}
                {m.portraits.chibi && <img src={m.portraits.chibi} alt="" aria-hidden draggable={false} className="absolute right-2 bottom-3 w-[64px] anim-wobble drop-shadow-[0_6px_8px_rgba(0,0,0,.3)]" style={{ animationDelay: `${i * -.7}s` }} />}
                <div className="absolute left-5 top-14 chip bg-surface/90"><StateDot state={m.state} />{STATE_LABEL[m.state]}</div>
                {m.cliStatus === 'pending' && <div className="absolute right-5 top-14 chip bg-surface/90 border-berry/60 text-berry">待串接</div>}
                {m.isLocal && <div className="absolute right-5 top-14 chip bg-surface/90"><Cpu size={11} />本地模型</div>}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" />
              </Link>
              <div className="px-5 pb-5 -mt-4 relative z-10 flex-1 flex flex-col">
                <div className="eyebrow">{m.codename}</div>
                <div className="flex items-center justify-between">
                  <Link to={`/team/${m.id}`} className="font-serif text-[20px] hover:text-gold transition">{m.name}</Link>
                  <span className="w-3 h-3 rounded-full" style={{ background: m.palette.primary }} />
                </div>
                <div className="text-[12.5px] text-muted">{m.role}</div>
                <div className="text-[12px] mt-2 truncate">{t ? <>目前：{t.title}</> : <span className="text-muted">無進行中任務</span>}</div>
                <div className="flex flex-wrap gap-1 mt-2">{m.skills.slice(0, 4).map((s) => <span key={s} className="chip">{s}</span>)}</div>
                <div className="mt-3"><QuotaCompact member={m} /></div>
                <div className="flex-1" />
                <div className="hairline my-3" />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-1.5">
                    <Toggle checked={m.enabled} onChange={(v) => updateMember(m.id, { enabled: v, state: v ? (m.cliStatus === 'connected' ? 'idle' : 'offline') : 'offline' })} label="啟用" />
                    <Toggle checked={!m.dispatchPaused} onChange={(v) => updateMember(m.id, { dispatchPaused: !v })} label="接受派發" disabled={m.cliStatus === 'pending'} />
                  </div>
                  <div className="flex gap-1">
                    <button className="btn btn-icon" onClick={() => openChat(m.id)} aria-label="對話"><MessageCircle size={14} /></button>
                    <Link to={`/team/${m.id}`} className="btn btn-icon" aria-label="員工檔案"><ArrowUpRight size={14} /></Link>
                    {(m.isPlaceholder && m.id !== 'lucian') && <button className="btn btn-icon btn-danger" onClick={() => setDel(m)} aria-label="移除"><Trash2 size={14} /></button>}
                  </div>
                </div>
                {m.quota.source !== 'demo' && <div className="mt-2"><SourceBadge source={m.quota.source} /></div>}
              </div>
            </article>
          )
        })}
      </div>
      <AddMember open={adding} onClose={() => setAdding(false)} />
      <Confirm open={!!del} onClose={() => setDel(null)} title={`移除 ${del?.name}？`} body="移除後，此成員的設定與對話紀錄將從本機刪除，已指派的任務會保留但需重新指派。" danger confirmText="移除"
        onConfirm={() => del && removeMember(del.id)} />
    </div>
  )
}
