// Run as the Windows owner. No credentials, admin rights, or automatic proxy changes.
import {createInterface} from 'node:readline/promises'
import {stdin,stdout} from 'node:process'
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=process.env.ASTRAL_DATA_DIR||fileURLToPath(new URL('../.astral-data/',import.meta.url))
const file=join(root,'remote-access.json')
const rl=createInterface({input:stdin,output:stdout})
try{
  console.log('Astral private remote access (Tailscale Serve only).')
  if(process.argv.includes('--disable')){
    if(existsSync(file)){const saved=JSON.parse(readFileSync(file,'utf8'));writeFileSync(file,JSON.stringify({...saved,enabled:false},null,2),{mode:0o600})}
    console.log('Remote access disabled in configuration. Restart Astral; remove only its Tailscale Serve mapping if needed.')
  }else{
    console.log('Find the exact full DNS name on your Tailscale computer (tailscale status), and sign-in email in your Tailscale account.')
    const origin=(await rl.question('HTTPS origin (https://computer.tailnet.ts.net): ')).trim().replace(/\/$/,'')
    const owner=(await rl.question('Your Tailscale login email: ')).trim().toLowerCase()
    const u=new URL(origin)
    if(u.protocol!=='https:'||!u.hostname.endsWith('.ts.net')||u.origin!==origin||u.port||!/^\S+@\S+\.\S+$/.test(owner))throw Error('Invalid origin or account.')
    console.log('Allowed only: '+owner+' on '+origin)
    console.log('The remote port stays at 127.0.0.1:7821. Never use Funnel or expose the 7820 local port.')
    if((await rl.question('Enable (type YES)? ')).trim()!=='YES')throw Error('Cancelled; no file changed.')
    mkdirSync(root,{recursive:true,mode:0o700})
    writeFileSync(file,JSON.stringify({enabled:true,origin,owner},null,2),{mode:0o600})
    console.log('Restart the Astral background service. In PowerShell check tailscale serve status, then run:')
    console.log('tailscale serve --bg http://127.0.0.1:7821')
    console.log('If an existing service occupies HTTPS 443, do not overwrite it. Review the configuration first.')
    console.log('Open the exact HTTPS origin above on your signed-in mobile device.')
  }
}catch(e){console.error(e.message);process.exitCode=1}finally{rl.close()}
