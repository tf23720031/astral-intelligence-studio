// Local CLI quota monitoring + explicitly requested independent text conversations. No arbitrary shell command,
// raw CLI response, account email, tokens, or billing endpoint is exposed to the browser.
import http from 'node:http'
import { randomBytes } from 'node:crypto'
import { ChatError, runChat, validateChat } from './chat.mjs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createStudio } from './studio.mjs'
import { codexWindows, agyWindows } from './quotas.mjs'
import { remoteConfig, authorizeRemote, remoteActionAllowed } from './remote.mjs'
import { createConversations } from './conversations.mjs'
import { createMeetings } from './meetings.mjs'

const PORT = Number(process.env.ASTRAL_BRIDGE_PORT || 7820)
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error("Invalid loopback port")
const HOST = '127.0.0.1'
const dataRoot=process.env.ASTRAL_DATA_DIR||fileURLToPath(new URL('../.astral-data/',import.meta.url))
let remote=null, remoteServer, conversations, meetings
try{remote=remoteConfig(dataRoot)}catch(e){console.error('Remote mode disabled: '+e.message)}
const TARGETS = ['codex-cli', 'claude-code-cli', 'antigravity-cli']
const cache = new Map()
const inflight = new Map()
const chatToken = randomBytes(32).toString('hex')
const chats = new Map()
const fixed = {
  'codex-version': ['codex', '--version'],
  'codex-server': ['codex', 'app-server'],
  'claude-version': ['claude', '--version'],
  'claude-auth': ['claude', 'auth', 'status'],
  'agy-version': ['agy', '--version'],
  'agy-auth': ['agy', 'login', '--status'],
  'agy-usage': ['agy', 'usage', '--json'],
}
function start(key) {
  const [exe, ...args] = fixed[key]
  // Only fixed internal tokens are passed to the shell on Windows, for npm .cmd shims.
  return spawn(exe, args, { shell: process.platform === 'win32', windowsHide: true, stdio: ['pipe','pipe','pipe'], cwd: homedir() })
}
function command(key, timeout = 10000) {
  return new Promise((resolve) => {
    const proc = start(key)
    let stdout = ''
    let timedOut = false
    const finish = (value) => { clearTimeout(timer); resolve(value) }
    const timer = setTimeout(() => { timedOut = true; proc.kill(); finish({ code: null, stdout: '', timeout: true }) }, timeout)
    proc.stdout.on('data', buf => {
      stdout += buf.toString('utf8')
      if (stdout.length > 256_000) { proc.kill(); finish({ code: null, stdout: '' }) }
    })
    proc.stderr.resume()
    proc.stdin.on('error', () => finish({ code: null, stdout: '' }))
    proc.on('error', err => finish({ code: null, stdout: '', missing: err.code === 'ENOENT' }))
    proc.on('close', code => { if (!timedOut) finish({ code, stdout }) })
    proc.stdin.end()
  })
}
function parseJSON(text) { try { return JSON.parse(text) } catch { return null } }
function versionText(text) { return text.trim().split(/\r?\n/)[0]?.slice(0, 100) || null }
function base(installed, version = null) {
  return { installed, version, login: 'unknown', plan: null, models: [], source: 'disconnected', windows: [], lastSyncAt: null, reason: '', canReadQuota: 'unknown', canExecute: 'no' }
}
const checkedAt = () => new Date().toISOString()
function codexRead() {
  return new Promise((resolve) => {
    const proc = start('codex-server')
    const rl = createInterface({ input: proc.stdout })
    let account = null, ended = false
    const send = msg => { if (!ended && !proc.stdin.destroyed) proc.stdin.write(JSON.stringify(msg) + '\n') }
    const done = value => {
      if (ended) return
      ended = true; clearTimeout(timeout); rl.close(); proc.stdin.end(); proc.kill(); resolve(value)
    }
    const timeout = setTimeout(() => done({ account, failed: true }), 15000)
    proc.stderr.resume()
    proc.stdin.on('error', () => done({ account, failed: true }))
    proc.on('error', () => done({ account, failed: true }))
    proc.on('close', () => done({ account, failed: true }))
    rl.on('line', line => {
      if (line.length > 256_000) return done({ account, failed: true })
      const msg = parseJSON(line)
      if (msg?.id === 0) {
        if (!msg.result) return done({ failed: true })
        send({ method: 'initialized', params: {} })
        send({ method: 'account/read', id: 1, params: { refreshToken: false } })
      } else if (msg?.id === 1) {
        if (!msg.result) return done({ failed: true })
        account = msg.result.account || null
        if (account?.type !== 'chatgpt') return done({ account, authChecked: true })
        send({ method: 'account/rateLimits/read', id: 2 })
      } else if (msg?.id === 2) {
        done({ account, authChecked: true, quotas: msg.result })
      }
    })
    send({ method: 'initialize', id: 0, params: { clientInfo: { name: 'astral_studio', title: 'Astral Intelligence Studio', version: '0.1.0' } } })
  })
}
async function monitor(kind) {
  const prefix = { 'codex-cli':'codex', 'claude-code-cli':'claude', 'antigravity-cli':'agy' }[kind]
  const ver = await command(prefix + '-version', 5000)
  if (ver.code !== 0) return { ...base(ver.missing ? false : null), reason: '無法偵測 CLI，請安裝官方 CLI 並確認 PATH。' }
  const result = base(true, versionText(ver.stdout))
  if (kind === 'codex-cli') {
    const r = await codexRead()
    if (!r.account && r.authChecked) return { ...result, login:'logged_out', source:'logged_out', reason:'請執行 codex login 使用 ChatGPT 帳號登入。' }
    if (r.account?.type !== 'chatgpt') return { ...result, source:'unreadable', reason:'無法確認 ChatGPT 訂閱登入；不讀取 API Key 帳號額度。' }
    const windows = codexWindows(r.quotas)
    return { ...result, login:'logged_in', plan: typeof r.account.planType === 'string' ? 'ChatGPT ' + r.account.planType : null, source: windows.length?'live':'unreadable', windows, lastSyncAt: windows.length?checkedAt():null, canReadQuota:windows.length?'yes':'partial', reason:windows.length?'官方 Codex App Server 已回傳額度。':'Codex 未回傳可用的訂閱額度。' }
  }
  if (kind === 'claude-code-cli') {
    const auth = await command('claude-auth')
    const parsed = parseJSON(auth.stdout)
    if (auth.code === 1 && parsed?.authMethod === 'none') return { ...result, login:'logged_out', source:'logged_out', reason:'請在 Claude Code 內執行 /login。' }
    if (auth.code !== 0 || parsed?.authMethod !== 'claude.ai') return { ...result, source:'unreadable', reason:'尚未確認 Claude 訂閱登入（不讀取 API Key 帳號）。' }
    let saved = null
    try { saved = parseJSON(await readFile(join(homedir(), '.astral-studio', 'claude-quota.json'), 'utf8')) } catch {}
    const at = Date.parse(saved?.at)
    // Cached windows are never assumed replenished; drop expired/invalid items.
    const windows = Array.isArray(saved?.windows) && Number.isFinite(at) && at <= Date.now() && Date.now()-at < 7*86400000
      ? saved.windows.filter(w => /^live:claude:(five_hour|seven_day)$/.test(w?.id) && typeof w.remainingPct==='number' && w.remainingPct>=0 && w.remainingPct<=100 && Date.parse(w.resetAt)>Date.now()).map(w=>({id:w.id,label:w.id.endsWith('five_hour')?'5 小時額度':'每週額度',modelGroup:'Claude 帳號',period:w.id.endsWith('five_hour')?'rolling_hours':'weekly',periodHours:w.id.endsWith('five_hour')?5:168,remainingPct:w.remainingPct,resetAt:new Date(w.resetAt).toISOString()})) : []
    return { ...result, login:'logged_in', plan: typeof parsed.subscriptionType === 'string' ? 'Claude ' + parsed.subscriptionType : null, source:windows.length?'cached':'unreadable', windows, lastSyncAt:windows.length?new Date(at).toISOString():null, canReadQuota:'partial', reason:windows.length?'最近一次 Claude Statusline 快取（非即時）。':'尚無有效 Statusline 快取，請依 README 設定，或使用 /usage 查詢。' }
  }
  const auth = await command('agy-auth')
  if (auth.code === 1) return { ...result, login:'logged_out', source:'logged_out', reason:'未登入 Google 帳號，請執行 agy login。' }
  if (auth.code !== 0) return { ...result, source:'unreadable', reason:'無法確認 Antigravity 登入狀態。' }
  const usage = await command('agy-usage', 15000)
  const windows = usage.code === 0 ? agyWindows(parseJSON(usage.stdout)) : []
  return { ...result, login:'logged_in', source:windows.length?'live':'unreadable', windows, lastSyncAt:windows.length?checkedAt():null, canReadQuota:windows.length?'yes':'partial', reason:windows.length?'官方 agy usage --json 已回傳額度。':'無可辨識的百分比額度；請確認 agy >= 1.5.22 且使用 Google 訂閱帳號。' }
}
async function snapshot(kind) {
  const prior = cache.get(kind)
  if (prior && Date.now() - prior.at < 30000) return prior.result
  if (inflight.has(kind)) return inflight.get(kind)
  const p = monitor(kind).catch(() => ({ ...base(null), source:'unreadable', reason:'CLI 狀態查詢失敗。' })).then(result => {cache.set(kind,{at:Date.now(),result});studio.recordQuota(kind,result);return result}).finally(()=>inflight.delete(kind))
  inflight.set(kind,p)
  return p
}
function send(res, status, body) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff' })
  res.end(JSON.stringify(body))
}
async function readChatBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw new ChatError('JSON required',415)
  const chunks = []; let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 160_000) throw new ChatError('對話內容過長。',413)
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new ChatError('JSON 格式錯誤。',400) }
}
async function handleChat(req,res,kind,stop) {
  if (req.method !== 'POST') return send(res,405,{error:'Method not allowed'})
  if (req.headers['x-astral-chat-token'] !== chatToken) return send(res,403,{error:'Local conversation authorization required'})
  try {
    const raw = await readChatBody(req)
    if (stop) {
      const current = chats.get(kind)
      if (current && current.id === raw?.jobId) current.controller.abort()
      return send(res,200,{stopped:!!current && current.id===raw?.jobId})
    }
    const body = validateChat(raw)
    if (studio.blocked()) return send(res,409,{error:'工作站已暫停。'})
    if (studio.busy(kind) || chats.has(kind)) return send(res,409,{error:'這位 AI 正在回覆另一個對話。'})
    const controller = new AbortController()
    const current = {id:body.jobId,controller}
    chats.set(kind,current)
    const disconnect = () => { if (!res.writableEnded) controller.abort() }
    res.on('close',disconnect)
    try {
      const status = await snapshot(kind)
      if (controller.signal.aborted) throw new ChatError('已取消。',499)
      if (status.login !== 'logged_in') throw new ChatError('請先使用官方 CLI 登入訂閱帳號。',403)
      const result = await runChat(kind,body.messages,controller.signal)
      cache.delete(kind)
      if (!res.destroyed) send(res,200,result)
    } finally {
      res.off('close',disconnect)
      if (chats.get(kind)===current) chats.delete(kind)
    }
  } catch(err) {
    if (!res.destroyed) send(res,err instanceof ChatError ? err.status : 500,{error:err instanceof ChatError ? err.message : '對話服務發生錯誤。'})
  }
}
let studio;let background
function openStudio(){return createStudio({
  execute: async (kind,messages,signal,workspace) => { try { return await runChat(kind,messages,signal,workspace) } finally { cache.delete(kind); void snapshot(kind).catch(()=>{}) } },
  probe:snapshot, available:kind=>!chats.has(kind), stopChats:()=>{meetings?.stopAll();for(const job of chats.values())job.controller.abort()}
})}
const refreshAll=()=>{for(const kind of TARGETS)void snapshot(kind).catch(()=>{})}
const distRoot=fileURLToPath(new URL('../dist/',import.meta.url))
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon','.webmanifest':'application/manifest+json'}
async function staticUI(req,res) {
  let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{return send(res,400,{error:'Bad path'})}
  let file=resolve(distRoot,'.'+pathname)
  if(!file.startsWith(resolve(distRoot)+sep)&&file!==resolve(distRoot))return send(res,403,{error:'Forbidden'})
  try{if(!(await stat(file)).isFile())file=join(distRoot,'index.html')}catch{if(extname(pathname))return send(res,404,{error:'Not found'});file=join(distRoot,'index.html')}
  try{const info=await stat(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':info.size,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"});const stream=createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res)}catch{return send(res,503,{error:'Run npm run build first'})}
}
async function handleRequest(req,res,isRemote=false) {
  // A clicked localhost link is a cross-site navigation, not a cross-site API call.
  // Only permit a top-level GET document navigation through that exception.
  const localHost = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')
  if (isRemote ? !authorizeRemote(req,remote) : !localHost) return send(res,403,{error:'Local access only'})
  const ui = req.method==='GET' && !req.url.startsWith('/api/') && (isRemote||process.env.ASTRAL_SERVE_UI==='1')
  const documentNavigation = ui && req.headers['sec-fetch-mode']==='navigate' && req.headers['sec-fetch-dest']==='document'
  const externalOrigin = req.headers.origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.origin)
  if (!isRemote && (req.headers['sec-fetch-site']==='cross-site'||externalOrigin) && !documentNavigation) return send(res,403,{error:'Local access only'})
  if(ui)return staticUI(req,res)
  if(req.method==='GET'&&req.url==='/api/bridge/access')return send(res,200,{remote:isRemote,enabled:!!remote,origin:remote?.origin??null})
  if(req.url==='/api/bridge/meetings'||req.url.startsWith('/api/bridge/meetings?')){
    if(req.headers['x-astral-chat-token']!==chatToken)return send(res,403,{error:'Authorization required'})
    try{
      if(req.method==='GET'){
        const params=new URL(req.url,'http://localhost').searchParams
        const raw=params.get('before'),before=raw===null?undefined:Number(raw)
        if(before!==undefined&&(!Number.isSafeInteger(before)||before<0))return send(res,400,{error:'Invalid history cursor'})
        return send(res,200,meetings.read(params.get('room')??'general',before))
      }
      if(req.method==='POST')return send(res,200,meetings.action(await readChatBody(req)))
    }catch(e){return send(res,e instanceof ChatError?e.status:500,{error:e instanceof ChatError?e.message:'會議室儲存失敗。'})}
    return send(res,405,{error:'Method not allowed'})
  }
  if(req.url==='/api/bridge/conversations'){
    if(req.headers['x-astral-chat-token']!==chatToken)return send(res,403,{error:'Authorization required'})
    try{if(req.method==='GET')return send(res,200,conversations.snapshot());if(req.method==='POST'){const body=await readChatBody(req);if(isRemote&&body?.action==='clear')return send(res,403,{error:'請回到主機清除紀錄。'});return send(res,200,conversations.action(body))}}catch(e){return send(res,e instanceof ChatError?e.status:500,{error:e instanceof ChatError?e.message:'對話儲存失敗。'})}
    return send(res,405,{error:'Method not allowed'})
  }
  if (req.method === 'GET' && req.url === '/api/bridge/chat/session') return send(res,200,{token:chatToken})
  if (req.url === '/api/bridge/studio') {
    if (req.headers['x-astral-chat-token'] !== chatToken) return send(res,403,{error:'Local authorization required'})
    if(req.method==='GET')return send(res,200,{...studio.snapshot(),meetingSpeakers:meetings.activeSpeakers()})
    if(req.method==='POST'){
      try{const body=await readChatBody(req);if(isRemote&&!remoteActionAllowed(body,studio.snapshot()))return send(res,403,{error:'此操作必須在主機本機進行。'});return send(res,200,studio.action(body))}catch(err){return send(res,err instanceof ChatError?err.status:500,{error:err instanceof ChatError?err.message:'本機儲存或執行服務發生錯誤。'})}
    }
    return send(res,405,{error:'Method not allowed'})
  }
  const chatRoute = /^\/api\/bridge\/chat\/([a-z-]+)(\/stop)?$/.exec(req.url || '')
  if (chatRoute && TARGETS.includes(chatRoute[1])) {if(isRemote)return send(res,403,{error:'Use synchronized conversations'});return handleChat(req,res,chatRoute[1],!!chatRoute[2])}
  if (req.method !== 'GET') return send(res,405,{error:'Method not allowed'})
  if (req.url === '/api/bridge/health') return send(res,200,{service:'astral-bridge',version:3,mode:'quota-monitor-and-chat'})
  const match = /^\/api\/bridge\/status\/([a-z-]+)$/.exec(req.url || '')
  if (!match || !TARGETS.includes(match[1])) return send(res,404,{error:'Unknown route'})
  const status=await snapshot(match[1]);return send(res,200,{...status,canExecute:status.login==='logged_in'?'yes':'no'})
}
const server=http.createServer((req,res)=>void handleRequest(req,res))
server.listen(PORT,HOST,()=>{try{studio=openStudio();conversations=createConversations({root:dataRoot,providers:TARGETS,active:chats,blocked:()=>studio.blocked(),busy:p=>studio.busy(p),probe:snapshot,execute:runChat,onFinish:p=>{cache.delete(p);void snapshot(p).catch(()=>{})}});meetings=createMeetings({root:dataRoot,providers:TARGETS,active:chats,blocked:()=>studio.blocked(),busy:p=>studio.busy(p),probe:snapshot,execute:runChat,studioSnapshot:()=>studio.snapshot(),onFinish:p=>{cache.delete(p);void snapshot(p).catch(()=>{})}})}catch(e){console.error('Cannot open studio data; preserved original file:',e.message);server.close();process.exitCode=1;return}console.log('Astral quota bridge: http://' + HOST + ':' + PORT + ' (local studio)');if(remote){remoteServer=http.createServer((req,res)=>void handleRequest(req,res,true));remoteServer.on('error',e=>console.error('Remote entry disabled: '+e.code));remoteServer.listen(7821,HOST,()=>console.log('Private Tailscale entry: '+remote.origin+' -> 127.0.0.1:7821'))}refreshAll();background=setInterval(refreshAll,5*60000);background.unref()})
server.on('error',err=>{console.error('Cannot start bridge: ' + err.code);process.exitCode=1})

function shutdown(){for(const job of chats.values())job.controller.abort();clearInterval(background);void Promise.allSettled([studio?.close(),conversations?.close(),meetings?.close()]).finally(()=>{remoteServer?.close();server.close();process.exit(0)});setTimeout(()=>process.exit(0),7000).unref()}
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,shutdown)
process.parentPort?.on('message',e=>{if(e.data==='shutdown')shutdown()})
