import {useEffect,useRef,useState} from 'react'
import {useNavigate,useSearchParams} from 'react-router-dom'
import {BookOpen,Check,ChevronDown,ClipboardList,Copy,MessageCircle,MessagesSquare,Plus,Send,Square,UserRound} from 'lucide-react'
import {Avatar} from '../components/Portrait'
import {PageHeader} from '../components/ui'
import {useStudio} from '../store/useStudio'
import {useRuntime,PROVIDERS,LABEL,type Provider} from '../services/studioRuntime'
import {meetingRequest,mergeLatest,type MeetingView,type MeetingMessage} from '../services/meetings'
import {cn} from '../lib/utils'

const clock=(v:string)=>new Date(v).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false})
function Message({m,roomTitle,projectId}:{m:MeetingMessage;roomTitle:string;projectId:string|null}){
  const member=useStudio(s=>s.members.find(x=>x.adapter===m.provider))
  const notify=useStudio(s=>s.notify)
  const {action,online}=useRuntime()
  const nav=useNavigate()
  const [copied,setCopied]=useState(false)
  const [saving,setSaving]=useState(false)
  const [saved,setSaved]=useState(false)
  const mine=m.role==='user'
  if(m.role==='error')return <div role="status" className="mx-auto w-fit max-w-full border border-warn/30 bg-warn/5 rounded-xl px-3.5 py-2 text-[12px] text-warn break-words">{m.provider?LABEL[m.provider]+' · ':''}{m.text}</div>
  const save=async()=>{setSaving(true);try{
    await action({action:'memory.save',title:(roomTitle+' · '+(m.provider?LABEL[m.provider]:'會議紀錄')).slice(0,160),content:m.text.slice(0,12000),projectId,private:false,access:[...PROVIDERS]})
    setSaved(true);notify({title:'已儲存共用記憶',body:'所有會議成員可讀取。',level:'success'})
  }catch(e){notify({title:'儲存失敗',body:(e as Error).message,level:'error'})}finally{setSaving(false)}}
  const task=()=>{const params=new URLSearchParams({instruction:m.text.slice(0,12000)});if(projectId)params.set('project',projectId);nav('/tasks?'+params)}
  return <article className={cn('flex items-start gap-2.5 sm:gap-3',mine?'flex-row-reverse':'')}>
    {mine?<div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-gold/40 bg-gold/10 grid place-items-center shrink-0"><UserRound size={18} className="text-gold"/></div>:member?<Avatar member={member} size={40}/>:<div className="w-10 h-10 rounded-full grid place-items-center bg-raised"><MessageCircle size={18}/></div>}
    <div className={cn('min-w-0 max-w-[calc(100%-3.1rem)] sm:max-w-[88%]',mine?'flex flex-col items-end':'')}>
      <div className="flex items-center gap-2 mb-1 text-[11px] text-muted"><span className="font-medium text-ink">{mine?'妳':member?.name??(m.provider?LABEL[m.provider]:'AI')}</span><span>{clock(m.at)}</span></div>
      <div className={cn('rounded-2xl border px-3.5 py-3 sm:px-4 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]',mine?'bg-gold/10 border-gold/25 rounded-tr-sm':'bg-raised/65 border-line/70 rounded-tl-sm')}>
        {/* Render model output as text, never trusted HTML or script. */}
        {m.text.split(/(```[\s\S]*?```)/g).map((p,i)=>p.startsWith('```')&&p.endsWith('```')?<pre key={i} className="my-2 p-3 border border-line rounded-lg bg-ink/[.05] overflow-x-auto whitespace-pre text-[12px]"><code>{p.slice(3,-3).replace(/^[\w+-]*\n/,'')}</code></pre>:<span key={i}>{p}</span>)}
        {m.truncated&&<p className="text-[11px] text-warn mt-2">CLI 回覆過長，已截斷。</p>}
      </div>
      <div className="flex flex-wrap items-center gap-1 mt-1.5">
        <button type="button" className="btn btn-ghost h-7 text-[11px]" onClick={()=>void navigator.clipboard.writeText(m.text).then(()=>setCopied(true)).catch(()=>notify({title:'無法存取剪貼簿',body:'請手動選取文字',level:'warning'}))}>{copied?<Check size={12}/>:<Copy size={12}/>} {copied?'已複製':'複製'}</button>
        {!mine&&<button className="btn btn-ghost h-7 text-[11px]" disabled={saving||saved||!online} onClick={()=>void save()}><BookOpen size={12}/>{saved?'已存入記憶':'存入共用記憶'}</button>}
        <button className="btn btn-ghost h-7 text-[11px]" onClick={task}><ClipboardList size={12}/>轉成任務</button>
      </div>
    </div>
  </article>
}
export default function LiveCouncil(){
  const [params,setParams]=useSearchParams()
  const roomId=params.get('room')??'general'
  const [data,setData]=useState<MeetingView|null>(null)
  const [draft,setDraft]=useState(()=>params.get('instruction')??'')
  const [error,setError]=useState('')
  const [online,setOnline]=useState(false)
  const [sending,setSending]=useState(false)
  const [olderBusy,setOlderBusy]=useState(false)
  const [newOpen,setNewOpen]=useState(false)
  const [title,setTitle]=useState('')
  const [projectId,setProjectId]=useState('')
  const [summaryProvider,setSummaryProvider]=useState<Provider>('codex-cli')
  const [summaryOpen,setSummaryOpen]=useState(false)
  const ref=useRef<HTMLDivElement>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const activeRoom=useRef(roomId);activeRoom.current=roomId
  const writes=useRef(0)
  const stick=useRef(true)
  const members=useStudio(s=>s.members)
  const ui=useStudio(s=>s.ui)
  const {data:runtime,action}=useRuntime()
  const room=data?.room.id===roomId?data.room:null
  const turn=room?.turn
  const ready=online&&!!room&&!turn&&!sending&&!ui.paused&&!ui.emergency
  const project=runtime.projects.find(p=>p.id===room?.projectId)
  const legacy=runtime.runs.filter(r=>r.kind==='meeting')
  const navigateRoom=(id:string)=>{stick.current=true;setError('');setDraft('');setParams({room:id})}
  useEffect(()=>{
    let alive=true;let timer:number
    stick.current=true;setOnline(false);setError('')
    const load=async()=>{
      const revision=writes.current
      try{const next=await meetingRequest(roomId);if(alive&&revision===writes.current){setData(prev=>mergeLatest(prev,next));setOnline(true)}}
      catch(e){if(alive&&revision===writes.current){setOnline(false);setError((e as Error).message)}}
      finally{if(alive)timer=window.setTimeout(load,1800)}
    }
    void load();return()=>{alive=false;clearTimeout(timer)}
  },[roomId])
  useEffect(()=>{if(stick.current&&ref.current)ref.current.scrollTop=ref.current.scrollHeight},[roomId,room?.messageCount,turn?.provider,turn?.status])
  const mutate=async(body:Record<string,unknown>)=>{
    setSending(true);setError('');writes.current++
    const original=roomId
    try{
      const next=await meetingRequest(original,body)
      if(activeRoom.current!==original)return false
      writes.current++
      if(next.room.id!==original){setData(next);navigateRoom(next.room.id)}
      else setData(prev=>mergeLatest(prev,next))
      setOnline(true);return true
    }catch(e){if(activeRoom.current===original)setError((e as Error).message);return false}
    finally{setSending(false)}
  }
  const send=async(text=draft,mode:'discussion'|'summary'='discussion')=>{
    if(!ready||!text.trim())return
    stick.current=true
    const ok=await mutate({action:'send',id:crypto.randomUUID(),text:text.trim(),mode,provider:summaryProvider})
    if(ok&&mode==='discussion')setDraft(current=>current===text?'':current)
    if(ok&&mode==='summary')setSummaryOpen(false)
    input.current?.focus()
  }
  const loadOlder=async()=>{
    if(room?.before==null||olderBusy)return
    setOlderBusy(true);stick.current=false
    const el=ref.current,oldHeight=el?.scrollHeight??0
    try{
      const prev=await meetingRequest(roomId,undefined,room.before)
      if(activeRoom.current!==roomId)return
      setData(current=>{
        if(!current||current.room.id!==roomId)return current
        const existing=new Set(current.room.messages.map(m=>m.id))
        return {...current,room:{...current.room,messages:[...prev.room.messages.filter(m=>!existing.has(m.id)),...current.room.messages],before:prev.room.before}}
      })
      requestAnimationFrame(()=>{if(el)el.scrollTop+=el.scrollHeight-oldHeight})
    }catch(e){setError((e as Error).message)}finally{setOlderBusy(false)}
  }
  const mention=(p:Provider)=>{setDraft(d=>(d.trimEnd()+(d.trim()?' ':'')+'@'+LABEL[p]+' ').slice(0,12000));input.current?.focus()}
  return <div className="space-y-4">
    <PageHeader eyebrow="The Council" title="AI 會議室" desc="與 AI 團隊直接討論，依序回覆，自由續問。" />
    <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] items-start">
      <aside className="card p-3 space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2"><h2 className="font-serif text-[15px]">會議紀錄</h2><button className="btn h-8 text-[12px]" onClick={()=>setNewOpen(v=>!v)}><Plus size={14}/>新會議</button></div>
        {newOpen&&<form className="border border-line rounded-lg p-3 space-y-2" onSubmit={e=>{e.preventDefault();void mutate({action:'create',title,projectId:projectId||null}).then(ok=>{if(ok){setTitle('');setProjectId('');setNewOpen(false)}})}}>
          <label className="text-muted text-[11px]">會議名稱<input className="input mt-1" value={title} maxLength={120} onChange={e=>setTitle(e.target.value)} placeholder="例如：專題討論"/></label>
          <label className="text-muted text-[11px] block">關聯專案<select className="input mt-1" value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">不指定專案</option>{runtime.projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
          <button className="btn btn-primary w-full h-8" disabled={!online||sending||!title.trim()}>建立</button>
        </form>}
        <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:max-h-[520px] lg:overflow-y-auto">
          {(data?.rooms??[{id:'general',title:'團隊會議室',messageCount:0,turn:null}]).map(r=><button key={r.id} onClick={()=>navigateRoom(r.id)} className={cn('shrink-0 min-w-[140px] lg:min-w-0 text-left border rounded-lg p-2.5 transition',r.id===roomId?'border-gold/55 bg-gold/10':'border-line/50 hover:bg-raised')}>
            <div className="flex items-center gap-2"><MessagesSquare size={14} className={r.id===roomId?'text-gold':'text-muted'}/><span className="truncate text-[13px] flex-1">{r.title}</span>{r.turn&&<span className="w-1.5 h-1.5 bg-gold rounded-full animate-pulse"/>}</div>
            <div className="mt-1 text-muted text-[10.5px]">{r.messageCount} 則訊息</div>
          </button>)}
        </div>
      </aside>
      <section className="card flex flex-col min-w-0 h-[max(570px,calc(100dvh-235px))] lg:h-[max(600px,calc(100dvh-240px))] overflow-hidden">
        <header className="p-3.5 sm:px-5 border-b border-line space-y-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0"><h2 className="font-serif text-[19px] break-words">{room?.title??'載入會議室…'}</h2><p className="text-muted text-[11.5px]">{project?'專案：'+project.name:'全域會議'} · {online?'主機已連線':'主機未連線'}</p></div>
            <div className="flex gap-1.5 items-center">{turn&&<button className="btn btn-danger h-8" disabled={sending||!online} onClick={()=>void mutate({action:'stop',turnId:turn.id})}><Square size={13}/>停止本輪</button>}
              <button className="btn h-8" disabled={!ready||!room?.messages.length} onClick={()=>setSummaryOpen(v=>!v)}>總結會議 <ChevronDown size={13}/></button>
            </div>
          </div>
          {summaryOpen&&<div className="flex flex-wrap items-center gap-2 border border-line rounded-lg p-2.5"><span className="text-[12px] text-muted">指定一位成員總結（額外呼叫一次）</span><select className="input h-8 w-28" value={summaryProvider} onChange={e=>setSummaryProvider(e.target.value as Provider)}>{PROVIDERS.map(p=><option value={p} key={p}>{LABEL[p]}</option>)}</select><button className="btn btn-primary h-8" disabled={!ready} onClick={()=>void send('請總結目前會議的重點、共識、分歧及下一步。','summary')}>送出總結</button></div>}
          <div className="grid grid-cols-3 gap-2">
            {PROVIDERS.map(p=>{const m=members.find(m=>m.adapter===p),active=turn?.provider===p;return <button title={'點擊以 @'+LABEL[p]+' 指定回覆'} key={p} onClick={()=>mention(p)} className={cn('flex items-center gap-2 border rounded-lg p-2 text-left min-w-0',active?'border-gold/70 bg-gold/10':'border-line/60 bg-surface hover:bg-raised')}>{m&&<Avatar member={m} size={32}/>}<div className="min-w-0"><span className="block text-[12px] truncate">{m?.name??LABEL[p]}</span><span className={cn('block text-[10px] truncate',active?'text-gold':m?.loginStatus==='logged_in'?'text-ok':'text-muted')}>{active?(turn.status==='running'?'發言中':'等待執行'):turn?.targets.slice(turn.index+1).includes(p)?'等待發言':m?.loginStatus==='logged_in'?'已登入':'未登入'}</span></div></button>})}
          </div>
        </header>
        <div ref={ref} onScroll={()=>{const el=ref.current;if(el)stick.current=el.scrollHeight-el.scrollTop-el.clientHeight<100}} className="flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-5 space-y-5 scroll-thin" aria-live="polite">
          {room?.before!=null&&<div className="text-center"><button className="btn h-8" disabled={olderBusy} onClick={()=>void loadOlder()}>{olderBusy?'載入中…':'載入更早的對話'}</button></div>}
          {!room?.messages.length&&<div className="h-full min-h-40 grid place-items-center"><div className="text-center space-y-2 max-w-xs"><MessagesSquare className="mx-auto text-gold" size={36} strokeWidth={1.3}/><h3 className="font-serif text-[22px]">開始今天的討論</h3><p className="text-muted text-[13px]">直接提出一個問題，GPT、Claude、Gemini 將依序各回答一次。</p></div></div>}
          {room?.messages.map(m=><Message key={m.id} m={m} roomTitle={room.title} projectId={room.projectId}/>)}
          {turn&&<div className="flex items-center gap-2 text-[12px] text-gold"><span className="w-2 h-2 rounded-full bg-gold animate-pulse"/>{LABEL[turn.provider]} {turn.status==='running'?'正在思考並回覆':'等待 CLI／工作站恢復'} · 本次 {turn.index+1}/{turn.targets.length}</div>}
        </div>
        <footer className="p-3.5 sm:px-5 border-t border-line space-y-2">
          {error&&<p role="alert" className="text-danger text-[12px] break-words">{error}</p>}
          {ui.paused&&<p className="text-warn text-[12px]">工作站已暫停，請先恢復。</p>}
          <textarea ref={input} aria-label="會議訊息" className="input resize-y min-h-[76px] max-h-44 text-[14px]" placeholder={turn?'等待本輪完成，也可以先輸入下一個問題…':'輸入訊息，或使用 @Claude 指定成員…'} rows={3} value={draft} maxLength={12000} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&ready&&draft.trim()){e.preventDefault();void send()}}}/>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted text-[10.5px]">預設全員接力 · 點選頭像可 @ 指定 · Shift + Enter 換行</span>
            <button className="btn btn-primary shrink-0" disabled={!ready||!draft.trim()} onClick={()=>void send()}><Send size={14}/>{sending?'傳送中':'送出'}</button>
          </div>
        </footer>
      </section>
    </div>
    {legacy.length>0&&<details className="card p-4"><summary className="cursor-pointer text-[13px] text-muted">舊版會議執行紀錄（{legacy.length} 筆，已保留）</summary><div className="space-y-3 mt-3">{legacy.map(r=><details key={r.id} className="border border-line rounded-lg p-3"><summary className="text-[13px] cursor-pointer">{r.title} · {r.status}</summary><p className="mt-2 text-[13px] whitespace-pre-wrap">{r.instruction}</p>{r.steps.map(s=><div key={s.id} className="mt-2 border-t border-line pt-2"><b className="text-[12px]">{LABEL[s.provider]} · {s.label}</b><p className="whitespace-pre-wrap break-words text-[12px]">{s.result??s.error??s.status}</p></div>)}{['running','queued','waiting','approval'].includes(r.status)&&<button className="btn btn-danger h-8 mt-2" onClick={()=>void action({action:'run.cancel',id:r.id}).catch(e=>setError(e.message))}>停止舊任務</button>}</details>)}</div></details>}
  </div>
}
