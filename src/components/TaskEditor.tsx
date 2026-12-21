import { Sparkles, Wand2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStudio } from '../store/useStudio'
import type { Priority, Task, TaskMode, TaskStatus } from '../types'
import { MODE_LABEL, PRIORITY_LABEL, STATUS_COLUMNS } from '../lib/labels'
import { parseInstruction, suggestMembers } from '../lib/dispatch'
import { cn } from '../lib/utils'
import { uid } from '../data/mock'
import { Field, Modal, Toggle } from './ui'
import { Avatar } from './Portrait'
import { lowestQuota } from './QuotaPanel'

interface Props { open: boolean; onClose: () => void; task?: Task | null; defaults?: Partial<Task> }

export function TaskEditor({ open, onClose, task, defaults }: Props) {
  const { members, projects, tasks, addTask, updateTask, notify } = useStudio()
  const [f, setF] = useState(() => init())
  const [policy, setPolicy] = useState({ preferQuota: true, preferSkill: true, respectReserve: true, onLow: 'pause' as 'pause' | 'handoff' })
  const [hint, setHint] = useState<string | null>(null)

  function init() {
    const t = task ?? defaults
    return {
      title: t?.title ?? '', instruction: t?.instruction ?? '', projectId: t?.projectId ?? null as string | null, mode: (t?.mode ?? 'auto') as TaskMode,
      assignees: t?.assignees ?? [] as string[], model: t?.model ?? '', priority: (t?.priority ?? 'normal') as Priority, status: (t?.status ?? 'todo') as TaskStatus,
      maxMinutes: t?.maxMinutes ?? 60, maxRetries: t?.maxRetries ?? 2, dependsOn: t?.dependsOn ?? [] as string[],
      acceptance: (t?.acceptance ?? []).join('\n'), steps: (t?.steps ?? []).map((s) => s.title).join('\n'),
    }
  }
  useEffect(() => { if (open) { setF(init()); setHint(null) } }, [open, task?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const toggleIn = (k: 'assignees' | 'dependsOn', id: string) => set(k, f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id])

  const analyse = () => {
    const p = parseInstruction(f.instruction)
    const need = p.mode === 'single' || p.mode === 'auto' ? 1 : Math.max(2, p.suggested.length)
    const { picks, scored } = suggestMembers(members, f.instruction, policy, need)
    const skipped = scored.filter((s) => s.belowReserve).map((s) => s.m.name)
    setF((prev) => ({ ...prev, title: prev.title || p.title, mode: p.mode, assignees: picks }))
    setHint(`解析結果：${MODE_LABEL[p.mode]}；建議成員 ${picks.map((id) => members.find((m) => m.id === id)?.name).join('、') || '（無可用成員）'}${skipped.length ? `；${skipped.join('、')} 額度低於保留比例，已略過` : ''}。`)
  }

  const save = () => {
    if (!f.title.trim()) { notify({ title: '請填寫任務名稱', body: '任務名稱為必填。', level: 'warning' }); return }
    const stepTitles = f.steps.split('\n').map((s) => s.trim()).filter(Boolean)
    const payload: Partial<Task> & { title: string } = {
      title: f.title.trim(), instruction: f.instruction, projectId: f.projectId, mode: f.mode, assignees: f.assignees, model: f.model || undefined,
      priority: f.priority, maxMinutes: Math.max(1, Math.min(600, f.maxMinutes)), maxRetries: Math.max(0, Math.min(5, f.maxRetries)), dependsOn: f.dependsOn,
      acceptance: f.acceptance.split('\n').map((s) => s.trim()).filter(Boolean),
      steps: stepTitles.map((t) => task?.steps.find((s) => s.title === t) ?? { id: uid('st'), title: t, done: false }),
      status: !f.assignees.length && f.status === 'todo' ? 'unassigned' : f.status,
    }
    if (task) updateTask(task.id, payload)
    else addTask(payload)
    notify({ title: task ? '任務已更新' : '任務已建立', body: `「${payload.title}」`, level: 'success' })
    onClose()
  }

  const models = Array.from(new Set(members.filter((m) => f.assignees.includes(m.id)).flatMap((m) => m.availableModels)))

  return (
    <Modal open={open} onClose={onClose} eyebrow={task ? 'Edit commission' : 'New commission'} title={task ? '編輯任務' : '建立任務'} width={760}
      footer={<><button className="btn" onClick={onClose}>取消</button><button className="btn btn-primary" onClick={save}>{task ? '儲存變更' : '建立任務'}</button></>}>
      <div className="space-y-4">
        <Field label="自然語言指令" hint="例如：請 Gemini 研究三套星圖函式庫，再交給 Claude 實作，最後交叉審查。">
          <div className="relative">
            <textarea className="input min-h-[84px] pr-28" value={f.instruction} onChange={(e) => set('instruction', e.target.value)} placeholder="描述要完成的工作…" />
            <button type="button" className="btn btn-gold absolute right-2 bottom-2 h-7" onClick={analyse} disabled={!f.instruction.trim()}><Wand2 size={13} />智慧解析</button>
          </div>
        </Field>
        {hint && <div className="flex gap-2 text-[12px] text-muted bg-gold/10 border border-gold/30 rounded-lg px-3 py-2"><Sparkles size={13} className="text-gold shrink-0 mt-0.5" />{hint}（前端規則解析，非 AI 判斷）</div>}

        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="任務名稱"><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="所屬專案">
            <select className="input" value={f.projectId ?? ''} onChange={(e) => set('projectId', e.target.value || null)}>
              <option value="">（無專案）</option>
              {projects.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="任務模式">
            <select className="input" value={f.mode} onChange={(e) => set('mode', e.target.value as TaskMode)}>
              {Object.entries(MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="優先級">
              <select className="input" value={f.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
                {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="狀態">
              <select className="input" value={f.status} onChange={(e) => set('status', e.target.value as TaskStatus)}>
                {STATUS_COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </Field>
          </div>
        </div>

        <Field label="指派成員">
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const on = f.assignees.includes(m.id)
              const q = lowestQuota(m)
              const disabled = !m.enabled || m.cliStatus === 'pending'
              return (
                <button type="button" key={m.id} disabled={disabled} onClick={() => toggleIn('assignees', m.id)}
                  className={cn('flex items-center gap-2 rounded-full border pl-1 pr-3 h-9 text-[12.5px] transition disabled:opacity-40', on ? 'border-ink bg-ink text-bg' : 'border-line hover:border-gold')}>
                  <Avatar member={m} size={26} ring={false} />
                  {m.name}
                  <span className={cn('text-[10.5px]', on ? 'text-bg/70' : 'text-muted')}>{m.cliStatus === 'pending' ? '待串接' : q != null ? `${q}%` : '—'}</span>
                </button>
              )
            })}
          </div>
        </Field>

        <div className="rounded-xl border border-line/70 p-3 bg-raised/40">
          <div className="label mb-2">智慧分配設定</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Toggle checked={policy.preferQuota} onChange={(v) => setPolicy({ ...policy, preferQuota: v })} label="優先額度充足成員" />
            <Toggle checked={policy.preferSkill} onChange={(v) => setPolicy({ ...policy, preferSkill: v })} label="優先特定專長" />
            <Toggle checked={policy.respectReserve} onChange={(v) => setPolicy({ ...policy, respectReserve: v })} label="遵守額度保留比例" />
            <label className="flex items-center gap-2 text-[13px]">額度不足時
              <select className="input h-7 w-24" value={policy.onLow} onChange={(e) => setPolicy({ ...policy, onLow: e.target.value as 'pause' | 'handoff' })}><option value="pause">暫停</option><option value="handoff">轉交</option></select>
            </label>
          </div>
          <p className="text-[11px] text-muted mt-2">系統不會自動購買額外用量，也不會無限執行或無限重試。</p>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="指定模型">
            <select className="input" value={f.model} onChange={(e) => set('model', e.target.value)}>
              <option value="">成員預設模型</option>
              {models.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="最大執行時間（分鐘）"><input type="number" className="input" min={1} max={600} value={f.maxMinutes} onChange={(e) => set('maxMinutes', Number(e.target.value))} /></Field>
          <Field label="最大重試次數" hint="上限 5 次"><input type="number" className="input" min={0} max={5} value={f.maxRetries} onChange={(e) => set('maxRetries', Number(e.target.value))} /></Field>
        </div>

        <Field label="前置依賴">
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto scroll-thin">
            {tasks.filter((t) => t.id !== task?.id).map((t) => (
              <button type="button" key={t.id} onClick={() => toggleIn('dependsOn', t.id)}
                className={cn('chip h-6 transition', f.dependsOn.includes(t.id) ? 'border-gold bg-gold/15 text-ink' : 'hover:border-gold')}>{t.title}</button>
            ))}
          </div>
        </Field>

        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="驗收條件（每行一項）"><textarea className="input min-h-[80px]" value={f.acceptance} onChange={(e) => set('acceptance', e.target.value)} /></Field>
          <Field label="執行步驟（每行一項）" hint="進度依已完成步驟計算，不使用虛構百分比"><textarea className="input min-h-[80px]" value={f.steps} onChange={(e) => set('steps', e.target.value)} /></Field>
        </div>
      </div>
    </Modal>
  )
}
