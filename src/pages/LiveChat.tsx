import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, MessageCircle, Send, Square, Trash2, ShieldCheck } from 'lucide-react'
import { useStudio } from '../store/useStudio'
import { useRuntime } from '../services/studioRuntime'
import { useLiveChat } from '../services/liveChat'
import type { MonitoredAdapter } from '../services/adapters'
import type { Member } from '../types'
import { Avatar } from '../components/Portrait'
import { SourceBadge } from '../components/ui'
import { useNow, fmtTime, cn } from '../lib/utils'

const ORDER: MonitoredAdapter[] = ['codex-cli','claude-code-cli','antigravity-cli']
const NAMES = { 'codex-cli':'GPT', 'claude-code-cli':'Claude', 'antigravity-cli':'Gemini' }
const EXAMPLES = { 'codex-cli':'例如：幫我規劃網站架構…', 'claude-code-cli':'例如：幫我撰寫文案…', 'antigravity-cli':'例如：比較兩個研究方法…' }

function ChatLane({kind,member}:{kind:MonitoredAdapter;member?:Member}){
  const { lanes, setDraft, send, stop, clear, online:chatOnline }=useLiveChat()
  const {ui,notify}=useStudio()
  const lane=lanes[kind]
  const {data,online,action}=useRuntime()
  const [project,setProject]=useState('')
  const save=async(text:string)=>{try{await action({action:'memory.save',title:name+' 對話成果',content:text.slice(0,12000),projectId:project,private:false,access:ORDER});notify({title:'已加入專案記憶',body:'',level:'success'})}catch(e){notify({title:'儲存失敗',body:(e as Error).message,level:'error'})}}
  const now=useNow(1000)
  const container=useRef<HTMLDivElement>(null)
  const enabled=chatOnline&&ui.liveMonitor&&!ui.paused&&!ui.emergency&&!!member?.enabled&&member.loginStatus==='logged_in'
  const ready=enabled&&!lane.job
  const name=member?.name??NAMES[kind]
  useEffect(()=>{container.current?.scrollTo({top:container.current.scrollHeight,behavior:'auto'})},[lane.messages.length,lane.job,lane.error])
  return <section className="card min-w-0 flex flex-col overflow-hidden h-[min(700px,calc(100dvh-220px))] min-h-[500px] border-t-2" style={{borderTopColor:member?.palette.primary}}>
    <header className="flex items-center gap-2.5 px-4 py-3 border-b border-line/60">
      {member&&<Avatar member={member} size={42}/>}
      <div className="min-w-0 flex-1"><h2 className="font-serif text-[18px]">{name}</h2><div className="text-[11px] text-muted truncate">{member?.quota.plan || kind}</div></div>
      <div className="text-right shrink-0">
        <div className={cn('text-[11px] flex items-center justify-end gap-1',lane.job?'text-gold':enabled?'text-ok':'text-muted')}><span className={cn('w-1.5 h-1.5 rounded-full',lane.job?'bg-gold animate-pulse':enabled?'bg-ok':'bg-muted')}/>{lane.job?'回覆中':enabled?'可對話':'未就緒'}</div>
        {member&&<SourceBadge source={member.quota.source}/>}
      </div>
    </header>
    <div ref={container} className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3" aria-live="polite" aria-label={name+' 對話紀錄'}>
      {!lane.messages.length&&<div className="min-h-full flex flex-col items-center justify-center text-center gap-2 text-muted px-3">
        <MessageCircle size={24} strokeWidth={1.4}/><div className="text-[13px]">和 {name} 開始獨立對話</div><div className="text-[11px]">{enabled?'輸入你想交付的工作':'請先在系統設定確認此 AI 已登入'}</div>
      </div>}
      {lane.messages.map(m=><article key={m.id} className={cn('rounded-xl px-3 py-2.5 text-[13px] leading-relaxed border break-words',m.role==='user'?'bg-raised border-line/60 ml-5':'bg-surface border-line/60 mr-3')}>
        <div className="flex justify-between items-center text-[10.5px] text-muted mb-1.5 gap-1"><span>{m.role==='user'?'你':name} · {fmtTime(new Date(m.at).toISOString())}</span>{m.role==='assistant'&&<button className="p-1 hover:text-gold" aria-label="複製回覆" onClick={()=>void navigator.clipboard.writeText(m.text).then(()=>notify({title:'已複製回覆',body:'',level:'success'})).catch(()=>notify({title:'無法存取剪貼簿',body:'請手動選取文字',level:'warning'}))}><Copy size={12}/></button>}</div>
        <div className="whitespace-pre-wrap select-text [overflow-wrap:anywhere]">{m.text.split(/(```[\s\S]*?```)/g).map((part,i)=>part.startsWith('```')&&part.endsWith('```')?<pre key={i} className="my-2 rounded-lg border border-line bg-ink/[.05] p-2 overflow-x-auto whitespace-pre text-[11px]"><code>{part.slice(3,-3).replace(/^[a-zA-Z0-9_+-]*\n/,'')}</code></pre>:<span key={i}>{part}</span>)}</div>
        {m.role==='assistant'&&project&&<button className="btn h-7 mt-2 text-[11px]" disabled={!online} onClick={()=>void save(m.text)}>加入專案記憶</button>}{m.truncated&&<p className="text-[11px] text-warn mt-2">回覆太長，已截斷。</p>}
      </article>)}
      {lane.job&&<div className="flex items-center gap-2 text-[12px] text-gold" role="status"><span className="w-2 h-2 rounded-full bg-gold animate-pulse"/>{name} 正在處理 · {Math.max(0,Math.floor((now-(lane.startedAt??now))/1000))} 秒</div>}
      {lane.error&&<div className="rounded-lg border border-danger/40 bg-danger/5 text-danger text-[12px] p-2.5" role="alert">{lane.error}</div>}
    </div>
    <footer className="border-t border-line/60 p-3 space-y-2"><select className="input h-8 text-[12px]" value={project} onChange={e=>setProject(e.target.value)} aria-label={name+' 儲存專案'}><option value="">選擇成果儲存專案（選填）</option>{data.projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select>
      <textarea rows={3} value={lane.draft} onChange={e=>setDraft(kind,e.target.value)} aria-label={name+' 的訊息'} placeholder={EXAMPLES[kind]} className="input resize-y min-h-[76px] max-h-48 text-[13px]" maxLength={12000} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&ready){e.preventDefault();void send(kind)}}}/>
      <div className="flex items-center justify-between gap-1">
        <button className="btn btn-ghost btn-icon" aria-label={name+' 清除對話'} title="清除這位 AI 的對話" disabled={window.location.hostname.endsWith('.ts.net')||!!lane.job||!lane.messages.length} onClick={()=>{if(window.confirm('清除這位 AI 的目前對話？'))clear(kind)}}><Trash2 size={15}/></button>
        <span className="text-[10px] text-muted hidden sm:inline">Ctrl + Enter</span>
        {lane.job?<button className="btn btn-danger" onClick={()=>void stop(kind)}><Square size={13}/>停止</button>:<button className="btn btn-primary" disabled={!ready||!lane.draft.trim()} onClick={()=>void send(kind)}><Send size={13}/>送出</button>}
      </div>
    </footer>
  </section>
}

