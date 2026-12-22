import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {createConversations} from './conversations.mjs'
test('host conversation survives client disconnect, syncs devices, isolates agents and persists after restart',async()=>{
  const root=mkdtempSync(join(tmpdir(),'astral-sync-')),active=new Map()
  let finish
  const options={root,providers:['codex-cli','claude-code-cli'],active,blocked:()=>false,busy:()=>false,probe:async()=>({login:'logged_in'}),execute:async(p,m)=>new Promise(r=>{assert.equal(m.at(-1).text,'hello');finish=r})}
  try{
    const a=createConversations(options)
    const id=randomUUID()
    a.action({action:'send',provider:'codex-cli',jobId:id,text:'hello'})
    assert.equal(a.snapshot()['codex-cli'].job,id)
    assert.equal(a.snapshot()['claude-code-cli'].messages.length,0)
    assert.throws(()=>a.action({action:'send',provider:'codex-cli',jobId:randomUUID(),text:'second'}),/忙碌/)
    await new Promise(r=>setImmediate(r));finish({text:'real fixture reply'})
    await a.close()
    assert.equal(a.snapshot()['codex-cli'].messages.at(-1).text,'real fixture reply')
    const b=createConversations(options)
    assert.equal(b.snapshot()['codex-cli'].messages.length,2)
    assert.equal(b.snapshot()['codex-cli'].job,null)
    b.action({action:'clear',provider:'codex-cli'})
    assert.equal(b.snapshot()['codex-cli'].messages.length,0)
  }finally{rmSync(root,{recursive:true,force:true})}
})
