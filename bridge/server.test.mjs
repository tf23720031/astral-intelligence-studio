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
  const write = (name, source) => writeFile(join(bin,name), '#!/usr/bin/env node\n'+source, {mode:0o700})
  await write('codex', `
    if (process.argv.includes('--version')) {console.log('codex fixture 1.0'); process.exit(0)}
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
  } finally { child.kill(); await rm(dir,{recursive:true,force:true}) }
})
