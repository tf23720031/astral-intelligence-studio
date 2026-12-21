import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Eraser, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import { mockReply } from '../services/mockReplies'
import { STATE_LABEL } from '../lib/labels'
import { cn, fmtTime } from '../lib/utils'
import { Avatar, Portrait } from './Portrait'
import { Markdown } from './Markdown'
import { StateDot } from './ui'
import { QuotaCompact } from './QuotaPanel'

const EMPTY: never[] = []

/** 角色獨立對話視窗 */
export function ChatDrawer() {
  const { chatMemberId, openChat } = useTransient()
  const member = useStudio((s) => s.members.find((m) => m.id === chatMemberId))
  const msgs = useStudio((s) => (chatMemberId ? s.memberChats[chatMemberId] : undefined)) ?? EMPTY
  const { sendMemberChat, clearMemberChat, ui } = useStudio()
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => { ref.current?.scrollTo({ top: 1e6, behavior: 'smooth' }) }, [msgs.length, typing])

  const send = () => {
    if (!member || !text.trim()) return
    const t = text.trim(); setText('')
    sendMemberChat(member.id, t, 'owner')
    if (ui.paused) { sendMemberChat(member.id, '（目前所有工作已暫停，恢復後才會回覆。）', 'system'); return }
    setTyping(true)
    setTimeout(() => { sendMemberChat(member.id, mockReply(member.id, t), member.id); setTyping(false) }, 900 + Math.random() * 900)
  }

  return (
    <AnimatePresence>
      {member && (
        <>
          <motion.div className="fixed inset-0 z-[70] bg-ink/20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => openChat(null)} />
          <motion.aside initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed right-0 top-0 bottom-0 z-[75] w-full max-w-[440px] bg-surface border-l border-line shadow-lift flex flex-col">
            <div className="relative h-[150px] overflow-hidden border-b border-line/60" style={{ background: `linear-gradient(120deg, ${member.palette.primary}30, transparent 70%)` }}>
              <Portrait member={member} variant="bust" framed={false} className="absolute right-0 top-0 h-[170px] w-[170px] opacity-95" />
              <div className="absolute left-5 bottom-4 right-[170px]">
                <div className="eyebrow">{member.codename}</div>
                <div className="font-serif text-[22px]">{member.name}</div>
                <div className="flex items-center gap-2 text-[12px] text-muted mt-1"><StateDot state={member.state} />{STATE_LABEL[member.state]}・{member.model}</div>
              </div>
              <button className="btn btn-ghost btn-icon absolute top-3 left-3" onClick={() => openChat(null)} aria-label="關閉"><X size={16} /></button>
            </div>
            <div className="px-5 py-3 border-b border-line/60 flex items-center gap-3">
              <div className="flex-1"><QuotaCompact member={member} /></div>
              <Link to={`/team/${member.id}`} onClick={() => openChat(null)} className="btn h-7 text-[12px]">員工檔案<ArrowUpRight size={12} /></Link>
              <button className="btn btn-ghost btn-icon h-7" onClick={() => clearMemberChat(member.id)} title="清除對話"><Eraser size={13} /></button>
            </div>
            <div ref={ref} className="flex-1 overflow-y-auto scroll-thin px-5 py-4 space-y-3">
              {msgs.length === 0 && <div className="text-center text-muted text-[12.5px] py-10">開始與 {member.name} 對話</div>}
              {msgs.map((m) => (
                <div key={m.id} className={cn('flex gap-2', m.author === 'owner' && 'flex-row-reverse')}>
                  {m.author === member.id && <Avatar member={member} size={26} />}
                  <div className={cn('max-w-[85%] rounded-2xl px-3.5 py-2', m.author === 'owner' ? 'bg-ink text-bg rounded-tr-sm' : m.author === 'system' ? 'bg-gold/10 text-muted text-[12px]' : 'bg-raised border border-line/70 rounded-tl-sm')}>
                    {m.author === 'owner' ? <div className="text-[13.5px] whitespace-pre-wrap">{m.content}</div> : <Markdown text={m.content} />}
                    <div className={cn('text-[10px] mt-1', m.author === 'owner' ? 'text-bg/60' : 'text-muted')}>{fmtTime(m.at)}{m.author === member.id && '・模擬回覆'}</div>
                  </div>
                </div>
              ))}
              {typing && <div className="flex gap-2 items-center text-muted text-[12px]"><Avatar member={member} size={22} /> {member.name} 正在輸入<span className="anim-pulse">…</span></div>}
            </div>
            <div className="p-3 border-t border-line/60">
              {member.cliStatus === 'pending' && <div className="text-[11.5px] text-berry mb-2">莓寶尚未串接官方 CLI，訊息會保存但不會得到回覆。</div>}
              <div className="flex gap-2 items-end">
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder={`傳訊息給 ${member.name}…（Enter 送出、Shift+Enter 換行）`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} className="input resize-none" />
                <button className="btn btn-primary btn-icon h-9 w-9" onClick={send} aria-label="送出"><Send size={14} /></button>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

/** 任務完成動效：金色星點綻放（GSAP） */
export function Celebration() {
  const n = useTransient((s) => s.celebrate)
  const rm = useStudio((s) => s.ui.reducedMotion)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!n || rm || !ref.current) return
    const root = ref.current
    const dots = Array.from({ length: 18 }, () => {
      const d = document.createElement('span')
      d.className = 'absolute block rounded-full'
      Object.assign(d.style, { width: '6px', height: '6px', left: '50%', top: '50%', background: Math.random() > .5 ? 'rgb(var(--gold))' : 'rgb(var(--lav))' })
      root.appendChild(d); return d
    })
    const star = document.createElement('div')
    star.innerHTML = '<svg width="64" height="64" viewBox="0 0 100 100"><path d="M50 10 L57 43 L90 50 L57 57 L50 90 L43 57 L10 50 L43 43 Z" fill="rgb(var(--gold))"/></svg>'
    Object.assign(star.style, { position: 'absolute', left: 'calc(50% - 32px)', top: 'calc(50% - 32px)' }); root.appendChild(star)
    const tl = gsap.timeline({ onComplete: () => { dots.forEach((d) => d.remove()); star.remove() } })
    tl.fromTo(star, { scale: 0, rotate: -90, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: .45, ease: 'back.out(2)' })
    dots.forEach((d, i) => { const a = (i / dots.length) * Math.PI * 2; tl.to(d, { x: Math.cos(a) * 120, y: Math.sin(a) * 120, opacity: 0, scale: .3, duration: .9, ease: 'power2.out' }, .1) })
    tl.to(star, { scale: .4, opacity: 0, duration: .4 }, .7)
    return () => { tl.kill(); dots.forEach((d) => d.remove()); star.remove() }
  }, [n, rm])
  return <div ref={ref} className="pointer-events-none fixed inset-0 z-[95]" aria-hidden />
}
