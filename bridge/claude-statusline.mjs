// Optional Claude Code statusLine command: captures ONLY quota fields, without credentials,
// transcripts, prompts, file paths, email or model responses. Does not replace settings itself.
import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { claudeWindows } from './quotas.mjs'
const cacheDir = join(homedir(), '.astral-studio')
try {
  const data = JSON.parse(readFileSync(0, 'utf8'))
  const windows = claudeWindows(data.rate_limits)
  // A payload without rate_limits is not a new measurement; keep last valid capture.
  if (windows.length) {
    mkdirSync(cacheDir, { recursive: true, mode: 0o700 })
    let prior=null;try{prior=JSON.parse(readFileSync(join(cacheDir,'claude-quota.json'),'utf8'))}catch{}
    const at=JSON.stringify(prior?.windows)===JSON.stringify(windows)?prior.at:new Date().toISOString()
    const temp = join(cacheDir, 'claude-quota-' + process.pid + '.tmp')
    writeFileSync(temp, JSON.stringify({ at, windows }), { mode: 0o600 })
    renameSync(temp, join(cacheDir, 'claude-quota.json'))
  }
  console.log(windows.length ? windows.map(w => w.label + ' ' + w.remainingPct + '% 剩餘').join(' · ') : 'Astral · 額度未取得')
} catch { console.log('Astral · 額度未取得') }
