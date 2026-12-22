import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {remoteConfig,authorizeRemote,remoteActionAllowed} from './remote.mjs'
test('remote defaults off, requires exact owner and HTTPS origin, never trusts LAN',()=>{
  const root=mkdtempSync(join(tmpdir(),'astral-remote-'))
  try{
    assert.equal(remoteConfig(root),null)
    writeFileSync(join(root,'remote-access.json'),JSON.stringify({enabled:true,origin:'https://pc.example.ts.net',owner:'owner@example.com'}))
    const cfg=remoteConfig(root)
    const headers={host:'pc.example.ts.net','tailscale-user-login':'owner@example.com',origin:cfg.origin,'sec-fetch-site':'same-origin'}
    const req={method:'POST',url:'/api/bridge/studio',headers,socket:{remoteAddress:'127.0.0.1'}}
    assert.equal(authorizeRemote(req,cfg),true)
    for(const [key,value] of [['tailscale-user-login','attacker@example.com'],['origin','https://evil.example'],['host','evil.example'],['sec-fetch-site','cross-site']])assert.equal(authorizeRemote({...req,headers:{...headers,[key]:value}},cfg),false)
    assert.equal(authorizeRemote({...req,headers:{...headers,origin:undefined}},cfg),false)
    assert.equal(authorizeRemote({...req,socket:{remoteAddress:'192.168.1.10'}},cfg),false)
    assert.equal(authorizeRemote({...req,headers:{...headers,'tailscale-user-login':undefined}},cfg),false)
    assert.equal(remoteActionAllowed({action:'run.create',code:false},{runs:[]}),true)
    assert.equal(remoteActionAllowed({action:'run.create',code:true},{runs:[]}),false)
    assert.equal(remoteActionAllowed({action:'run.approve',id:'a'},{runs:[{id:'a',code:true}]}),false)
    assert.equal(remoteActionAllowed({action:'memory.delete'},{runs:[]}),false)
    assert.equal(remoteActionAllowed({action:'arbitrary.shell'},{runs:[]}),false)
  }finally{rmSync(root,{recursive:true,force:true})}
})
