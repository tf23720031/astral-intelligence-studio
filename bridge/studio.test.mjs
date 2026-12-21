import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createStudio,PROVIDERS,nextOccurrence} from './studio.mjs'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const waitFor=async(fn)=>{for(let i=0;i<100;i++){if(fn())return;await sleep(100)}throw new Error('Job timeout')}
const probe=async()=>({login:'logged_in',source:'live',windows:[{id:'five',remainingPct:80,resetAt:new Date(Date.now()+600000).toISOString()}]})
test('persistent project memory isolation, real execution handoff, artifacts, approval and restart',async()=>{
  const root=await mkdtemp(join(tmpdir(),'astral-engine-'));const calls=[]
  let studio=createStudio({root,probe,execute:async(p,m,signal,cwd)=>{calls.push({p,text:m[0].text,cwd});await sleep(25);return {text:'actual-output-'+p}}})
  const act=(action,p={})=>studio.action({action,...p}).value
  try{
    const p=act('project.save',{name:'Test Project',goal:'make something'})
    const other=act('project.save',{name:'Other',goal:'other goal'})
    act('memory.save',{title:'shared',content:'SHARED_CONTEXT',projectId:p.id,private:false,access:PROVIDERS})
    act('memory.save',{title:'secret',content:'PRIVATE_CONTEXT',projectId:p.id,private:true,access:PROVIDERS})
    act('memory.save',{title:'other',content:'OTHER_PROJECT',projectId:other.id,private:false,access:PROVIDERS})
    const r=act('run.create',{title:'Council',instruction:'perform',kind:'meeting',providers:PROVIDERS,moderator:'codex-cli',rounds:1,projectId:p.id,code:true,requireApproval:true})
    await sleep(1200);assert.equal(calls.length,0)
    act('run.approve',{id:r.id})
    await waitFor(()=>studio.snapshot().runs[0].status==='done')
    assert.equal(calls.length,4);assert.ok(calls[1].text.includes('actual-output-codex-cli'));assert.ok(calls[0].text.includes('SHARED_CONTEXT'))
    assert.ok(!calls.some(c=>c.text.includes('PRIVATE_CONTEXT')||c.text.includes('OTHER_PROJECT')))
    assert.equal(calls[3].cwd,p.workspace);assert.ok(calls.slice(0,3).every(c=>!c.cwd))
    const completed=studio.snapshot().runs[0];assert.equal(completed.artifacts.length,4);assert.equal(await readFile(completed.artifacts[0].path,'utf8'),'actual-output-codex-cli')
    const next=act('run.create',{title:'Followup',instruction:'continue',kind:'meeting',providers:[PROVIDERS[0],PROVIDERS[1]],rounds:1,projectId:p.id,parentRunId:r.id});assert.ok(next.parentRunId)
    await studio.close();studio=createStudio({root,probe,execute:async()=>({text:'new'})});assert.equal(studio.snapshot().projects.length,2);assert.ok(studio.snapshot().memories.some(x=>x.source===r.id));assert.ok(studio.snapshot().runs.some(x=>x.id===r.id&&x.status==='done'))
  }finally{await studio.close();await rm(root,{recursive:true,force:true})}
})
test('scheduler runs without UI; quota protection, cancel and stop persist',async()=>{
  const root=await mkdtemp(join(tmpdir(),'astral-engine-'));let calls=0
  const studio=createStudio({root,probe:async p=>p===PROVIDERS[1]?{login:'logged_in',windows:[{remainingPct:2,resetAt:new Date(Date.now()+600000).toISOString()}]}:probe(),execute:async()=>{calls++;return {text:'scheduled result'}}})
  try{
    studio.action({action:'schedule.save',title:'Scheduled',instruction:'work',provider:PROVIDERS[0],repeat:'once',nextAt:new Date(Date.now()-1000).toISOString(),requireApproval:false})
    await waitFor(()=>studio.snapshot().runs.some(r=>r.kind==='schedule'&&r.status==='done'));assert.equal(calls,1);assert.equal(studio.snapshot().schedules[0].enabled,false)
    const r=studio.action({action:'run.create',title:'low quota',instruction:'work',providers:[PROVIDERS[1]]}).value
    await waitFor(()=>studio.snapshot().runs.find(x=>x.id===r.id).status==='waiting');assert.equal(calls,1)
    studio.action({action:'control.stop'});assert.equal(studio.snapshot().runs.find(x=>x.id===r.id).status,'cancelled');assert.equal(studio.snapshot().emergency,true)
    assert.throws(()=>studio.action({action:'run.create',title:'bad',instruction:'bad',providers:[PROVIDERS[0]]}),/緊急停止/)
  }finally{await studio.close();await rm(root,{recursive:true,force:true})}
})
test('repeat calculation advances missed instances, one-shot ends',()=>{const date=new Date(2026,11,1,9);assert.equal(nextOccurrence(date.toISOString(),'once'),null);assert.equal(new Date(nextOccurrence(date.toISOString(),'weekly',new Date(2026,11,21,10).getTime())).getDate(),22)})
