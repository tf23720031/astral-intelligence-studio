/* ───────────────────────────────────────────────
 * Live2D Cubism 渲染介面（預留）
 *
 * 目前角色以上傳的靜態設定圖展示，並非可操控的 Live2D 模型。
 * 未來整合方式：PixiJS + Live2D Cubism SDK for Web（例如 pixi-live2d-display 類型的封裝），
 * 由 Live2DStage 元件在 <canvas> 上載入 *.model3.json 與動作檔。
 * ─────────────────────────────────────────────── */
import type { MemberState } from '../types'

/** 角色狀態 → 動作組名稱（對應模型 motions 設定） */
export const MOTION_MAP: Record<MemberState, { group: string; desc: string }> = {
  idle: { group: 'Idle', desc: '自然呼吸、眨眼與頭髮輕微擺動' },
  working: { group: 'Work', desc: '閱讀文件、操作電腦' },
  thinking: { group: 'Think', desc: '閉眼、托腮或觀察懸浮資料' },
  meeting: { group: 'Talk', desc: '說話與自然表情變化' },
  researching: { group: 'Research', desc: '翻閱書籍與使用專屬道具' },
  done: { group: 'Happy', desc: '微笑或簡短慶祝' },
  failed: { group: 'Frown', desc: '皺眉、出現錯誤提示' },
  waiting_quota: { group: 'Rest', desc: '坐下休息或睡覺' },
  offline: { group: 'Offline', desc: '角色呈現離線狀態' },
}

export interface Live2DRenderer {
  readonly ready: boolean
  mount(canvas: HTMLCanvasElement): Promise<void>
  loadModel(modelPath: string): Promise<void>
  playMotion(state: MemberState): void
  setScale(scale: number): void
  setPosition(x: number, y: number): void
  setMuted(muted: boolean): void
  setAnimationsEnabled(on: boolean): void
  lookAt(x: number, y: number): void
  destroy(): void
}

/** 未載入 SDK 時的空實作：不做任何事，介面維持靜態立繪 */
export class StaticPortraitRenderer implements Live2DRenderer {
  readonly ready = false
  async mount() {}
  async loadModel() { throw new Error('Live2D Cubism SDK 尚未整合；目前為靜態立繪展示。') }
  playMotion() {}
  setScale() {}
  setPosition() {}
  setMuted() {}
  setAnimationsEnabled() {}
  lookAt() {}
  destroy() {}
}

export const createRenderer = (): Live2DRenderer => new StaticPortraitRenderer()
