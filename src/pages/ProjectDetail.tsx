import { ArrowLeft, CheckCircle2, CircleDashed, FileText, Folder, GitBranch, GitCommit, Pencil, Plus, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import { useTransient } from '../store/useTransient'
import type { Project, Task } from '../types'
import { Avatar } from '../components/Portrait'
import { ProjectCover } from '../components/ProjectCover'
import { Bar, EmptyState, Field, Modal, Tabs } from '../components/ui'
import { Kanban } from './Tasks'
import { ProjectForm } from './Projects'
import { projectProgress, taskProgress } from '../lib/progress'
import { MEETING_MODE_LABEL, MEMORY_TYPE_LABEL, STATUS_LABEL } from '../lib/labels'
import { cn, fmtDate, fmtDateTime, relTime } from '../lib/utils'
import { uid } from '../data/mock'

type Tab = 'board' | 'gantt' | 'docs' | 'code' | 'kb' | 'meetings' | 'decisions' | 'tests' | 'deliver' | 'git'

function Gantt({ p, tasks }: { p: Project; tasks: Task[] }) {
  const start = Math.min(new Date(p.startAt).getTime(), ...tasks.map((t) => new Date(t.createdAt).getTime()))
  const end = Math.max(new Date(p.deadline).getTime(), Date.now() + 864e5)
  const span = end - start
  const days = Math.ceil(span / 864e5)
  const pos = (ms: number) => `${((ms - start) / span) * 100}%`
  const color: Record<string, string> = { done: 'rgb(var(--ok))', failed: 'rgb(var(--danger))', running: 'rgb(var(--gold))', human_review: '#E392AC' }
  if (!tasks.length) return <EmptyState title="尚無任務" desc="建立任務後即可在甘特圖檢視時程。" />
  return (
    <div className="card p-5 overflow-x-auto">
      <div className="min-w-[760px]">
        <div className="relative h-6 ml-[200px] border-b border-line/60 text-[10.5px] text-muted">
          {Array.from({ length: days + 1 }).filter((_, i) => i % Math.max(1, Math.ceil(days / 12)) === 0).map((_, i, arr) => {
            const d = start + i * Math.max(1, Math.ceil(days / 12)) * 864e5
            return d <= end && <span key={i} className="absolute -translate-x-1/2" style={{ left: pos(d) }}>{fmtDate(new Date(d).toISOString())}{arr.length < 0 && ''}</span>
          })}
        </div>
        <div className="relative">
          <div className="absolute top-0 bottom-0 ml-[200px] right-0 pointer-events-none">
            <div className="absolute top-0 bottom-0 w-px bg-gold" style={{ left: pos(Date.now()) }}><span className="absolute -top-0.5 -translate-x-1/2 chip h-4 text-[9.5px] bg-surface border-gold text-gold">今天</span></div>
            <div className="absolute top-0 bottom-0 w-px border-l border-dashed border-danger/60" style={{ left: pos(new Date(p.deadline).getTime()) }} />
          </div>
          {tasks.map((t) => {
            const s = new Date(t.createdAt).getTime()
            const e = t.dueAt ? new Date(t.dueAt).getTime() : s + Math.max(1, t.steps.length) * 864e5
            const pr = taskProgress(t)
            return (
              <div key={t.id} className="flex items-center h-10 border-b border-line/30">
                <div className="w-[200px] shrink-0 pr-3 text-[12.5px] truncate" title={t.title}>{t.title}</div>
                <div className="relative flex-1 h-full">
                  <div className="absolute top-2.5 h-5 rounded-md border overflow-hidden" title={`${STATUS_LABEL[t.status]}・${pr.basis}`}
                    style={{ left: pos(s), width: `max(${((e - s) / span) * 100}%, 8px)`, borderColor: color[t.status] ?? 'rgb(var(--lav))', background: 'rgb(var(--raised))' }}>
                    <div className="h-full" style={{ width: `${pr.pct}%`, background: color[t.status] ?? 'rgb(var(--lav))', opacity: .55 }} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex gap-4 mt-3 text-[11px] text-muted ml-[200px]"><span>填色比例＝已完成步驟</span><span className="flex items-center gap-1"><span className="w-3 border-t border-dashed border-danger" />截止日</span></div>
      </div>
    </div>
  )
}

export default function ProjectDetail() {
  const { id } = useParams()
  const { projects, tasks, members, memories, meetings, files, updateProject, notify } = useStudio()
  const { openTaskEditor } = useTransient()
  const p = projects.find((x) => x.id === id)
  const [tab, setTab] = useState<Tab>('board')
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState<null | 'doc' | 'decision' | 'deliver'>(null)
  const [form, setForm] = useState({ title: '', detail: '' })
  if (!p) return <div className="card"><EmptyState title="找不到此專案" action={<Link to="/projects" className="btn">返回專案</Link>} /></div>

  const ts = tasks.filter((t) => t.projectId === p.id)
  const pr = projectProgress(p, tasks)
  const kb = memories.filter((m) => m.projectId === p.id)
  const mts = meetings.filter((m) => m.projectId === p.id || p.meetingIds.includes(m.id))
  const name = (a: string) => a === 'owner' ? '所有者' : members.find((m) => m.id === a)?.name ?? a
  const roots = files.filter((f) => f.projectId === p.id && f.parentId === null)

  const submit = () => {
    if (!form.title.trim()) return
    const at = new Date().toISOString()
    if (adding === 'doc') updateProject(p.id, { docs: [{ id: uid('d'), title: form.title, updatedAt: at, author: 'owner' }, ...p.docs] })
    if (adding === 'decision') updateProject(p.id, { decisions: [{ id: uid('dc'), title: form.title, detail: form.detail, at, by: 'owner' }, ...p.decisions] })
    if (adding === 'deliver') updateProject(p.id, { deliverables: [{ id: uid('dl'), name: form.title, status: 'draft', at }, ...p.deliverables] })
    notify({ title: '已新增', body: form.title, level: 'success' }); setAdding(null); setForm({ title: '', detail: '' })
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 text-[13px]"><Link to="/projects" className="btn btn-ghost h-7"><ArrowLeft size={14} />專案管理</Link><span className="text-muted">/</span><span>{p.name}</span></div>
      <section className="card card-ornament overflow-hidden mb-5">
        <div className="relative h-40"><ProjectCover p={p} className="absolute inset-0 w-full h-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent" />
          <div className="absolute left-6 bottom-4 right-6 flex flex-wrap items-end justify-between gap-4">
            <div><div className="eyebrow">Project workspace</div><h1 className="font-serif text-[30px] leading-tight">{p.name}</h1><p className="text-[13px] text-muted max-w-2xl">{p.goal}</p></div>
            <div className="flex gap-2"><button className="btn" onClick={() => setEditing(true)}><Pencil size={13} />編輯專案</button><button className="btn btn-primary" onClick={() => openTaskEditor(null, { projectId: p.id })}><Plus size={13} />新增任務</button></div>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 px-6 py-4 border-t border-line/60 text-[12.5px]">
          <div className="md:col-span-2"><div className="label mb-1">進度（依已完成步驟）</div><Bar value={pr.pct} color={p.cover.hue} /><div className="text-muted text-[11.5px] mt-1">{pr.done}/{pr.total} 步驟・{pr.doneTasks}/{pr.tasks} 任務</div></div>
          <div><div className="label mb-1">截止日期</div>{fmtDateTime(p.deadline)}<div className="text-[11.5px] text-muted">{relTime(p.deadline)}</div></div>
          <div><div className="label mb-1">交付驗收</div>{pr.accepted}/{pr.deliverables}</div>
          <div><div className="label mb-1">團隊</div><div className="flex -space-x-1.5">{p.team.map((m) => { const mm = members.find((x) => x.id === m); return mm ? <Avatar key={m} member={mm} size={24} /> : null })}</div></div>
        </div>
      </section>

      <Tabs value={tab} onChange={setTab} className="mb-4" tabs={[
        { id: 'board', label: '任務看板' }, { id: 'gantt', label: '甘特圖' }, { id: 'docs', label: '專案文件' }, { id: 'code', label: '程式碼資料夾' }, { id: 'kb', label: '共用知識庫' },
        { id: 'meetings', label: '會議紀錄' }, { id: 'decisions', label: '決策紀錄' }, { id: 'tests', label: '測試結果' }, { id: 'deliver', label: '交付成果' }, { id: 'git', label: 'Git 版本控制' },
      ]} />

      {tab === 'board' && <Kanban tasks={ts} />}
      {tab === 'gantt' && <Gantt p={p} tasks={ts} />}
      {tab === 'docs' && (
        <div className="card p-5">
          <div className="flex justify-between mb-3"><div className="label">專案文件</div><button className="btn h-7" onClick={() => setAdding('doc')}><Plus size={12} />新增文件</button></div>
          {p.docs.length === 0 ? <EmptyState compact title="尚無文件" /> : p.docs.map((d) => <div key={d.id} className="flex items-center gap-3 py-2.5 border-b border-line/40 last:border-0 text-[13px]"><FileText size={15} className="text-gold" />{d.title}<span className="ml-auto text-[11.5px] text-muted">{name(d.author)}・{relTime(d.updatedAt)}</span></div>)}
        </div>
      )}
      {tab === 'code' && (
        <div className="card p-5">
          <div className="label mb-1">本機程式碼資料夾</div>
          <div className="font-mono text-[13px] mb-4">{p.codeFolder || '未設定'}</div>
          {roots.length === 0 ? <EmptyState compact title="尚未連結檔案" desc="未來由本機後端讀取實際資料夾內容。" /> : roots.map((r) => (
            <Link key={r.id} to={`/files?id=${r.id}`} className="flex items-center gap-2 py-2 text-[13px] hover:text-gold"><Folder size={15} className="text-gold" />{r.name}<span className="text-muted text-[11px] ml-auto">在檔案管理開啟</span></Link>
          ))}
          <p className="text-[11.5px] text-muted mt-3">目前顯示的是示範檔案樹；串接本機後端後將讀取實際資料夾。</p>
        </div>
      )}
      {tab === 'kb' && (
        <div className="grid md:grid-cols-2 gap-4">
          {kb.length === 0 && <div className="card md:col-span-2"><EmptyState compact title="此專案尚無共用記憶" action={<Link to="/memory" className="btn">前往共用記憶</Link>} /></div>}
          {kb.map((m) => <Link key={m.id} to={`/memory?id=${m.id}`} className="card p-4 hover:border-gold transition"><div className="flex justify-between"><span className="chip">{MEMORY_TYPE_LABEL[m.type]}</span>{m.isPrivate && <span className="chip text-berry border-berry/50">私人</span>}</div><div className="font-serif text-[15px] mt-2">{m.title}</div><p className="text-[12.5px] text-muted mt-1 line-clamp-2">{m.isPrivate ? '（私人內容）' : m.content}</p></Link>)}
        </div>
      )}
      {tab === 'meetings' && (
        <div className="card p-5">{mts.length === 0 ? <EmptyState compact title="尚無會議紀錄" action={<Link to="/meeting" className="btn">前往 AI 會議室</Link>} /> : mts.map((m) => (
          <Link key={m.id} to={`/meeting?id=${m.id}`} className="flex items-center justify-between py-2.5 border-b border-line/40 last:border-0 text-[13px] hover:text-gold"><span>{m.title}</span><span className="text-[11.5px] text-muted">{MEETING_MODE_LABEL[m.mode]}・{m.messages.length} 則・{relTime(m.createdAt)}</span></Link>
        ))}</div>
      )}
      {tab === 'decisions' && (
        <div className="card p-5">
          <div className="flex justify-between mb-3"><div className="label">決策紀錄</div><button className="btn h-7" onClick={() => setAdding('decision')}><Plus size={12} />記錄決策</button></div>
          {p.decisions.length === 0 ? <EmptyState compact title="尚無決策紀錄" /> : (
            <ol className="relative border-l border-line ml-2 space-y-4">{p.decisions.map((d) => (
              <li key={d.id} className="pl-5 relative"><span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rotate-45 bg-gold" /><div className="text-[13.5px]">{d.title}</div><div className="text-[12.5px] text-muted mt-0.5">{d.detail}</div><div className="text-[11px] text-muted mt-1">{name(d.by)}・{fmtDateTime(d.at)}</div></li>
            ))}</ol>
          )}
        </div>
      )}
      {tab === 'tests' && (
        <div className="card p-5">
          <div className="flex gap-4 mb-3 text-[12.5px]"><span className="text-ok">通過 {p.tests.filter((t) => t.status === 'pass').length}</span><span className="text-danger">失敗 {p.tests.filter((t) => t.status === 'fail').length}</span><span className="text-muted">略過 {p.tests.filter((t) => t.status === 'skip').length}</span></div>
          {p.tests.length === 0 ? <EmptyState compact title="尚無測試結果" /> : p.tests.map((t) => (
            <div key={t.id} className="flex items-center gap-3 py-2 border-b border-line/40 last:border-0 font-mono text-[12.5px]">
              {t.status === 'pass' ? <CheckCircle2 size={14} className="text-ok" /> : t.status === 'fail' ? <XCircle size={14} className="text-danger" /> : <CircleDashed size={14} className="text-muted" />}{t.name}<span className="ml-auto text-muted text-[11px]">{t.durationMs}ms・{relTime(t.at)}</span>
            </div>
          ))}
        </div>
      )}
      {tab === 'deliver' && (
        <div className="card p-5">
          <div className="flex justify-between mb-3"><div className="label">交付成果</div><button className="btn h-7" onClick={() => setAdding('deliver')}><Plus size={12} />新增交付</button></div>
          {p.deliverables.length === 0 ? <EmptyState compact title="尚無交付成果" /> : p.deliverables.map((d) => (
            <div key={d.id} className="flex items-center gap-3 py-2.5 border-b border-line/40 last:border-0 text-[13px]">
              {d.name}<span className="text-[11px] text-muted">{fmtDate(d.at)}</span>
              <select className="input h-7 w-28 ml-auto text-[12px]" value={d.status} onChange={(e) => updateProject(p.id, { deliverables: p.deliverables.map((x) => (x.id === d.id ? { ...x, status: e.target.value as typeof d.status } : x)) })}>
                <option value="draft">草稿</option><option value="review">審查中</option><option value="accepted">已驗收</option>
              </select>
            </div>
          ))}
        </div>
      )}
      {tab === 'git' && (
        <div className="grid lg:grid-cols-[1fr_280px] gap-4">
          <div className="card p-5">
            <div className="label mb-3">提交紀錄</div>
            {p.commits.length === 0 ? <EmptyState compact title="尚無提交紀錄" /> : p.commits.map((c) => (
              <div key={c.hash} className="flex items-start gap-3 py-2.5 border-b border-line/40 last:border-0">
                <GitCommit size={15} className="text-gold mt-0.5" />
                <div className="flex-1 min-w-0"><div className="text-[13px] font-mono truncate">{c.message}</div><div className="text-[11px] text-muted">{name(c.author)}・{relTime(c.at)}</div></div>
                <span className="chip font-mono"><GitBranch size={10} />{c.branch}</span><span className="font-mono text-[11.5px] text-muted">{c.hash}</span>
              </div>
            ))}
          </div>
          <div className="card p-5 text-[12.5px] space-y-2">
            <div className="label">儲存庫狀態</div>
            <div className="flex justify-between"><span className="text-muted">目前分支</span><span className="font-mono">main</span></div>
            <div className="flex justify-between"><span className="text-muted">分支數</span><span>{new Set(p.commits.map((c) => c.branch)).size || 0}</span></div>
            <div className="hairline my-2" />
            <button className="btn w-full" disabled title="需要本機後端">拉取（Pull）</button>
            <button className="btn w-full" disabled title="需要本機後端">建立分支</button>
            <p className="text-[11px] text-muted">Git 操作需透過本機後端執行，前端模式僅顯示示範紀錄。</p>
          </div>
        </div>
      )}

      <ProjectForm open={editing} onClose={() => setEditing(false)} project={p} />
      <Modal open={!!adding} onClose={() => setAdding(null)} title={adding === 'doc' ? '新增文件' : adding === 'decision' ? '記錄決策' : '新增交付成果'} width={480}
        footer={<><button className="btn" onClick={() => setAdding(null)}>取消</button><button className="btn btn-primary" onClick={submit}>新增</button></>}>
        <div className="space-y-3">
          <Field label="標題"><input className="input" autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          {adding === 'decision' && <Field label="說明"><textarea className={cn('input min-h-[90px]')} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} /></Field>}
        </div>
      </Modal>
    </div>
  )
}
