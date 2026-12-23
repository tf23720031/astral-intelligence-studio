import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {createMeetings} from './meetings.mjs'
import {ChatError} from './chat.mjs'

const providers=['codex-cli','claude-code-cli','antigravity-cli']
const memory=(title,projectId,priv=false,access=providers)=>({title,content:title,projectId,private:priv,access,updatedAt:'2026-01-01'})
const fixture=async(t,options={})=>{
  const root=await mkdtemp(join(tmpdir(),'astral-meeting-test-'))
  const calls=[],active=new Map()
  const config={root,providers,active,blocked:()=>false,busy:()=>false,probe:async()=>({login:'logged_in',windows:[]}),studioSnapshot:()=>({projects:[{id:'p1',name:'P1',goal:'goal'},{id:'p2',name:'P2',goal:''}],memories:[memory('GLOBAL_ALLOWED',null),memory('P1_ALLOWED','p1'),memory('P2_SECRET','p2'),memory('SECRET_PRIVATE','p1',true),memory('RESTRICTED','p1',false,[providers[0]])],settings:{reserve:10}}),execute:async(p,messages,signal)=>{
    calls.push({p,prompt:messages[0].text})
    return options.execute?options.execute(p,messages,signal):{text:'answer '+p+' #'+calls.length}
  },...options.config}
  let service=createMeetings(config)
  t.after(async()=>{await service.close();await rm(root,{recursive:true,force:true})})
  const wait=async(id='general')=>{
    for(let i=0;i<250;i++){const v=service.read(id);if(!v.room.turn)return v;await delay(10)}
    throw Error('meeting did not settle')
  }
  const send=(text,id='general',extra={})=>service.action({action:'send',roomId:id,id:randomUUID(),text,...extra})
  return {get service(){return service},calls,active,send,wait,restart:async()=>{await service.close();service=createMeetings(config);return service}}
}
test('group turns reply sequentially once, preserve history without a round limit and restart',async t=>{
  const f=await fixture(t)
  const first=f.send('first question')
  await f.wait()
  assert.deepEqual(f.calls.map(c=>c.p),providers)
  assert.ok(f.calls[1].prompt.includes('answer codex-cli #1'))
  assert.ok(f.calls[2].prompt.includes('answer claude-code-cli #2'))
  assert.equal(f.service.action({action:'send',roomId:'general',id:first.room.turn.id,text:'duplicate'}).room.messageCount,4)
  for(let i=1;i<16;i++){f.send('followup '+i);await f.wait()}
  assert.equal(f.calls.length,48)
  assert.ok(f.calls[3].prompt.includes('first question'))
  const latest=f.service.read().room
  assert.equal(latest.messageCount,64)
  assert.equal(latest.messages.length,50)
  assert.equal(latest.before,14)
  assert.equal(f.service.read('general',latest.before).room.messages.length,14)
  await f.restart()
  assert.equal(f.service.read().room.messageCount,64)
  f.send('@Claude pick one');await f.wait()
  assert.equal(f.calls.at(-1).p,providers[1])
  assert.equal(f.calls.length,49)
  f.send('summarize','general',{mode:'summary',provider:providers[2]});await f.wait()
  assert.equal(f.calls.length,50)
  assert.equal(f.calls.at(-1).p,providers[2])
})
test('project isolation and complete latest question with large escaped input',async t=>{
  const f=await fixture(t,{execute:async()=>({text:'"\\\n'.repeat(15000)})})
  const room=f.service.action({action:'create',title:'Project 1',projectId:'p1'}).room
  const question='"\\'.repeat(6000)
  f.send(question,room.id);await f.wait(room.id)
  assert.equal(f.calls.length,3)
  for(const c of f.calls){
    assert.ok(c.prompt.endsWith(question))
    assert.ok(c.prompt.length<=24000)
    assert.match(c.prompt,/P1_ALLOWED/)
    assert.match(c.prompt,/GLOBAL_ALLOWED/)
    assert.doesNotMatch(c.prompt,/P2_SECRET|SECRET_PRIVATE|RESTRICTED/)
    assert.doesNotThrow(()=>JSON.parse(c.prompt.split('Recent meeting transcript (chronological, may be excerpted): ')[1].split('\nLatest user message: ')[0]))
  }
  assert.equal(f.service.read().room.messageCount,0)
})
test('a failed provider does not prevent others responding, quota and login checks are real',async t=>{
  const f=await fixture(t,{config:{probe:async p=>p===providers[1]?{login:'logged_out'}:p===providers[2]?{login:'logged_in',windows:[{remainingPct:4,resetAt:new Date(Date.now()+86400000).toISOString()}]}:{login:'logged_in'}},execute:async()=>{throw new ChatError('fixture failed',502)}})
  f.send('hello');const v=await f.wait()
  assert.equal(f.calls.length,1)
  assert.deepEqual(v.room.messages.slice(1).map(m=>m.role),['error','error','error'])
  assert.match(v.room.messages[1].text,/fixture failed/)
  assert.match(v.room.messages[2].text,/未登入/)
  assert.match(v.room.messages[3].text,/額度/)
})
test('stop while waiting or running prevents subsequent CLI calls',async t=>{
  const f=await fixture(t,{execute:async(_p,_m,signal)=>{await delay(1000,undefined,{signal});return {text:'late'}}})
  f.active.set(providers[0],{})
  f.send('wait for busy CLI')
  assert.equal(f.service.read().room.turn.status,'waiting')
  f.service.stopAll()
  await f.wait()
  assert.equal(f.calls.length,0)
  f.active.delete(providers[0])
  const v=f.send('stop running')
  for(let i=0;i<100&&!f.calls.length;i++)await delay(10)
  assert.equal(f.calls.length,1)
  f.service.action({action:'stop',roomId:'general',turnId:v.room.turn.id})
  const done=await f.wait()
  assert.match(done.room.messages.at(-1).text,/已停止/)
  assert.equal(f.calls.length,1)
  assert.equal(f.active.size,0)
})
