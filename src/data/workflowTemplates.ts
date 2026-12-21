import type { Edge, Node } from '@xyflow/react'

export type WFKind =
  | 'manual_trigger' | 'time_trigger' | 'agent' | 'prompt' | 'parallel' | 'condition' | 'meeting' | 'quota_check'
  | 'model_select' | 'file' | 'test' | 'review' | 'human' | 'relay' | 'error' | 'notify' | 'end'

export interface WFNodeData extends Record<string, unknown> {
  kind: WFKind
  label: string
  memberId?: string
  note?: string
  config?: string
  runState?: 'idle' | 'running' | 'ok' | 'fail' | 'skipped'
}

export const WF_KINDS: { kind: WFKind; label: string; group: '觸發' | '代理' | '流程' | '品質' | '輸出'; desc: string }[] = [
  { kind: 'manual_trigger', label: '手動觸發', group: '觸發', desc: '由所有者手動啟動' },
  { kind: 'time_trigger', label: '時間觸發', group: '觸發', desc: '依排程啟動（前端僅模擬）' },
  { kind: 'agent', label: 'AI 代理人', group: '代理', desc: '指派給特定成員' },
  { kind: 'prompt', label: '自然語言指令', group: '代理', desc: '輸入一段指令' },
  { kind: 'model_select', label: '模型選擇', group: '代理', desc: '依條件選擇模型' },
  { kind: 'meeting', label: '會議討論', group: '代理', desc: '多 AI 討論後產出結論' },
  { kind: 'relay', label: '任務接力', group: '代理', desc: '交接給下一位成員' },
  { kind: 'parallel', label: '平行處理', group: '流程', desc: '同時分派多個分支' },
  { kind: 'condition', label: '條件判斷', group: '流程', desc: '依結果分流' },
  { kind: 'quota_check', label: '額度判斷', group: '流程', desc: '額度低於門檻時分流' },
  { kind: 'error', label: '錯誤處理', group: '流程', desc: '捕捉失敗並處理（有限重試）' },
  { kind: 'file', label: '檔案處理', group: '品質', desc: '讀取或寫入檔案' },
  { kind: 'test', label: '程式測試', group: '品質', desc: '執行測試指令' },
  { kind: 'review', label: '審查驗證', group: '品質', desc: 'AI 審查產出' },
  { kind: 'human', label: '人工審核', group: '品質', desc: '等待所有者確認' },
  { kind: 'notify', label: '通知', group: '輸出', desc: '傳送通知' },
  { kind: 'end', label: '完成結束', group: '輸出', desc: '流程結束' },
]

const n = (id: string, kind: WFKind, label: string, x: number, y: number, extra: Partial<WFNodeData> = {}): Node<WFNodeData> =>
  ({ id, type: 'studio', position: { x, y }, data: { kind, label, ...extra } })
const e = (s: string, t: string, label?: string): Edge => ({ id: `${s}-${t}`, source: s, target: t, label, type: 'smoothstep', animated: false })

export const WORKFLOW_TEMPLATES: { id: string; name: string; description: string; nodes: Node[]; edges: Edge[] }[] = [
  {
    id: 'tpl_feature', name: '功能開發接力', description: '研究 → 架構與實作 → 測試 → 交叉審查 → 人工審核',
    nodes: [
      n('a', 'manual_trigger', '開始', 0, 120),
      n('b', 'agent', 'Gemini 需求研究', 220, 120, { memberId: 'gemini' }),
      n('c', 'quota_check', 'Claude 額度 > 30%？', 460, 120, { config: 'claude:30' }),
      n('d', 'agent', 'Claude 實作', 700, 40, { memberId: 'claude' }),
      n('d2', 'relay', '轉交 GPT 實作', 700, 220, { memberId: 'gpt' }),
      n('e', 'test', '執行測試', 940, 120, { config: 'npm test' }),
      n('f', 'review', 'GPT 交叉審查', 1170, 120, { memberId: 'gpt' }),
      n('g', 'human', '所有者確認', 1400, 120),
      n('h', 'end', '完成', 1620, 120),
    ],
    edges: [e('a', 'b'), e('b', 'c'), e('c', 'd', '充足'), e('c', 'd2', '不足'), e('d', 'e'), e('d2', 'e'), e('e', 'f'), e('f', 'g'), e('g', 'h')],
  },
  {
    id: 'tpl_research', name: '研究查證流程', description: '平行蒐集 → 獨立驗證 → 會議 → 結論寫入記憶',
    nodes: [
      n('a', 'time_trigger', '每日 08:00', 0, 140, { config: '0 8 * * *' }),
      n('b', 'parallel', '平行蒐集', 220, 140),
      n('c', 'agent', 'Gemini 蒐集', 440, 50, { memberId: 'gemini' }),
      n('d', 'agent', 'GPT 蒐集', 440, 230, { memberId: 'gpt' }),
      n('e', 'review', 'Claude 獨立驗證', 680, 140, { memberId: 'claude' }),
      n('f', 'meeting', '研究查證會議', 910, 140),
      n('g', 'notify', '通知所有者', 1140, 140),
      n('h', 'end', '完成', 1350, 140),
    ],
    edges: [e('a', 'b'), e('b', 'c'), e('b', 'd'), e('c', 'e'), e('d', 'e'), e('e', 'f'), e('f', 'g'), e('g', 'h')],
  },
  {
    id: 'tpl_review', name: '程式碼審查', description: '讀取變更 → 兩位 AI 審查 → 條件判斷 → 錯誤處理',
    nodes: [
      n('a', 'manual_trigger', '開始', 0, 100),
      n('b', 'file', '讀取 diff', 200, 100),
      n('c', 'review', 'Claude 審查', 410, 30, { memberId: 'claude' }),
      n('d', 'review', 'GPT 審查', 410, 180, { memberId: 'gpt' }),
      n('e', 'condition', '皆通過？', 630, 100),
      n('f', 'notify', '通知通過', 850, 30),
      n('g', 'error', '退回修正（最多 2 次）', 850, 180),
      n('h', 'end', '完成', 1060, 100),
    ],
    edges: [e('a', 'b'), e('b', 'c'), e('b', 'd'), e('c', 'e'), e('d', 'e'), e('e', 'f', '是'), e('e', 'g', '否'), e('f', 'h'), e('g', 'h')],
  },
]
