import { motion } from 'framer-motion'
import { Archive, ArchiveRestore, Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import type { Project } from '../types'
import { Avatar } from '../components/Portrait'
import { ProjectCover } from '../components/ProjectCover'
import { Bar, Confirm, EmptyState, Field, Modal, PageHeader, Segmented } from '../components/ui'
import { projectProgress } from '../lib/progress'
import { cn, fmtDate } from '../lib/utils'

const HUES = ['#B8B2C8', '#9CC3E4', '#D4A35E', '#8FCDB7', '#E392AC', '#C6C5CE']
const MOTIFS: Project['cover']['motif'][] = ['orbit', 'compass', 'constellation', 'moon', 'prism']

export function ProjectForm({ open, onClose, project }: { open: boolean; onClose: () => void; project?: Project | null }) {
  const { members, addProject, updateProject, notify } = useStudio()
  const blank = { name: '', goal: '', deadline: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10), team: [] as string[], hue: HUES[0], motif: 'orbit' as Project['cover']['motif'], codeFolder: '' }
  const [f, setF] = useState(blank)
  useEffect(() => {
    if (open) setF(project ? { name: project.name, goal: project.goal, deadline: project.deadline.slice(0, 10), team: project.team, hue: project.cover.hue, motif: project.cover.motif, codeFolder: project.codeFolder } : blank)
  }, [open, project?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!f.name.trim()) return
    const data = { name: f.name.trim(), goal: f.goal, deadline: new Date(f.deadline + 'T18:00:00').toISOString(), team: f.team, cover: { hue: f.hue, motif: f.motif }, codeFolder: f.codeFolder }
    if (project) updateProject(project.id, data); else addProject(data)
    notify({ title: project ? '專案已更新' : '專案已建立', body: data.name, level: 'success' }); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} eyebrow="Project" title={project ? '編輯專案' : '建立專案'} width={620}
      footer={<><button className="btn" onClick={onClose}>取消</button><button className="btn btn-primary" onClick={save} disabled={!f.name.trim()}>{project ? '儲存' : '建立'}</button></>}>
      <div className="space-y-3">
        <div className="rounded-xl overflow-hidden border border-line/60 h-28"><ProjectCover p={{ id: 'preview', cover: { hue: f.hue, motif: f.motif } } as Project} className="w-full h-full" /></div>
        <div className="flex flex-wrap gap-4">
          <div className="flex gap-1.5">{HUES.map((h) => <button key={h} onClick={() => setF({ ...f, hue: h })} className={cn('w-6 h-6 rounded-full border-2', f.hue === h ? 'border-ink' : 'border-transparent')} style={{ background: h }} aria-label="封面色" />)}</div>
          <Segmented size="sm" value={f.motif} onChange={(v) => setF({ ...f, motif: v })} options={MOTIFS.map((m) => ({ id: m, label: { orbit: '星軌', compass: '羅盤', constellation: '星座', moon: '月相', prism: '稜鏡' }[m] }))} />
        </div>
        <Field label="專案名稱"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="專案目標"><textarea className="input min-h-[70px]" value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="截止日期"><input type="date" className="input" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></Field>
          <Field label="程式碼資料夾"><input className="input font-mono text-[12px]" value={f.codeFolder} onChange={(e) => setF({ ...f, codeFolder: e.target.value })} placeholder="~/Studio/project" /></Field>
        </div>
        <Field label="指定 AI 團隊">
          <div className="flex flex-wrap gap-2">{members.map((m) => (
            <button key={m.id} onClick={() => setF({ ...f, team: f.team.includes(m.id) ? f.team.filter((x) => x !== m.id) : [...f.team, m.id] })}
              className={cn('flex items-center gap-2 rounded-full border pl-1 pr-3 h-8 text-[12.5px]', f.team.includes(m.id) ? 'border-ink bg-ink text-bg' : 'border-line')}><Avatar member={m} size={24} ring={false} />{m.name}</button>
          ))}</div>
        </Field>
      </div>
    </Modal>
  )
}

