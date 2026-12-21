import test from 'node:test'
import assert from 'node:assert/strict'
import { codexWindows, claudeWindows, agyWindows, resetISO } from './quotas.mjs'
test('Codex keeps each actual window and avoids duplicate compatibility bucket', () => {
  const a = { limitId: 'codex', primary: {usedPercent:25,windowDurationMins:300,resetsAt:1900000000}, secondary:{usedPercent:72,windowDurationMins:10080,resetsAt:1900010000} }
  const w = codexWindows({ rateLimits: a, rateLimitsByLimitId: {codex:a} })
  assert.deepEqual(w.map(x=>x.remainingPct), [75,28])
  assert.equal(w[1].period, 'weekly')
  assert.equal(w[0].resetAt, resetISO(1900000000))
  assert.deepEqual(codexWindows({rateLimits:{primary:{usedPercent:101}}}),[])
})
test('Claude drops expired, missing, malformed and unmeasured quota windows', () => {
  const now = 1900000000000
  const windows = claudeWindows({
    five_hour:{used_percentage:20.5,resets_at:1900000100},
    seven_day:{used_percentage:10,resets_at:1899999900}
  },now)
  assert.equal(windows.length,1)
  assert.equal(windows[0].remainingPct,79.5)
  assert.deepEqual(claudeWindows({five_hour:{resets_at:1900000100}},now),[])
})
test('Antigravity accepts explicit percentages only, not ambiguous counts or context fields', () => {
  const windows = agyWindows({groups:[{modelGroup:'Pro',remainingPercentage:55,resetAt:'2030-04-05T12:00:00Z'},{modelGroup:'Flash',remaining:'24%',resetAt:1900000000},{modelGroup:'Count',remaining:80,resetAt:1900000000}],context_window:{remaining_percentage:40}})
  assert.deepEqual(windows.map(x=>x.remainingPct),[55,24])
  assert.deepEqual(agyWindows({unknown:'anything'}),[])
  assert.deepEqual(agyWindows({remainingPct:101,resetsAt:1900000000}),[])
})
