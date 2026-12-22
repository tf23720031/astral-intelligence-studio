# AI 星穹事務所 · Astral Intelligence Studio

多 AI 代理協作桌面工作站（前端版本）。所有資料皆為**明確標示的示範資料**，不需要 API Key，也沒有真實帳號驗證。

![工作室總覽](docs/screenshot-light.png)
![夜間星象圖書館](docs/screenshot-dark.png)
![AI 團隊](docs/screenshot-team.png)

## 啟動

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 產出 dist/
```

## 頁面

| 路由 | 功能 |
|---|---|
| `/` | 工作室總覽：星穹舞台（去背立繪、多邊形碎片背板、滑鼠與捲動視差、跑馬燈）與角色檔案卡（沉浸式／精簡模式）、可拖曳排序的 Bento 區塊、自然語言派發 |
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
    adapters.ts     CLI Adapter 介面（Codex / Claude Code / Antigravity / Lucian · Muse / 本地模型）
    live2d.ts       Live2D Cubism + PixiJS 渲染介面（預留，目前為靜態立繪）
    simulator.ts    示範模式事件模擬
  components/       共用元件與版面
  pages/            各頁面（lazy load）
```

預留：Electron 封裝、Node.js／FastAPI 本機 Bridge（WebSocket）、SQLite、CLI subprocess。

## 誠實標示原則

- 額度來源區分：即時、快取、示範、未登入、未連線、無法讀取、待串接；非 live／cached／demo 時不顯示數字。
- ChatGPT 與 Codex 共用額度只計一次；跨平台額度百分比不相加。
- 第四位成員為盧西安（Lucian · Muse），角色圖為紫髮紫眸畫室形象；額度為示範資料。
- 角色為靜態立繪（含去背版本），不宣稱是 Live2D 模型。
- 排程為前端模擬，關閉應用程式後不會執行。
- 任務進度依已完成步驟計算。
