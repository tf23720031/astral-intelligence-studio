import { ChevronRight, File, FileCode2, FileImage, FilePlus, FileText, Folder, FolderOpen, FolderPlus, Pencil, Save, Search, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStudio } from '../store/useStudio'
import type { FileNode } from '../types'
import { Avatar } from '../components/Portrait'
import { Markdown } from '../components/Markdown'
import { Confirm, EmptyState, Field, Modal, PageHeader, Segmented } from '../components/ui'
import { cn, fmtDateTime } from '../lib/utils'

const iconFor = (f: FileNode, open?: boolean) => f.kind === 'folder' ? (open ? FolderOpen : Folder) : /\.(png|jpe?g|webp|gif|svg)$/i.test(f.name) ? FileImage : /\.(tsx?|jsx?|py|json|css)$/i.test(f.name) ? FileCode2 : /\.md$/i.test(f.name) ? FileText : File

export default function Files() {
  const { files, members, projects, addFile, updateFile, deleteFile, notify } = useStudio()
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState<Set<string>>(() => new Set(files.filter((f) => f.kind === 'folder').map((f) => f.id)))
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<'preview' | 'edit'>('preview')
  const [draft, setDraft] = useState('')
  const [dialog, setDialog] = useState<null | { kind: 'folder' | 'file' | 'rename'; name: string }>(null)
  const [del, setDel] = useState(false)
  const upRef = useRef<HTMLInputElement>(null)
  const sel = files.find((f) => f.id === params.get('id'))
  useEffect(() => { setDraft(sel?.content ?? ''); setMode('preview') }, [sel?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const parentForNew = sel ? (sel.kind === 'folder' ? sel.id : sel.parentId) : null
  const projectForNew = sel?.projectId ?? null
  const children = (pid: string | null) => files.filter((f) => f.parentId === pid).sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'folder' ? -1 : 1))
  const matches = q ? files.filter((f) => f.name.toLowerCase().includes(q.toLowerCase())) : null
  const pathOf = (f: FileNode): string => { const p = files.find((x) => x.id === f.parentId); return p ? `${pathOf(p)}/${f.name}` : f.name }

  const Node = ({ f, depth }: { f: FileNode; depth: number }) => {
    const isOpen = open.has(f.id)
    const I = iconFor(f, isOpen)
    return (
      <div>
        <button onClick={() => { setParams({ id: f.id }); if (f.kind === 'folder') setOpen((s) => { const n = new Set(s); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n }) }}
          className={cn('w-full flex items-center gap-1.5 h-8 rounded-md pr-2 text-[12.5px] transition', sel?.id === f.id ? 'bg-gold/[.15]' : 'hover:bg-ink/[.04]')} style={{ paddingLeft: 8 + depth * 14 }}>
          {f.kind === 'folder' ? <ChevronRight size={12} className={cn('transition-transform text-muted', isOpen && 'rotate-90')} /> : <span className="w-3" />}
          <I size={14} className={f.kind === 'folder' ? 'text-gold' : 'text-muted'} />
          <span className="truncate">{f.name}</span>
        </button>
        {f.kind === 'folder' && isOpen && children(f.id).map((c) => <Node key={c.id} f={c} depth={depth + 1} />)}
      </div>
    )
  }

  const submitDialog = () => {
    if (!dialog?.name.trim()) return
    if (dialog.kind === 'rename' && sel) updateFile(sel.id, { name: dialog.name.trim() })
    else addFile({ name: dialog.name.trim(), kind: dialog.kind === 'folder' ? 'folder' : 'file', parentId: parentForNew, projectId: projectForNew, author: 'owner', content: dialog.kind === 'file' ? '' : undefined, size: dialog.kind === 'file' ? '0 KB' : undefined })
    if (parentForNew) setOpen((s) => new Set(s).add(parentForNew))
    setDialog(null)
  }
  const upload = (fs: FileList | null) => {
    if (!fs) return
    Array.from(fs).forEach((f) => {
      const size = f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.ceil(f.size / 1e3))} KB`
      if (f.size < 300e3 && (/^text\//.test(f.type) || /\.(md|ts|tsx|js|json|py|css|txt)$/i.test(f.name))) {
        f.text().then((content) => addFile({ name: f.name, kind: 'file', parentId: parentForNew, projectId: projectForNew, author: 'owner', size, content }))
      } else addFile({ name: f.name, kind: 'file', parentId: parentForNew, projectId: projectForNew, author: 'owner', size })
    })
    notify({ title: '已加入檔案', body: `${fs.length} 個檔案（僅保存於瀏覽器本機）`, level: 'success' })
  }
  const author = sel?.author && sel.author !== 'owner' ? members.find((m) => m.id === sel.author) : null

  return (
    <div>
      <PageHeader eyebrow="The Cabinet" title="檔案管理" desc="瀏覽專案文件與 AI 產出的檔案。目前為瀏覽器本機的示範檔案樹，串接本機後端後將讀取實際資料夾。"
        actions={<>
          <input ref={upRef} type="file" multiple className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
          <button className="btn" onClick={() => upRef.current?.click()}><Upload size={14} />上傳</button>
          <button className="btn" onClick={() => setDialog({ kind: 'folder', name: '' })}><FolderPlus size={14} />新資料夾</button>
          <button className="btn btn-primary" onClick={() => setDialog({ kind: 'file', name: '' })}><FilePlus size={14} />新檔案</button>
        </>} />
      <div className="grid lg:grid-cols-[300px_1fr] gap-4">
        <aside className="card p-2.5 h-fit lg:sticky lg:top-[84px]">
          <div className="relative mb-2"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input h-8 pl-7 text-[12px]" placeholder="搜尋檔名…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="max-h-[64vh] overflow-y-auto scroll-thin">
            {matches ? (matches.length === 0 ? <div className="text-[12px] text-muted p-3">找不到檔案</div> : matches.map((f) => { const I = iconFor(f); return (
              <button key={f.id} onClick={() => setParams({ id: f.id })} className={cn('w-full text-left flex items-center gap-2 h-8 px-2 rounded-md text-[12.5px]', sel?.id === f.id ? 'bg-gold/[.15]' : 'hover:bg-ink/[.04]')}><I size={14} className="text-muted" /><span className="truncate">{pathOf(f)}</span></button>
            ) })) : children(null).length === 0 ? <EmptyState compact title="沒有檔案" /> : children(null).map((f) => (
              <div key={f.id}>
                <div className="label px-2 pt-2">{projects.find((p) => p.id === f.projectId)?.name ?? '未分類'}</div>
                <Node f={f} depth={0} />
              </div>
            ))}
          </div>
        </aside>
        <section className="card min-h-[520px] flex flex-col">
          {!sel ? <EmptyState title="選擇檔案以預覽" desc="支援 Markdown 與程式碼預覽、編輯、重新命名與刪除。" /> : (
            <>
              <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-line/60">
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11.5px] text-muted truncate">{pathOf(sel)}</div>
                  <div className="font-serif text-[17px]">{sel.name}</div>
                </div>
                {sel.kind === 'file' && sel.content != null && <Segmented size="sm" value={mode} onChange={setMode} options={[{ id: 'preview', label: '預覽' }, { id: 'edit', label: '編輯' }]} />}
                {mode === 'edit' && <button className="btn btn-primary h-7" onClick={() => { updateFile(sel.id, { content: draft, size: `${Math.max(1, Math.ceil(new Blob([draft]).size / 1e3))} KB` }); setMode('preview'); notify({ title: '已儲存', body: sel.name, level: 'success' }) }}><Save size={12} />儲存</button>}
                <button className="btn btn-ghost btn-icon h-7" onClick={() => setDialog({ kind: 'rename', name: sel.name })} title="重新命名"><Pencil size={13} /></button>
                <button className="btn btn-ghost btn-icon h-7 text-danger" onClick={() => setDel(true)} title="刪除"><Trash2 size={13} /></button>
              </div>
              <div className="flex gap-5 px-5 py-2 text-[11.5px] text-muted border-b border-line/40">
                <span>{sel.kind === 'folder' ? `${children(sel.id).length} 個項目` : sel.size ?? '—'}</span><span>更新 {fmtDateTime(sel.updatedAt)}</span>
                <span className="flex items-center gap-1">作者 {author ? <><Avatar member={author} size={14} ring={false} />{author.name}</> : '所有者'}</span>
              </div>
              <div className="flex-1 p-5 min-h-0 overflow-auto scroll-thin">
                {sel.kind === 'folder' ? (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">{children(sel.id).map((c) => { const I = iconFor(c); return (
                    <button key={c.id} onClick={() => setParams({ id: c.id })} className="rounded-xl border border-line/60 p-4 text-left hover:border-gold transition"><I size={22} className={c.kind === 'folder' ? 'text-gold' : 'text-muted'} /><div className="text-[12.5px] mt-2 truncate">{c.name}</div></button>
                  ) })}{children(sel.id).length === 0 && <div className="text-muted text-[12.5px]">空資料夾</div>}</div>
                ) : mode === 'edit' ? <textarea className="input font-mono text-[12.5px] min-h-[440px] w-full" value={draft} onChange={(e) => setDraft(e.target.value)} />
                  : sel.content == null ? <EmptyState compact title="無法預覽此檔案" desc="二進位檔案只保存檔名與大小。" />
                    : /\.md$/i.test(sel.name) ? <Markdown text={sel.content} />
                      : <Markdown text={'```\n' + sel.content + '\n```'} />}
              </div>
            </>
          )}
        </section>
      </div>
      <Modal open={!!dialog} onClose={() => setDialog(null)} title={dialog?.kind === 'folder' ? '新資料夾' : dialog?.kind === 'rename' ? '重新命名' : '新檔案'} width={420}
        footer={<><button className="btn" onClick={() => setDialog(null)}>取消</button><button className="btn btn-primary" onClick={submitDialog}>確定</button></>}>
        <Field label="名稱" hint={dialog?.kind !== 'rename' ? `建立於：${parentForNew ? pathOf(files.find((f) => f.id === parentForNew)!) : '根目錄'}` : undefined}>
          <input autoFocus className="input" value={dialog?.name ?? ''} onChange={(e) => setDialog((d) => d && { ...d, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && submitDialog()} />
        </Field>
      </Modal>
      <Confirm open={del} onClose={() => setDel(false)} title={`刪除「${sel?.name}」？`} body={sel?.kind === 'folder' ? '資料夾內的所有檔案也會被刪除。' : '檔案將被刪除。'} danger confirmText="刪除" onConfirm={() => { if (sel) { deleteFile(sel.id); setParams({}) } }} />
    </div>
  )
}
