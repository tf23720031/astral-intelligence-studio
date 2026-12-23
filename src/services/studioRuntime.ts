import { create } from 'zustand'
import { useEffect } from 'react'
import { useStudio } from '../store/useStudio'
import { MONITORED_ADAPTERS, type MonitoredAdapter } from './adapters'
import type { Task, Project, Schedule, LogEvent, Notification, Member } from '../types'
export const PROVIDERS = MONITORED_ADAPTERS
export type Provider = MonitoredAdapter
export const LABEL:Record<Provider,string>={'codex-cli':'GPT','claude-code-cli':'Claude','antigravity-cli':'Gemini'}
const memberId=(p:Provider)=>({'codex-cli':'gpt','claude-code-cli':'claude','antigravity-cli':'gemini'}[p])
export type RunStatus='queued'|'approval'|'running'|'waiting'|'done'|'failed'|'cancelled'
export interface Step {id:string;provider:Provider;round:number;label:string;status:RunStatus;result:string|null;error:string|null;startedAt?:string;finishedAt?:string}
export interface Run {id:string;title:string;instruction:string;kind:'task'|'meeting'|'workflow'|'schedule';mode:'relay'|'parallel';projectId:string|null;providers:Provider[];steps:Step[];status:RunStatus;createdAt:string;updatedAt:string;error:string|null;artifacts:{id:string;name:string;path:string;provider:Provider}[];code:boolean;retries:number;parentRunId?:string}
export interface LiveProject {id:string;name:string;goal:string;workspace:string;createdAt:string;updatedAt:string}
export interface LiveMemory {id:string;title:string;content:string;projectId:string|null;private:boolean;access:Provider[];source:string;createdAt:string;updatedAt:string}
export interface Workflow {id:string;title:string;instruction:string;providers:Provider[];mode:'relay'|'parallel';projectId:string|null}
export interface LiveSchedule {id:string;title:string;instruction:string;projectId:string|null;provider:Provider;providers?:Provider[];workflowId?:string|null;repeat:'once'|'daily'|'weekly'|'monthly';nextAt:string|null;enabled:boolean;requireApproval:boolean;lastAt:string|null}
export interface RuntimeData {meetingSpeakers?:{roomId:string;title:string;provider:Provider;status:'waiting'|'running'}[];projects:LiveProject[];memories:LiveMemory[];workflows:Workflow[];schedules:LiveSchedule[];runs:Run[];logs:{id:string;at:string;message:string;provider:Provider|null;runId:string|null;level:string}[];notifications:Notification[];quotaHistory:{provider:Provider;window:string;label:string;at:string;pct:number}[];paused:boolean;emergency:boolean;settings:{reserve:number}}
const empty:RuntimeData={projects:[],memories:[],workflows:[],schedules:[],runs:[],logs:[],notifications:[],quotaHistory:[],paused:false,emergency:false,settings:{reserve:10}}
let token:string|null=null
async function getToken(){
  if(token)return token
  const r=await fetch('/api/bridge/chat/session',{signal:AbortSignal.timeout(4000),cache:'no-store'})
  const d=await r.json()
  if(!r.ok||typeof d.token!=='string')throw Error('本機 Bridge 未連線或版本過舊。')
  return token=d.token
}
async function request(body?:Record<string,unknown>){
  const key=await getToken()
  const r=await fetch('/api/bridge/studio',{method:body?'POST':'GET',headers:{'X-Astral-Chat-Token':key,...body?{'Content-Type':'application/json'}:{}},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000),cache:'no-store'})
  if(r.status===403)token=null
  const d=await r.json().catch(()=>null)
  if(!r.ok||!d)throw Error(d?.error||'本機 Bridge 無法取得資料，請更新並重新啟動。')
  return d
}
function mirror(d:RuntimeData){
  const tMap:Record<RunStatus,Task['status']>={queued:'todo',approval:'human_review',running:'running',waiting:'waiting_quota',done:'done',failed:'failed',cancelled:'failed'}
  const tasks:Task[]=d.runs.map(r=>({id:r.id,title:r.title,instruction:r.instruction,projectId:r.projectId,mode:r.mode,assignees:r.providers.map(memberId),priority:'normal',status:tMap[r.status],maxMinutes:5,maxRetries:2,retries:r.retries,dependsOn:[],acceptance:[],steps:r.steps.map(s=>({id:s.id,title:s.label,done:s.status==='done'})),createdAt:r.createdAt,updatedAt:r.updatedAt,tags:[r.kind],handoffs:0}))
  const projects:Project[]=d.projects.map(p=>({id:p.id,name:p.name,goal:p.goal,cover:{hue:'#B8B2C8',motif:'orbit'},startAt:p.createdAt,deadline:'',team:PROVIDERS.map(memberId),archived:false,createdAt:p.createdAt,docs:[],codeFolder:p.workspace,decisions:[],tests:[],deliverables:[],commits:[],meetingIds:[]}))
  const schedules:Schedule[]=d.schedules.filter(s=>s.nextAt).map(s=>({id:s.id,title:s.title,content:s.instruction,memberId:memberId(s.provider),startAt:s.nextAt!,endAt:new Date(Date.parse(s.nextAt!)+60000).toISOString(),repeat:s.repeat,condition:'',requireApproval:s.requireApproval,onQuotaLow:'pause',maxRetries:0,notifyOnDone:true,enabled:s.enabled}))
  const logs:LogEvent[]=d.logs.map(l=>({id:l.id,at:l.at,kind:l.level==='error'?'error':'system',memberId:l.provider?memberId(l.provider):'system',taskId:l.runId??undefined,message:l.message,simulated:false}))
  useStudio.setState(s=>({tasks,projects,schedules,logs,memories:d.memories.map(m=>({id:m.id,title:m.title,content:m.content,projectId:m.projectId,type:'doc_knowledge',source:m.source,createdAt:m.createdAt,updatedAt:m.updatedAt,access:m.access.map(memberId),isPrivate:m.private,tags:[],versions:[]})),notifications:d.notifications.map(n=>({...n,read:!!n.read})),ui:{...s.ui,liveMonitor:true,paused:d.paused,emergency:d.emergency},members:s.members.filter(m=>PROVIDERS.includes(m.adapter as Provider)).map((m):Member=>{
    const provider=m.adapter as Provider
    const active=d.runs.find(r=>r.steps.some(st=>st.provider===provider&&st.status==='running'))
    const meeting=d.meetingSpeakers?.find(st=>st.provider===provider&&st.status==='running')
    const daily=d.runs.flatMap(r=>r.steps).filter(st=>st.provider===provider&&st.status==='done'&&st.finishedAt&&new Date(st.finishedAt).toDateString()===new Date().toDateString())
    return {...m,state:active||meeting?'working':m.loginStatus==='logged_in'?'idle':'offline',currentTaskId:active?.id??null,completedToday:daily.length,pendingSubtasks:d.runs.filter(r=>['queued','running','waiting','approval'].includes(r.status)).flatMap(r=>r.steps).filter(st=>st.provider===provider&&['queued','waiting'].includes(st.status)).length,workMinutesToday:daily.reduce((sum,st)=>sum+(Date.parse(st.finishedAt!)-Date.parse(st.startedAt??st.finishedAt!))/60000,0)}
  })}))
}
export const useRuntime=create<{data:RuntimeData;online:boolean;error:string;refresh:()=>Promise<void>;action:(b:Record<string,unknown>)=>Promise<unknown>}>((set,get)=>({
  data:empty,online:false,error:'',refresh:async()=>{
    try{const d=await request();if(!Array.isArray(d.runs))throw Error('Bridge 版本不符。');set({data:d,online:true,error:''});mirror(d)}
    catch(e){set({online:false,error:e instanceof Error?e.message:'連線失敗'})}
  },
  action:async b=>{try{const result=await request(b);await get().refresh();return result.value}catch(e){const msg=e instanceof Error?e.message:'執行失敗';set({error:msg});throw Error(msg)}}
}))
export function useRuntimeMonitor(){
  useEffect(()=>{let active=true;let timer:number;const poll=async()=>{await useRuntime.getState().refresh();if(active)timer=window.setTimeout(poll,3000)};void poll();return()=>{active=false;clearTimeout(timer)}},[])
}
export function runtimeAction(b:Record<string,unknown>){return useRuntime.getState().action(b).catch(e=>{useStudio.getState().notify({title:'操作失敗',body:e.message,level:'error'});throw e})}
