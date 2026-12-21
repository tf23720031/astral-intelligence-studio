import { AnimatePresence, motion } from 'framer-motion'
import { FileText, Hand, ListPlus, Paperclip, Pause, Play, Plus, Quote, Search, Send, Square, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import type { ChatMessage, Meeting, MeetingMode } from '../types'
import { Avatar, Portrait } from '../components/Portrait'
import { Markdown } from '../components/Markdown'
import { Confirm, EmptyState, Field, Modal, PageHeader } from '../components/ui'
import { MEETING_MODE_LABEL } from '../lib/labels'
import { cn, fmtTime, relTime } from '../lib/utils'
import { mockMeetingTurn, mockSummary } from '../services/mockReplies'

function NewMeeting({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { members, projects, createMeeting } = useStudio()
  const avail = members.filter((m) => m.cliStatus !== 'pending' && m.enabled)
  const [f, setF] = useState({ title: '', mode: 'brainstorm' as MeetingMode, participants: avail.map((m) => m.id), moderator: 'gpt', maxRounds: 3, projectId: '' })
  const create = () => {
    if (!f.title.trim() || f.participants.length < 2) return
    const id = createMeeting({ title: f.title, mode: f.mode, participants: f.participants, moderator: f.moderator || null, maxRounds: f.maxRounds, projectId: f.projectId || null,
      messages: [{ id: 'sys0', author: 'system', round: 1, at: new Date().toISOString(), content: `會議建立：**${MEETING_MODE_LABEL[f.mode]}**，最多 ${f.maxRounds} 輪。所有發言皆為模擬內容。` }] })
    onCreated(id); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} eyebrow="Convene the council" title="召開新會議" footer={<><button className="btn" onClick={onClose}>取消</button><button className="btn btn-primary" onClick={create} disabled={!f.title.trim() || f.participants.length < 2}>召開會議</button></>}>
      <div className="space-y-3">
        <Field label="會議主題"><input className="input" autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="例如：星圖配色方案比較" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="會議模式"><select className="input" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as MeetingMode })}>{Object.entries(MEETING_MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="最大討論輪數"><input type="number" min={1} max={10} className="input" value={f.maxRounds} onChange={(e) => setF({ ...f, maxRounds: Math.max(1, Math.min(10, Number(e.target.value))) })} /></Field>
          <Field label="主持人（負責總結）"><select className="input" value={f.moderator} onChange={(e) => setF({ ...f, moderator: e.target.value })}><option value="">不指定</option>{f.participants.map((id) => <option key={id} value={id}>{members.find((m) => m.id === id)?.name}</option>)}</select></Field>
          <Field label="關聯專案"><select className="input" value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}><option value="">無</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        </div>
        <Field label="參與成員（至少兩位）">
          <div className="flex flex-wrap gap-2">{members.map((m) => {
            const disabled = m.cliStatus === 'pending' || !m.enabled
            const on = f.participants.includes(m.id)
            return <button key={m.id} disabled={disabled} onClick={() => setF({ ...f, participants: on ? f.participants.filter((x) => x !== m.id) : [...f.participants, m.id] })}
              className={cn('flex items-center gap-2 rounded-full border pl-1 pr-3 h-9 text-[12.5px] disabled:opacity-40', on ? 'border-ink bg-ink text-bg' : 'border-line')}><Avatar member={m} size={26} ring={false} />{m.name}{disabled && <span className="text-[10.5px]">待串接</span>}</button>
          })}</div>
        </Field>
      </div>
    </Modal>
  )
}

