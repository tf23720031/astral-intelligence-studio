# AI 星穹事務所 · Astral Intelligence Studio

多 AI 代理協作桌面工作站。預設為**明確標示的示範資料**；本機 Bridge 可選擇性偵測已登入的官方 CLI、讀取真實額度並在獨立 AI 聊天室發起真實文字對話，不需要 API Key。任務看板、會議及排程執行仍為示範。

![工作室總覽](docs/screenshot-light.png)
![夜間星象圖書館](docs/screenshot-dark.png)
![AI 團隊](docs/screenshot-team.png)

## 啟動

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 產出 dist/
```

## 真實 CLI 額度監控（第 1 階段）

額度監控只讀取各家**官方 CLI** 的狀態與額度；監控本身不會送出模型提示詞、執行專案任務、登入或購買額度。只有使用者在獨立聊天室手動送出訊息才呼叫模型。

1. 依各家官方安裝說明安裝 Codex CLI、Claude Code、Google Antigravity CLI。
2. 使用各自官方指令登入訂閱帳號：`codex login`、`claude` 後使用 `/login`、`agy login`。不要將 API Key 或任何登入憑證輸入本應用。
3. 專案根目錄同時開啟兩個終端機，執行：

   ```bash
   npm install
   # 終端機 A
   npm run bridge
   # 終端機 B
   npm run dev
   ```

4. 開啟 http://127.0.0.1:5173/settings → CLI 連線設定 → 開啟「真實額度」→ 更新所有額度。
5. 每五分鐘更新啟用自動更新的成員。關閉真實額度可回到明確標記的示範模式。

| 服務 | 真實資料來源 | 限制 |
|---|---|---|
| Codex | 官方 `codex app-server` 的 `account/read`、`account/rateLimits/read` | 限 ChatGPT 訂閱登入。依實際回傳的額度視窗顯示，不重複計算 |
| Claude | 官方 `claude auth status`、選用 Statusline 快取 | 用量需要包含 `rate_limits` 的 Statusline 更新；不是即時輪詢 |
| Antigravity | `agy login --status`、`agy usage --json` | 需 v1.5.22+；支援 v1.6.1 實際回傳的共享模型群組額度（remaining_fraction × 100）及明確百分比欄位；未知格式或僅計數的額度會顯示無法讀取 |
| GPT Dot／本地模型 | 尚未實作 | 不顯示假用量 |

### Claude Statusline 選用設定

若希望工作站顯示 Claude 帳號的剩餘額度，可在 Claude Code 官方 Statusline 設定中手動使用 **絕對路徑**：

```json
{
  "statusLine": {
    "type": "command",
    "command": "node \"C:/your-project/astral-intelligence-studio/bridge/claude-statusline.mjs\""
  }
}
```

將範例路徑替換為自己的路徑。既有設定請先備份並合併，不要直接覆蓋其他設定；如已使用其他 statusline，請自行整合。此 helper 僅寫入有效的額度視窗及擷取時間至 `~/.astral-studio/claude-quota.json`，不保存其餘 stdin 欄位，也不會要求額外模型回覆。Claude 在首次回覆前可能沒有額度欄位；快取逾期後畫面會隱藏數值。切換 Claude 帳號時請刪除這份快取並重新取得，以免將舊帳號的額度誤認為現有帳號。

Bridge 僅監聽 127.0.0.1:7820。額度 GET 路徑保持唯讀；聊天室使用同源 JSON POST、每次 Bridge 啟動的新授權 token、固定 CLI 參數及 stdin。請勿透過公開網域或反向代理暴露此端口。靜態部署仍可使用示範模式。

```bash
npm run test:bridge
npm run build
```

官方參考：[Codex App Server](https://learn.chatgpt.com/docs/app-server)、[Claude Statusline](https://code.claude.com/docs/en/statusline)、[Antigravity quotas](https://antigravity.google/docs/cli/commands/usage/)。

## AI 聊天室（獨立平行文字對話）

首頁即可看到 5 小時 / 每週剩餘及重置時間；沒有回傳的期間標示未提供，過期值不會被當作新額度。從首頁或左側「AI 聊天室」進入；先開啟真實額度監控並確認三家已登入。三組輸入分別送出，或使用「送出全部」同步發送各自的草稿。可個別停止或全部停止。每位 AI 有獨立的對話脈絡，同一 AI 一次只允許一個請求，最多等待 5 分鐘。網頁對話紀錄為本次頁面會話記憶，重新整理後清空；CLI 本身可能依官方設定留存紀錄。此版使用官方 CLI headless 模式，會消耗對應訂閱額度，而非自動使用 API Key。每次使用獨立暫存工作區及 CLI 限制模式（Codex read-only、Claude plan 且禁用內建工具、Antigravity plan / strict / sandbox）；不接受指定專案路徑、任意指令或自動核准。使用者已設定的 CLI、作業系統及版本仍需本機驗證。尚未提供直接修改專案檔案、跨 AI 自動交接及排程。

## 頁面

| 路由 | 功能 |
|---|---|
| `/` | 工作室總覽：星穹舞台（去背立繪、多邊形碎片背板、滑鼠與捲動視差、跑馬燈）與角色檔案卡（沉浸式／精簡模式）、可拖曳排序的 Bento 區塊、自然語言派發 |
| `/chat` | 三個 AI 獨立文字對話，平行執行、各自停止 |
| `/team`、`/team/:id` | AI 團隊與員工檔案：全身／半身／Q 版／設定圖、縮放拖曳、替換素材、權限、系統指令、額度監控 |
| `/projects`、`/projects/:id` | 專案 CRUD、封存、複製；看板、甘特圖、文件、知識庫、會議、決策、測試、交付、Git |
| `/tasks` | 九欄拖曳看板、七種任務模式、依賴檢查、步驟驗收、有限重試 |
| `/meeting` | AI 會議室：八種模式、輪次、發言佇列、插話、中止、總結、轉為任務、Markdown／附件／搜尋 |
| `/workflows` | React Flow 工作流：17 種節點、框選、複製、群組、模板、模擬測試、逐步執行 |
| `/schedule` | 月曆、週曆、每日清單、時間軸；單次／每日／每週／每月／自訂週期 |
| `/memory` | 共用記憶：九種類型、存取權限、私人設定（預設私人）、版本紀錄 |
| `/files` | 檔案樹、預覽、編輯、上傳、重新命名 |
| `/usage` | 用量報表（各平台額度不相加）、表格檢視 |
| `/activity` | 終端機風格執行紀錄，自動遮蔽憑證 |
| `/settings` | 外觀與動效、CLI Adapter、Live2D 設定、資料匯出入、架構說明 |

快捷鍵：`Ctrl/⌘ + K` 全域搜尋。

## 視覺與動畫

- **角色素材**：`public/characters/` 內的全身與半身原畫皆為使用者提供，依原始比例顯示、不拉伸。`*-cutout.webp`（去背全身）與 GPT、Claude 的 Q 版貼紙是以 [rembg](https://github.com/danielgatis/rembg)（`birefnet-general-lite`、`isnet-anime` 模型）從原畫去背裁切而成。
- **捲動動畫**：`src/components/ScrollFX.tsx` 以 GSAP ScrollTrigger 提供全站屬性式動畫：`data-reveal`（up／left／right／clip／scale／tilt）、`data-parallax`、`data-spin`、`data-count`；頂層卡片自動批次淡入，頂部有捲動進度條。
- **CSS 關鍵影格**：漂浮、軌道旋轉、多邊形 `clip-path` 變形、跑馬燈、星點閃爍、虛線流動、貼紙擺動（見 `src/index.css` 的 Polygon kit 區段）。
- 系統設定中的「降低動態效果」或作業系統的 reduce motion 會停用以上動畫。

## 架構

```
src/
  types/            完整型別定義
  data/             示範資料、工作流模板
  store/            Zustand（persist → localStorage）
  services/
    adapters.ts     CLI Adapter 介面（Codex / Claude Code / Antigravity / GPT Dot 待確認 / 本地模型）
    live2d.ts       Live2D Cubism + PixiJS 渲染介面（預留，目前為靜態立繪）
    simulator.ts    示範模式事件模擬
  components/       共用元件與版面
  pages/            各頁面（lazy load）
```

現有：Node.js 本機 Bridge、獨立文字聊天室與 Vite HTTP proxy。預留：Electron 封裝、SQLite、專案任務執行與事件串流。

## 誠實標示原則

- 額度來源區分：即時、快取、示範、未登入、未連線、無法讀取、待串接；非 live／cached／demo 時不顯示數字。
- ChatGPT 與 Codex 共用額度只計一次；跨平台額度百分比不相加。
- 莓寶 GPT Dot 標示為待串接，不可派發、不顯示額度。
- 角色為靜態立繪（含去背版本），不宣稱是 Live2D 模型。
- 排程為前端模擬，關閉應用程式後不會執行。
- 任務進度依已完成步驟計算。