export default function LiveChat(){
  const {members,ui}=useStudio()
  const {lanes,send,stopAll,online:chatOnline}=useLiveChat()
  const readyKinds=ORDER.filter(kind=>{const m=members.find(m=>m.adapter===kind);return !!m?.enabled&&m.loginStatus==='logged_in'&&!!lanes[kind].draft.trim()&&!lanes[kind].job})
  const running=ORDER.filter(kind=>lanes[kind].job).length
  const enabled=chatOnline&&ui.liveMonitor&&!ui.paused&&!ui.emergency
  return <div className="space-y-4">
    <div className="flex items-end flex-wrap justify-between gap-3">
      <div><div className="eyebrow">Conversation studio</div><h1 className="font-serif text-[30px] md:text-[36px]">AI 聊天室</h1><p className="text-[13px] text-muted mt-1">三個獨立對話，可同時交付不同工作。每位 AI 只會收到自己的對話內容。</p></div>
      <div className="flex items-center gap-2 flex-wrap"><span className="text-[12px] text-muted">{running?running+' 位正在回覆':'沒有執行中的對話'}</span>{running>0&&<button className="btn btn-danger" onClick={stopAll}><Square size={13}/>全部停止</button>}<button className="btn btn-primary" disabled={!enabled||!readyKinds.length} onClick={()=>readyKinds.forEach(kind=>void send(kind))}><Send size={14}/>送出全部 ({readyKinds.length})</button></div>
    </div>
    <div className="rounded-xl border border-line/70 bg-raised/40 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-muted"><ShieldCheck className="shrink-0 mt-0.5 text-gold" size={16}/><div><span className="text-ink font-medium">真實 CLI 對話。</span> 送出會使用各家訂閱額度。此版以文字回覆、規劃與建議為主，使用獨立暫存工作區及限制模式，不直接修改你的專案。最近 30 則聊天紀錄儲存在主機並同步至所有授權裝置；關閉手機頁面不會中止回覆。清除紀錄須在主機本機操作；CLI 本身可能依官方設定留存紀錄。{!ui.liveMonitor&&<Link to="/settings" className="text-gold ml-1">先開啟真實額度監控 ↗</Link>}{(ui.paused||ui.emergency)&&<span className="text-danger ml-1">工作站已暫停，需解除後才能送出。</span>}</div></div>
    <div className="grid gap-3 xl:grid-cols-3">{ORDER.map(kind=><ChatLane key={kind} kind={kind} member={members.find(m=>m.adapter===kind)}/>)}</div>
    <div className="flex items-center gap-1 text-[11px] text-muted"><Check size={12}/>每個 AI 可獨立停止；送出全部不會把某位 AI 的內容傳給其他 AI。</div>
  </div>
}