export default function MeetingPage() {
  const { meetings, members, ui, updateMeeting, addMessage, deleteMeeting, addTask, notify } = useStudio()
  const fireCelebrate = useTransient((s) => s.fireCelebrate)
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const [text, setText] = useState('')
  const [quote, setQuote] = useState<ChatMessage | null>(null)
  const [attach, setAttach] = useState<NonNullable<ChatMessage['attachments']>>([])
  const [search, setSearch] = useState('')
  const [typing, setTyping] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const activeId = params.get('id') ?? meetings[0]?.id
  const mt = meetings.find((m) => m.id === activeId) as Meeting | undefined
  const nameOf = (id: string) => id === 'owner' ? '所有者' : id === 'system' ? '系統' : members.find((m) => m.id === id)?.name ?? id
  const shown = useMemo(() => (mt?.messages ?? []).filter((m) => !search || m.content.toLowerCase().includes(search.toLowerCase())), [mt?.messages, search])

  useEffect(() => { if (!search) scroller.current?.scrollTo({ top: 1e6, behavior: 'smooth' }) }, [mt?.messages.length, typing, search])
  const clear = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null } setTyping(null) }
  useEffect(() => clear, [activeId])

  /* 會議推進：目前發言者 → 佇列下一位 → 輪數 +1 → 達上限由主持人總結 */
  useEffect(() => {
    if (!mt || mt.status !== 'running' || ui.paused) return
    const speaker = mt.currentSpeaker ?? mt.participants[0]
    setTyping(speaker)
    timer.current = window.setTimeout(() => {
      const topic = mt.title
      addMessage(mt.id, { author: speaker, round: mt.round, content: mockMeetingTurn(speaker, mt.mode, topic, mt.round) })
      setTyping(null)
      if (mt.speakerQueue.length) {
        updateMeeting(mt.id, { currentSpeaker: mt.speakerQueue[0], speakerQueue: mt.speakerQueue.slice(1) })
      } else if (mt.round >= mt.maxRounds) {
        const mod = mt.moderator ?? mt.participants[0]
        const summary = mockSummary(topic, mt.participants.map(nameOf))
        addMessage(mt.id, { author: mod, round: mt.round, content: summary })
        updateMeeting(mt.id, { status: 'ended', currentSpeaker: null, speakerQueue: [], conclusion: summary })
        notify({ title: '會議已結束', body: `「${mt.title}」已由 ${nameOf(mod)} 總結。`, level: 'success' })
      } else {
        updateMeeting(mt.id, { round: mt.round + 1, currentSpeaker: mt.participants[0], speakerQueue: mt.participants.slice(1) })
      }
    }, 1600 + Math.random() * 1200)
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [mt?.id, mt?.status, mt?.currentSpeaker, mt?.round, mt?.messages.length, ui.paused]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!mt) return (
    <div>
      <PageHeader eyebrow="The Council" title="AI 會議室" />
      <div className="card"><EmptyState title="尚未召開任何會議" desc="選擇成員與會議模式，讓 AI 團隊共同討論。" action={<button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={14} />召開新會議</button>} /></div>
      <NewMeeting open={creating} onClose={() => setCreating(false)} onCreated={(id) => setParams({ id })} />
    </div>
  )

  const start = () => {
    if (mt.status === 'ended') return
    updateMeeting(mt.id, { status: 'running', currentSpeaker: mt.currentSpeaker ?? mt.participants[0], speakerQueue: mt.currentSpeaker ? mt.speakerQueue : mt.participants.slice(1) })
  }
  const pause = () => { clear(); updateMeeting(mt.id, { status: 'paused' }) }
  const interrupt = () => {
    if (!typing) return
    clear()
    addMessage(mt.id, { author: 'system', round: mt.round, content: `所有者中止了 **${nameOf(typing)}** 的發言。`, interrupted: true })
    const queue = mt.speakerQueue
    updateMeeting(mt.id, { status: 'paused', currentSpeaker: queue[0] ?? mt.participants[0], speakerQueue: queue.slice(1) })
  }
  const end = () => {
    clear()
    const mod = mt.moderator ?? mt.participants[0]
    const summary = mockSummary(mt.title, mt.participants.map(nameOf))
    addMessage(mt.id, { author: mod, round: mt.round, content: summary })
    updateMeeting(mt.id, { status: 'ended', currentSpeaker: null, speakerQueue: [], conclusion: summary })
  }
  const send = (asInstruction = false) => {
    if (!text.trim() && !attach.length) return
    addMessage(mt.id, { author: 'owner', round: mt.round, content: asInstruction ? `**【指令】** ${text}` : text, quoteId: quote?.id, attachments: attach.length ? attach : undefined })
    setText(''); setQuote(null); setAttach([])
  }
  const toTask = () => {
    const c = mt.conclusion ?? mt.messages.filter((m) => m.author !== 'system').slice(-1)[0]?.content ?? ''
    addTask({ title: `執行會議結論：${mt.title}`.slice(0, 40), instruction: c, projectId: mt.projectId, mode: 'orchestrated', assignees: mt.moderator ? [mt.moderator] : [], tags: ['會議'] })
    notify({ title: '已轉為工作任務', body: mt.title, level: 'success', link: '/tasks' }); fireCelebrate()
  }
  const onFiles = (fs: FileList | null) => {
    if (!fs) return
    Array.from(fs).slice(0, 4).forEach((f) => {
      const size = f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.ceil(f.size / 1e3)} KB`
      if (f.type.startsWith('image/') && f.size < 2e6) { const r = new FileReader(); r.onload = () => setAttach((a) => [...a, { name: f.name, kind: 'image', url: String(r.result), size }]); r.readAsDataURL(f) }
      else setAttach((a) => [...a, { name: f.name, kind: 'file', size }])
    })
  }
  const parts = mt.participants.map((id) => members.find((m) => m.id === id)).filter(Boolean) as typeof members

  return (
    <div>
      <PageHeader eyebrow="The Council" title="AI 會議室" desc="多位 AI 依序發言、互相回應，由主持人總結；可隨時插話、下指令或中止發言。所有發言目前為模擬內容。"
        actions={<button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={14} />召開新會議</button>} />
      <div className="grid xl:grid-cols-[250px_1fr] gap-5">
        <aside className="card p-2 h-fit xl:sticky xl:top-[84px]">
          <div className="label px-2 pt-2 pb-1">會議列表</div>
          {meetings.map((m) => (
            <button key={m.id} onClick={() => setParams({ id: m.id })} className={cn('w-full text-left rounded-lg px-3 py-2 transition', m.id === mt.id ? 'bg-gold/[.12]' : 'hover:bg-ink/[.04]')}>
              <div className="text-[13px] truncate">{m.title}</div>
              <div className="text-[11px] text-muted flex items-center gap-1.5"><span className={cn('w-1.5 h-1.5 rounded-full', m.status === 'running' ? 'bg-ok anim-pulse' : m.status === 'ended' ? 'bg-silver' : 'bg-gold')} />{MEETING_MODE_LABEL[m.mode]}・{relTime(m.createdAt)}</div>
            </button>
          ))}
        </aside>

        <div className="min-w-0 space-y-4">
          {/* 舞台 */}
          <section className="card card-ornament overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
              <div>
                <div className="eyebrow">{MEETING_MODE_LABEL[mt.mode]}・第 {mt.round} / {mt.maxRounds} 輪</div>
                <h2 className="font-serif text-[19px]">{mt.title}</h2>
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                <label className="flex items-center gap-1.5 text-[12px] text-muted mr-1">最大輪數<input type="number" min={mt.round} max={10} className="input h-7 w-14 px-2" value={mt.maxRounds} onChange={(e) => updateMeeting(mt.id, { maxRounds: Math.max(mt.round, Math.min(10, Number(e.target.value))) })} disabled={mt.status === 'ended'} /></label>
                {mt.status === 'running' ? <button className="btn" onClick={pause}><Pause size={13} />暫停</button> : <button className="btn btn-primary" onClick={start} disabled={mt.status === 'ended'}><Play size={13} />{mt.messages.length > 1 ? '繼續' : '開始'}討論</button>}
                <button className="btn" onClick={interrupt} disabled={!typing}><Hand size={13} />中止發言</button>
                <button className="btn" onClick={end} disabled={mt.status === 'ended'}><Square size={13} />結束會議</button>
                <button className="btn btn-gold" onClick={toTask} disabled={mt.messages.length < 2}><ListPlus size={13} />轉為任務</button>
                <button className="btn btn-ghost btn-icon text-danger" onClick={() => setConfirmDel(true)} aria-label="刪除會議"><Trash2 size={13} /></button>
              </div>
            </div>
            <div className="relative flex justify-center gap-6 md:gap-12 px-5 pt-4 pb-5 overflow-x-auto">
              {parts.map((m) => {
                const speaking = typing === m.id
                const next = mt.speakerQueue[0] === m.id || (!typing && mt.currentSpeaker === m.id)
                const waitIdx = mt.speakerQueue.indexOf(m.id)
                return (
                  <motion.div key={m.id} animate={{ scale: speaking ? 1.04 : 1, opacity: mt.status === 'ended' || speaking || !typing ? 1 : .6 }} className="relative flex flex-col items-center shrink-0">
                    <div className="relative">
                      {speaking && <motion.div layoutId="speaker-glow" className="absolute -inset-3 rounded-full blur-xl" style={{ background: m.palette.primary, opacity: .45 }} />}
                      <div className="relative w-[104px] h-[104px] md:w-[120px] md:h-[120px] rounded-full overflow-hidden border-2 bg-[#F3EFE8]" style={{ borderColor: speaking ? m.palette.primary : 'rgb(var(--line))' }}>
                        <Portrait member={m} variant="bust" framed={false} className="w-full h-full" />
                      </div>
                      {mt.moderator === m.id && <span className="absolute -top-1 -right-1 chip bg-surface border-gold text-gold h-5">主持</span>}
                    </div>
                    <div className="mt-2 text-[13px]">{m.name}</div>
                    <div className="text-[11px] h-4" style={{ color: speaking ? m.palette.primary : undefined }}>
                      {speaking ? '發言中…' : next && mt.status !== 'ended' ? '下一位' : waitIdx >= 0 ? `等待發言 #${waitIdx + 1}` : mt.status === 'ended' ? '' : '已發言'}
                    </div>
                  </motion.div>
                )
              })}
            </div>
            <div className="h-1 bg-ink/[.05]"><motion.div className="h-full bg-gold" animate={{ width: `${(Math.min(mt.round, mt.maxRounds) / mt.maxRounds) * 100}%` }} /></div>
          </section>

          {/* 聊天 */}
          <section className="card flex flex-col h-[620px]">
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-line/60">
              <div className="relative w-56"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input h-8 pl-7 text-[12px]" placeholder="搜尋訊息…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
              {search && <span className="text-[11.5px] text-muted">{shown.length} 則符合</span>}
              <span className="ml-auto text-[11.5px] text-muted">{mt.status === 'running' ? (ui.paused ? '全域已暫停' : '討論進行中') : mt.status === 'ended' ? '會議已結束' : '已暫停'}</span>
            </div>
            <div ref={scroller} className="flex-1 overflow-y-auto scroll-thin px-5 py-4 space-y-4">
              {shown.map((msg, i) => {
                const m = members.find((x) => x.id === msg.author)
                const q = msg.quoteId ? mt.messages.find((x) => x.id === msg.quoteId) : null
                const newRound = i > 0 && shown[i - 1].round !== msg.round
                if (msg.author === 'system') return <div key={msg.id} className="text-center"><span className="inline-block text-[11.5px] text-muted bg-ink/[.04] rounded-full px-3 py-1"><Markdown text={msg.content} className="!text-[11.5px] [&_p]:m-0" /></span></div>
                return (
                  <div key={msg.id}>
                    {newRound && <div className="flex items-center gap-3 my-3"><div className="hairline flex-1" /><span className="eyebrow">第 {msg.round} 輪</span><div className="hairline flex-1" /></div>}
                    <div className={cn('group flex gap-3', msg.author === 'owner' && 'flex-row-reverse')}>
                      {m ? <Avatar member={m} size={34} /> : <div className="w-[34px] h-[34px] rounded-full bg-ink text-bg grid place-items-center text-[11px] shrink-0">您</div>}
                      <div className={cn('max-w-[78%] min-w-0', msg.author === 'owner' && 'text-right')}>
                        <div className="text-[11.5px] text-muted mb-1">{nameOf(msg.author)}・{fmtTime(msg.at)}{m && ' ・模擬'}</div>
                        <div className={cn('inline-block text-left rounded-2xl px-4 py-2.5 border', msg.author === 'owner' ? 'bg-ink text-bg border-ink rounded-tr-sm' : 'bg-raised border-line/70 rounded-tl-sm')} style={m ? { borderLeft: `3px solid ${m.palette.primary}` } : undefined}>
                          {q && <div className={cn('text-[11.5px] border-l-2 border-gold pl-2 mb-1.5 line-clamp-2', msg.author === 'owner' ? 'text-bg/70' : 'text-muted')}>{nameOf(q.author)}：{q.content.replace(/[#*`>|]/g, '').slice(0, 80)}</div>}
                          {msg.author === 'owner' ? <Markdown text={msg.content} highlight={search} className="[&_strong]:text-gold" /> : <Markdown text={msg.content} highlight={search} />}
                          {msg.attachments && <div className="flex flex-wrap gap-2 mt-2">{msg.attachments.map((a, j) => a.kind === 'image' && a.url
                            ? <button key={j} onClick={() => setPreview(a.url!)}><img src={a.url} alt={a.name} className="h-20 rounded-lg border border-line object-cover" /></button>
                            : <span key={j} className="chip h-7"><FileText size={12} />{a.name}・{a.size}</span>)}</div>}
                        </div>
                        <button className="opacity-0 group-hover:opacity-100 transition text-[11px] text-muted hover:text-gold ml-2 mt-1 inline-flex items-center gap-1" onClick={() => setQuote(msg)}><Quote size={11} />引用</button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {typing && !search && (() => { const m = members.find((x) => x.id === typing)!; return (
                <div className="flex gap-3 items-center"><Avatar member={m} size={34} /><div className="rounded-2xl border border-line/70 bg-raised px-4 py-2.5 text-[12.5px] text-muted">{m.name} 正在發言<span className="anim-pulse">…</span></div></div>
              ) })()}
            </div>
            <div className="border-t border-line/60 p-3">
              <AnimatePresence>{quote && <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-[12px] text-muted mb-2 border-l-2 border-gold pl-2"><Quote size={12} />引用 {nameOf(quote.author)}：<span className="truncate flex-1">{quote.content.slice(0, 60)}</span><button onClick={() => setQuote(null)}><X size={12} /></button></motion.div>}</AnimatePresence>
              {attach.length > 0 && <div className="flex flex-wrap gap-2 mb-2">{attach.map((a, i) => <span key={i} className="chip h-7">{a.kind === 'image' && a.url ? <img src={a.url} alt="" className="w-5 h-5 rounded object-cover" /> : <FileText size={12} />}{a.name}<button onClick={() => setAttach(attach.filter((_, j) => j !== i))}><X size={11} /></button></span>)}</div>}
              <div className="flex items-end gap-2">
                <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
                <button className="btn btn-icon h-9 w-9" onClick={() => fileRef.current?.click()} aria-label="附加檔案"><Paperclip size={14} /></button>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="加入討論…支援 Markdown（Enter 送出、Shift+Enter 換行）"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} className="input resize-none" />
                <div className="flex flex-col gap-1">
                  <button className="btn btn-gold h-8 text-[12px]" onClick={() => send(true)} disabled={!text.trim()}>插入指令</button>
                  <button className="btn btn-primary h-8 text-[12px]" onClick={() => send()}><Send size={12} />發言</button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
      <NewMeeting open={creating} onClose={() => setCreating(false)} onCreated={(id) => setParams({ id })} />
      <Confirm open={confirmDel} onClose={() => setConfirmDel(false)} title="刪除這場會議？" body="會議紀錄將被刪除，無法復原。" danger confirmText="刪除" onConfirm={() => { clear(); deleteMeeting(mt.id); setParams({}) }} />
      <Modal open={!!preview} onClose={() => setPreview(null)} title="圖片預覽" width={820}>{preview && <img src={preview} alt="預覽" className="w-full rounded-lg" />}</Modal>
    </div>
  )
}
