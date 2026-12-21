import { History, Lock, Plus, RotateCcw, Save, Search, Trash2, Unlock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import type { MemoryItem, MemoryType } from '../types'
import { Avatar } from '../components/Portrait'
import { Confirm, EmptyState, Field, PageHeader, Toggle } from '../components/ui'
import { MEMORY_TYPE_LABEL } from '../lib/labels'
import { cn, fmtDateTime, relTime } from '../lib/utils'

export default function MemoryPage() {
  const { memories, members, projects, addMemory, updateMemory, deleteMemory, notify } = useStudio()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [type, setType] = useState<MemoryType | 'all' | 'private'>('all')
  const [del, setDel] = useState(false)
  const selId = params.get('id') ?? memories[0]?.id
  const sel = memories.find((m) => m.id === selId)
  const [draft, setDraft] = useState<MemoryItem | null>(sel ?? null)
  useEffect(() => setDraft(sel ?? null), [sel?.id, sel?.updatedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => memories.filter((m) => (type === 'all' || (type === 'private' ? m.isPrivate : m.type === type)) &&
    (!q || `${m.title} ${m.content} ${m.tags.join(' ')} ${m.source}`.toLowerCase().includes(q.toLowerCase()))), [memories, type, q])
  const counts = (t: MemoryType) => memories.filter((m) => m.type === t).length
  const nameOf = (id: string) => id === 'owner' ? '所有者' : members.find((m) => m.id === id)?.name ?? id

  const create = () => {
    addMemory({ title: '新的記憶', type: type !== 'all' && type !== 'private' ? type : 'doc_knowledge', isPrivate: true, access: [] })
    setTimeout(() => setParams({ id: useStudio.getState().memories[0].id }), 0)
    notify({ title: '已建立記憶', body: '新記憶預設為私人，不會分享給任何代理人。', level: 'info' })
  }
  const save = () => { if (!draft) return; updateMemory(draft.id, { title: draft.title, content: draft.content, type: draft.type, access: draft.isPrivate ? [] : draft.access, isPrivate: draft.isPrivate, projectId: draft.projectId, tags: draft.tags }); notify({ title: '記憶已儲存', body: draft.title, level: 'success' }) }
  const dirty = draft && sel && JSON.stringify(draft) !== JSON.stringify(sel)

  return (
    <div>
      <PageHeader eyebrow="The Archive" title="共用記憶庫" desc="中央知識庫：依權限讓不同 AI 取得相同的專案背景、偏好與交接資料。敏感內容可設為私人，新記憶預設不分享。"
        actions={<button className="btn btn-primary" onClick={create}><Plus size={14} />新增記憶</button>} />
      <div className="grid xl:grid-cols-[minmax(0,330px)_1fr] 2xl:grid-cols-[200px_minmax(0,340px)_1fr] gap-4">
        <aside className="card p-2 h-fit xl:col-span-2 2xl:col-span-1 flex flex-wrap gap-1 2xl:block">
          {[{ id: 'all', label: '全部記憶', n: memories.length }, { id: 'private', label: '私人記憶', n: memories.filter((m) => m.isPrivate).length }].map((x) => (
            <button key={x.id} onClick={() => setType(x.id as 'all')} className={cn('2xl:w-full flex gap-2 justify-between rounded-lg px-3 h-8 items-center text-[13px]', type === x.id ? 'bg-gold/[.14]' : 'hover:bg-ink/[.04]')}><span>{x.label}</span><span className="text-muted text-[11.5px]">{x.n}</span></button>
          ))}
          <div className="hairline my-2 hidden 2xl:block" />
          {(Object.keys(MEMORY_TYPE_LABEL) as MemoryType[]).map((t) => (
            <button key={t} onClick={() => setType(t)} className={cn('2xl:w-full flex gap-2 justify-between rounded-lg px-3 h-8 items-center text-[12.5px]', type === t ? 'bg-gold/[.14]' : 'hover:bg-ink/[.04]')}><span>{MEMORY_TYPE_LABEL[t]}</span><span className="text-muted text-[11px]">{counts(t)}</span></button>
          ))}
        </aside>

        <div className="space-y-2 min-w-0">
          <div className="relative"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-8" placeholder="搜尋記憶、標籤、來源…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {list.length === 0 && <div className="card"><EmptyState compact title="沒有符合的記憶" /></div>}
          {list.map((m) => (
            <button key={m.id} onClick={() => setParams({ id: m.id })} className={cn('w-full text-left card p-3.5 transition', m.id === selId ? 'border-gold ring-1 ring-gold/30' : 'hover:border-gold/60')}>
              <div className="flex items-center gap-1.5 mb-1"><span className="chip h-5 text-[10.5px]">{MEMORY_TYPE_LABEL[m.type]}</span>{m.isPrivate && <span className="chip h-5 text-[10.5px] text-berry border-berry/50"><Lock size={9} />私人</span>}<span className="ml-auto text-[10.5px] text-muted">{relTime(m.updatedAt)}</span></div>
              <div className="text-[13.5px]">{m.title}</div>
              <div className="text-[12px] text-muted line-clamp-2 mt-0.5">{m.isPrivate ? '（私人內容，僅所有者可見）' : m.content}</div>
              <div className="flex -space-x-1 mt-2">{m.access.map((id) => { const mm = members.find((x) => x.id === id); return mm ? <Avatar key={id} member={mm} size={16} ring={false} /> : null })}{!m.access.length && <span className="text-[10.5px] text-muted">未分享給任何 AI</span>}</div>
            </button>
          ))}
        </div>

        <div className="min-w-0">
          {!draft ? <div className="card"><EmptyState title="選擇一筆記憶" /></div> : (
            <div className="card card-ornament p-5 space-y-4 lg:sticky lg:top-[84px]">
              <div className="flex items-center gap-2">
                <input className="input font-serif text-[17px] h-10 flex-1" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                <button className="btn btn-primary" onClick={save} disabled={!dirty}><Save size={13} />儲存</button>
                <button className="btn btn-icon btn-danger" onClick={() => setDel(true)} aria-label="刪除"><Trash2 size={13} /></button>
              </div>
              <div className="grid sm:grid-cols-3 gap-3 text-[12px]">
                <Field label="類型"><select className="input" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as MemoryType })}>{Object.entries(MEMORY_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="關聯專案"><select className="input" value={draft.projectId ?? ''} onChange={(e) => setDraft({ ...draft, projectId: e.target.value || null })}><option value="">全域</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                <Field label="標籤"><input className="input" value={draft.tags.join('、')} onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(/[,、，]/).map((s) => s.trim()).filter(Boolean) })} /></Field>
              </div>
              <Field label="內容"><textarea className="input min-h-[160px] leading-relaxed" value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} /></Field>
              <div className="rounded-xl border border-line/70 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-[13px]">{draft.isPrivate ? <Lock size={14} className="text-berry" /> : <Unlock size={14} className="text-muted" />}存取權限</div>
                  <Toggle checked={draft.isPrivate} onChange={(v) => setDraft({ ...draft, isPrivate: v, access: v ? [] : draft.access })} label="設為私人" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => {
                    const on = draft.access.includes(m.id)
                    return <button key={m.id} disabled={draft.isPrivate} onClick={() => setDraft({ ...draft, access: on ? draft.access.filter((x) => x !== m.id) : [...draft.access, m.id] })}
                      className={cn('flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 h-8 text-[12px] disabled:opacity-40', on ? 'border-ink bg-ink text-bg' : 'border-line')}><Avatar member={m} size={22} ring={false} />{m.name}</button>
                  })}
                </div>
                <p className="text-[11px] text-muted mt-2">{draft.isPrivate ? '私人記憶不會分享給任何代理人。' : '只有勾選的 AI 可讀取此記憶；不會預設分享給所有代理人。'}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-[12px]">
                <div><div className="label">建立時間</div>{fmtDateTime(draft.createdAt)}</div>
                <div><div className="label">更新時間</div>{fmtDateTime(draft.updatedAt)}</div>
                <div><div className="label">來源</div>{draft.source}</div>
              </div>
              <div>
                <div className="flex items-center gap-1.5 label mb-2"><History size={12} />版本紀錄（{draft.versions.length}）</div>
                {draft.versions.length === 0 ? <div className="text-[12px] text-muted">尚無舊版本</div> : (
                  <div className="space-y-2 max-h-48 overflow-y-auto scroll-thin">{draft.versions.map((v, i) => (
                    <div key={i} className="rounded-lg border border-line/60 px-3 py-2 text-[12px]">
                      <div className="flex justify-between text-muted"><span>{fmtDateTime(v.at)}・{nameOf(v.by)}</span><button className="flex items-center gap-1 hover:text-gold" onClick={() => setDraft({ ...draft, content: v.content })}><RotateCcw size={11} />還原此版本</button></div>
                      <div className="mt-1 line-clamp-2">{v.content}</div>
                    </div>
                  ))}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <Confirm open={del} onClose={() => setDel(false)} title="刪除這筆記憶？" body="刪除後所有代理人將無法再取得此記憶，版本紀錄也會一併刪除。" danger confirmText="刪除" onConfirm={() => { if (sel) { deleteMemory(sel.id); setParams({}) } }} />
    </div>
  )
}
