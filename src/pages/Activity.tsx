import { ShieldCheck } from 'lucide-react'
import { useStudio } from '../store/useStudio'
import { LogStream } from '../components/LogStream'
import { PageHeader } from '../components/ui'
import { LOG_KIND_LABEL, LOG_KIND_TONE } from '../lib/labels'
import type { LogKind } from '../types'
import { cn } from '../lib/utils'

export default function Activity() {
  const logs = useStudio((s) => s.logs)
  const kinds = Object.keys(LOG_KIND_LABEL) as LogKind[]
  return (
    <div>
      <PageHeader eyebrow="The Chronicle" title="活動紀錄" desc="終端機風格的事件監控：AI 回覆、工具呼叫、指令執行、檔案讀寫、測試、交接、額度更新與錯誤警告。" />
      <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-12 gap-2 mb-4">
        {kinds.map((k) => (
          <div key={k} className="rounded-xl bg-[#191920] border border-black/30 px-3 py-2">
            <div className={cn('text-[10.5px] font-mono', LOG_KIND_TONE[k])}>{LOG_KIND_LABEL[k]}</div>
            <div className="font-display text-[22px] text-[#E6E2D8] leading-none mt-1 tabular-nums">{logs.filter((l) => l.kind === k).length}</div>
          </div>
        ))}
      </div>
      <div className="card p-4 h-[calc(100vh-330px)] min-h-[460px] flex flex-col"><LogStream className="flex-1" /></div>
      <p className="flex items-center gap-1.5 text-[12px] text-muted mt-3"><ShieldCheck size={13} className="text-ok" />紀錄寫入前會自動遮蔽 API 金鑰、權杖、密碼與 Cookie 等敏感憑證；複製與匯出內容同樣經過遮蔽。</p>
    </div>
  )
}
