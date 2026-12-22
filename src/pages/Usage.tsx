import { Info, Table2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStudio } from '../store/useStudio'
import type { UsagePoint } from '../types'
import { Avatar } from '../components/Portrait'
import { DemoStamp, PageHeader, Segmented, SourceBadge } from '../components/ui'
import { quotaReadable } from '../components/QuotaPanel'
import { countdown, useNow } from '../lib/utils'

/* 圖表專用色（已通過色盲與對比驗證，淺色／深色各一組），對應角色色相 */
const SERIES: Record<'light' | 'dark', Record<string, string>> = {
  light: { gpt: '#2A9D6F', gemini: '#3D6FC4', claude: '#BB7F2A', lucian: '#7C4DBD' },
  dark: { gpt: '#33A878', gemini: '#7590EB', claude: '#CC9135', lucian: '#B18FE0' },
}
const TYPE_LABEL: Record<UsagePoint['taskType'], string> = { dev: '開發', research: '研究', writing: '寫作', analysis: '分析', admin: '行政' }
const tt = { contentStyle: { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 10, fontSize: 12, color: 'rgb(var(--ink))' }, cursor: { fill: 'rgb(var(--ink) / .04)', stroke: 'rgb(var(--gold))', strokeWidth: 1 } }
const axis = { tick: { fontSize: 11, fill: 'rgb(var(--muted))' }, axisLine: false, tickLine: false }

function ChartCard({ title, eyebrow, children, note, className }: { title: string; eyebrow: string; children: ReactNode; note?: string; className?: string }) {
  return (
    <section className={`card p-5 ${className ?? ''}`}>
      <div className="eyebrow leading-none">{eyebrow}</div>
      <h3 className="font-serif text-[15px] mt-1 mb-3">{title}</h3>
      {children}
      {note && <p className="text-[11px] text-muted mt-2">{note}</p>}
    </section>
  )
}

