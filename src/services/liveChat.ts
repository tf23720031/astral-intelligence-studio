// Chat histories are isolated by provider, in-memory for this browser session.
// No simulated replies or automatic retries.
import { create } from 'zustand'
import { useStudio } from '../store/useStudio'
import type { MonitoredAdapter } from './adapters'
import { MONITORED_ADAPTERS } from './adapters'

export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string; at: number; truncated?: boolean }
type ChatLane = { messages: ChatMessage[]; draft: string; job: string | null; startedAt: number | null; error: string | null }
const empty = (): ChatLane => ({messages:[],draft:'',job:null,startedAt:null,error:null})
const initial = () => {
  let stored:Partial<Record<MonitoredAdapter,ChatMessage[]>>={}
  try{stored=JSON.parse(localStorage.getItem('astral:cli-chats')??'{}')}catch{}
  return Object.fromEntries(MONITORED_ADAPTERS.map(kind=>[kind,{...empty(),messages:Array.isArray(stored?.[kind])?stored[kind]!.slice(-30):[]}])) as Record<MonitoredAdapter,ChatLane>
}
const controllers = new Map<MonitoredAdapter,{id:string; abort:AbortController; token?:string}>()

function context(messages: ChatMessage[]) {
  // Latest user message always retained; send at most 20 messages / 24K characters.
  const chosen: {role:ChatMessage['role'];text:string}[] = []
  let budget=24000
  for(const m of messages.slice(-20).reverse()){
    if(budget <= 0) break
    if(m.text.length>budget && chosen.length) break
    const text=m.text.slice(0,budget)
    chosen.unshift({role:m.role,text})
    budget-=text.length
  }
  return chosen
}

interface LiveChatState {
  lanes: Record<MonitoredAdapter,ChatLane>
  setDraft: (kind:MonitoredAdapter,text:string)=>void
  clear: (kind:MonitoredAdapter)=>void
  send: (kind:MonitoredAdapter)=>Promise<void>
  stop: (kind:MonitoredAdapter)=>Promise<void>
  stopAll: ()=>void
}
export const useLiveChat = create<LiveChatState>((set,get)=>{
  const patch=(kind:MonitoredAdapter,p:Partial<ChatLane>)=>set(s=>({lanes:{...s.lanes,[kind]:{...s.lanes[kind],...p}}}))
  return {
    lanes:initial(),
    setDraft:(kind,draft)=>patch(kind,{draft:draft.slice(0,12000)}),
    clear:kind=>{if(!get().lanes[kind].job)patch(kind,empty())},
    send:async kind=>{
      const lane=get().lanes[kind]
      const studio=useStudio.getState()
      const member=studio.members.find(m=>m.adapter===kind)
      if(lane.job || !lane.draft.trim() || !studio.ui.liveMonitor || studio.ui.paused || studio.ui.emergency || !member?.enabled || member.loginStatus!=='logged_in')return
      const id=crypto.randomUUID()
      const abort=new AbortController()
      const request={id,abort,token:undefined as string|undefined}
      controllers.set(kind,request)
      const user:ChatMessage={id:crypto.randomUUID(),role:'user',text:lane.draft.trim(),at:Date.now()}
      const messages=[...lane.messages,user]
      patch(kind,{messages,draft:'',job:id,startedAt:Date.now(),error:null})
      try {
        const auth=await fetch('/api/bridge/chat/session',{cache:'no-store',signal:abort.signal})
        if(!auth.ok)throw new Error('Bridge 尚未更新或未連線。請重新啟動本機 Bridge。')
        const token=await auth.json()
        if(typeof token.token!=='string')throw new Error('Bridge 尚未更新或未連線。')
        request.token=token.token
        const result=await fetch('/api/bridge/chat/'+kind,{method:'POST',headers:{'Content-Type':'application/json','X-Astral-Chat-Token':token.token},body:JSON.stringify({jobId:id,messages:context(messages)}),signal:abort.signal})
        const data=await result.json().catch(()=>null)
        if(!result.ok || typeof data?.text!=='string')throw new Error(typeof data?.error==='string'?data.error:'Bridge 未回傳有效回覆。')
        if(get().lanes[kind].job!==id)return
        patch(kind,{messages:[...get().lanes[kind].messages,{id:crypto.randomUUID(),role:'assistant',text:data.text,at:Date.now(),truncated:!!data.truncated}]})
        void useStudio.getState().syncAdapter(kind)
      }catch(err){
        if(get().lanes[kind].job===id)patch(kind,{error:abort.signal.aborted?'已停止此次回覆。':err instanceof Error?err.message:'連線失敗。'})
      }finally{
        if(controllers.get(kind)?.id===id)controllers.delete(kind)
        if(get().lanes[kind].job===id)patch(kind,{job:null,startedAt:null})
      }
    },
    stop:async kind=>{
      const active=controllers.get(kind)
      if(!active)return
      // Aborting the response also signals the Bridge; a job-specific stop request
      // covers cases where a proxy delays propagating a closed connection.
      active.abort.abort()
      if(active.token)await fetch('/api/bridge/chat/'+kind+'/stop',{method:'POST',headers:{'Content-Type':'application/json','X-Astral-Chat-Token':active.token},body:JSON.stringify({jobId:active.id})}).catch(()=>{})
    },
    stopAll:()=>{ for(const kind of MONITORED_ADAPTERS)void get().stop(kind) }
  }
})
useStudio.subscribe((s,prev)=>{
  if((s.ui.emergency&&!prev.ui.emergency)||(!s.ui.liveMonitor&&prev.ui.liveMonitor))useLiveChat.getState().stopAll()
})

useLiveChat.subscribe(s=>{try{localStorage.setItem('astral:cli-chats',JSON.stringify(Object.fromEntries(MONITORED_ADAPTERS.map(k=>[k,s.lanes[k].messages.slice(-30)]))))}catch{}})
