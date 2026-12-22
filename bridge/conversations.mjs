// A single durable owner conversation store shared by every authorized device.
import { existsSync,mkdirSync,readFileSync,writeFileSync,renameSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { ChatError,validateChat } from './chat.mjs'
const empty=()=>({messages:[],job:null,startedAt:null,error:null})
export function createConversations({root,providers,active,blocked,busy,probe,execute,onFinish}) {
  mkdirSync(root,{recursive:true,mode:0o700})
  const file=join(root,'conversations.json')
  const lanes=Object.fromEntries(providers.map(p=>[p,empty()]))
  if(existsSync(file)){
    const data=JSON.parse(readFileSync(file,'utf8'))
    if(data.version!==1||!data.lanes)throw Error('Invalid conversation data; original preserved')
    for(const p of providers){
      const lane=data.lanes[p]
      if(!lane)continue
      if(!Array.isArray(lane.messages))throw Error('Invalid conversation history; original preserved')
      lanes[p]={...empty(),messages:lane.messages.slice(-30),error:lane.job?'服務重新啟動，先前回覆已中斷，未自動重送。':lane.error??null}
    }
  }
  const persist=()=>{writeFileSync(file+'.tmp',JSON.stringify({version:1,lanes}),{mode:0o600});renameSync(file+'.tmp',file)}
  persist()
  const pending=new Set()
  function start(p,body){
    if(blocked()||busy(p)||active.has(p))throw new ChatError('工作站暫停或這位 AI 正忙碌。',409)
    const text=typeof body.text==='string'?body.text.trim():''
    if(!text||text.length>12000)throw new ChatError('訊息空白或過長。',400)
    const lane=lanes[p], id=body.jobId
    if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))throw new ChatError('無效請求。',400)
    if(lane.messages.some(m=>m.id===id))return
    const user={id,role:'user',text,at:Date.now()}
    const context=[];let budget=24000
    for(const m of [...lane.messages,user].slice(-20).reverse()){
      if(m.text.length>budget)break
      context.unshift({role:m.role,text:m.text});budget-=m.text.length
    }
    const validated=validateChat({jobId:id,messages:context})
    const controller=new AbortController(), current={id,controller}
    lane.messages=[...lane.messages,user].slice(-30);lane.job=id;lane.startedAt=Date.now();lane.error=null
    persist();active.set(p,current)
    const task=(async()=>{
      try{
        const status=await probe(p)
        if(controller.signal.aborted)throw new ChatError('已停止此次回覆。',499)
        if(status.login!=='logged_in')throw new ChatError('請先在主機登入官方 CLI。',403)
        const result=await execute(p,validated.messages,controller.signal)
        if(controller.signal.aborted)throw new ChatError('已停止此次回覆。',499)
        lane.messages=[...lane.messages,{id:randomUUID(),role:'assistant',text:result.text,at:Date.now(),truncated:!!result.truncated}].slice(-30)
      }catch(e){lane.error=controller.signal.aborted?'已停止此次回覆。':e instanceof ChatError?e.message:'對話執行失敗。'}
      finally{lane.job=null;lane.startedAt=null;if(active.get(p)===current)active.delete(p);persist();onFinish?.(p)}
    })()
    pending.add(task);void task.catch(()=>{}).finally(()=>pending.delete(task))
  }
  return {
    snapshot:()=>structuredClone(lanes),
    action(body){
      const p=body?.provider
      if(!providers.includes(p))throw new ChatError('未知 AI 成員。',400)
      const lane=lanes[p]
      if(body.action==='send')start(p,body)
      else if(body.action==='stop'){const current=active.get(p);if(lane.job&&body.jobId===lane.job&&current?.id===lane.job)current.controller.abort()}
      else if(body.action==='clear'){if(lane.job||active.has(p))throw new ChatError('請先停止回覆。',409);lanes[p]=empty();persist()}
      else throw new ChatError('未知對話操作。',400)
      return structuredClone(lanes)
    },
    close:()=>Promise.allSettled([...pending])
  }
}
