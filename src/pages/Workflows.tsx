import {
  addEdge, Background, BackgroundVariant, Controls, Handle, MiniMap, Panel, Position, ReactFlow, ReactFlowProvider, SelectionMode,
  useEdgesState, useNodesState, useReactFlow, type Connection, type Edge, type Node, type NodeProps,
} from '@xyflow/react'
import {
  Bell, Bot, Boxes, CheckCircle2, ClipboardCheck, Clock, Copy, Cpu, FileCog, Flag, FlaskConical, GitFork, Group, Hand, LayoutTemplate,
  MessageSquareText, MessagesSquare, Play, Plus, Repeat2, Save, ShieldAlert, Square, StepForward, Trash2, Gauge, Split, MousePointerClick,
} from 'lucide-react'
import { memo, useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { useStudio, type WorkflowRun } from '../store/useStudio'
import { WF_KINDS, WORKFLOW_TEMPLATES, type WFKind, type WFNodeData } from '../data/workflowTemplates'
import { Avatar } from '../components/Portrait'
import { Confirm, EmptyState, Field, Modal } from '../components/ui'
import { cn, fmtDateTime } from '../lib/utils'
import { uid } from '../data/mock'

const ICON: Record<WFKind, typeof Bot> = {
  manual_trigger: MousePointerClick, time_trigger: Clock, agent: Bot, prompt: MessageSquareText, parallel: GitFork, condition: Split, meeting: MessagesSquare,
  quota_check: Gauge, model_select: Cpu, file: FileCog, test: FlaskConical, review: ClipboardCheck, human: Hand, relay: Repeat2, error: ShieldAlert, notify: Bell, end: Flag,
}
const GROUP_TONE: Record<string, string> = { 觸發: '#BCA17C', 代理: '#B8B2C8', 流程: '#9CC3E4', 品質: '#8FCDB7', 輸出: '#E392AC' }
const kindInfo = (k: WFKind) => WF_KINDS.find((x) => x.kind === k)!

const StudioNode = memo(({ data, selected }: NodeProps<Node<WFNodeData>>) => {
  const members = useStudio((s) => s.members)
  const info = kindInfo(data.kind)
  const Icon = ICON[data.kind]
  const m = data.memberId ? members.find((x) => x.id === data.memberId) : null
  const tone = GROUP_TONE[info.group]
  const rs = data.runState ?? 'idle'
  return (
    <div className={cn('rounded-xl border bg-surface min-w-[168px] max-w-[220px] shadow-paper transition-all', selected ? 'border-gold ring-2 ring-gold/30' : 'border-line',
      rs === 'running' && 'ring-2 ring-gold/70 scale-[1.03]', rs === 'ok' && 'border-ok', rs === 'fail' && 'border-danger', rs === 'skipped' && 'opacity-40')}>
      {data.kind !== 'manual_trigger' && data.kind !== 'time_trigger' && <Handle type="target" position={Position.Left} />}
      <div className="flex items-center gap-2 px-3 pt-2.5">
        <span className="w-6 h-6 rounded-md grid place-items-center" style={{ background: `${tone}30`, color: tone }}><Icon size={13} /></span>
        <span className="text-[10.5px] text-muted">{info.label}</span>
        {rs === 'ok' && <CheckCircle2 size={12} className="text-ok ml-auto" />}
        {rs === 'running' && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-gold anim-pulse" />}
      </div>
      <div className="px-3 pb-2.5 pt-1">
        <div className="text-[12.5px] leading-snug">{data.label}</div>
        {(m || data.config) && <div className="flex items-center gap-1.5 mt-1.5 text-[10.5px] text-muted">{m && <Avatar member={m} size={16} ring={false} />}{m?.name}{data.config && <span className="font-mono truncate">{data.config}</span>}</div>}
      </div>
      {data.kind !== 'end' && <Handle type="source" position={Position.Right} />}
    </div>
  )
})

const GroupNode = memo(({ data, selected }: NodeProps<Node<WFNodeData>>) => (
  <div className={cn('w-full h-full rounded-2xl border border-dashed', selected ? 'border-gold' : 'border-lav')} style={{ background: 'rgb(var(--lav) / .06)' }}>
    <div className="eyebrow px-3 pt-1.5">{data.label}</div>
  </div>
))

const nodeTypes = { studio: StudioNode, group: GroupNode }

function Editor() {
  const { workflows, members, saveWorkflow, deleteWorkflow, addWorkflowRun, notify, log, ui } = useStudio()
  const [activeId, setActiveId] = useState<string | null>(workflows[0]?.id ?? null)
  const active = workflows.find((w) => w.id === activeId)
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(active?.nodes ?? [])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(active?.edges ?? [])
  const [name, setName] = useState(active?.name ?? '')
  const [tplOpen, setTplOpen] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [running, setRunning] = useState<null | { order: string[]; idx: number; mode: 'simulate' | 'step'; steps: WorkflowRun['steps'] }>(null)
  const [dirty, setDirty] = useState(false)
  const rf = useReactFlow()
  const wrap = useRef<HTMLDivElement>(null)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (!active) return
    setNodes(active.nodes.map((n) => ({ ...n, data: { ...n.data, runState: 'idle' } }))); setEdges(active.edges); setName(active.name); setDirty(false)
    setTimeout(() => rf.fitView({ padding: .2, duration: 300 }), 50)
  }, [activeId]) // eslint-disable-line react-hooks/exhaustive-deps

  const selected = nodes.filter((n) => n.selected)
  const sel = selected.length === 1 ? selected[0] : null
  const mark = () => setDirty(true)

  const onConnect = useCallback((c: Connection) => { setEdges((es) => addEdge({ ...c, type: 'smoothstep', id: uid('e') }, es)); mark() }, [setEdges])
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    const kind = e.dataTransfer.getData('application/wf-kind') as WFKind
    if (!kind) return
    const pos = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
    setNodes((ns) => [...ns, { id: uid('n'), type: 'studio', position: pos, data: { kind, label: kindInfo(kind).label } }]); mark()
  }
  const addNode = (kind: WFKind) => {
    const c = rf.screenToFlowPosition({ x: (wrap.current?.clientWidth ?? 800) / 2 + (wrap.current?.getBoundingClientRect().left ?? 0), y: 260 })
    setNodes((ns) => [...ns, { id: uid('n'), type: 'studio', position: { x: c.x + Math.random() * 40, y: c.y + Math.random() * 40 }, data: { kind, label: kindInfo(kind).label } }]); mark()
  }
  const duplicate = () => {
    const sels = nodes.filter((n) => n.selected && n.type === 'studio')
    if (!sels.length) return
    const map = new Map<string, string>()
    const copies = sels.map((n) => { const id = uid('n'); map.set(n.id, id); return { ...n, id, selected: true, position: { x: n.position.x + 40, y: n.position.y + 60 }, parentId: undefined } })
    const ecopies = edges.filter((e) => map.has(e.source) && map.has(e.target)).map((e) => ({ ...e, id: uid('e'), source: map.get(e.source)!, target: map.get(e.target)! }))
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), ...copies]); setEdges((es) => [...es, ...ecopies]); mark()
  }
  const removeSel = () => {
    const ids = new Set(nodes.filter((n) => n.selected).map((n) => n.id))
    setNodes((ns) => ns.filter((n) => !ids.has(n.id)).map((n) => (n.parentId && ids.has(n.parentId) ? { ...n, parentId: undefined } : n)))
    setEdges((es) => es.filter((e) => !e.selected && !ids.has(e.source) && !ids.has(e.target))); mark()
  }
  const group = () => {
    const sels = nodes.filter((n) => n.selected && n.type === 'studio' && !n.parentId)
    if (sels.length < 2) { notify({ title: '請至少框選兩個節點', body: '按住 Shift 拖曳可框選多個節點。', level: 'info' }); return }
    const xs = sels.map((n) => n.position.x), ys = sels.map((n) => n.position.y)
    const minX = Math.min(...xs) - 24, minY = Math.min(...ys) - 40, maxX = Math.max(...xs) + 220 + 24, maxY = Math.max(...ys) + 90 + 24
    const gid = uid('g')
    const g: Node = { id: gid, type: 'group', position: { x: minX, y: minY }, style: { width: maxX - minX, height: maxY - minY }, data: { kind: 'parallel', label: '節點群組' }, zIndex: -1 }
    setNodes((ns) => [g, ...ns.map((n) => (sels.some((s) => s.id === n.id) ? { ...n, parentId: gid, selected: false, position: { x: n.position.x - minX, y: n.position.y - minY } } : n))]); mark()
  }
  const updateSel = (p: Partial<WFNodeData>) => { if (!sel) return; setNodes((ns) => ns.map((n) => (n.id === sel.id ? { ...n, data: { ...n.data, ...p } } : n))); mark() }

  const save = () => {
    if (!active) return
    saveWorkflow({ id: active.id, name: name || '未命名工作流', description: active.description, nodes: nodes.map((n) => ({ ...n, data: { ...n.data, runState: undefined } })), edges })
    setDirty(false); notify({ title: '工作流已儲存', body: name, level: 'success' })
  }
  const createFrom = (tpl?: typeof WORKFLOW_TEMPLATES[number]) => {
    const id = uid('wf')
    saveWorkflow({ id, name: tpl ? tpl.name : '新工作流', description: tpl?.description ?? '', nodes: tpl?.nodes ?? [{ id: 'start', type: 'studio', position: { x: 0, y: 100 }, data: { kind: 'manual_trigger', label: '開始' } }], edges: tpl?.edges ?? [] })
    setActiveId(id); setTplOpen(false)
  }

  /* 依拓撲順序模擬執行，額度判斷依成員示範額度分流 */
  const topo = () => {
    const ids = nodes.filter((n) => n.type === 'studio').map((n) => n.id)
    const indeg = new Map(ids.map((i) => [i, 0]))
    edges.forEach((e) => indeg.has(e.target) && indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1))
    const q = ids.filter((i) => indeg.get(i) === 0), out: string[] = []
    while (q.length) { const n = q.shift()!; out.push(n); edges.filter((e) => e.source === n).forEach((e) => { indeg.set(e.target, (indeg.get(e.target) ?? 1) - 1); if (indeg.get(e.target) === 0) q.push(e.target) }) }
    return out.length === ids.length ? out : null
  }
  const setRun = (id: string, rs: WFNodeData['runState']) => setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, runState: rs } } : n)))
  const begin = (mode: 'simulate' | 'step') => {
    if (ui.paused) { notify({ title: '目前已暫停所有工作', body: '恢復工作後才能模擬執行。', level: 'warning' }); return }
    const order = topo()
    if (!order) { notify({ title: '偵測到循環連線', body: '工作流不得有無限循環，請移除循環後再執行。', level: 'error' }); return }
    if (!order.length) return
    setNodes((ns) => ns.map((n) => ({ ...n, data: { ...n.data, runState: 'idle' } })))
    setRunning({ order, idx: 0, mode, steps: [] })
    log({ kind: 'system', memberId: 'owner', message: `開始${mode === 'step' ? '逐步執行' : '模擬測試'}工作流「${name}」` })
  }
  const skipped = useRef(new Set<string>())
  const advance = useCallback(() => {
    setRunning((r) => {
      if (!r) return r
      const id = r.order[r.idx]
      if (!id) return r
      const n = nodes.find((x) => x.id === id)
      const d = n?.data as WFNodeData | undefined
      if (skipped.current.has(id)) { setRun(id, 'skipped'); return { ...r, idx: r.idx + 1 } }
      setRun(id, 'ok')
      let note = '完成（模擬）'
      if (d?.kind === 'quota_check') {
        const [mid, th] = (d.config ?? 'claude:30').split(':')
        const m = members.find((x) => x.id === mid)
        const q = m?.quota.windows[0]?.remainingPct ?? null
        const enough = q != null && q > Number(th)
        note = q == null ? `${m?.name ?? mid} 額度無法讀取，走「不足」分支` : `${m?.name} 剩餘 ${q}%（示範）${enough ? '≥' : '<'} ${th}%`
        const outs = edges.filter((e) => e.source === id)
        outs.forEach((e) => { const isEnough = String(e.label ?? '').includes('充足'); if (isEnough !== enough) markSkip(e.target) })
      }
      if (d?.kind === 'condition') { const outs = edges.filter((e) => e.source === id); outs.forEach((e) => { if (String(e.label ?? '') === '否') markSkip(e.target) }); note = '條件成立（模擬）' }
      if (d?.kind === 'human') note = '模擬：所有者已核准'
      if (d?.kind === 'test') note = `模擬執行 ${d.config ?? 'npm test'}：通過`
      const steps = [...r.steps, { nodeId: id, label: d?.label ?? id, ok: true, note }]
      const next = r.order[r.idx + 1]
      if (next && !skipped.current.has(next)) setRun(next, 'running')
      return { ...r, idx: r.idx + 1, steps }
    })
  }, [nodes, edges, members]) // eslint-disable-line react-hooks/exhaustive-deps
  const markSkip = (start: string) => {
    const stack = [start]
    while (stack.length) {
      const s = stack.pop()!
      const incoming = edges.filter((e) => e.target === s)
      if (incoming.length > 1 && s !== start) continue // 匯流節點保留
      skipped.current.add(s); edges.filter((e) => e.source === s).forEach((e) => stack.push(e.target))
    }
  }

  useEffect(() => {
    if (!running) return
    if (running.idx === 0 && running.steps.length === 0) { skipped.current = new Set(); setRun(running.order[0], 'running') }
    if (running.idx >= running.order.length) {
      if (active) addWorkflowRun(active.id, { id: uid('run'), at: new Date().toISOString(), mode: running.mode, status: 'success', steps: running.steps })
      notify({ title: '工作流模擬完成', body: `${running.steps.length} 個節點已執行（模擬）`, level: 'success' })
      setRunning(null); return
    }
    if (running.mode === 'simulate') { timer.current = window.setTimeout(advance, 750); return () => { if (timer.current) clearTimeout(timer.current) } }
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps

  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    if (running && active) addWorkflowRun(active.id, { id: uid('run'), at: new Date().toISOString(), mode: running.mode, status: 'stopped', steps: running.steps })
    setRunning(null); setNodes((ns) => ns.map((n) => ({ ...n, data: { ...n.data, runState: 'idle' } })))
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save() }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate() }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') { e.preventDefault(); group() }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  })

  if (!active) return (
    <div className="card"><EmptyState title="尚無工作流" desc="從模板開始，或建立空白工作流。" action={<div className="flex gap-2"><button className="btn" onClick={() => setTplOpen(true)}><LayoutTemplate size={14} />從模板建立</button><button className="btn btn-primary" onClick={() => createFrom()}><Plus size={14} />空白工作流</button></div>} />
      <TemplateModal open={tplOpen} onClose={() => setTplOpen(false)} onPick={createFrom} /></div>
  )

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[200px_1fr_260px] 2xl:grid-cols-[220px_1fr_290px] gap-4 h-[calc(100vh-112px)] min-h-[640px]">
      {/* 左：工作流列表 + 節點庫 */}
      <aside className="card p-3 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between mb-2"><div className="label">工作流</div>
          <div className="flex gap-1"><button className="btn btn-ghost btn-icon h-7" title="從模板" onClick={() => setTplOpen(true)}><LayoutTemplate size={13} /></button><button className="btn btn-ghost btn-icon h-7" title="新增" onClick={() => createFrom()}><Plus size={13} /></button></div></div>
        <div className="space-y-0.5 mb-3 max-h-40 overflow-y-auto scroll-thin">
          {workflows.map((w) => <button key={w.id} onClick={() => setActiveId(w.id)} className={cn('w-full text-left rounded-lg px-2.5 py-1.5 text-[12.5px] truncate', w.id === activeId ? 'bg-gold/[.14]' : 'hover:bg-ink/[.04]')}>{w.name}</button>)}
        </div>
        <div className="hairline mb-3" />
        <div className="label mb-2">節點庫（拖曳或點擊加入）</div>
        <div className="flex-1 overflow-y-auto scroll-thin space-y-3 pr-1">
          {(['觸發', '代理', '流程', '品質', '輸出'] as const).map((g) => (
            <div key={g}>
              <div className="text-[11px] mb-1" style={{ color: GROUP_TONE[g] }}>{g}</div>
              <div className="space-y-1">{WF_KINDS.filter((k) => k.group === g).map((k) => { const I = ICON[k.kind]; return (
                <div key={k.kind} draggable onDragStart={(e) => e.dataTransfer.setData('application/wf-kind', k.kind)} onClick={() => addNode(k.kind)} title={k.desc}
                  className="flex items-center gap-2 rounded-lg border border-line/60 bg-raised/60 px-2 h-8 text-[12px] cursor-grab hover:border-gold transition"><I size={13} style={{ color: GROUP_TONE[g] }} />{k.label}</div>
              ) })}</div>
            </div>
          ))}
        </div>
      </aside>

      {/* 中：畫布 */}
      <div className="card overflow-hidden flex flex-col min-h-0">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-line/60">
          <input className="input h-8 w-44 font-serif" value={name} onChange={(e) => { setName(e.target.value); mark() }} />
          {dirty && <span className="text-[11px] text-gold">未儲存</span>}
          <div className="flex-1" />
          <button className="btn h-8" onClick={duplicate} title="複製（Ctrl+D）"><Copy size={13} /></button>
          <button className="btn h-8" onClick={group} title="群組化（Ctrl+G）"><Group size={13} /></button>
          <button className="btn h-8 btn-danger" onClick={removeSel} title="刪除選取（Delete）"><Trash2 size={13} /></button>
          <span className="w-px h-5 bg-line" />
          {running ? (<>
            {running.mode === 'step' && <button className="btn btn-gold h-8" onClick={advance}><StepForward size={13} /><span className="hidden 2xl:inline">下一步</span></button>}
            <button className="btn h-8" onClick={stop}><Square size={13} /><span className="hidden 2xl:inline">停止</span></button>
          </>) : (<>
            <button className="btn h-8" onClick={() => begin('step')}><StepForward size={13} /><span className="hidden 2xl:inline">逐步執行</span></button>
            <button className="btn btn-gold h-8" onClick={() => begin('simulate')}><Play size={13} /><span className="hidden 2xl:inline">模擬測試</span></button>
          </>)}
          <button className="btn btn-primary h-8" onClick={save}><Save size={13} /><span className="hidden 2xl:inline">儲存</span></button>
        </div>
        <div ref={wrap} className="flex-1 min-h-0" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={(c) => { onNodesChange(c); if (c.toArray().some((x) => x.type !== "select" && x.type !== "dimensions")) mark() }}
            onEdgesChange={(c) => { onEdgesChange(c); if (c.toArray().some((x) => x.type !== "select")) mark() }} onConnect={onConnect}
            selectionOnDrag={false} selectionKeyCode="Shift" selectionMode={SelectionMode.Partial} multiSelectionKeyCode={['Meta', 'Control']} deleteKeyCode={['Delete', 'Backspace']}
            defaultEdgeOptions={{ type: 'smoothstep' }} fitView proOptions={{ hideAttribution: true }} forceColorMode={ui.theme}>
            <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="rgb(var(--line))" />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable nodeColor={(n) => GROUP_TONE[kindInfo((n.data as WFNodeData).kind)?.group ?? '流程']} maskColor="rgb(var(--bg) / .6)" />
            <Panel position="top-left"><span className="chip bg-surface/90">Shift + 拖曳框選・Ctrl+D 複製・Ctrl+G 群組・Ctrl+S 儲存</span></Panel>
            {running && <Panel position="top-right"><span className="chip bg-surface border-gold text-gold">{running.mode === 'step' ? '逐步執行中' : '模擬執行中'}・{running.idx}/{running.order.length}</span></Panel>}
          </ReactFlow>
        </div>
      </div>

      {/* 右：屬性 + 執行紀錄 */}
      <aside className="card p-4 flex flex-col min-h-0 overflow-hidden">
        <div className="label mb-2">節點設定</div>
        {sel && sel.type === 'studio' ? (() => { const d = sel.data as WFNodeData; return (
          <div className="space-y-3">
            <div className="text-[12px] text-muted">{kindInfo(d.kind).label}・{kindInfo(d.kind).desc}</div>
            <Field label="名稱"><input className="input" value={d.label} onChange={(e) => updateSel({ label: e.target.value })} /></Field>
            {['agent', 'review', 'relay', 'model_select'].includes(d.kind) && (
              <Field label="指派成員"><select className="input" value={d.memberId ?? ''} onChange={(e) => updateSel({ memberId: e.target.value || undefined })}><option value="">自動選擇</option>{members.map((m) => <option key={m.id} value={m.id} disabled={m.cliStatus === 'pending'}>{m.name}{m.cliStatus === 'pending' ? '（待串接）' : ''}</option>)}</select></Field>
            )}
            {d.kind === 'quota_check' && <Field label="判斷條件" hint="格式：成員ID:門檻%，例如 claude:30。出線標籤「充足／不足」決定分支。"><input className="input font-mono" value={d.config ?? ''} onChange={(e) => updateSel({ config: e.target.value })} /></Field>}
            {['time_trigger', 'test', 'file', 'prompt', 'condition', 'error', 'notify'].includes(d.kind) && (
              <Field label={{ time_trigger: '排程（cron）', test: '測試指令', file: '檔案路徑', prompt: '指令內容', condition: '條件', error: '錯誤處理（最多重試次數）', notify: '通知內容' }[d.kind as string] ?? '設定'}>
                <textarea className="input font-mono text-[12px] min-h-[64px]" value={d.config ?? ''} onChange={(e) => updateSel({ config: e.target.value })} /></Field>
            )}
            <Field label="備註"><textarea className="input min-h-[56px]" value={d.note ?? ''} onChange={(e) => updateSel({ note: e.target.value })} /></Field>
          </div>
        ) })() : <div className="text-[12.5px] text-muted">{selected.length > 1 ? `已選取 ${selected.length} 個節點，可複製、群組或刪除。` : '點選節點以編輯設定。'}</div>}
        <div className="hairline my-4" />
        <div className="flex items-center justify-between mb-2"><div className="label">執行紀錄</div><button className="btn btn-ghost h-6 text-[11px] text-danger" onClick={() => setConfirmDel(true)}><Trash2 size={11} />刪除工作流</button></div>
        <div className="flex-1 overflow-y-auto scroll-thin space-y-2">
          {running && running.steps.map((s, i) => <div key={i} className="text-[11.5px] flex gap-2"><CheckCircle2 size={12} className="text-ok mt-0.5 shrink-0" /><div><div>{s.label}</div><div className="text-muted">{s.note}</div></div></div>)}
          {!running && active.runs.length === 0 && <div className="text-[12px] text-muted">尚無執行紀錄。可使用「模擬測試」或「逐步執行」。</div>}
          {!running && active.runs.map((r) => (
            <details key={r.id} className="rounded-lg border border-line/60 px-2.5 py-1.5 text-[11.5px]">
              <summary className="cursor-pointer flex items-center gap-2"><span className={cn('w-1.5 h-1.5 rounded-full', r.status === 'success' ? 'bg-ok' : r.status === 'stopped' ? 'bg-warn' : 'bg-danger')} />{fmtDateTime(r.at)}・{r.mode === 'step' ? '逐步' : '模擬'}・{r.steps.length} 節點</summary>
              <div className="mt-1.5 space-y-1 pl-3">{r.steps.map((s, i) => <div key={i}><span>{s.label}</span><span className="text-muted">　{s.note}</span></div>)}</div>
            </details>
          ))}
        </div>
        <p className="text-[10.5px] text-muted mt-3 flex items-start gap-1"><Boxes size={11} className="mt-0.5 shrink-0" />所有執行皆為前端模擬，不會呼叫 CLI；錯誤處理節點的重試次數有上限。</p>
      </aside>
      <TemplateModal open={tplOpen} onClose={() => setTplOpen(false)} onPick={createFrom} />
      <Confirm open={confirmDel} onClose={() => setConfirmDel(false)} title={`刪除「${active.name}」？`} body="工作流與其執行紀錄將被刪除。" danger confirmText="刪除" onConfirm={() => { deleteWorkflow(active.id); setActiveId(workflows.find((w) => w.id !== active.id)?.id ?? null) }} />
    </div>
  )
}

