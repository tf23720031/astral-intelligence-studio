> **v0.3 更新：** 實際執行與桌面啟動方式請見文末「真實協作工作站」。前段原型說明僅供歷史參考。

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

## v0.3 — 真實協作工作站

### Windows 啟動
先在原本執行 `npm.cmd run bridge` 與 `npm.cmd run dev` 的終端按 Ctrl+C。
在專案根目錄雙擊 `start-studio.cmd`，首次會建置並安裝獨立的 Electron 45.8.2（需要網路與磁碟空間）。視窗關閉後仍留在系統匣；右鍵系統匣圖示可切換登入 Windows 自動啟動、重新啟動服務或完全結束。無需管理員權限；安裝位置仍位於專案下。Electron 的使用者快取仍可能在 Windows 使用者資料夾。若不想安裝桌面外殼，可雙擊 `start-browser.cmd`，或沿用兩個 PowerShell 開發方式。背景 Node 服務必須保持執行。不要同時啟動兩份 Bridge。

### 真實功能
- 首頁反映後端任務及官方額度。GPT、Claude、Gemini 使用官方 CLI 登入；每 5 分鐘由後端刷新，並儲存可取得的真實額度歷史。
- 專案建立獨立本機工作區，會議及任務可選專案。共享記憶依專案範圍及成員存取權注入新任務；私人記憶不傳入 AI。每個成功步驟的文字成果自動儲存為 Markdown 及專案記憶。
- 會議按成員順序真實呼叫 CLI，後一位會收到先前成果，1–3 輪後主持人實際整合；會後可追加新一輪指令。每一輪都會消耗對應訂閱額度。
- 工作流為可儲存的順序／並行任務模板，不是任意條件圖或任意命令引擎。排程提供單次、每日、每週及每月；支援人工核准或自動執行，也能排定已儲存的工作流。錯過的排程在重啟時最多觸發一筆，不補跑每個錯過的時間。
- 預設各 AI 產生文字／程式建議並儲存成果，無網路研究工具。只有明確勾選「允許 GPT/Codex」的專案任務才使用 Codex workspace-write 沙盒，在新建的專案 code 資料夾工作。Claude/Gemini 仍限制為文字輸出；不執行任意 AI 生成的 shell 命令、不自動部署、付款、推送 Git。沙盒能力依使用者 CLI/OS 支援；執行失敗會顯示錯誤，不會回退到無限制模式。使用者可自行複製檔案到該工作區；請先備份。
- 後端有每個 AI 一次一任務的佇列、停止、重試（最多兩次）、低額度保留與人工核准。急停會取消未完成任務並暫停排程，無法撤銷已寫出的檔案。普通暫停僅停止新任務。
- 所有業務資料存於專案資料夾 `.astral-data/studio.json`（跟隨你的 E 槽專案），成果在 `projects/<project-id>/outputs`，程式工作區在 `projects/<project-id>/code`。備份整個 .astral-data 目錄即可。舊前端示範資料不當成真實資料匯入。未使用 SQLite 或雲端同步。
- Claude 的 statusline 仍須照前段設定；快取不等於即時額度，重複相同快取不會假裝是新數據。已登入的 CLI 自身管理憑證有效期限；登入失效需本人重新登入。
- 系統時間與排程日期以使用者 Windows 本機時間為準。關機、休眠、服務未執行期間無法運作。
- 桌面版和 Windows CLI 沙盒需要在實際 Windows 電腦驗證；自動化測試使用 fixture CLI。

## v0.4 — 跨裝置私人工作站（Windows 主機）

本機資料仍在 E 槽專案下的 `.astral-data`，不需要另購模型 API。聊天室最近 30 則訊息與回覆狀態由同一個 Bridge 存在 `conversations.json`，各裝置約每 2 秒同步聊天室、每 3 秒同步任務／會議／專案／記憶／排程及通知。關閉手機頁面不會取消已接受的聊天或背景任務。舊版各瀏覽器的對話不會自動合併，原本 localStorage 不會被覆寫。外觀選項及草稿仍是裝置各自設定。主機關機或睡眠時不能連線。

### 首次設定（先備份 .astral-data，關閉舊版服務）