export default function Projects() {
  const { projects, tasks, members, updateProject, deleteProject, duplicateProject, notify } = useStudio()
  const [q, setQ] = useState('')
  const [scope, setScope] = useState<'active' | 'archived' | 'all'>('active')
  const [edit, setEdit] = useState<Project | null | undefined>(undefined)
  const [del, setDel] = useState<Project | null>(null)
  const list = useMemo(() => projects.filter((p) => (scope === 'all' || (scope === 'archived') === p.archived) && (!q || `${p.name} ${p.goal}`.toLowerCase().includes(q.toLowerCase()))), [projects, scope, q])

  return (
    <div>
      <PageHeader eyebrow="Projects" title="專案管理" desc="每個專案都是獨立的工作空間：看板、甘特圖、文件、知識庫、決策與 Git 紀錄集中於此。"
        actions={<button className="btn btn-primary" onClick={() => setEdit(null)}><Plus size={14} />建立專案</button>} />
      <div className="flex flex-wrap gap-2 mb-5">
        <div className="relative w-[280px]"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-8" placeholder="搜尋專案…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Segmented value={scope} onChange={setScope} options={[{ id: 'active', label: '進行中' }, { id: 'archived', label: '已封存' }, { id: 'all', label: '全部' }]} />
      </div>
      {list.length === 0 ? <div className="card"><EmptyState title={q ? '找不到符合的專案' : '這裡還沒有專案'} desc="建立第一個專案，讓 AI 團隊開始協作。" action={<button className="btn btn-primary" onClick={() => setEdit(null)}><Plus size={14} />建立專案</button>} /></div> : (
        <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(320px,1fr))]">
          {list.map((p, i) => {
            const pr = projectProgress(p, tasks)
            const overdue = !p.archived && new Date(p.deadline).getTime() < Date.now()
            return (
              <motion.article key={p.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .05 }} className={cn('card overflow-hidden group', p.archived && 'opacity-75')}>
                <Link to={`/projects/${p.id}`} className="block relative h-32 overflow-hidden">
                  <ProjectCover p={p} className="w-full h-full transition-transform duration-700 group-hover:scale-105" />
                  {p.archived && <span className="absolute top-3 left-3 chip bg-surface/90">已封存</span>}
                  {overdue && <span className="absolute top-3 left-3 chip bg-surface/90 text-danger border-danger/50">已逾期</span>}
                </Link>
                <div className="p-5">
                  <Link to={`/projects/${p.id}`} className="font-serif text-[18px] hover:text-gold transition">{p.name}</Link>
                  <p className="text-[12.5px] text-muted mt-1 line-clamp-2 min-h-[36px]">{p.goal}</p>
                  <div className="mt-3">
                    <div className="flex justify-between text-[11.5px] mb-1"><span className="text-muted">依步驟計算進度</span><span className="tabular-nums">{pr.done}/{pr.total}</span></div>
                    <Bar value={pr.pct} color={p.cover.hue} height={4} />
                    <div className="flex justify-between text-[11px] text-muted mt-1.5"><span>{pr.doneTasks}/{pr.tasks} 任務完成・{pr.accepted}/{pr.deliverables} 交付已驗收</span><span>截止 {fmtDate(p.deadline)}</span></div>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex -space-x-1.5">{p.team.map((id) => { const m = members.find((x) => x.id === id); return m ? <Avatar key={id} member={m} size={24} /> : null })}</div>
                    <div className="flex gap-1 opacity-70 group-hover:opacity-100 transition">
                      <button className="btn btn-ghost btn-icon h-7" title="編輯" onClick={() => setEdit(p)}><Pencil size={13} /></button>
                      <button className="btn btn-ghost btn-icon h-7" title="複製" onClick={() => { duplicateProject(p.id); notify({ title: '已複製專案', body: p.name, level: 'success' }) }}><Copy size={13} /></button>
                      <button className="btn btn-ghost btn-icon h-7" title={p.archived ? '取消封存' : '封存'} onClick={() => updateProject(p.id, { archived: !p.archived })}>{p.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}</button>
                      <button className="btn btn-ghost btn-icon h-7 text-danger" title="刪除" onClick={() => setDel(p)}><Trash2 size={13} /></button>
                    </div>
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      )}
      <ProjectForm open={edit !== undefined} onClose={() => setEdit(undefined)} project={edit} />
      <Confirm open={!!del} onClose={() => setDel(null)} title={`刪除「${del?.name}」？`} body="專案將被刪除，所屬任務會保留但不再屬於任何專案。此操作無法復原，建議先考慮封存。" danger confirmText="刪除" onConfirm={() => del && deleteProject(del.id)} />
    </div>
  )
}