export default function Usage() {
  const { usage, members, projects, ui } = useStudio()
  const now = useNow(1000)
  const [days, setDays] = useState<'7' | '14' | '30'>('14')
  const [who, setWho] = useState('all')
  const [proj, setProj] = useState('all')
  const [ttype, setTtype] = useState('all')
  const [table, setTable] = useState(false)
  const C = SERIES[ui.theme]
  const ais = members.filter((m) => C[m.id] && (who === 'all' || who === m.id))
  const cut = new Date(Date.now() - Number(days) * 864e5).toISOString().slice(0, 10)
  const data = useMemo(() => usage.filter((u) => u.date > cut && (who === 'all' || u.memberId === who) && (proj === 'all' || u.projectId === proj) && (ttype === 'all' || u.taskType === ttype)), [usage, cut, who, proj, ttype])
  const dates = Array.from(new Set(data.map((d) => d.date))).sort()
  const byDate = (f: (u: UsagePoint) => number) => dates.map((d) => { const row: Record<string, string | number> = { date: d.slice(5) }; ais.forEach((m) => { row[m.id] = data.filter((u) => u.date === d && u.memberId === m.id).reduce((a, u) => a + f(u), 0) }); return row })
  const perAI = (f: (us: UsagePoint[]) => number) => ais.map((m) => ({ id: m.id, name: m.name, v: f(data.filter((u) => u.memberId === m.id)) }))
  const sum = (us: UsagePoint[], k: keyof UsagePoint) => us.reduce((a, u) => a + (u[k] as number), 0)

  const done = byDate((u) => u.tasksDone)
  const proc = dates.map((d) => { const row: Record<string, string | number> = { date: d.slice(5) }; ais.forEach((m) => { const us = data.filter((u) => u.date === d && u.memberId === m.id); row[m.id] = us.length ? Math.round(sum(us, 'avgMinutes') / us.length) : 0 }); return row })
  const success = perAI((us) => sum(us, 'tasksDone')).map((r, i) => ({ ...r, fail: perAI((us) => sum(us, 'tasksFailed'))[i].v }))
  const retries = perAI((us) => sum(us, 'retries')).map((r, i) => ({ name: r.name, 重試: r.v, 交接: perAI((us) => sum(us, 'handoffs'))[i].v }))
  const projRows = projects.filter((p) => proj === 'all' || p.id === proj).map((p) => { const us = data.filter((u) => u.projectId === p.id); return { name: p.name, 任務數: sum(us, 'tasksDone'), 處理時間: Math.round(us.reduce((a, u) => a + u.avgMinutes * Math.max(1, u.tasksDone), 0) / 60) } }).filter((r) => r.任務數 > 0)
  const load = ais.map((m) => { const row: Record<string, string | number> = { name: m.name }; (Object.keys(TYPE_LABEL) as UsagePoint['taskType'][]).forEach((t) => { row[TYPE_LABEL[t]] = sum(data.filter((u) => u.memberId === m.id && u.taskType === t), 'tasksDone') }); return row })
  const typeColors = ['#8B84A6', '#5E8FBF', '#BCA17C', '#4E9C80', '#B46A84']

  return (
    <div>
      <PageHeader eyebrow="The Ledger" title="使用量分析" desc="各 AI 的使用量與任務表現。不同平台的額度計算方式不同，額度百分比只在同一平台內比較，絕不跨平台相加；目前也無法換算為精確成本。"
        actions={<><DemoStamp /><button className="btn" onClick={() => setTable((v) => !v)}><Table2 size={14} />{table ? '圖表檢視' : '表格檢視'}</button></>} />
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <Segmented value={days} onChange={setDays} options={[{ id: '7', label: '近 7 日' }, { id: '14', label: '近 14 日' }, { id: '30', label: '近 30 日' }]} />
        <select className="input w-auto" value={who} onChange={(e) => setWho(e.target.value)}><option value="all">全部 AI</option>{members.filter((m) => C[m.id]).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <select className="input w-auto" value={proj} onChange={(e) => setProj(e.target.value)}><option value="all">全部專案</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select className="input w-auto" value={ttype} onChange={(e) => setTtype(e.target.value)}><option value="all">全部任務類型</option>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <span className="text-[12px] text-muted ml-auto">{data.length} 筆紀錄</span>
      </div>

      {table ? (
        <div className="card overflow-x-auto">
          <table className="w-full text-[12.5px] min-w-[780px]">
            <thead><tr className="text-left text-muted border-b border-line/70">{['日期', 'AI', '專案', '類型', '完成', '失敗', '重試', '交接', '平均處理（分）', '該平台額度使用 %'].map((h) => <th key={h} className="font-normal px-3 py-2">{h}</th>)}</tr></thead>
            <tbody>{data.slice().reverse().map((u, i) => (
              <tr key={i} className="border-b border-line/30"><td className="px-3 py-1.5 tabular-nums">{u.date}</td><td className="px-3">{members.find((m) => m.id === u.memberId)?.name}</td><td className="px-3">{projects.find((p) => p.id === u.projectId)?.name}</td><td className="px-3">{TYPE_LABEL[u.taskType]}</td>
                {[u.tasksDone, u.tasksFailed, u.retries, u.handoffs, u.avgMinutes, u.quotaUsedPct].map((v, j) => <td key={j} className="px-3 tabular-nums">{v}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 2xl:grid-cols-3 gap-5">
          <ChartCard eyebrow="Daily usage" title="各 AI 每日額度使用（各自平台）" className="lg:col-span-2 2xl:col-span-2" note="小型多圖：每張只顯示該平台自己的額度百分比，各圖之間不可直接比較或加總。">
            <div className="grid sm:grid-cols-3 gap-4">
              {ais.map((m) => (
                <div key={m.id}>
                  <div className="flex items-center gap-2 text-[12.5px] mb-1"><Avatar member={m} size={20} ring={false} />{m.name}<span className="text-muted text-[11px]">{m.quota.plan}</span></div>
                  <div className="h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={byDate((u) => u.quotaUsedPct)} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="rgb(var(--line) / .5)" />
                        <XAxis dataKey="date" {...axis} interval="preserveStartEnd" /><YAxis {...axis} unit="%" />
                        <Tooltip {...tt} formatter={(v) => [`${v}%`, `${m.name} 平台額度`]} />
                        <Area type="monotone" dataKey={m.id} stroke={C[m.id]} strokeWidth={2} fill={C[m.id]} fillOpacity={.12} activeDot={{ r: 4, stroke: 'rgb(var(--surface))', strokeWidth: 2 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </div>
          </ChartCard>

          <ChartCard eyebrow="Recovery" title="額度恢復時間">
            <div className="space-y-3">
              {members.map((m) => (
                <div key={m.id} className="flex items-start gap-2.5">
                  <Avatar member={m} size={26} />
                  <div className="flex-1 text-[12.5px]">
                    <div className="flex justify-between"><span>{m.name}</span>{!quotaReadable(m) && <SourceBadge source={m.quota.source} />}</div>
                    {quotaReadable(m) && m.quota.windows.map((w) => <div key={w.id} className="flex justify-between text-[11.5px] text-muted"><span>{w.label}・{w.modelGroup}</span><span className="tabular-nums text-ink/80">{countdown(w.resetAt, now)}</span></div>)}
                  </div>
                </div>
              ))}
            </div>
          </ChartCard>

          <ChartCard eyebrow="Throughput" title="任務完成數（每日）" note="任務數可以加總；堆疊順序固定。">
            <div className="h-56"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={done} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line) / .5)" /><XAxis dataKey="date" {...axis} /><YAxis {...axis} allowDecimals={false} />
                <Tooltip {...tt} /><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                {ais.map((m, i) => <Bar key={m.id} dataKey={m.id} name={m.name} stackId="a" fill={C[m.id]} stroke="rgb(var(--surface))" strokeWidth={1} radius={i === ais.length - 1 ? [4, 4, 0, 0] : 0} />)}
              </BarChart>
            </ResponsiveContainer></div>
          </ChartCard>

          <ChartCard eyebrow="Duration" title="平均任務處理時間（分鐘）">
            <div className="h-56"><ResponsiveContainer width="100%" height="100%">
              <LineChart data={proc} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line) / .5)" /><XAxis dataKey="date" {...axis} /><YAxis {...axis} />
                <Tooltip {...tt} /><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                {ais.map((m) => <Line key={m.id} type="monotone" dataKey={m.id} name={m.name} stroke={C[m.id]} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: 'rgb(var(--surface))', strokeWidth: 2 }} />)}
              </LineChart>
            </ResponsiveContainer></div>
          </ChartCard>

          <ChartCard eyebrow="Outcome" title="成功與失敗比例">
            <div className="space-y-3 pt-1">
              {success.map((r) => { const total = r.v + r.fail || 1; const ok = Math.round((r.v / total) * 100); return (
                <div key={r.id}>
                  <div className="flex justify-between text-[12.5px] mb-1"><span>{r.name}</span><span className="tabular-nums text-muted">成功 {r.v}・失敗 {r.fail}・{ok}%</span></div>
                  <div className="flex h-2.5 gap-[2px] rounded-full overflow-hidden" title={`成功 ${r.v}／失敗 ${r.fail}`}>
                    <div style={{ width: `${ok}%`, background: C[r.id] }} /><div style={{ width: `${100 - ok}%`, backgroundImage: 'repeating-linear-gradient(135deg, rgb(var(--danger)) 0 3px, transparent 3px 6px)' }} />
                  </div>
                </div>
              ) })}
              <div className="flex gap-4 text-[11px] text-muted pt-1"><span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm bg-muted" />成功（角色色）</span><span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm" style={{ backgroundImage: 'repeating-linear-gradient(135deg, rgb(var(--danger)) 0 2px, transparent 2px 4px)' }} />失敗（斜線）</span></div>
            </div>
          </ChartCard>

          <ChartCard eyebrow="Retries & handoffs" title="任務重試與 AI 間交接次數">
            <div className="h-56"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={retries} margin={{ top: 4, right: 4, left: -22, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line) / .5)" /><XAxis dataKey="name" {...axis} /><YAxis {...axis} allowDecimals={false} />
                <Tooltip {...tt} /><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="重試" fill="#8B84A6" radius={[4, 4, 0, 0]} /><Bar dataKey="交接" fill="#BCA17C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer></div>
          </ChartCard>

          <ChartCard eyebrow="By project" title="各專案資源消耗" note="以任務數與處理時間（小時）表示，不換算成本。">
            <div className="h-56"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={projRows} layout="vertical" margin={{ top: 4, right: 12, left: 10, bottom: 0 }} barGap={2}>
                <CartesianGrid horizontal={false} stroke="rgb(var(--line) / .5)" /><XAxis type="number" {...axis} /><YAxis type="category" dataKey="name" {...axis} width={96} />
                <Tooltip {...tt} /><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="任務數" fill="#5E8FBF" radius={[0, 4, 4, 0]} /><Bar dataKey="處理時間" name="處理時間（小時）" fill="#BCA17C" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer></div>
          </ChartCard>

          <ChartCard eyebrow="Workload" title="工作負載分布（依任務類型）">
            <div className="h-56"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={load} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line) / .5)" /><XAxis dataKey="name" {...axis} /><YAxis {...axis} allowDecimals={false} />
                <Tooltip {...tt} /><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                {Object.values(TYPE_LABEL).map((t, i) => <Bar key={t} dataKey={t} stackId="t" fill={typeColors[i]} stroke="rgb(var(--surface))" strokeWidth={1} />)}
              </BarChart>
            </ResponsiveContainer></div>
          </ChartCard>
        </div>
      )}
      <div className="flex items-start gap-2 text-[12px] text-muted mt-5"><Info size={13} className="mt-0.5 shrink-0" />所有數據為示範資料。ChatGPT 與 Codex 共用額度池，報表中只計算一次。</div>
    </div>
  )
}
