import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import net from 'node:net'
import http from 'node:http'

const freePort = () => new Promise((resolve,reject) => { const s = net.createServer(); s.once('error',reject); s.listen(0,'127.0.0.1',()=>{ const port = s.address().port; s.close(()=>resolve(port)) }) })
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms))
test('local bridge handles fixture CLI responses, hides private output, rejects cross-site/write routes', {skip: process.platform==='win32'}, async () => {
  const port=await freePort()
  const url='http://127.0.0.1:'+port+'/api/bridge'
  const dir=await mkdtemp(join(tmpdir(),'astral-fixtures-'))
  const bin=join(dir,'bin')
  await mkdir(bin)
  await mkdir(join(dir,'studio'))
  await writeFile(join(dir,'studio','remote-access.json'),JSON.stringify({enabled:true,origin:'https://pc.test.ts.net',owner:'owner@example.test'}))
  const write = (name, source) => writeFile(join(bin,name), '#!/usr/bin/env node\n'+source, {mode:0o700})
  await write('codex', `
    if (process.argv.includes('--version')) {console.log('codex fixture 1.0'); process.exit(0)}
    if(process.argv.includes('exec')){process.stdin.resume();process.stdin.on('end',()=>setTimeout(()=>console.log('fixture chat response'),100));return}
    const rl=require('readline').createInterface({input:process.stdin})
    rl.on('line', l=>{const m=JSON.parse(l); const send=(result)=>console.log(JSON.stringify({id:m.id,result}))
      if(m.method==='initialize')send({})
      if(m.method==='account/read')send({account:{type:'chatgpt',planType:'plus',email:'private@example.test'}})
      if(m.method==='account/rateLimits/read')send({rateLimits:{limitId:'codex',primary:{usedPercent:37,windowDurationMins:300,resetsAt:2000000000}}})
    })
  `)
  await write('claude', `if(process.argv.includes('--version'))console.log('Claude fixture 2.0'); else console.log(JSON.stringify({authMethod:'none',email:'private@example.test'})); if(!process.argv.includes('--version'))process.exitCode=1`)
  await write('agy', `if(process.argv.includes('--version'))console.log('agy fixture 1.5.22'); else if(process.argv.includes('usage'))console.log(JSON.stringify({quotas:[{modelGroup:'Gemini Pro',remainingPercent:72,resetsAt:2000000000}]}));`)
  const child=spawn(process.execPath,['bridge/server.mjs'],{env:{...process.env,HOME:dir,ASTRAL_DATA_DIR:join(dir,'studio'),ASTRAL_SERVE_UI:'1',ASTRAL_BRIDGE_PORT:String(port),PATH:bin+':'+process.env.PATH},stdio:'ignore'})
  try {
    for(let i=0;i<40;i++){try{if((await fetch(url+'/health')).ok)break}catch{} await pause(100)}
    const entry='http://127.0.0.1:'+port+'/'
    const crossNav={'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'}
    // Node fetch sets Sec-Fetch-Mode itself, so issue a raw HTTP request with browser navigation headers.
    const raw=async(path,headers)=>new Promise((resolve,reject)=>{
      const request=http.get(entry.slice(0,-1)+path,{headers},res=>{res.resume();res.on('end',()=>resolve(res))})
      request.on('error',reject)
    })
    const built=await access(new URL('../dist/index.html',import.meta.url)).then(()=>true,()=>false)
    const nav=await raw('/',crossNav)
    assert.equal(nav.statusCode,built?200:503)
    if(built)assert.match(nav.headers['content-security-policy'],/frame-ancestors 'none'/)
    assert.equal((await raw('/api/bridge/chat/session',crossNav)).statusCode,403)
    assert.equal((await raw('/',{...crossNav,'Sec-Fetch-Dest':'iframe'})).statusCode,403)
    assert.equal((await raw('/',{...crossNav,Host:'evil.example'})).statusCode,403)
    assert.equal((await raw('/',{'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'cors','Sec-Fetch-Dest':'empty'})).statusCode,403)
    const health=await fetch(url+'/health')
    assert.equal((await health.json()).mode,'quota-monitor-and-chat')
    const c=await (await fetch(url+'/status/codex-cli')).json()
    assert.equal(c.source,'live'); assert.equal(c.windows[0].remainingPct,63); assert.equal(c.plan,'ChatGPT plus'); assert.ok(!JSON.stringify(c).includes('private@example'))
    const cl=await (await fetch(url+'/status/claude-code-cli')).json()
    assert.equal(cl.source,'logged_out'); assert.equal(cl.windows.length,0)
    const a=await (await fetch(url+'/status/antigravity-cli')).json()
    assert.equal(a.source,'live');assert.equal(a.windows[0].remainingPct,72)
    assert.equal((await fetch(url+'/health',{headers:{Origin:'https://evil.example'}})).status,403)
    assert.equal((await fetch(url+'/status/codex-cli',{method:'POST'})).status,405)
    assert.equal((await fetch(url+'/status/gpt-dot-pending')).status,404)
    assert.equal((await fetch(url+'/studio')).status,403)
    const session=await (await fetch(url+'/chat/session')).json()
    const headers={'Content-Type':'application/json','X-Astral-Chat-Token':session.token}
    assert.equal((await fetch(url+'/studio',{method:'POST',headers:{...headers,Origin:'https://evil.example'},body:JSON.stringify({action:'project.save',name:'bad'})})).status,403)
    const created=await fetch(url+'/studio',{method:'POST',headers,body:JSON.stringify({action:'project.save',name:'Browser',goal:'real'})})
    assert.equal(created.status,200);assert.equal((await (await fetch(url+'/studio',{headers})).json()).projects[0].name,'Browser')
    // Exercise the separate loopback listener, mimicking headers added by Serve.
    const remoteHeaders={host:'pc.test.ts.net','Tailscale-User-Login':'owner@example.test',Origin:'https://pc.test.ts.net','Sec-Fetch-Site':'same-origin'}
    const remoteRequest=(path,method='GET',h={},body)=>new Promise((resolve,reject)=>{
      const req=http.request('http://127.0.0.1:7821/api/bridge'+path,{method,headers:h},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>resolve({code:res.statusCode,data:JSON.parse(text)}))})
      req.on('error',reject);req.end(body?JSON.stringify(body):undefined)
    })
    assert.equal((await remoteRequest('/chat/session')).code,403)
    assert.equal((await remoteRequest('/chat/session','GET',{...remoteHeaders,'Tailscale-User-Login':'different@example.test'})).code,403)
    const remoteSession=await remoteRequest('/chat/session','GET',remoteHeaders)
    assert.equal(remoteSession.code,200)
    const authorized={...remoteHeaders,'Content-Type':'application/json','X-Astral-Chat-Token':remoteSession.data.token}
    assert.equal((await remoteRequest('/studio','GET',authorized)).data.projects[0].name,'Browser')
    assert.equal((await remoteRequest('/studio','POST',authorized,{action:'run.create',code:true})).code,403)
    assert.equal((await remoteRequest('/conversations','POST',authorized,{action:'clear',provider:'codex-cli'})).code,403)
    const result=await remoteRequest('/conversations','POST',authorized,{action:'send',provider:'codex-cli',text:'hello',jobId:'11111111-1111-4111-8111-111111111111'})
    assert.equal(result.code,200);assert.ok(result.data['codex-cli'].job)
    let local
    for(let i=0;i<30;i++){local=await (await fetch(url+'/conversations',{headers})).json();if(!local['codex-cli'].job)break;await pause(100)}
    assert.equal(local['codex-cli'].messages.at(-1).text,'fixture chat response')
    assert.deepEqual((await remoteRequest('/conversations','GET',authorized)).data,local)

    // The meeting room uses the same owner-only persistent host from both devices.
    assert.equal((await remoteRequest('/meetings','GET',remoteHeaders)).code,403)
    assert.equal((await remoteRequest('/meetings','POST',{...authorized,Origin:'https://evil.example'},{action:'create',title:'bad'})).code,403)
    assert.equal((await fetch(url+'/meetings')).status,403)
    const meeting=await remoteRequest('/meetings','POST',authorized,{action:'send',roomId:'general',id:'22222222-2222-4222-8222-222222222222',text:'@GPT hello meeting'})
    assert.equal(meeting.code,200)
    let room
    for(let i=0;i<70;i++){room=await (await fetch(url+'/meetings?room=general',{headers})).json();if(!room.room.turn)break;await pause(100)}
    assert.equal(room.room.messages.length,2)
    assert.equal(room.room.messages[1].text,'fixture chat response')
    assert.deepEqual((await remoteRequest('/meetings?room=general','GET',authorized)).data,room)

  } finally { child.kill(); await rm(dir,{recursive:true,force:true}) }
})
