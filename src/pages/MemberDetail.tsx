import { motion } from 'framer-motion'
import { ArrowLeft, EyeOff, FileText, ImageUp, MessageCircle, Move, RotateCcw, Save, VolumeX, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bar as RBar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import type { Member, MemberState, Permission } from '../types'
import { Portrait } from '../components/Portrait'
import { QuotaPanel } from '../components/QuotaPanel'
import { Markdown } from '../components/Markdown'
import { DemoStamp, EmptyState, Field, Segmented, StateDot, Tabs, Toggle } from '../components/ui'
import { PERMISSION_LABEL, STATE_LABEL, STATUS_LABEL } from '../lib/labels'
import { MOTION_MAP } from '../services/live2d'
import { cn, fmtDateTime, relTime } from '../lib/utils'
import { taskProgress } from '../lib/progress'

type View = 'full' | 'cutout' | 'bust' | 'chibi' | 'sheet'

function Stage({ m }: { m: Member }) {
  const { updateMember, notify } = useStudio()
  const [view, setView] = useState<View>('full')
  const [preview, setPreview] = useState<MemberState>(m.state)
  const box = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const l2 = m.live2d
  const setL2 = (p: Partial<Member['live2d']>) => updateMember(m.id, { live2d: { ...l2, ...p } })

  const upload = (f: File | undefined) => {
    if (!f) return
    if (!/^image\//.test(f.type)) { notify({ title: '格式不支援', body: '請選擇圖片檔。', level: 'warning' }); return }
    if (f.size > 3 * 1024 * 1024) { notify({ title: '檔案過大', body: '請使用 3MB 以下的圖片。', level: 'warning' }); return }
    const r = new FileReader()
    r.onload = () => { updateMember(m.id, { customPortrait: String(r.result) }); notify({ title: '已替換形象', body: '圖片依原始比例顯示，不會拉伸。', level: 'success' }) }
    r.readAsDataURL(f)
  }

  return (
    <div className="card card-ornament overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-4">
        <Segmented size="sm" value={view} onChange={setView} options={[{ id: 'full', label: '全身' }, ...(m.portraits.cutout ? [{ id: 'cutout' as const, label: '去背' }] : []), { id: 'bust', label: '半身' }, { id: 'chibi', label: 'Q 版' }, { id: 'sheet', label: '設定圖' }]} />
        <span className="chip" title="目前使用靜態角色設定圖">靜態立繪</span>
      </div>
      <div ref={box} className="relative h-[520px] mt-3 mx-4 rounded-xl overflow-hidden border border-line/60" style={{ background: `radial-gradient(90% 70% at 50% 30%, ${m.palette.primary}30, transparent 70%)` }}>
        {l2.hidden ? (
          <div className="absolute inset-0 grid place-items-center text-muted text-[13px]">角色已隱藏</div>
        ) : (
          <motion.div drag dragConstraints={box} dragMomentum={false} onDragEnd={(_, i) => setL2({ offsetX: l2.offsetX + i.offset.x, offsetY: l2.offsetY + i.offset.y })}
            key={`${view}-${l2.offsetX}-${l2.offsetY}`} style={{ x: l2.offsetX, y: l2.offsetY }}
            className="absolute inset-0 cursor-grab active:cursor-grabbing">
            <div className={cn('w-full h-full', l2.animationsEnabled && view !== 'sheet' && 'anim-breathe')} style={{ transform: `scale(${l2.scale})`, transformOrigin: 'center bottom' }}>
              <Portrait member={m} variant={view} framed={false} className="w-full h-full p-3" imgClassName={cn(preview === 'offline' && 'grayscale opacity-60', preview === 'failed' && 'sepia-[.3]')} />
            </div>
          </motion.div>
        )}
        <div className="absolute left-3 bottom-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="chip bg-surface/90"><Move size={11} />可拖曳・可縮放</span>
          <span className="chip bg-surface/90">預覽動作：{MOTION_MAP[preview].group}</span>
        </div>
      </div>
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <span className="text-[12px] text-muted w-10">縮放</span>
          <input type="range" min={.6} max={1.6} step={.05} value={l2.scale} onChange={(e) => setL2({ scale: Number(e.target.value) })} className="flex-1 accent-[rgb(var(--gold))]" />
          <span className="text-[12px] tabular-nums w-10 text-right">{Math.round(l2.scale * 100)}%</span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Toggle checked={l2.hidden} onChange={(v) => setL2({ hidden: v })} label="隱藏角色" />
          <Toggle checked={l2.muted} onChange={(v) => setL2({ muted: v })} label="靜音" />
          <Toggle checked={l2.animationsEnabled} onChange={(v) => setL2({ animationsEnabled: v })} label="角色動畫" />
        </div>
        <Field label="狀態動作預覽（Live2D 載入後播放對應動作組）">
          <select className="input" value={preview} onChange={(e) => setPreview(e.target.value as MemberState)}>
            {Object.entries(MOTION_MAP).map(([k, v]) => <option key={k} value={k}>{STATE_LABEL[k as MemberState]} — {v.desc}</option>)}
          </select>
        </Field>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
          <button className="btn" onClick={() => fileRef.current?.click()}><ImageUp size={13} />替換素材</button>
          {m.customPortrait && <button className="btn" onClick={() => updateMember(m.id, { customPortrait: undefined })}><RotateCcw size={13} />還原原始形象</button>}
          <button className="btn" onClick={() => setL2({ scale: 1, offsetX: 0, offsetY: 0 })}><RotateCcw size={13} />重設位置</button>
        </div>
        <div className="rounded-lg border border-dashed border-line px-3 py-2.5 text-[11.5px] text-muted leading-relaxed">
          <div className="text-ink text-[12px] mb-0.5">Live2D 模型（預留）</div>
          模型路徑：<span className="font-mono">{l2.modelPath ?? '未設定（*.model3.json）'}</span><br />
          目前顯示的是靜態角色設定圖，並非可操控的 Live2D 模型。整合 PixiJS 與 Cubism SDK 後，會依工作狀態播放對應動作。
        </div>
      </div>
    </div>
  )
}

export default function MemberDetail() {
  const { id } = useParams()
  const { members, tasks, files, memberChats, updateMember, updateTask, notify } = useStudio()
  const openChat = useTransient((s) => s.openChat)
  const m = members.find((x) => x.id === id)
  const [tab, setTab] = useState<'profile' | 'tasks' | 'quota' | 'stats' | 'chat'>('profile')
  const [draft, setDraft] = useState<Member | null>(m ?? null)
  const [assign, setAssign] = useState('')
  useEffect(() => { setDraft(m ?? null) }, [m?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!m || !draft) return <div className="card"><EmptyState title="找不到這位成員" action={<Link to="/team" className="btn">返回 AI 團隊</Link>} /></div>

  const mine = tasks.filter((t) => t.assignees.includes(m.id))
  const history = mine.filter((t) => t.status === 'done' || t.status === 'failed')
  const current = tasks.find((t) => t.id === m.currentTaskId)
  const recentFiles = files.filter((f) => f.author === m.id && f.kind === 'file')
  const dirty = JSON.stringify({ ...draft, quota: null, live2d: null, state: null }) !== JSON.stringify({ ...m, quota: null, live2d: null, state: null })
  const save = () => { updateMember(m.id, { name: draft.name, role: draft.role, model: draft.model, skills: draft.skills, permissions: draft.permissions, personality: draft.personality, systemPrompt: draft.systemPrompt }); notify({ title: '已儲存成員設定', body: m.name, level: 'success' }) }
  const togglePerm = (p: Permission) => setDraft({ ...draft, permissions: draft.permissions.includes(p) ? draft.permissions.filter((x) => x !== p) : [...draft.permissions, p] })

  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 86400000); return { d: d.toLocaleDateString('zh-TW', { weekday: 'short' }), h: m.cliStatus === 'pending' ? 0 : Math.round(((m.workMinutesToday / 60) * (0.5 + ((i * 37 + m.id.length * 11) % 10) / 10)) * 10) / 10 } })

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 text-[13px]"><Link to="/team" className="btn btn-ghost h-7"><ArrowLeft size={14} />AI 團隊</Link><span className="text-muted">/</span><span>{m.name}</span></div>
      <div className="grid lg:grid-cols-[340px_1fr] 2xl:grid-cols-[400px_1fr] gap-6">
        <div className="space-y-4"><Stage m={m} /></div>
        <div className="min-w-0">
          <div className="card card-ornament p-6 mb-5 overflow-hidden" data-parallax-root style={{ background: `linear-gradient(110deg, ${m.palette.primary}1c, transparent 50%), rgb(var(--surface))` }}>
            {/* 半身原畫以多邊形斜切嵌入，搭配描邊大字與 Q 版貼紙 */}
            <div className="absolute right-0 top-0 bottom-0 w-[46%] hidden md:block pointer-events-none" aria-hidden>
              <div className="absolute inset-0 poly-shard-b anim-morph overflow-hidden" style={{ background: m.palette.deep }}>
                {(m.customPortrait ?? m.portraits.bust) && <img src={m.customPortrait ?? m.portraits.bust} alt="" className="w-full h-full object-cover object-top opacity-90" data-parallax="-.15" />}
                <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, rgb(var(--surface)) 0%, rgb(var(--surface) / .55) 30%, transparent 70%)` }} />
              </div>
              <span className="absolute right-6 top-6 w-10 h-10 poly-diamond anim-float-r" style={{ background: m.palette.primary }} />
              <span className="absolute right-20 bottom-8 w-5 h-5 poly-tri anim-float-r" style={{ background: m.palette.accent, animationDelay: '-2s' }} />
              {m.portraits.chibi && <img src={m.portraits.chibi} alt="" className="absolute right-3 bottom-3 w-[76px] anim-wobble drop-shadow-[0_6px_8px_rgba(0,0,0,.3)]" />}
            </div>
            <div className="absolute left-4 -bottom-8 font-display text-[110px] leading-none text-outline-ink select-none pointer-events-none whitespace-nowrap" data-parallax=".2" aria-hidden>{m.codename}</div>
            <div className="relative flex flex-wrap items-start justify-between gap-4 md:pr-[40%]">
              <div>
                <div className="eyebrow">{m.codename}・Employee file</div>
                <h1 className="font-serif text-[32px] leading-tight">{m.name}</h1>
                <div className="text-muted text-[13px]">{m.role}</div>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="chip"><StateDot state={m.state} />{STATE_LABEL[m.state]}</span>
                  <span className="chip">{m.model}</span>
                  {m.companion && <span className="chip">夥伴：{m.companion}</span>}
                  {m.cliStatus === 'pending' && <span className="chip border-berry/60 text-berry">待串接・不可派發</span>}
                </div>
              </div>
              <div className="flex flex-col gap-2 items-end">
                <div className="flex gap-2">
                  <button className="btn" onClick={() => openChat(m.id)}><MessageCircle size={14} />專屬對話</button>
                  <button className="btn btn-primary" onClick={save} disabled={!dirty}><Save size={14} />儲存設定</button>
                </div>
                <div className="flex gap-4 mt-1">
                  <Toggle checked={m.enabled} onChange={(v) => updateMember(m.id, { enabled: v })} label="啟用" />
                  <Toggle checked={m.dispatchPaused} onChange={(v) => updateMember(m.id, { dispatchPaused: v })} label="暫停派發" disabled={m.cliStatus === 'pending'} />
                </div>
              </div>
            </div>
            <div className="relative grid grid-cols-2 2xl:grid-cols-4 gap-3 mt-5 md:mr-[42%]">
              {[['今日完成', m.completedToday], ['待處理子任務', m.pendingSubtasks], ['今日工作時間', `${Math.floor(m.workMinutesToday / 60)}h ${m.workMinutesToday % 60}m`], ['指派任務', mine.length]].map(([k, v]) => (
                <div key={k as string} className="poly-cut-sm border border-line/60 px-3 py-2.5 bg-surface/85 backdrop-blur-sm"><div className="label">{k}</div><div className="font-display text-[24px] leading-none mt-1" {...(typeof v === 'number' ? { 'data-count': true } : {})}>{v}</div></div>
              ))}
            </div>
          </div>

          <Tabs value={tab} onChange={setTab} className="mb-4" tabs={[{ id: 'profile', label: '檔案與設定' }, { id: 'tasks', label: '任務' }, { id: 'quota', label: '額度監控' }, { id: 'stats', label: '統計與產出' }, { id: 'chat', label: '對話紀錄' }]} />

          {tab === 'profile' && (
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="card p-5 space-y-3">
                <Field label="名稱"><input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
                <Field label="職務"><input className="input" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} /></Field>
                <Field label="目前模型">
                  <select className="input" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })}>{m.availableModels.map((x) => <option key={x}>{x}</option>)}</select>
                </Field>
                <Field label="技能與專長（以逗號分隔）"><input className="input" value={draft.skills.join('、')} onChange={(e) => setDraft({ ...draft, skills: e.target.value.split(/[,、，]/).map((s) => s.trim()).filter(Boolean) })} /></Field>
                <div>
                  <div className="text-[12px] text-muted mb-1.5">工作權限</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(PERMISSION_LABEL) as Permission[]).map((p) => (
                      <label key={p} className={cn('flex items-center gap-2 rounded-lg border px-2.5 h-8 text-[12.5px] cursor-pointer transition', draft.permissions.includes(p) ? 'border-gold/60 bg-gold/10' : 'border-line/70')}>
                        <input type="checkbox" checked={draft.permissions.includes(p)} onChange={() => togglePerm(p)} className="accent-[rgb(var(--gold))]" />{PERMISSION_LABEL[p]}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="card p-5 space-y-3">
                <Field label="個性"><textarea className="input min-h-[100px]" value={draft.personality} onChange={(e) => setDraft({ ...draft, personality: e.target.value })} /></Field>
                <Field label="系統指令" hint="指令僅保存於本機，不包含任何憑證"><textarea className="input min-h-[200px] font-mono text-[12px]" value={draft.systemPrompt} onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })} /></Field>
              </div>
            </div>
          )}

          {tab === 'tasks' && (
            <div className="space-y-5">
              <div className="card p-5">
                <div className="label mb-2">當前任務</div>
                {current ? (
                  <div>
                    <div className="font-serif text-[16px]">{current.title}</div>
                    <div className="text-[12.5px] text-muted mt-0.5">{current.instruction}</div>
                    <div className="mt-3 space-y-1">{current.steps.map((s) => <div key={s.id} className="flex items-center gap-2 text-[12.5px]"><span className={cn('w-3.5 h-3.5 rounded-full border grid place-items-center', s.done ? 'bg-gold border-gold' : 'border-line')} />{s.title}{s.verified && <span className="chip h-4 text-[10px]">已驗收</span>}</div>)}</div>
                    <div className="text-[11.5px] text-muted mt-2">{taskProgress(current).basis}</div>
                  </div>
                ) : <div className="text-muted text-[13px]">目前沒有進行中任務</div>}
                <div className="hairline my-4" />
                <div className="label mb-2">手動指定任務</div>
                <div className="flex gap-2">
                  <select className="input" value={assign} onChange={(e) => setAssign(e.target.value)} disabled={m.cliStatus === 'pending'}>
                    <option value="">選擇任務…</option>
                    {tasks.filter((t) => !['done', 'failed'].includes(t.status)).map((t) => <option key={t.id} value={t.id}>{t.title}（{STATUS_LABEL[t.status]}）</option>)}
                  </select>
                  <button className="btn btn-primary" disabled={!assign} onClick={() => {
                    const t = tasks.find((x) => x.id === assign)!
                    updateTask(t.id, { assignees: Array.from(new Set([...t.assignees, m.id])), status: t.status === 'unassigned' ? 'todo' : t.status })
                    updateMember(m.id, { currentTaskId: t.id, pendingSubtasks: m.pendingSubtasks + 1 })
                    notify({ title: '已指派任務', body: `「${t.title}」→ ${m.name}`, level: 'success' }); setAssign('')
                  }}>指派</button>
                </div>
                {m.cliStatus === 'pending' && <p className="text-[11.5px] text-berry mt-2">此成員尚未串接，無法指派任務。</p>}
              </div>
              <div className="card p-5">
                <div className="label mb-2">任務歷史</div>
                {history.length === 0 ? <EmptyState compact title="尚無歷史任務" /> : (
                  <div className="divide-y divide-line/50">{history.map((t) => (
                    <div key={t.id} className="flex items-center justify-between py-2 text-[13px]"><span>{t.title}</span><span className="flex items-center gap-2 text-[11.5px] text-muted">{fmtDateTime(t.updatedAt)}<span className={cn('chip', t.status === 'failed' && 'text-danger border-danger/50')}>{STATUS_LABEL[t.status]}</span></span></div>
                  ))}</div>
                )}
              </div>
            </div>
          )}

          {tab === 'quota' && <div className="card p-5"><QuotaPanel member={m} /></div>}

          {tab === 'stats' && (
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="card p-5">
                <div className="flex items-center justify-between mb-2"><div className="label">近 7 日工作時間（小時）</div><DemoStamp /></div>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={week}><XAxis dataKey="d" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} width={28} />
                      <Tooltip cursor={{ fill: 'rgb(var(--ink) / .04)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 8, fontSize: 12 }} />
                      <RBar dataKey="h" name="小時" fill={m.palette.primary} radius={[4, 4, 0, 0]} /></BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="card p-5">
                <div className="label mb-2">最近產出的檔案</div>
                {recentFiles.length === 0 ? <EmptyState compact title="尚無產出檔案" /> : recentFiles.map((f) => (
                  <Link to={`/files?id=${f.id}`} key={f.id} className="flex items-center gap-2 py-2 border-b border-line/40 last:border-0 text-[13px] hover:text-gold"><FileText size={14} className="text-muted" />{f.name}<span className="ml-auto text-[11px] text-muted">{relTime(f.updatedAt)}</span></Link>
                ))}
              </div>
            </div>
          )}

          {tab === 'chat' && (
            <div className="card p-5">
              <div className="flex justify-between items-center mb-3"><div className="label">專屬對話紀錄</div><button className="btn" onClick={() => openChat(m.id)}><MessageCircle size={13} />開啟對話視窗</button></div>
              {(memberChats[m.id] ?? []).length === 0 ? <EmptyState compact title="尚無對話" /> : (
                <div className="space-y-3">{(memberChats[m.id] ?? []).map((c) => (
                  <div key={c.id} className="border-l-2 pl-3" style={{ borderColor: c.author === 'owner' ? 'rgb(var(--ink))' : m.palette.primary }}>
                    <div className="text-[11px] text-muted">{c.author === 'owner' ? '所有者' : c.author === 'system' ? '系統' : m.name}・{fmtDateTime(c.at)}</div>
                    <Markdown text={c.content} />
                  </div>
                ))}</div>
              )}
            </div>
          )}
          <div className="flex gap-3 mt-4 text-[11.5px] text-muted"><span className="flex items-center gap-1"><Zap size={11} />設定即時保存於本機</span><span className="flex items-center gap-1"><EyeOff size={11} />不保存任何登入憑證</span><span className="flex items-center gap-1"><VolumeX size={11} />語音預設靜音</span></div>
        </div>
      </div>
    </div>
  )
}
