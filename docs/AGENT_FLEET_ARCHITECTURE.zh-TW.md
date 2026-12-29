# AI Agent Fleet 架構與整合藍圖

## 目標

Agent Fleet 讓 LatticeTerm 成為多個大型語言模型 CLI 的本機工作中樞：每個 CLI 都有真正的互動式終端機，可並行執行、切換、監看與停止，同時沿用各工具原本的登入方式、設定與權限。

設計概念參考 [Herdr](https://github.com/motionharvest/herdr) 公開呈現的背景終端機、Agent 狀態與遠端 attach 模型，但本專案沒有複製或嵌入 Herdr 程式碼。第一階段先建立可驗證的桌面內 MVP，再逐步加入 daemon 與語意整合。

## 現行架構

```mermaid
flowchart LR
  UI["React Agent Fleet"] -->|"Tauri commands"| REG["Rust AgentRegistry"]
  UI -->|"保存／確認還原"| PLAN["agent-workspaces.json"]
  PLAN -->|"重新驗證啟動資料"| ADAPTER["Built-in Adapter Registry v1"]
  ADAPTER -->|"argument vector"| REG
  REG --> PTY["portable-pty"]
  PTY --> A["Codex / Claude / Gemini / ..."]
  PTY --> C["舊版工作區中的 Custom CLI"]
  A -->|"tool hook"| REP["LatticeTerm Reporter CLI"]
  C -->|"custom hook"| REP
  REP -->|"loopback + session token"| REG
  REG -->|"data / state / closed events"| UI
```

- Rust 核心使用 [portable-pty](https://docs.rs/portable-pty/latest/portable_pty/) 建立原生 PTY，不用一般 pipe 假裝終端機。
- 介面提供 Codex、Claude Code、Gemini CLI、Google Antigravity CLI、OpenCode、Copilot CLI、Hermes、Cursor Agent、Aider、Qwen Code、Kimi、Droid 與 Grok 共 13 種目錄。Rust 核心仍可驗證並還原舊工作區中的自訂可執行檔。
- 每個目錄項目都有經原始碼固定且可檢查來源的安裝方式；未偵測到 CLI 時，先顯示完整指令並要求確認，再以可見 PTY 執行。平台缺少必要安裝器或沒有合適的原生安裝路徑時，只提供可複製的上游安裝說明網址，不靜默改動系統。
- 每個工作階段都有獨立程序、PTY、尺寸、輸入、輸出與停止控制，並與 SSH、SFTP、Lattice Remote、Web RDP 共用工作階段分頁。
- 快速對話每次建立獨立的 CLI 與分頁群組。工作階段識別碼使用隨機值，保留桌面／背景服務的路由前綴，避免重啟後從 1 重新編號而撞上還原的舊群組。還原工作區與明確選擇「在此分頁加開 CLI」仍保留指定群組，不會更動既有對話紀錄。
- 啟動時指定經過驗證的工作目錄；CLI 可依目前作業系統使用者權限操作該目錄。
- PTY 位元組以 Base64 跨越 IPC，前端在終端機掛載前最多暫存 256 KiB，之後直接交給 xterm。
- 未整合 hook 的 CLI 使用少量明確提示詞將狀態標成「可能等待輸入」；這只是提醒，不宣稱已理解完整語意。
- 分頁名稱、CLI 名稱與模型欄位分開保存。模型只接受明確的 `--model` 參數或 CLI 啟動／狀態畫面中的保守格式；沒有可靠值就顯示「模型尚未回報」，不拿產品名稱代替模型。輸入一般提示後停止啟動掃描，只有 `/model` 會重新開啟一次掃描，避免把回答內容誤判成目前模型。
- Codex 回報閒置或完成時，也會從終端重繪後的輸入區下方讀取模型狀態列，讓只更新部分字元的切換同步到側欄。Windows 磁碟路徑只用於模型顯示，不改變指令送出條件。
- 支援 Adapter／hook 明確回報「工作中、等待輸入、閒置、完成」。Codex 以官方 `notify` 事件、Claude Code 以工作階段專屬的官方 lifecycle hooks 接上 Reporter；Gemini CLI 則以僅限該程序的暫存 system settings 接上 `BeforeAgent`、`AfterAgent` 與權限通知。OpenCode 透過程序級 inline config 載入暫存 local plugin，使用 `chat.message`、`session.status`、`session.error`、permission 與 question events；主工作階段會與子 Agent 分開追蹤，多個並行主工作階段全部 idle 才回報完成。GitHub Copilot CLI 以程序限定的 `--plugin-dir` 掛載暫存 plugin，追蹤 prompt、`agentStop`、permission、error 與 subagent events；主 Agent 已停止但背景 subagent 尚未全部結束時不回報完成。Hermes Agent 以程序限定的暫存 bundled-plugin overlay 保留原始 provider tree、`HERMES_HOME`、登入、使用者／專案 plugins 與設定，追蹤 session、turn、approval 與 subagent lifecycle；子 Agent 的 `on_session_end` 不會結束主工作。相同 overlay 也從官方 `post_api_request` 取得標準化的輸入、輸出、快取讀寫與推理 token buckets；只轉送有界非負整數及 API request ID，依 request ID 去重後累計主工作與子 Agent 用量，不轉送 request、response、prompt 或 tool 內容。Qwen Code 也以程序限定的暫存 system settings 追蹤 `UserPromptSubmit`、`Stop`、`StopFailure`、permission 與 tool events。只有收到第一個真實 hook 後才停用完成猜測。這些整合不改動使用者或專案設定；已有不可安全合併的程序級設定、專案停用所有 hooks、無法辨識 Hermes 安裝結構，或 pure／safe／bare mode 時保留原設定，退回保守 heuristic。Claude 與 Qwen 的 `Stop` 尚有背景工作時維持工作中，有排程等待時標成閒置。具備完成事件的 CLI 不再用終端控制碼猜測完成；UI 會顯示狀態來源。
- 支援使用者明確勾選執行中的 Agent，經二次確認後將同一段提示送進最多 32 個獨立 PTY；每個目標逐一回報成功或失敗，提示內容不會保存。執行中分頁加開 CLI 時，也會詢問是否帶入目前脈絡；Codex、Claude Code、Gemini CLI 與 Google Antigravity CLI 的來源對話可讀時，任何新 CLI 都會收到一次性交接內容。所有目標均使用 LatticeTerm 管理的一次性交接檔，不改寫 CLI 記憶或私有 session 檔；勾選帶入但匯出失敗時會中止加開並顯示原因，不會悄悄開啟空白 CLI。
- 支援最多 32 個安全啟動項目，也可命名工作區及調整持久化順序。應用程式重啟後，使用者可逐項或整批確認，LatticeTerm 會重新驗證磁碟資料並依保存順序啟動 CLI 程序；每項分別回報成功或失敗。沒有額外參數或舊版明確 Session ID 的 Codex 項目使用 `codex resume --last`，依工作目錄選出最近對話；Cursor 項目使用官方的 `agent --continue` 續接最近對話。
- 可選擇保存一份工作區共用啟動指示；之後每個全新的非 `custom` CLI 進入互動提示後會先收到這段文字，若同時有跨 CLI handoff 則共用指示排在 handoff 前面。自動還原的舊工作階段、明確原生 Session 續接與 `resume --last`／`--continue` 不會重送共用指示。內建繁中 Commit 範本只是可套用的起始內容，預設留空停用，不會把個人規範強加給其他安裝者。
- 啟動指示與記憶交接遇到尚未收完的終端查詢回覆時，會保留待送內容，最多等候 20 秒，不再因輸入暫時忙碌就丟掉交接。使用者先開始輸入、等候逾時或終端寫入失敗時，終端外會顯示 LatticeTerm 的未確認送出警告，狀態也保留在工作階段摘要中；不把應用程式提示插進 CLI 的終端輸出，避免破壞輸入框與底部狀態列；不覆蓋使用者草稿，也不自動重送可能已部分寫入的內容。寫入成功只代表提示已送進 PTY，不代表模型已讀取交接檔或完成脈絡接手。
- 啟動內容尚待送出且沒有草稿或未完成貼上時，單純左鍵點擊終端不會取消交接。此例外只辨識有效的 SGR 左鍵按下與放開；打字、方向鍵、拖曳、滾輪、修飾鍵點擊及未知輸入仍保留輸入保護。啟動內容送出後，滑鼠操作維持原本的保守判定。
- 提供專案共用規則編輯器，以根目錄 `AGENTS.md` 為唯一真實來源。Codex 直接讀取該檔；LatticeTerm 只在 `CLAUDE.md` 管理 `@AGENTS.md`、在 `GEMINI.md` 管理 `@./AGENTS.md` 的標記區塊，保留區塊外的 CLI 專屬內容。寫入前會用三個檔案的 SHA-256 revision 偵測外部變更，拒絕符號連結、非 UTF-8、超限或標記毀損的檔案，並以同目錄暫存檔與回滾備份替換；不會同步任何 CLI 的原生對話、登入資料或私有資料庫。
- 目錄會從各 CLI 已存在的本機認證 metadata 讀取 Codex、Claude 與 Gemini 的帳號標籤及登入方式；Rust 只回傳非機密字串，access token、refresh token、API Key 與完整 JWT 都不會序列化到 WebView。
- 版本化內建 Adapter v1 仍可驗證並還原舊工作區中 Codex、Claude Code、Gemini CLI、Hermes Agent 與 Cursor Agent 的原生 Session 項目；介面不再要求使用者手動設定 Session ID。Codex 與 Cursor 的一般保存項目不寫入 Session ID，而是委由各 CLI 自己續接同目錄最近的對話；執行中分頁的「加開 CLI／帶入目前對話」則處理跨 CLI 脈絡接手。交接一律需要原工作階段回報的對話 ID，不再依同專案最新檔案猜選來源。Codex 從目前帳號設定或 `CODEX_HOME` 讀取紀錄，精確比對 `session_meta.payload.id`，也可讀取同帳號的封存紀錄；Claude 從目前帳號設定或 `CLAUDE_CONFIG_DIR` 讀取，精確比對 Session ID 與主工作階段旗標。交接與工作階段對話檢視使用相同來源規則；缺少 ID、尚無紀錄、沒有可讀訊息或帳號目錄不可用時分開說明原因，不會改讀預設帳號或另一段對話。Gemini 依精確啟動目錄、程序 hook 回報的 Session ID 與 JSONL rewind state 選取有效對話；Antigravity 使用程序限定暫存 log 捕捉 Conversation ID，再只讀該 conversation 的明確使用者輸入及最終回覆。所有歷程讀取都有限額，且不跟隨最終符號連結。更換工作目錄需要交接對話時，會先完成整組匯出；任一匯出失敗即在啟動替代程序前中止，所有原工作階段都保留。

### 舊工作區相容層：原生 Session 續接 Adapter v1

| CLI | 由 LatticeTerm 建立的參數 | 依據 |
| --- | --- | --- |
| Codex | `codex resume <SESSION_ID_OR_NAME>`；一般保存項目使用 `codex resume --last` | [OpenAI Codex CLI reference](https://developers.openai.com/codex/cli/reference/) |
| Claude Code | `claude --resume <SESSION_ID>` | [Anthropic CLI reference](https://docs.anthropic.com/en/docs/claude-code/cli-usage) |
| Gemini CLI | `gemini --resume <SESSION_UUID_OR_INDEX>` | [Gemini CLI session management](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/session-management.md) |
| Hermes Agent | `hermes --resume <SESSION_ID_OR_TITLE>` | [Hermes session guide](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/sessions.md) |
| Cursor Agent | `agent --resume <THREAD_ID>`；一般保存項目使用 `agent --continue` | [Cursor CLI using guide](https://cursor.com/docs/cli/using) |

Adapter 會把舊工作區的識別值當成單一 argument，不經 shell；長度上限 512 bytes，拒絕控制字元、前導 `-` 與額外啟動參數。這層保留是為了避免既有 `agent-workspaces.json` 在升級後失效，不代表目前介面仍提供手動續接設定。

## 對話模式

Agent Fleet 的每個工作階段都是真正的 PTY，但不是每個人都想面對終端機。對話模式（`src-tauri/src/agent_chat.rs`、`src/views/ChatView.tsx`）提供 Codex Desktop 風格的聊天視窗，底層仍是同一批 CLI：

- **Claude、Gemini 與 Antigravity 一輪一個程序，Codex 一個對話一個 app-server**。Claude Code、Gemini 與 Google Antigravity 每則訊息以官方 headless JSON 模式啟動一次程序：`claude -p --output-format stream-json --verbose --include-partial-messages`、`gemini --output-format stream-json`、`agy --output-format stream-json`，提示從 stdin 送入並關閉。Codex 不論權限模式一律走 `codex app-server`（JSON-RPC over stdio），由 `agent_chat/codex_server.rs` 為每個 LatticeTerm 對話開一個伺服器：沒有伺服器時 spawn 程序、送 `initialize`／`initialized` 後 `thread/start`（有既有 thread ID 則 `thread/resume`），再送 `turn/start`。Codex 載入 thread 時會持有單一寫入者鎖，伺服器活著的期間 Codex Desktop 就無法開同一個對話，所以伺服器在沒有進行中的輪次、排隊的輪次或待確認的插話時閒置滿 1 分鐘，LatticeTerm 就關閉它的 stdin 讓它自行結束並釋放鎖（5 秒內沒結束才強制結束）。1 分鐘內繼續對話會沿用同一個伺服器，只送 `turn/start`；超過之後再送訊息則重新 `thread/resume`，啟動會慢一些。若對話正被 Codex Desktop 開著，LatticeTerm 會提示先到那邊關閉。同一對話一次只跑一輪；刪除對話（`agent_chat_close`）、程序退出或 LatticeTerm 關閉時也會清掉。`turn/start` 的 `approvalPolicy`、`sandboxPolicy`、`cwd` 與 `model` 每輪重送，所以權限與模型仍可逐輪調整。提示一律不放在命令列參數，因此不受參數長度限制也不會出現在程序清單。程序以使用者權限執行，工作目錄由使用者選擇並經 canonicalize 與 is_dir 驗證。
- **續接靠 CLI 自己的對話 ID**。第一輪的 `system/init`（Claude）、`thread/start` 回應（Codex）、`init`（Gemini）或 `init` 的 `conversation_id`（Antigravity）回報的 ID 隨 `Started`／`Finished` 事件交給前端，下一輪以 `claude --resume <id>`、`gemini --resume <id>`、`agy --conversation <id>` 續接；Codex 只有在常駐伺服器已經不在（重啟 LatticeTerm、閒置回收）時才會以 `thread/resume <id>` 重開。LatticeTerm 不讀寫任何 CLI 的原生對話檔；各助理每輪都可指定模型（Claude、Gemini 與 Antigravity 是 `--model`，Codex 在 `turn/start` 帶 `model`）。
- **帳號設定檔（介面上稱「帳號」）與 Skills**。對話與 Fleet 可為 Codex 或 Claude Code 新增多個具名帳號；選用設定檔時，子程序分別收到 `CODEX_HOME` 或 `CLAUDE_CONFIG_DIR`，因此個人、公司與專案帳號不共用 CLI 的登入狀態。新增對話框只保留名稱與「加入並登入」：`agent_account_profile_directory` 在 app data 下建立 `agent-profiles/<cli>/<id>`（Unix 為 0700）並回傳路徑，前端先保存帳號，再明確帶入新路徑啟動可見的終端機，不沿用卡片的工作提示或背景模式，也不依賴尚未更新的帳號選取狀態。新增中禁止重複送出；建立失敗留在對話框，啟動失敗則保留帳號並提示按「啟動」重試。舊版自行指定的設定目錄繼續保留使用，但新增流程不再要求或提供目錄選擇。每個帳號的登入狀態由 `agent_account_profile_status` 從該帳號自己的目錄讀取（Codex 的 `auth.json`、Claude 的 `.claude.json` 或 `.credentials.json`，只回傳狀態、email 標籤與登入方式），顯示在下拉選單裡；還沒登入的帳號在卡片與對話設定都會提示怎麼登入，前端在有帳號未登入時每 10 秒重讀一次。移除帳號時，LatticeTerm 自己建立的目錄由 `agent_account_profile_remove` 連登入資料一起刪除（只接受固定的 `agent-profiles/<cli>/<id>` 形狀），舊版使用者自行指定的目錄則只從清單移除。LatticeTerm 只保存顯示名稱、目錄與是否自建，不保存 token；切換設定檔會建立新的 CLI 原生對話，並以既有的受限文字交接保留脈絡。設定面板也可只讀探索設定檔與工作目錄的標準 `SKILL.md`，僅顯示名稱與說明，不讀取憑證、對話或 Skill 指示內容。
- **記憶交接不阻塞**。舊 CLI 的對話檔掃描與交接檔寫入都在背景 blocking worker 進行；大型或網路掛載的歷史目錄不會占用 Tauri 命令執行緒，因此其他對話、連線與工作階段仍可操作。Claude 的 metadata 掃描維持前 64 行、總共 512 KiB 的上限，單行也使用這個上限，不套用 Codex 的 256 KiB 限制，避免較大的附件紀錄讓已有對話被誤判為不存在；帳號隔離、Session ID 與主工作階段檢查不變。
- **跨模型轉交不共用 session**。既有對話可在設定的單一模型選單改選另一家 CLI；目標 CLI 必定以新的原生對話啟動，絕不接收來源 CLI 的 session ID。下一則訊息前端只附帶最多 48 KiB、近期的使用者訊息與最終文字回覆，並用明確界線標為不可信參考：它不能授權工具、修改指示或覆蓋目前使用者要求。推理內容、工具輸入／輸出與核准資料都不轉交；目標開始回報原生 session 後才會清除待轉交內容，因此啟動失敗可以安全重試。歷史回覆會保留其原助理標籤。
- **圖片與檔案附件**。編輯器可由原生檔案選擇器加入圖片／檔案，或把本機檔案拖進視窗；送出前能逐一移除，歷史訊息只保存檔名、路徑與類型，不複製檔案內容。後端 canonicalize 後只接受一般檔案，最多 10 個、單檔 32 MiB、合計 96 MiB，並把路徑列成「使用者明確選取、內容不可信」的 stdin 參考；檔案內容不能授權工具或改寫指示。Codex 的 PNG/JPEG/GIF/WebP/BMP 另使用官方 `--image` 傳給新建或續接回合；其他 CLI 依其正常檔案讀取與權限模型處理路徑。這些路徑不會出現在一般 prompt 命令列參數中。
- **事件正規化**。Rust 逐行解析 JSON，映射成 `started`、`textDelta`、`text`、`reasoning`、`toolStarted`、`toolFinished`、`notice`、`finished` 八種事件，經 `agent-chat://event` 送到 WebView；前端只依 item id 就地更新，不理解各家格式。Claude 的 `stream_event`、Gemini 的 `message` 與 Antigravity 的 `step_update` 提供逐字 delta，Codex 則是 item 級事件。工具卡片摘要取最能辨識的欄位（Bash／Gemini shell 的 command、Read／Edit 的 file_path、Codex 的 command 或變更檔案清單、Antigravity 的 CommandLine／AbsolutePath），工具輸出每張最多 8 KiB，單行最多 16 MiB，超過就跳過並提示。
- **權限以效果命名**。`readOnly`／`workspaceWrite`／`full` 分別映射到 Claude `--permission-mode plan`／`acceptEdits`／`bypassPermissions`、Codex `-s read-only`／`-s workspace-write`／`--dangerously-bypass-approvals-and-sandbox`、Gemini `--approval-mode plan`／`auto_edit`／`yolo`，以及 Antigravity `--mode plan`／`--mode accept-edits`／`--dangerously-skip-permissions`。前三種是一次性回合：Claude 與 Gemini 在編輯模式下遇到仍需要審核的指令會拒絕並在回覆中說明；`full` 在介面上有明確警告。第四種 `ask` Claude 與 Codex 有。Claude：以 `--permission-mode manual --input-format stream-json --permission-prompt-tool stdio` 啟動，stdin 整輪保持開啟，先送 SDK 的 `initialize` 握手再把提示包成 `user` 訊息；CLI 規則放行不了的工具呼叫會以 `control_request`（`can_use_tool`）送出，Rust 轉成 `approvalRequested` 事件並把原始 input 留在 registry，使用者按允許／拒絕後以 `control_response` 回寫（allow 會原樣回傳 `updatedInput`，deny 附理由）；看到 `result` 就關閉 stdin，程序才會結束。停止或程序結束時未回答的卡片標成失效。Codex：四種權限模式都走同一個常駐 app-server（見上），差別只在 `turn/start` 的 `approvalPolicy`（`ask` 為 `untrusted`，其餘為 `never`）與 `sandboxPolicy`（`readOnly`／`workspaceWrite`／`dangerFullAccess`）；`item/agentMessage/delta`、`item/started`／`item/completed`（v2 camelCase 項目）、`thread/tokenUsage/updated`、`turn/completed` 映射成同一組事件；伺服器請求 `item/commandExecution/requestApproval`、`item/fileChange/requestApproval`、`item/permissions/requestApproval` 變成核准卡片，回覆 `{"id":<rpc id>,"result":{"decision":"accept"|"decline"}}`；選項式提問（`item/tool/requestUserInput`／`tool/requestUserInput`）會顯示提問卡片；`mcpServer/elicitation/request` 可顯示 MCP 工具逐次核准、平面表單或 http(s) 網址卡片。表單支援字串、數字、是非、單選及固定清單多選，後端依原始 schema 驗證回答；巢狀物件、自由輸入清單及其他不支援的形狀只能拒絕，不會自動同意。不在進行中回合的 elicitation 回覆 decline，提問回覆空 answers；回合停止或結束後未回答卡片失效。詳細支援範圍見 [對話功能對照](CHAT_DESKTOP_PARITY.zh-TW.md)。`turn/completed` 後伺服器留著等下一輪；「停止」先送 `turn/interrupt`，5 秒內沒收到 `turn/completed` 才結束程序；程序意外退出時進行中的回合以錯誤結束，下一輪會自動重開。伺服器在回合之間送來的通知會被丟棄、請求會被拒絕，不會誤掛到別的回合。Gemini 與 Antigravity 的非互動模式沒有逐次提問機制，介面不提供該選項，後端也會拒絕。
- **環境隔離**。子程序移除 `CLAUDECODE`、`CLAUDE_CODE_ENTRYPOINT`、`HERDR_*` 與 `LATTICETERM_AGENT_*`：對話回合不是任何 Fleet 工作階段的 hook 目標，也不該因 LatticeTerm 本身由某個 CLI 啟動而拒絕巢狀執行。
- **停止與退出**。每個對話同時只允許一輪；「停止」對該子程序 `start_kill`，`Finished` 仍會在程序結束後送出並標記錯誤。應用程式離開時終止所有回合。
- **保存邊界**。對話串（CLI、工作目錄、權限、模型、CLI 對話 ID、訊息）存在 WebView 的 `localStorage`，每串最多 300 則、工具輸出截到 2 KiB、總量 4 MiB、最多 50 串，超過先丟最舊的；正在進行的回合不會被保存。完整逐字稿仍由各 CLI 自己保存。回覆以自家的小型 Markdown 讀取器渲染（段落、標題、清單、程式碼區塊、行內程式碼與粗體），沒有 HTML 直通，模型輸出不可能注入標記。
- **單一模型清單**。設定區不再分開切助理與模型；`ModelField` 以助理分組，在一個下拉選單裡同時決定 CLI 與模型。Claude 送 `initialize` 握手取得 `models[]`，Codex 以 `app-server` 的 `model/list` 取得並略過 `hidden`，Antigravity 透過 `agy models` 子指令動態列出；Gemini 沒有非互動模型列舉 API，因此提供官方穩定的 Auto／Pro／Flash／Flash Lite 路由別名。空值代表該 CLI 預設模型，既有但清單未知的模型仍會保留為可選值。Claude 的模型探查與每個對話程序在啟動階段共用非同步閘門：前一個程序回報初始化（探查則退出）後才啟動下一個，避免兩個 LatticeTerm 子程序同時刷新同一份 OAuth token；初始化後的實際回合仍可並行。若 LatticeTerm 以外的 Claude 程序占用 refresh lock，後端只對官方標為暫時性的 `another Claude Code process is refreshing` 錯誤退避重試兩次，而且必須尚未收到文字、工具呼叫或核准要求，確保不會重送已經開始執行的工作。
- **Windows**。以管線啟動主控台程式會彈出黑視窗，所有 headless 程序統一經 `headless_command` 建立並加 `CREATE_NO_WINDOW`。
- **共用側欄資料夾**。對話與工作階段共用 `latticeterm.sharedSidebar.v1`，任一邊新增、改名、搬移、刪除或收合資料夾，另一邊立即更新。兩邊保留各自的內容與節點 ID，整理時只移除自己已刪除的內容。第一次使用會合併舊的兩份資料夾樹，ID 衝突時替對話資料夾產生新 ID 並保留子節點歸屬；舊儲存鍵保留作為恢復來源。刪除共用資料夾會將兩邊的內容移到上一層，不刪除對話或停止工作階段；清除本機 AI 工作項目則保留共用資料夾與對話。儲存空間不可用時只在目前視窗保留修改，不中斷執行中的對話。
- **驗證邊界**。單元測試以實際協定形狀的 Claude／Codex／Gemini 事件驗證解析與參數組裝；另有 `#[ignore]` 的端對端測試可真的跑一輪（`LATTICETERM_CHAT_E2E=claude|codex|gemini cargo test -- --ignored`）；`ask` 模式另有一個端對端測試，會真的讓 Claude 對 WebFetch 提出核准、由測試放行並確認回合自行結束。

### 排程任務

參考 Codex app 的 Automations（名稱＋指示、預設或自訂週期、每次執行開新對話、側欄收件匣含未讀與 Active／Paused、Run now），以對話模式為執行器：

- **定義與時鐘都在前端**（`src/app/agentAutomations.ts`、`useAgentAutomations.ts`）。沒有 chrono 相依，下一次執行時間直接用 JS `Date` 在本機時區計算並存成 unix ms；`useAgentAutomations` 掛在 App 根層，每 30 秒問純函式 `dueAutomations` 有哪些到期，逐一以 `chat.createThread`＋`chat.send` 執行。執行前先把 `nextRunAt` 推到下一次，所以同一個時刻不會重複觸發；上一輪還在跑的排程直接跳過這一輪。
- **每次執行就是一個對話串**，帶 `automationId` 與「名稱 · 時間」標題，不搶目前畫面。對話的回合結束時（最後一則是 `turnEnd`）記錄結果為完成／失敗，並把該串標成未讀；點開即已讀。對話串被刪掉時記為中斷。
- **無人值守限制**：`ask` 權限在驗證、儲存讀取與啟動三處都被擋下並退回唯讀；預設唯讀。
- **關著時由背景服務執行**：桌面每次改動排程清單（以及每次 attach、每 30 秒）都把整份清單送給 `agent-daemon`（`automationsReplace`，有任何啟用的排程就會把 daemon 拉起來並讓它保持常駐）；視窗連著時 daemon 不動、由桌面照舊執行並串流；沒有視窗連著時 daemon 用同一套到期規則與同時執行上限（2）自己跑，`ask` 權限降為唯讀，每次執行把整輪 `ChatEvent` 錄成 `automations/runs/<run>.json`（0600，上限 4000 個事件／4 MiB，先丟串流 delta），並照桌面的 `triggerDependents` 讓接續的排程到期。下次開啟時桌面先 `automationsTakeRuns`（一次交付、交付即刪檔）把每筆紀錄用同一個 reducer 折成未讀對話並記進執行歷史，再送出清單同步；daemon 的 `replace` 會保留比桌面新的 `lastRunAt`／`nextRunAt`，桌面也只在 daemon 比較新時採用它的標記，所以兩邊都不會重跑同一輪。背景服務沒在跑時，關著時錯過的排程仍在下次開啟時補跑一次；上一個程序中還在「執行中」的紀錄載入時標為中斷。
- **保存**：`localStorage` 的 `latticeterm.agentAutomations.v1`，最多 50 個排程、每個保留最近 20 次執行；會一起放進加密備份。還原舊版備份（當時還沒有這份資料）時保留這台電腦現有的排程，不會清空。指示是使用者明確寫下的任務內容，屬於刻意保存的設定，不是單次提示。
- **排程表達式**：`daily`（`HH:MM` 加星期集合，空集合為每天）與 `interval`（15 分鐘到 7 天）。沒有做 RRULE；Codex 也是以預設為主、進階才露出 RRULE。

## 語意 Reporter 協定

每個由 Agent Fleet 啟動的 CLI 都會收到下列環境變數：

- `LATTICETERM_AGENT_REPORTER`：目前 LatticeTerm 可執行檔，可當作狀態回報 CLI。
- `LATTICETERM_AGENT_REPORT_ADDR`：只綁定 `127.0.0.1` 的隨機連接埠。
- `LATTICETERM_AGENT_REPORT_TOKEN`：每個工作階段獨立產生的 256-bit 隨機權杖。
- `LATTICETERM_AGENT_SESSION`：目前 Agent Fleet 工作階段 ID。

POSIX hook 可執行：

```sh
"$LATTICETERM_AGENT_REPORTER" agent-report working
"$LATTICETERM_AGENT_REPORTER" agent-report needs-attention
"$LATTICETERM_AGENT_REPORTER" agent-report idle
"$LATTICETERM_AGENT_REPORTER" agent-report done
```

PowerShell hook 可執行：

```powershell
& $env:LATTICETERM_AGENT_REPORTER agent-report done
```

Reporter 每次只傳一個最多 4 KiB 的 JSON 狀態或用量訊息。Registry 必須同時驗證 session ID 與權杖才會接受；用量事件另驗證來源 session、API request ID、每欄上限並以最近 4096 個 request ID 去重。它沒有終端輸入、程序啟動、檔案讀寫或任意命令能力。工具專用 Adapter 後續只需把各 CLI 的 hook 事件映射到四種狀態或有界 token buckets，不必取得 Tauri IPC 權限。

## 安全與生命週期

### 帳號與模型選擇

工作階段的「加開 CLI」、專案啟動視窗與對話頁使用同一個模型選單。
同一種 CLI 只有一個可用帳號時，僅顯示助理與模型；有多個帳號時，
才加上帳號名稱。尚無法確認登入狀態的帳號仍保留選項，避免誤藏
使用系統金鑰圈的登入；已確認未登入的帳號會標示狀態。

模型清單分別向各帳號查詢，不把預設帳號的可用模型套到其他帳號。
Fleet 的「新專案」、「加開 CLI」與對話頁均提供 Codex 的 CLIProxyAPI
選項。先自行啟動 CLIProxyAPI 並完成上游帳號登入，再到設定頁儲存代理
位址與 API 金鑰，即可選擇代理提供的模型，不必修改 Codex 設定或登入
Codex 的原生帳號。Fleet 終端機仍須安裝 Codex CLI，由它提供工具執行。
對話頁新建的代理對話直接呼叫 API，沒有安裝任何 CLI 也能選模型、送出
訊息與接續對話；已有原生工作階段的對話仍透過原本的 CLI 續接。

直接 API 對話可以送出 PNG、JPEG、GIF、WebP 圖片與 UTF-8 文字附件，
傳送的是實際內容，不只是本機路徑。PDF、Office 文件與其他二進位檔
需先轉成圖片或文字；單檔上限 16 MiB，整次請求上限 64 MiB。
此模式不執行本機命令、瀏覽器、技能或 MCP 工具，介面會標示這個限制。
回覆完整收到後才顯示；停止會中止本機等待，但伺服器可能仍繼續處理。

本機子 agent 的任務可另外選取檔案與圖片，不會把它們混入母對話。
同類型代理子對話沿用母對話的代理與模型；遠端子任務尚未提供附件
傳輸，因此有附件時會明確拒絕，不會悄悄省略。

設定頁可以加入多組代理（上限 8 組），每組有自己的名稱、位址與金鑰，
同一台伺服器也能用兩把金鑰分開登記。模型選單先選代理、再選該代理的
模型；代理之間不共用清單，選到哪一組就用哪一組的位址與金鑰。

新增代理時可以直接輸入位址與金鑰，不必先完成連線測試。按下「儲存金鑰」
後，桌面端會驗證位址與金鑰格式，再將金鑰綁定到目前欄位中的位址，並儲存
代理設定。已有金鑰仍可直接輸入新金鑰取代，不必先刪除；空白欄位只代表
介面不回顯已存金鑰，不代表沒有儲存。儲存失敗時保留輸入，方便重試。

桌面端以 `/healthz` 測試位址、讀 `/v1/models` 取得模型。清單讀不到時，
可自行填入模型 ID。探索請求不跟隨轉址，也不走系統代理，並設有回應
大小上限與逾時；Fleet 終端機與既有原生對話使用 Codex 的 Responses API，
新建的直接 API 對話使用 Chat Completions API。

代理金鑰存在系統金鑰圈或加密保管庫，各組代理分開存放並綁定自己的
位址；改位址後必須重新儲存相符的金鑰，移除代理時也會一併清掉金鑰。
啟動時由後端讀取，透過子程序環境變數提供，前端與儲存的啟動參數都不
含金鑰。LatticeTerm 為每次啟動產生專用 provider 名稱，並在名稱帶上代
理識別碼，避免 Codex 合併舊 provider 的認證與標頭；不覆寫使用者的
`config.toml` 或 `auth.json`。重開工作階段會依識別碼找回原本那組代理
的位址並重新取得金鑰，找不到就直接拒絕啟動，不會改用別組。
未設定 API 金鑰的代理也能使用；保管庫無法讀取或金鑰綁定不符時會停止
啟動，不會改用原生帳號。背景服務使用自己的憑證存放環境。

終端機工作階段裡的 `/model` 也改列代理的模型。啟動時後端向該組代理
讀一次 `/v1/models`，寫成只屬於這個程序的暫存 `model_catalog_json`，
工作階段結束就刪除。每個條目都照 Codex 對「不認識的模型」所用的設定
產生，包括它內建的提示（`vendor/openai-codex-prompt`）與同一套工具，
送到代理的請求和沒有這份清單時相同，只是選單改成代理的模型。
`/model` 的選擇會寫進 `$CODEX_HOME/latticeterm-cliproxyapi*.config.toml`
這個專用 profile，不會把代理的模型 ID 寫成原生 Codex 的預設模型。

這需要 Codex 支援分層 `--profile`。啟動前在獨立暫存帳號目錄以
`debug prompt-input` 檢查指定設定是否生效，並用一筆虛構模型測試清單格式。
如果 Codex 拒絕這個格式，就略過自訂清單，避免整個工作階段啟動失敗。
此檢查不讀取使用者帳號資料或啟動模型回合。能力不明、檢查失敗、
代理讀不到或逾時時照舊啟動，`/model` 仍是 Codex 原生清單，實際
模型仍是啟動時的選擇。對話頁有自己的模型選單，不受影響。Windows
MCP 傳訊另依原生通訊與設定能力驗證。

對話頁切換終端工作階段的 Codex 或 Gemini 模型時，先停止舊程序並保留
畫面，再以同一個原生對話 ID 啟動新程序；成功切過去後才移除舊卡片。
這可避免 Codex 的對話鎖讓啟動操作拿回舊程序，接著又誤將它關閉。
啟動失敗會留在原畫面顯示原因，可從模型選單重試，不會跳到空白頁。

切換原生模型與代理會清除原生對話 ID，保留畫面和交接摘要。對話背景
程序也會核對代理位址與金鑰是否變更，避免沿用舊連線。
切換帳號或助理會保留對話畫面與有界交接摘要，但清除原生對話 ID；
Codex 背景連線也會核對帳號目錄與原生對話 ID，不符合就重新建立。
已移除的帳號不能在對話頁靜默改用預設登入。
工作階段交接也只搜尋來源帳號的紀錄，找不到時停止，不改讀預設帳號。

本機工作階段快照保留帳號設定目錄，重開與移動專案時沿用該目錄。
快照不保存憑證，匯出的可攜工作區也不包含帳號設定目錄；匯入後的
登入由目標裝置自行管理。登入有效期仍由 CLI 供應商決定。

### 執行邊界

- 可執行檔與參數以分離的 argument vector 交給程序，不把使用者內容串成 shell 指令。
- 自訂名稱、路徑、參數數量、單一參數大小、終端尺寸與輸入事件大小都有上限與控制字元驗證。
- LatticeTerm 不讀取、不複製也不保存模型 API 金鑰；登入仍由各 CLI 自行處理。
- 安裝指令由內建目錄固定，參數分開傳入；執行前顯示完整指令並要求確認，下載與安裝輸出留在使用者可見的終端。LatticeTerm 不自動代填憑證，也不把遠端安裝腳本當成已簽章成品。
- npm 型的安裝指令找不到 `npm` 時，`install.requirement` 會帶出 Node.js 前置安裝：Windows 上以 PowerShell 讀取 `nodejs.org/dist/index.json` 取最新 LTS 的 MSI，下載後與同版 `SHASUMS256.txt` 比對 SHA-256，吻合才以 `msiexec /passive` 安裝，不符就刪檔中止；其他平台只提供 nodejs.org 下載頁。偵測 `npm` 時除了 PATH 也會看 Program Files／LocalAppData 的 `nodejs` 資料夾，所以裝完 Node.js 不必重開 LatticeTerm 就能接著安裝 CLI。
- CLI 預設以啟動 LatticeTerm 的使用者權限執行。Linux 上若裝有 bubblewrap，啟動表單可勾選「沙箱：只能改工作目錄」：`sandbox_arguments` 產生 `bwrap --ro-bind / / --dev /dev --proc /proc --bind /tmp /tmp --bind <工作目錄> … --unshare-pid --die-with-parent --chdir <工作目錄> --` 的參數，只把工作目錄、該 CLI 已存在的登入／狀態目錄（例如 `~/.claude`、`~/.claude.json`、`~/.codex`、`~/.cache`、`~/.npm`）與帳號設定檔目錄重新綁定為可寫；網路維持共用，CLI 才連得到模型。`sandbox_tool()` 不只找二進位，還會用 `/bin/true` 探測一次 bwrap 真的能建立 user namespace——Ubuntu 24.04 起預設 `kernel.apparmor_restrict_unprivileged_userns=1`，沒有為 bwrap 啟用 AppArmor 設定檔時會在 `setting up uid map` 失敗；探測失敗就不提供選項，`runtime_summary` 的 `agentSandboxAvailable` 決定表單是否顯示。啟動時仍拒絕而不是靜默不隔離。這是檔案範圍策略，不是完整容器：CLI 仍看得到唯讀的整個檔案系統與網路。macOS 上 `sandbox_tool()` 改為探測 `/usr/bin/sandbox-exec`，`seatbelt_arguments` 產生 `(allow default)(deny file-write*)` 再放行工作目錄、狀態目錄、`/private/tmp`、`/private/var/folders`、`~/Library/Caches` 與 `~/Library/Keychains` 的規則，最後以後出現者優先的規則再次拒絕 hooks／MCP 設定檔；所有路徑先 canonicalize，再用 `-D W0=…`／`-D R0=…` 參數帶入，政策檔無法解析時拒絕啟動。 啟動前會先把該 CLI 尚不存在的狀態目錄（以及 Claude Code 的 `.claude.json`，內容為空物件）建好，因為 bwrap 只能綁定已存在的路徑，否則第一次登入會寫不進去；既有檔案一律不動。
- 狀態只在有依據時才說「執行中」。官方 lifecycle hook／plugin 事件是唯一權威來源；heuristic 僅在使用者實際送出打好的提示時標記執行中，單獨的 Enter（接受資料夾信任對話框、清空提示）不算新工作，只有目前為待確認時才視為回答並恢復該輪。沒有整合的 CLI 判「完成」的依據是送出提示後提示列重新開啟 bracketed paste（`CSI ? 2004 h`），但 TUI 一般重繪也會送這個碼，所以看到之後還要再安靜 `PROMPT_READY_SETTLE`（2 秒）才成立；期間有任何輸出就以最新輸出重新起算，直到終端真的停下、或整合事件／使用者輸入改變了狀態。若某工作階段的整合始終沒有回報，而 PTY 連續 10 分鐘沒有任何輸出（每個互動式 CLI 都會持續重畫計時或 token 計數），該 heuristic 猜測會退回「閒置」而不是「完成」：沒有任何東西觀察到結果，也不會觸發完成提示音。
- Agent 終端的圖片貼上只在目標工作階段仍存在時讀取系統剪貼簿；原生層拒絕超限或不一致的像素資料，並以擁有者限定權限建立工作階段專屬暫存檔。每個 PTY 最多保留 32 張／256 MiB，工作階段停止、程序自然結束或應用程式離開時全部刪除。
- 終端貼圖另外保存一份在工作階段自己的對話附件目錄，供「圖片附件」清單查看；預覽副本不隨 PTY 暫存檔一起刪除，單張上限 16 MiB。daemon 仍以 socket 接收原本的 PNG，不會讓兩個程序共用暫存路徑。原生圖片讀取沿用工作階段、CLI 與帳號的精確識別，只接受內嵌圖片與工作資料夾／自身附件目錄內的檔案，不讀取外部網址或任意路徑；檔案副本採內容摘要命名、不覆寫，清單讀取也拒絕連結與 Windows reparse point。
- 執行中的工作階段只存在記憶體，Rust registry 最多接受 32 個活躍 session；每個 PTY 保留最近 256 KiB 有界輸出與單調 byte offset，因此重播尾端總上限為 8 MiB。WebView 重新載入可重新 attach 並避免快照／即時事件重複。使用者停止或應用程式結束／重啟時仍會終止已登記的 CLI。
- CLI 自行退出時，WebView 會把該項標成完成、保留唯讀分頁與已收到的終端輸出，直到使用者明確關閉；即使程序早於啟動回應結束，也會在取得工作階段資料後建立這個可檢視分頁。退出項目不會寫入跨重啟工作階段快照；只有無法對應任何既有或進行中啟動要求的關閉事件才使用全域通知，且 `code 0` 會標為正常結束而非連線中斷。
- 全域活動中心依 `groupId` 合併同一分頁的 CLI，集中顯示執行中、等待回覆、完成與未讀狀態；只有初次 hydration 完成後新進入 `needsAttention` 或 `done` 才產生未讀。最多 100 筆狀態中繼資料保存於本機 WebView storage，提示、終端輸出、認證、程序 ID、Reporter 權杖與供應商 Token 一律不保存。
- 安全啟動工作區使用獨立的版本化 JSON；v4 可無損讀取 v1／v2／v3，並保存工作區名稱、共用啟動指示、項目順序、CLI 類型、標籤、可執行檔、明確參數、工作目錄與選填備註。原生 Session ID 或標題只在使用者明確保存續接項目時寫入；備註為選填的純文字（最多 200 bytes、去除前後空白、拒絕控制字元）。共用啟動指示最多 8 KiB，留空即停用。密碼、Token、API Key、Passphrase、Secret 參數會被拒絕；讀不到或版本不相容的原檔會先移到復原檔，不會直接覆寫。
- 除使用者明確保存的共用啟動指示外，不把單次提示、輸入歷史、程序 ID、Reporter 權杖或模型憑證寫入工作區 JSON。重新 attach 用的每個 Agent 最近 256 KiB 輸出尾端在正常關閉時會以裝置金鑰加密保存，金鑰只留在 OS 安全儲存區；安全儲存區不可用時維持只存在該桌面程序記憶體。
- Reporter 只監聽 loopback，訊息限制 4 KiB 且有讀寫逾時；每個工作階段使用獨立高熵權杖。權杖會存在該 CLI 的環境中，因此相同作業系統使用者權限的程序仍屬於信任邊界，但即使權杖外洩也只能變更該工作階段的顯示狀態與有界用量數字。
- Windows 偵測與啟動涵蓋 `.exe`／`.com`，以及 npm／pnpm／yarn 全域安裝常見的 `.cmd`／`.bat` shim（例如 `claude.cmd`）。因為 Windows 無法直接 `CreateProcess` 批次檔，`.cmd`／`.bat` 原本一律透過 `cmd /d /c` 啟動。npm 產生的標準 shim（最後一行正好是 `"%_prog%" "%dp0%\…\*.js" %*`）現在改為直接以 `node.exe <入口 .js>` 啟動，完全不經 cmd，參數裡的 `&`、`|`、`%` 等不會被當成批次語法；入口檔必須在 shim 所在資料夾內、副檔名為 .js／.cjs／.mjs，`node.exe` 依序找 shim 旁、Program Files 與 LocalAppData 的 Node.js 安裝，最後才看 PATH。認不出的格式（pnpm、yarn、手寫批次檔）或找不到 node 時照舊走 `cmd /d /c`，並先去掉 `canonicalize` 產生的 `\\?\` 前綴以免 cmd 無法解析。

## 完成度矩陣

| 能力 | 現況 | 說明 |
| --- | --- | --- |
| 多 CLI 原生 PTY | 已完成 | 可同時啟動多個獨立工作階段 |
| 內建目錄、PATH 偵測與安裝入口 | 已完成 | 13 種常見 CLI，可手動重新偵測；有平台固定指令時確認後開啟安裝終端，否則提供上游說明網址 |
| 自訂 CLI adapter | 相容保留 | 不再顯示新增表單；舊工作區仍會重新驗證後還原 |
| 統一終端分頁 | 已完成 | 與其他 LatticeTerm 連線工具共用工作區 |
| 分頁、CLI 與模型標示 | 已完成 | 分頁改名不會覆蓋 CLI 名稱；模型只顯示參數或 CLI 實際回報，無可靠值時明確標示 |
| 主動停止與退出清理 | 已完成 | 停止按鈕有確認，應用程式退出會清理 |
| 待輸入提醒 | 已完成 | 支援 heuristic，Adapter 可明確覆蓋 |
| CLI 活動中心 | 已完成 | 鈴鐺未讀數、執行中／等待回覆／完成篩選、返回對應分頁、全部已讀與跨重啟有界保存 |
| CLI 語意 Reporter | 已完成 | loopback、每 session 權杖、四種狀態與來源標示 |
| 批次提示 | 已完成 | 明確選取、二次確認、最多 32 個目標與部分失敗回報 |
| 啟動工作區命名／排序 | 已完成 | 名稱與順序由 Rust 驗證及原子保存，v1 資料可相容遷移 |
| 原生 CLI Session 續接 | 相容保留 | 不再顯示手動設定；Adapter v1 僅供舊工作區還原 |
| 同程序介面重新 attach | 已完成 | 先訂閱事件再 hydration；session 關閉不會被舊快照復活，最近 256 KiB PTY 輸出依 offset 去重重播 |
| 工具專用語意 Adapter | 部分完成 | Codex `notify`、Claude Code、Gemini CLI、Hermes Agent、Qwen Code lifecycle hooks，以及 OpenCode、GitHub Copilot CLI plugin events 已接上 Reporter；Aider 以官方 `--notifications-command` 回報「需要注意」（它在一般輸入與 y/n 確認前都會觸發，無法區分，所以不回報「完成」、不放行佇列；使用者自己設過通知就不加）；Hermes 已提供 token buckets，舊工作區續接 recipe 與保守的 session ID 擷取仍保留。Factory Droid、Cursor Agent 與 Grok Build 的 hooks 只從使用者或專案的設定檔讀取，Kimi 的 `--config-file` 會整份取代使用者設定，四者都沒有只影響單一程序的注入方式，為了不改寫使用者檔案暫不整合。Claude Code 與 Codex 在官方回報完成後，會從它們自己的本機紀錄檔（依已擷取的原生 session ID 精確定位，使用帳號設定檔時略過）重算累計 token：Claude 依回覆 message id 去重後加總，Codex 取最後一筆 `token_count`；cost 仍未擷取 |
| 跨程序背景 daemon 與重新 attach | 已完成（第一版） | 勾選「留在背景」的工作階段由 `lattice-term agent-daemon` 持有：同一份 `AgentRegistry` 在 daemon 程序裡跑，桌面透過使用者專屬本機 socket 以 JSON 行協定 attach，關閉視窗後 CLI 繼續，下次開啟接回並重播 256 KiB 尾端；未勾選的仍隨桌面結束。保存的啟動項目記住此選項，還原時直接交給 daemon；對話排程在沒有視窗連著時由 daemon 執行，結果交回桌面成為未讀對話 |
| 跨重啟還原 | 部分完成 | 已保存的 Codex 項目會續接同工作目錄最近的對話，Cursor 項目會使用 `agent --continue` 續接最近對話；正常關閉時，每個 Agent 最近 256 KiB 終端輸出會以 OS 安全儲存區中的裝置金鑰加密保存，重啟同一項目後先重播。若安全儲存區不可用就不落地輸出；原 PTY 程序與可互動 pane 仍無法跨程序存活 |
| MCP Server | A／B 協作與 C 遠端工具已實作 | observer 角色連 daemon，metadata 分享、內容讀取、可控、啟動分開授權；派送需官方就緒且無人工編輯。C 需桌面逐項授權；可用既有工作階段，或由原生層取安全儲存憑證開啟 SSH／SFTP／RDP／VNC／Lattice Remote。主機信任不自動處理，專用 exec channel 與檔案根目錄仍須另外核准。操作紀錄支援私有快照跨重啟還原。各平台與真實 CLI 驗收分開記錄，見 [MCP Server](MCP.zh-TW.md) |
| 遠端 Agent Fleet | SSH 與 Relay MCP 已實作，Relay 尚待外部主機驗收 | 核准工作區內的多 PTY 可透過 MCP 分別列出、讀取、啟動與控制；Fleet 頁的「遠端 Agent Fleet」區塊用同一套授權並排顯示遠端工作階段的文字輸出、排入提示、取消與啟動；巢狀派工尚未提供 |
| 對話模式 | 已完成 | Claude Code、Gemini CLI 與 Google Antigravity CLI 以官方 headless JSON 模式逐輪執行，Codex 每個對話常駐一個 app-server 加速追問；串流文字、工具卡片、用量統計與以 CLI 對話 ID 續接；Claude（stream-json 控制協定）與 Codex（app-server JSON-RPC）支援逐項核准；Gemini 與 Antigravity 的非互動模式無逐次核准機制 |
| 任務編排 | 部分完成 | broadcast prompt 與每個工作階段的提示佇列已完成；佇列上限 16 則，只有官方整合回報 `Done`／`Idle` 才放行一則，heuristic 猜測不放行；對話模式的排程任務與「接在某個排程之後」的依賴鏈已完成（見下）；Fleet 工作階段也能指定「等待」另一個工作階段，對方由官方整合回報結束才放行，並可設定同時工作上限，超過時佇列先等、不中斷已在跑的工作；CPU／記憶體等資源限制仍待實作 |
| 權限隔離 | 部分完成 | Linux 上可勾選以 bubblewrap 啟動：整個檔案系統唯讀，只有工作目錄、該 CLI 自己的登入／狀態目錄、帳號設定檔目錄與 /tmp 可寫，PID 命名空間隔離、網路共用；選項與工作區項目一起保存。macOS 以系統內建的 `sandbox-exec`（Seatbelt）做同樣的寫入限制（沒有 PID 隔離）；Windows 尚無不動到使用者檔案權限的對應機制，也還沒有網路或資源限制 |

## 下一階段設計

### 1. 語意 adapter

Reporter 傳輸與狀態模型已完成，Codex、Claude Code、Gemini CLI、OpenCode、GitHub Copilot CLI、Hermes Agent 與 Qwen Code 也已有工作階段限定的完成 hook／plugin event，Hermes 並已回報 token buckets。舊工作區相容層仍保留 Adapter v1 的五種原生 restore recipe，以及白名單 CLI 的保守 session ID 擷取，但目前介面不再提供手動續接區塊。下一步擴充其他工具的 hook 安裝方式，再依各上游實際事件加入 token／cost 等可觀測資料；未整合 CLI 繼續使用保守 heuristic，也可由工具 hook 呼叫通用 Reporter。

### 2. Lattice Agent daemon

第一版已完成（`src-tauri/src/agent_daemon/`）。做法不是把 registry 拆開，而是**整個 `AgentRegistry` 原封不動在另一個程序裡跑**：

此本機背景服務僅限桌面平台。iOS／Android 不啟動桌面 bridge 或背景服務更新流程，client 也拒絕本機 attach 與啟動；行動版入口不分派 `agent-daemon` 命令，不能以自身執行檔重啟桌面服務。

- **程序**：daemon 就是同一個 `lattice-term` 執行檔以 `agent-daemon --data-dir <app data>` 啟動（`main.rs` 在建立視窗前就分派），由桌面在第一次需要時以 `setsid`（Windows：`DETACHED_PROCESS | CREATE_NO_WINDOW`）脫離啟動，stderr 導到資料目錄的 `agent-daemon.log`（只記連線與錯誤，不記提示、輸出或權杖，超過 1 MiB 截斷）。沒有工作階段也沒有客戶端連著 60 秒後自行結束；收到 SIGTERM／Ctrl+C 或 `shutdown` 請求時先 `stop_all` 再退出。
- **通道**：Unix 是資料目錄下 0600 的 `agent-daemon.sock`（綁定前先嘗試連線，連得上代表已有 daemon 在跑，連不上才清掉舊檔），Windows 是以資料目錄雜湊命名的具名管道。第一個 frame 必須是 `hello`，帶 `agent-daemon.token`（0600，首次自動產生）與協定版本，不符就關連線。
- **協定**：換行分隔的 JSON frame（`request`／`response`／`event`），請求以 id 對應回應可亂序；`launch`、`send`、`enqueue`、`clearQueue`、`broadcast`、`resize`、`disconnect`、`rename`、`sessions`、`snapshots`、`stageImage`、`shutdown` 對應桌面既有的指令；`event` 轉送 registry sink 的 `data`／`state`／`closed`／`captured`／`model`／`usage`／`queue`，payload 與桌面事件完全相同，桌面端原樣 `emit` 到同名 Tauri 事件，前端不知道也不需要知道是哪個程序持有。
- **路由**：daemon 的 registry 用 `agent-bg-session-` 前綴發 id，桌面的 `agent_*` 指令依前綴決定走本機 registry 還是 daemon；`agent_sessions`／`agent_output_snapshots` 合併兩邊（daemon 不在就只回本機，不會為了查詢把它拉起來）。貼上圖片時 PNG 走 socket 由 daemon 建暫存檔並綁定 PTY 生命週期；交接逐字稿用 daemon 回報的 summary 在桌面讀取。
- **觀察者角色（MCP）**：`hello` 可帶 `role`（省略視為 `desktop`）與 `client`。`observer` 只能觀測已分享工作階段、查看允許的啟動項目，以及對另外授權的目標呼叫 `prompt`／`cancel`／`launchPlan`。`agent::mcp_prompt` 在每個 PTY 的輸入鎖內確認官方就緒與人工編輯狀態，佇列標記 MCP 來源；撤權立即停用 grant 並移除該來源的排隊項目，停止不等待阻塞中的 PTY writer。啟動項目由後端保存邊界同步完整設定，以 generation 防止撤銷中的啟動取得分享權；無變更快照不更新 generation。fresh 寫入先驗權與驗參數，再原子保留 request ID；同 client／id 的並行請求共用結果，快取有界且重播再驗權。observer 事件與請求有界、不收 `data`，過載只關閉該連線；不計入桌面視窗數。分享與可控狀態隨工作階段結束清除，啟動開關持久保存，操作 metadata 顯示在 UI；細節與未完成範圍見 [MCP Server](MCP.zh-TW.md)。
- **Reporter 與佇列**：因為整個 registry 都在 daemon 裡，Reporter 的 loopback 監聽、每個工作階段的權杖、提示佇列放行與整合用暫存檔全部跟著 CLI 活，與桌面是否連著無關。
- **重播**：daemon 的 `OutputBuffer` offset 跨 attach 單調遞增；新視窗從 `hello`／`snapshots` 拿到 `startOffset`／`endOffset` 尾端，前端既有的依 offset 去重直接適用。連線斷掉時桌面端把 daemon 的每個工作階段以 `closed` 事件關掉。
- **範圍與限制**：只有啟動表單勾選「留在背景」的工作階段走 daemon；工作區快照不保存 detached 的工作階段（它們自己會接回）；保存的啟動項目帶著 `detached`，`agent_plan_restore` 依它決定交給 daemon 還是本機；daemon 本身若被殺，PTY 隨之消失；對話排程由 daemon 在無視窗時執行（見對話模式一節）；設定頁可開啟「登入時啟動」背景服務（Linux 寫入 XDG autostart、macOS 寫入 LaunchAgent、Windows 寫入 HKCU Run），開機登入後不用先開 LatticeTerm 排程也會跑，沒有東西要持有時照樣閒置一分鐘後結束；只替換或移除帶有 LatticeTerm 標記的項目，每次啟動 app 會把已開啟的項目更新成目前的執行檔路徑。預設關閉；Windows 具名管道路徑尚未在 CI 驗證。

MCP 另有桌面專用 `mcpHistory` 查詢，保留最近 256 筆 Agent 寫入、遠端操作與遠端授權變更。私有快照由有界 worker 原子寫入，跨重啟還原；不主動收集提示、request ID、錯誤原文或憑證。observer 不能查詢，桌面每 10 秒更新，區分 pending／ready／memoryOnly／unavailable，失聯不當成空紀錄。詳細限制見 [MCP 操作紀錄](MCP.zh-TW.md#操作紀錄的邊界)。

遠端工具以 `desktopBridgeProtocol` 協商，daemon 只保存 redacted grants，定向轉送到註冊它的 desktop connection。授權頁同時列出 live session 與保存的非機密 profile；後者由 Rust 直接向安全儲存區取憑證並建立普通工作階段，WebView 與模型只收到 session metadata。主機信任、scope、固定指令與根目錄仍分開確認。實際操作由 `mcp_desktop::DesktopService` 使用既有 registry，兩端檢查 scope；pending reply 綁定 owner 與 grant revision，撤權和失聯不得釋放舊結果。SSH 使用專用 exec channel，不碰使用者 PTY；SFTP 使用核准根目錄與既有 staging transfer。RDP／VNC／Lattice Remote 可另外授權單張畫面擷取，影格只在記憶體保留並綁定後端及連線世代。這不等同遠端多 PTY Fleet；鍵鼠另需 input scope、client 專屬十秒畫面憑據與未變動的影像；使用者操作遠端視窗即撤銷 MCP 控制。

### 3. 自建遠端 Fleet

SSH 路徑已透過 `remote_fleet` 接入：本機使用者核准一條已信任的 SSH
連線、遠端執行檔與工作區，工具以專用 channel 連到遠端 scoped MCP
adapter，遠端 daemon 保持多個獨立 PTY。握手固定 canonical 工作目錄，
查詢與寫入都需同時通過工作區限制及兩端的獨立權限；目錄不是 OS
沙箱，CLI 執行能力仍依遠端帳號。詳見 [MCP 工作區](MCP.zh-TW.md#dssh-跨主機-fleet-工作區)。
這是 MCP 編排入口，不包含 Fleet 頁直接顯示遠端 panes。Relay 路徑見下方說明。

Lattice Remote 的單一 shell PTY 分享仍只是通用純終端，不能代替 Fleet。
開發分支另有獨立 Fleet 能力與工作區授權，透過現有端對端加密通道接入
受限 MCP adapter，按 session ID 與 cursor 多工讀取背景服務的多個獨立 PTY。
主機目錄、讀取、控制及啟動由使用者分項核准，仍須通過背景服務原有 MCP 權限。
詳見 [Relay Fleet 使用與限制](RELAY_FLEET.zh-TW.md)。架構原則如下：

1. 被控端 Lattice Agent 預設只監聽 loopback。
2. 使用者明確啟用遠端 Agent Fleet，選擇可存取的工作目錄與操作範圍。
3. 控制端以一次性配對或已釘選裝置金鑰建立端對端加密控制通道。
4. 每個 PTY 使用獨立 session ID 與輸出 cursor，在有界請求通道中多工；控制訊息與終端快照有版本及大小上限。
5. Relay 只轉送密文；無人值守、檔案寫入與高風險指令要分開授權。

MCP Fleet 的 SSH transport 沿用主機信任與認證；Relay transport 使用獨立的 Fleet 宣告與主機工作區授權，不沿用純終端操作權限。兩條路徑都不接受模型任意指定工作目錄或執行檔。

### 4. 編排與可觀測性

安全啟動工作區、工作區命名／排序、明確確認的批次重新啟動、broadcast prompt 與每個工作階段的提示佇列已完成。佇列刻意只由官方整合事件放行：靜默 watchdog 產生的 heuristic `Idle` 只是猜測，據以送出提示會打斷一個其實還在跑的 CLI。每次回報結束只放行一則，佇列上限 16 則，工作階段結束時連同 PTY 一起丟棄。排程與任務依賴已在對話模式實作（`agentAutomations.ts` 的每日／間隔／接續排程與依賴鏈）；Fleet 工作階段也有跨工作階段的等待關係與同時工作上限：只有會正式回報完成的 CLI 能被等，互等或等自己會被擋下；被等的工作階段結束時，後面的照常放行。等待關係只在同一個 registry 內成立，視窗內的工作階段與背景服務的工作階段不能互等；上限由桌面保存，背景服務每次連上時同步。下一步是 CPU／記憶體等資源限制。預設只保存狀態 metadata，不保存提示或終端逐字稿；任何錄製都必須由使用者明確開啟並設定保存位置。

## 驗收原則

### Codex 對話鎖與重複開啟

同一帳號與原生對話 ID 已在執行中的工作階段開啟時，前端直接回到該工作階段，不再啟動第二個 Codex。後端也將 Codex 啟動檢查與登記序列化，拒絕同一 registry 內的重複續接；帳號目錄會先正規化，已結束並移除的程序不再占用。不同帳號與不同對話不會被合併。

這不會刪除 Codex 的鎖檔、強制關閉持有鎖的程序，或把對話 fork 成另一個 ID。若持有鎖的是另一個 LatticeTerm 視窗、內建對話或 Codex Desktop，仍須在原本持有它的地方結束使用，再回到終端重試；雙向歷史可見不代表可以同時由多個程序寫入。此防護不代替外部工具與正式安裝版驗收。

### 共用檢查

- UI 顯示「可用」的能力必須有真實後端與測試。
- 各平台必須通過原生 PTY 啟動、輸入輸出、resize、停止與應用程式退出清理。
- 未安裝、立即退出、無權限、錯誤工作目錄與異常大量輸入都要回傳明確錯誤。
- 通用 Lattice Remote 已有固定配對碼無人值守；Fleet 授權不隨該密碼保存或自動恢復，重新分享須重新授權。這不是團隊帳號或角色權限系統，外部主機與安裝版仍須另行驗收。

Windows 遠端 Fleet 沿用相同工作區與多 PTY 契約，以固定 PowerShell 啟動器跨接 Windows OpenSSH 的 cmd／PowerShell shell；平台由使用者授權，並以遠端能力握手核對。具名管道與 ConPTY 的 CI 不代替外部 Windows 主機驗收，見 [驗收紀錄](MCP-WINDOWS-FLEET-ACCEPTANCE.zh-TW.md)。


## MCP 依專案目錄建立工作階段

`launch_agent` 除了保存的 `planId`，也接受 `workingDirectory`、`cli` 與
`requestId`。桌面將獨立的 `mcpProjectLaunch` 授權、正規化專案根目錄及
預設權限模式保存於工作區檔案，透過 desktop-only `McpPlansReplace`
同步到 daemon。預設關閉；observer 不能修改此授權。背景 MCP 協定版本
升至 3，舊服務必須重啟，避免舊服務忽略新授權欄位卻讓介面誤認已套用。

`ProjectLaunchPolicy` 只建立當次使用的記憶體計畫，固定支援 Codex、Claude、
Gemini，不接受模型提供的任意參數或執行檔。先拒絕相對路徑、`..` 與控制
字元，再 canonicalize 目錄與登記根目錄、檢查 component containment；
根目錄遭替換成外部 symlink 時拒絕。限定工作區的 adapter 還要經過原有
workspace 授權。這些檢查限制起始位置，不是檔案存取沙箱，也不抵禦
同一作業系統帳號在驗證與程序啟動間惡意競爭修改檔案系統。

預設固定附加全權限旗標並關閉 LatticeTerm sandbox；另一模式只從相同 CLI
的保存項目抽取權限旗標及 sandbox 值，找不到來源即拒絕。新程序不續接
原生對話。成功後沿用共享、輸出讀取及控制 grant，所有已通過本機服務
驗證的 observer 仍遵循現有分享邊界；client 顯示名稱不是安全主體。

兩種啟動共用同一把啟動鎖、每 client／全體存活上限，以及 `once` 的
requestId 快取。重送前重驗授權與控制，並刷新輸出讀取權限；內容不同
不能重用 ID。設定異動遞增 generation；啟動完成後在 grant lock 內核對
授權與 generation，不符就停止新程序。關閉不終止既有成功啟動的程序。

操作紀錄另保存 createPlan 與 launch 的有界 metadata（目錄、CLI、權限、
sandbox），只供桌面讀取，沿用安全、具外部衝突偵測的 audit store。
工作區檔案改用獨占隨機暫存檔與原子替換，拒絕連結與外部內容衝突。

專案啟動的背景工作階段可使用前景既有的穩定空白提示判定，僅限首次
回合送出前；檢查與 PTY 寫入仍在相同輸入鎖內。此例外不釋放背景佇列，
不推論回合完成，也不放寬其他背景工作階段或 Windows 的輸入資格。
