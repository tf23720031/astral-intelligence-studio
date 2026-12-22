/* 模擬回覆：未連接 CLI 前，用於對話與會議的示範內容，畫面會標示「模擬」 */
import type { MeetingMode } from '../types'

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

const VOICE: Record<string, { open: string[]; style: (topic: string) => string[] }> = {
  gpt: {
    open: ['我先整理目前的狀況。', '從統籌的角度來看：', '我把這件事拆成三步：'],
    style: (t) => [
      `針對「${t}」，建議先定義驗收條件，再決定由誰執行。\n\n1. 釐清目標與範圍\n2. 指派研究給 Gemini、實作給 Claude\n3. 我負責整合與交接`,
      `目前的依賴關係如下：\n\n| 步驟 | 負責 | 前置 |\n|---|---|---|\n| 研究 | Gemini | — |\n| 實作 | Claude | 研究 |\n| 整合 | GPT | 實作 |`,
      `我可以把「${t}」建立成接力任務，並設定最多重試 2 次。需要我直接建立嗎？`,
    ],
  },
  claude: {
    open: ['我看了一下，', '從實作角度補充：', '有一個風險需要先指出：'],
    style: (t) => [
      `「${t}」的關鍵在資料流。建議先寫介面：\n\n\`\`\`ts\ninterface Result { ok: boolean; summary: string }\nexport async function run(input: string): Promise<Result> {\n  // 先驗證輸入，再執行\n  return { ok: true, summary: input }\n}\n\`\`\`\n\n確認介面後我再開始實作。`,
      `我不建議一次做完全部。先做最小可驗證版本，跑過測試再擴充，比較容易定位問題。`,
      `> 審查意見：目前缺少錯誤處理分支。\n\n建議在失敗時回報原因並停止，不要自動無限重試。`,
    ],
  },
  gemini: {
    open: ['我查證了一下，', '補充一些資料：', '先說明可信度：'],
    style: (t) => [
      `關於「${t}」，我整理了三個方向，並標註查證狀態：\n\n- **方向 A**：已查證（官方文件）\n- **方向 B**：推測，需要更多來源\n- **方向 C**：無法確認`,
      `我會用獨立驗證的方式重新檢查，不參考其他成員的結論，完成後再比對差異。`,
      `如果需要圖片或圖表分析，我可以處理多模態資料，但需要先取得檔案讀取權限。`,
    ],
  },
}

export function mockReply(memberId: string, topic: string): string {
  if (memberId === 'lucian') return '結論先說：這件事我接了。細節我查證完再回報你，不用你盯著。'
  const v = VOICE[memberId]
  if (!v) return `收到「${topic}」。（本地模型尚未設定推論伺服器，此為模擬回覆）`
  return `${pick(v.open)}\n\n${pick(v.style(topic.slice(0, 30) || '這個議題'))}`
}

const MODE_LEAD: Record<MeetingMode, string> = {
  brainstorm: '提出一個新點子：', free: '', debate: '我持不同立場：', project_review: '審查重點：', code_review: '程式碼審查：',
  research_verify: '查證結果：', vote: '我的投票與理由：', moderated_summary: '',
}

export function mockMeetingTurn(memberId: string, mode: MeetingMode, topic: string, round: number): string {
  const lead = MODE_LEAD[mode]
  if (mode === 'vote') return `${lead}我投 **方案 ${['A', 'B', 'C'][(memberId.length + round) % 3]}**。\n\n- 優點：風險較低、可逐步驗證\n- 缺點：初期速度較慢`
  return `${lead ? `${lead}\n\n` : ''}${mockReply(memberId, topic)}`
}

export function mockSummary(topic: string, names: string[]): string {
  return `### 會議總結：${topic}\n\n**參與者**：${names.join('、')}\n\n1. 先定義驗收條件，再分派工作\n2. 研究與實作分離，並加入交叉審查\n3. 所有任務設定最大重試次數，不無限執行\n\n> 以上為模擬會議產生的示範總結，可轉為工作任務。`
}