function TemplateModal({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (t?: typeof WORKFLOW_TEMPLATES[number]) => void }) {
  return (
    <Modal open={open} onClose={onClose} eyebrow="Templates" title="工作流模板" width={640}>
      <div className="grid sm:grid-cols-2 gap-3">
        {WORKFLOW_TEMPLATES.map((t) => (
          <button key={t.id} onClick={() => onPick(t)} className="text-left rounded-xl border border-line p-4 hover:border-gold transition">
            <div className="font-serif text-[15px]">{t.name}</div><div className="text-[12px] text-muted mt-1">{t.description}</div><div className="text-[11px] text-gold mt-2">{t.nodes.length} 個節點</div>
          </button>
        ))}
        <button onClick={() => onPick()} className="text-left rounded-xl border border-dashed border-line p-4 hover:border-gold transition"><div className="font-serif text-[15px]">空白工作流</div><div className="text-[12px] text-muted mt-1">從手動觸發開始</div></button>
      </div>
    </Modal>
  )
}

export default function Workflows() {
  return (
    <div>
      <div className="flex items-end justify-between mb-3"><div><div className="eyebrow">The Orrery</div><h1 className="font-serif text-[24px]">自動化工作流</h1></div></div>
      <ReactFlowProvider><Editor /></ReactFlowProvider>
    </div>
  )
}
