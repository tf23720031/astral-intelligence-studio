// Authoritative chat history resides on the owner host, not on this device.
import { create } from 'zustand'
import { useStudio } from '../store/useStudio'
import type { MonitoredAdapter } from './adapters'
import { MONITORED_ADAPTERS } from './adapters'
export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string; at: number; truncated?: boolean }
type ChatLane = { messages: ChatMessage[]; draft: string; job: string | null; startedAt: number | null; error: string | null }
type ServerLanes = Record<MonitoredAdapter,Omit<ChatLane,'draft'>>
const empty = (): ChatLane => ({messages:[],draft:'',job:null,startedAt:null,error:null})
const initial = () => Object.fromEntries(MONITORED_ADAPTERS.map(k=>[k,empty()])) as Record<MonitoredAdapter,ChatLane>
let busy=false
let serial=0
let writes=0
async function request(body?:Record<string,unknown>):Promise<ServerLanes>{
  const auth=await fetch('/api/bridge/chat/session',{cache:'no-store',signal:AbortSignal.timeout(5000)})
  if(!auth.ok)throw Error('主機未連線或尚未授權。')
  const {token}=await auth.json()
  if(typeof token!=='string')throw Error('主機登入授權失敗。')
  const res=await fetch('/api/bridge/conversations',{method:body?'POST':'GET',headers:{'X-Astral-Chat-Token':token,...body?{'Content-Type':'application/json'}:{}},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)})
  const data=await res.json().catch(()=>null)
  if(!res.ok||!data||!MONITORED_ADAPTERS.every(k=>Array.isArray(data[k]?.messages)))throw Error(data?.error||'無法同步主機對話。')
  return data
}
interface LiveChatState {
  lanes:Record<MonitoredAdapter,ChatLane>
  online:boolean
  refresh:()=>Promise<void>
  setDraft:(kind:MonitoredAdapter,text:string)=>void
  clear:(kind:MonitoredAdapter)=>void
  send:(kind:MonitoredAdapter)=>Promise<void>
  stop:(kind:MonitoredAdapter)=>Promise<void>
  stopAll:()=>void
}
export const useLiveChat=create<LiveChatState>((set,get)=>{
  const patch=(kind:MonitoredAdapter,p:Partial<ChatLane>)=>set(s=>({lanes:{...s.lanes,[kind]:{...s.lanes[kind],...p}}}))
  const merge=(d:ServerLanes)=>set(s=>({online:true,lanes:Object.fromEntries(MONITORED_ADAPTERS.map(k=>[k,{...d[k],draft:s.lanes[k].draft}])) as Record<MonitoredAdapter,ChatLane>}))
  const mutate=async(kind:MonitoredAdapter,body:Record<string,unknown>)=>{
    // Discard stale poll responses; serialize local writes while allowing server-side AI jobs in parallel.
    const seq=++serial;writes++
    try {const d=await request({provider:kind,...body});if(seq===serial)merge(d);else void get().refresh();return true}
    catch(e){patch(kind,{error:e instanceof Error?e.message:'操作失敗。'});return false}
    finally{writes--;if(!writes)void get().refresh()}
  }
  const sending=new Set<MonitoredAdapter>()
  return {
    lanes:initial(),online:false,
    refresh:async()=>{if(busy||writes)return;busy=true;const seq=serial;try{const d=await request();if(seq===serial&&!writes)merge(d)}catch{set({online:false})}finally{busy=false}},
    setDraft:(kind,draft)=>patch(kind,{draft:draft.slice(0,12000)}),
    clear:kind=>{if(!get().lanes[kind].job)void mutate(kind,{action:'clear'})},
    send:async kind=>{
      const lane=get().lanes[kind],s=useStudio.getState()
      const member=s.members.find(m=>m.adapter===kind)
      if(sending.has(kind)||lane.job||!lane.draft.trim()||!get().online||!s.ui.liveMonitor||s.ui.paused||s.ui.emergency||!member?.enabled||member.loginStatus!=='logged_in')return
      sending.add(kind)
      const text=lane.draft.trim(),id=crypto.randomUUID()
      patch(kind,{draft:'',job:id,startedAt:Date.now(),error:null})
      try{if(!await mutate(kind,{action:'send',text,jobId:id})){patch(kind,{draft:get().lanes[kind].draft||text,job:null,startedAt:null});void get().refresh()}}
      finally{sending.delete(kind)}
    },
    stop:async kind=>{const id=get().lanes[kind].job;if(id)await mutate(kind,{action:'stop',jobId:id})},
    stopAll:()=>{for(const k of MONITORED_ADAPTERS)void get().stop(k)}
  }
})
