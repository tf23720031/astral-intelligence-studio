import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import net from 'node:net'
import { validateChat, parseChatResult } from './chat.mjs'
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const portFree=()=>new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})})
test('chat validates bounds and never treats tool/command role as a user message',()=>{
  assert.throws(()=>validateChat({jobId:randomUUID(),messages:[{role:'tool',text:'anything'}]}))
  assert.throws(()=>validateChat({jobId:randomUUID(),messages:[{role:'user',text:'x'.repeat(24001)}]}))
  assert.throws(()=>validateChat({jobId:randomUUID(),messages:[{role:'assistant',text:'not a new question'}]}))
  assert.equal(parseChatResult('claude-code-cli','{"result":"hello","is_error":false}'),'hello')
  assert.equal(parseChatResult('antigravity-cli','{"event":"result","result":{"status":"SUCCESS","response":"hi"}}\n'),'hi')
  assert.equal(parseChatResult('antigravity-cli','{"event":"result","result":{"status":"ERROR","response":"no"}}\n'),'')
})
test('three CLI chats run concurrently and independently; authenticated local requests only, cancel by job ID', {skip:process.platform==='win32'},async()=>{
  const dir=await mkdtemp(join(tmpdir(),'astral-chat-fixtures-'))
  const bin=join(dir,'bin');await mkdir(bin)
  const write=(name,content)=>writeFile(join(bin,name),'#!/usr/bin/env node\n'+content,{mode:0o700})
  const read = `let text='';process.stdin.on('data',b=>text+=b);process.stdin.on('end',()=>{`
  const getPrompt = `const msg=JSON.parse(text.split('Conversation JSON:\\n').at(-1));const last=msg.at(-1).text;const response=last+'|'+String(process.argv.includes(last));setTimeout(()=>{`
  await write('codex',`if(process.argv.includes('--version'))console.log('codex 0.179.0');else if(process.argv.includes('exec')){${read}${getPrompt}console.log('GPT:'+response)},last==='slow'?10000:500)})}else{const rl=require('readline').createInterface({input:process.stdin});rl.on('line',l=>{const m=JSON.parse(l);const r=(result)=>console.log(JSON.stringify({id:m.id,result}));if(m.method==='initialize')r({});if(m.method==='account/read')r({account:{type:'chatgpt',planType:'plus'}});if(m.method==='account/rateLimits/read')r({rateLimits:{limitId:'codex',primary:{usedPercent:37,windowDurationMins:300,resetsAt:2000000000}}})})}`)
  await write('claude',`if(process.argv.includes('--version'))console.log('Claude fixture');else if(process.argv.includes('auth'))console.log(JSON.stringify({authMethod:'claude.ai',subscriptionType:'pro'}));else{${read}${getPrompt}console.log(JSON.stringify({is_error:false,result:'Claude:'+response}))},500)})}`)
  await write('agy',`if(process.argv.includes('--version'))console.log('1.6.1');else if(process.argv.includes('usage'))console.log(JSON.stringify({groups:[{remainingPercent:90,resetAt:2000000000}]}));else if(!process.argv.includes('login')){${read}text=JSON.parse(text).message.content;${getPrompt}console.log(JSON.stringify({event:'result',result:{status:'SUCCESS',response:'Gemini:'+response}}))},500)})}`)
  const port=await portFree()
  const base='http://127.0.0.1:'+port+'/api/bridge'
  const child=spawn(process.execPath,['bridge/server.mjs'],{env:{...process.env,HOME:dir,ASTRAL_DATA_DIR:join(dir,'studio'),ASTRAL_BRIDGE_PORT:String(port),PATH:bin+':'+process.env.PATH},stdio:'ignore'})
  const payload=(text,id=randomUUID())=>({jobId:id,messages:[{role:'user',text}]})
  try{
    for(let i=0;i<50;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await pause(100)}
    const session=await(await fetch(base+'/chat/session')).json()
    const headers={'Content-Type':'application/json','X-Astral-Chat-Token':session.token,Origin:'http://127.0.0.1:5173'}
    const post=(provider,body,h=headers)=>fetch(base+'/chat/'+provider,{method:'POST',headers:h,body:JSON.stringify(body)})
    assert.equal((await post('codex-cli',payload('no'),{...headers,Origin:'https://evil.example'})).status,403)
    assert.equal((await post('codex-cli',payload('no'),{...headers,'X-Astral-Chat-Token':'bad'})).status,403)
    const start=Date.now()
    const first=post('codex-cli',payload('task & echo "literal"'))
    await pause(100)
    assert.equal((await post('codex-cli',payload('duplicate'))).status,409)
    const results=await Promise.all([first,post('claude-code-cli',payload('task B')),post('antigravity-cli',payload('task C'))])
    assert.ok(results.every(r=>r.ok),JSON.stringify(await Promise.all(results.filter(r=>!r.ok).map(r=>r.text()))))
    assert.deepEqual((await Promise.all(results.map(r=>r.json()))).map(x=>x.text),['GPT:task & echo "literal"|false','Claude:task B|false','Gemini:task C|false'])
    assert.ok(Date.now()-start<4000)
    const slow=payload('slow')
    const pending=post('codex-cli',slow)
    await pause(300)
    assert.equal((await post('codex-cli/stop',{jobId:randomUUID()})).status,200)
    assert.equal((await (await post('codex-cli/stop',{jobId:slow.jobId})).json()).stopped,true)
    assert.equal((await pending).status,499)
  }finally{child.kill();await rm(dir,{recursive:true,force:true})}
})