1. 由 https://tailscale.com/download 安裝官方 Tailscale 到 Windows 主機及手機／平板，使用同一個本人帳號登入；確認這些裝置都在同一私人 tailnet。啟用 HTTPS 憑證與 MagicDNS（依官方 Serve 指示）；將 tailnet 存取規則縮限到本人使用的裝置。
2. 在專案根目錄執行 `node scripts/remote-setup.mjs`。輸入主機的完整 MagicDNS HTTPS 網址（例如 `https://computer.example.ts.net`，不要加路徑），以及本人 Tailscale 登入 email。設定只會存入 gitignore 的 `.astral-data/remote-access.json`。
3. 執行 `npm.cmd run build`，使用既有 `start-studio.cmd` 或 `start-browser.cmd` 啟動工作站。若已啟動桌面版，完整重啟背景服務。
4. 在 Windows PowerShell 查看 `tailscale serve status` 確認沒有其他服務佔用 HTTPS 443；不要覆蓋他人的設定。再執行 `tailscale serve --bg http://127.0.0.1:7821`，依官方指引啟用 HTTPS。核對顯示的 HTTPS 網址與第二步一致。
5. 手機在 Tailscale 已連線狀態開啟該 HTTPS 網址，先查首頁額度、建立文字任務、切換裝置看聊天，再用瀏覽器「加入主畫面」或「安裝應用程式」。

**安全邊界：** 7820 是原本本機控制服務，禁止用任何代理或路由器轉送該埠。7821 是新增的僅 loopback 遠端入口，必須只由 Tailscale **Serve** 代理（不要 Funnel、不要公開反向代理、不要開放防火牆或監聽 0.0.0.0）；它驗證 Serve 提供的 Tailscale-User-Login、設定的 HTTPS origin、同源 POST 和 session token。信任主機上的本機程式及官方 Serve；不防已入侵主機或已盜用本人帳號。遠端不允許刪除記錄、程式寫入任務、核准／重試程式寫入任務；文字工作流、會議與排程仍可執行。設定規則須在 Tailscale 管理端另行確認。CLI 原本的隔離依 CLI/OS 沙盒能力而定，不提供任意 shell、Git push、付款、寄信或憑證讀取介面。沒有另外串接 Muse 模型。私人記憶只對授權的**本人**可見，不會自動傳給 AI。

要停止遠端：主機執行 `node scripts/remote-setup.mjs --disable` 並重啟工作站；如需移除代理，在確認該 HTTPS 服務專屬 Astral 後使用 `tailscale serve --https=443 off`，不要重置其他服務。仍可從本機正常使用。PWA 不離線快取私人資料，也沒有背景推播；通知會在開啟的裝置內同步。

官方文件：https://tailscale.com/docs/features/tailscale-serve 、https://tailscale.com/docs/reference/tailscale-cli/serve

## v0.5 — 群組式 AI 會議室

新版「AI 會議室」取代舊版的輪數／主持人表單，不影響獨立 AI 聊天室、任務、工作流、行事曆及既有成果。

- 直接輸入問題，預設 GPT → Claude → Gemini 接續各回覆一次；每位都取得前面的討論及同次提問的先前回覆。每次提問完成後可以繼續問，沒有總輪次上限，也不會自行無限呼叫模型。
- 使用 `@GPT`、`@Claude`、`@Gemini` 指定回覆者（可複選）；點選頭像可加入 @。總結需手動選擇一位 AI，額外呼叫一次。
- 建立不同會議室，可指定關聯專案。全域／目前專案且授權給所有會議成員的共享記憶才會注入。私人記憶、其他專案、未授權全員的記憶不會自動進入群組對話。可手動將 AI 回覆存入共用／專案記憶或轉為待確認的任務。
- 全部會議訊息存在主機 `.astral-data/meetings.json`；初始載入最近 50 則，可載入更早的紀錄（不是總訊息上限）。每次模型請求仍需容納在 CLI 的上下文預算，所以只傳最近的相關討論與部分記憶，不能保證記得所有歷史細節。舊版會議紀錄保留在頁面底部。
- 所有裝置讀取同份會議，約每兩秒刷新；離開頁面不取消已接受的回覆。主機停止／重新啟動時，未完成的討論不會自動重送。每個房間一次處理一則提問；不同房間、獨立聊天室與任務共享各 CLI 的執行鎖。
- 會議內使用官方 CLI 文字模式，不直接執行程式或工具。個別 AI 登入失敗、額度低於保留門檻或 CLI 出錯時會顯示原因並繼續下一位；使用者可稍後 @ 補問。遵守原本訂閱額度、每個 CLI 請求逾時及安全限制。
- 原有 Tailscale Serve 設定不用重做。重新建置後重啟原本的主機 Bridge；Windows 真實訂閱 CLI 仍須在使用者的主機實測。
