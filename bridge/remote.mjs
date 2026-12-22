// Optional owner-only Tailscale Serve entry point. Never bind to a LAN/public interface.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
export function remoteConfig(root) {
  const file = join(root,'remote-access.json')
  if (!existsSync(file)) return null
  const value = JSON.parse(readFileSync(file,'utf8'))
  if (value.enabled !== true) return null
  const u = new URL(value.origin)
  if (u.protocol !== 'https:' || !/^[a-z0-9][a-z0-9.-]*\.ts\.net$/i.test(u.hostname) || u.origin !== value.origin || u.port || u.username || u.password) throw Error('Remote origin must be the exact HTTPS MagicDNS origin')
  if(typeof value.owner !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(value.owner) || value.owner.length>254) throw Error('Remote owner must be the exact Tailscale login email')
  return {origin:u.origin,host:u.host,owner:value.owner.toLowerCase()}
}
export function authorizeRemote(req,config) {
  if(!config || req.socket.remoteAddress!=='127.0.0.1') return false
  // Tailscale Serve strips incoming spoofed identity headers and supplies its own.
  // This port is loopback-only and must NEVER be forwarded by any other proxy.
  const identity=req.headers['tailscale-user-login']
  const host=req.headers.host
  if(typeof identity!=='string'||identity.toLowerCase()!==config.owner) return false
  if(host!==config.host && host!=='127.0.0.1:7821' && host!=='localhost:7821') return false
  if(req.headers.origin && req.headers.origin!==config.origin) return false
  const nav=req.method==='GET'&&!req.url.startsWith('/api/')&&req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document'
  if(req.headers['sec-fetch-site']==='cross-site'&&!nav)return false
  // A browser write must have the exact HTTPS origin; cannot be made by a cross-site form.
  if(req.method==='POST'&&req.headers.origin!==config.origin)return false
  return true
}
export function remoteActionAllowed(body,state) {
  if(!body||typeof body.action!=='string')return false
  // Remote text tasks are permitted, but code-writing or deleting data requires
  // returning to the local console. Never elevate the existing CLI permissions.
  const allowed=['project.save','memory.save','run.create','run.approve','run.cancel','run.retry','workflow.save','workflow.run','schedule.save','schedule.toggle','control.pause','control.stop','control.release','settings.save','notifications.read']
  if(!allowed.includes(body.action))return false
  if(body.action==='run.create'&&body.code)return false
  if(['run.approve','run.retry'].includes(body.action)&&state.runs.some(r=>r.id===body.id&&r.code))return false
  if(body.action==='control.pause'&&body.paused===false&&state.runs.some(r=>r.code&&['queued','waiting','approval','running'].includes(r.status)))return false
  return true
}
