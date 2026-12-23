import type {Provider} from './studioRuntime'
export interface MeetingTurn {id:string;mode:'discussion'|'summary';targets:Provider[];index:number;provider:Provider;status:'waiting'|'running';startedAt:string}
export interface MeetingMessage {id:string;turnId:string;role:'user'|'assistant'|'error';provider:Provider|null;text:string;at:string;truncated?:boolean}
export interface MeetingRoomInfo {id:string;title:string;projectId:string|null;createdAt:string;updatedAt:string;messageCount:number;turn:MeetingTurn|null}
export interface MeetingView {rooms:MeetingRoomInfo[];room:MeetingRoomInfo&{messages:MeetingMessage[];before:number|null}}
export async function meetingRequest(roomId:string,body?:Record<string,unknown>,before?:number):Promise<MeetingView>{
  const auth=await fetch('/api/bridge/chat/session',{cache:'no-store',signal:AbortSignal.timeout(5000)})
  if(!auth.ok)throw Error('主機未授權或尚未連線。')
  const {token}=await auth.json()
  if(typeof token!=='string')throw Error('無法驗證主機。')
  const params=new URLSearchParams({room:roomId})
  if(before!==undefined)params.set('before',String(before))
  const res=await fetch('/api/bridge/meetings?'+params,{method:body?'POST':'GET',headers:{'X-Astral-Chat-Token':token,...body?{'Content-Type':'application/json'}:{}},body:body?JSON.stringify({roomId,...body}):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)})
  const result=await res.json().catch(()=>null)
  if(!res.ok||!result?.room||!Array.isArray(result.room.messages))throw Error(result?.error||'會議室未連線，請確認主機已更新。')
  return result
}
export function mergeLatest(previous:MeetingView|null,next:MeetingView):MeetingView{
  if(!previous||previous.room.id!==next.room.id||((next.room.before??0)>previous.room.messageCount))return next
  const ids=new Set(previous.room.messages.map(m=>m.id))
  return {...next,room:{...next.room,messages:[...previous.room.messages,...next.room.messages.filter(m=>!ids.has(m.id))],before:previous.room.before}}
}
