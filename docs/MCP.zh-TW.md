# LatticeTerm MCP Server（Agent 協作與受控遠端操作）

資料庫的逐筆授權、唯讀工具與驗證範圍，請看 [資料庫連線](DATABASES.zh-TW.md)。

想直接接上使用、或要交給 AI 讀的操作步驟，請看 [Lattice MCP 操作說明書](MCP_GUIDE.zh-TW.md)。這份文件記錄設計、權限邊界與驗收細節。

LatticeTerm 可以當成一個 [Model Context Protocol](https://modelcontextprotocol.io/) 伺服器，讓外部 AI 工具（Claude Code、Codex CLI、Gemini CLI、Cursor 等支援 MCP 的 client）查看你**明確分享**的 Agent Fleet 背景工作階段：列出工作階段資訊、狀態與等待狀態改變。終端輸出與內容片段需另外允許讀取；送指示、清佇列與結束工作階段需另外允許控制；啟動保存過的背景項目則由獨立開關授權。

LatticeTerm 自己新開的 Codex 終端工作階段與對話，以及 Claude Code、Gemini
CLI、Qwen Code、OpenCode、Copilot CLI 的終端工作階段，都會自動載入同一個
MCP adapter：Codex、Claude Code 與 Copilot 走程序參數，Gemini 與 Qwen 走
程序範圍的臨時設定檔，OpenCode 走一次性的內嵌設定，都不會動到所選帳號的
`config.toml`、`.claude.json`、`~/.gemini`、`~/.copilot/mcp-config.json` 或
OpenCode 的全域設定。因此在工作階段裡的 CLI
可以直接使用你已經連上的 SSH／SFTP 與遠端連線，不必請你到終端機代打
指令；每次呼叫仍由該 CLI 自己先詢問，再經過桌面的授權檢查。自己帶了
`--mcp-config` 或 `--additional-mcp-config` 的啟動參數、用
`--safe-mode`／`--bare` 開的 Claude Code 或 Qwen、`--pure` 模式的 OpenCode，
以及已有系統管理層設定檔的 Gemini／Qwen，LatticeTerm 都不插手。設定頁可請原生層使用 LatticeTerm
安全儲存的密碼、SSH 金鑰偏好或 Lattice Remote 配對碼開啟連線，模型與
WebView 都拿不到憑證。更新前已經執行中的 CLI 不會在中途改寫工具清單，
完成更新後請新開工作階段；連線與各項操作仍由桌面檢查權限。

這是 [#180](https://github.com/NickYCLin/lattice-term/issues/180) 提案的 A、B 與 C 階段實作。C 需保持桌面開啟，範圍就是你目前連著的 SSH／SFTP 工作階段；D 同樣涵蓋 RDP／VNC／Lattice Remote 的單張畫面擷取與鍵鼠操作；另提供透過 SSH、限制工作區的多 Agent Fleet 操作。連線可由你在桌面建立，也可由 MCP 使用已保存的登入資料開啟，建立之後不需要再授權。實作、測試與實機驗收分開記錄，見文末。

純終端 Lattice Remote 命令連線也會依主機宣告的檔案分享能力，自動取得
`upload`／`download` 授權。傳檔使用同一個 Remote 目標的
`remote_file_transfer`，不需要另一條 SFTP 連線；遠端路徑以 `/` 開頭，
相對於主機指定的分享目錄。主機未分享檔案時，傳檔仍不授權，亦不因此
取得畫面、鍵鼠或 Fleet 權限。既有版本漏授權時，需更新持有 Remote
連線的檢視端 LatticeTerm 並重新連線；只更新分享端 Agent 不會修正舊檢視端。

Windows 客戶端另提供 `rdp_stage_file`：每個檔案須經桌面核准，完整快照放入這次 RDP 連線專用的唯讀 `LatticeDeploy` 磁碟，回傳 tsclient 路徑與 SHA-256。需要獨立的 upload scope，鍵鼠仍需 input scope；沒有新增命令或下載權限。單檔最多 8 MiB、每條連線合計 128 MiB、不覆寫、斷線清除；暫存成功不表示遠端已複製或部署。操作與主機原則限制見 [RDP 部署](RDP_DEPLOYMENT.zh-TW.md)。

## 運作方式

```text
支援 MCP 的 AI client（Claude Code、Codex、Gemini CLI…）
        │ stdio（JSON-RPC 2.0，一行一則）
        ▼
lattice-term mcp --data-dir <資料目錄>          ← 同一個 LatticeTerm 執行檔的子命令
        │ observer 角色連上使用者專屬本機 socket
        ▼
lattice-term agent-daemon（背景服務）
        ├─ AgentRegistry                     ← 只提供已分享、另行允許的操作
        └─ connection-owned reverse RPC      ← 已授權的目標、逾時不自動重送
                ▼
           桌面 SSH／SFTP registry            ← 原有登入與主機信任不交給模型
```

- **背景與前景 Agent 各自明確授權。** 背景工作階段使用原有 `list_agent_sessions`／read／prompt 工具。既有前景 Fleet PTY 使用桌面逐階段分享與 `desktop_agent` 工具，不重開對話；獨立對話頁透過逐對話分享與 `desktop_chat` 工具開放。前景授權不持久保存，桌面通道中斷即失效。SSH／SFTP 使用各自的桌面授權。
- **預設不分享，一個選單決定權限。** 每個背景工作階段旁的「MCP 權限」只有三個選項：「不分享」、「只能看」（工作階段資訊、狀態與終端輸出）、「完全開放」（再加上送指示、清除 MCP 佇列與結束工作階段）。Fleet 頁也有「全部背景工作階段完全開放給 MCP」，可一次套用到目前所有留在背景的工作階段，並記住各自的選擇。分享狀態存在背景服務記憶體，工作階段或背景服務結束就自動取消。
- **降級或取消立即生效。** 從「完全開放」改回「只能看」或「不分享」時，尚未送出的 MCP 指示一併移除，使用者自己排隊的工作保留。背景服務內部仍分開記錄內容讀取與控制，舊版介面留下的「只分享狀態」會照原權限顯示徽章，重新選一次就換成新的等級。內容與 metadata 都可能含敏感資訊，請選擇合適的分享對象。
- **啟動也有獨立授權。** 「允許 MCP 啟動已保存的背景啟動項目」打開後，client 才能用 `launch_agent` 啟動保存清單裡勾了「留在背景」的項目，完全沿用保存的 CLI、參數、工作目錄、沙箱與共用指示。它啟動的工作階段會自動分享、開放內容讀取並可控；介面會明示這三個效果。開關存在啟動項目檔裡，開著時背景服務保持常駐。
- **你看得到誰做了什麼。** MCP 區塊列最近 256 筆 Agent 寫入、遠端操作與遠端授權變更，包含已接受、重送、失敗或結果未確認。撤權或工作階段結束不移除紀錄；安全寫入此裝置後可跨背景服務重啟還原。介面區分已儲存、尚在儲存、只在記憶體與無法儲存。client 名稱由對方自報，不是已驗證身分，請勿包含敏感資訊。
- **本機 MCP 自動啟動服務。** 使用預設資料目錄時，adapter 會在需要時啟動背景服務；明確傳入相同的預設目錄也適用。第一次列遠端連線或連線簿時，會啟動桌面並接上 bridge，已開著的視窗不搶焦點。`--no-autostart`、不同的資料目錄與 `--workspace-directory` 保持被動，未啟動時仍回報 `daemonRunning: false`。不會為升級而結束使用中的背景工作。
- **權限由背景服務端強制。** adapter 以 `observer` 角色打招呼，背景服務只接受已分享工作階段的觀測、另外授權的操作，以及允許的啟動項目查詢；其他管理請求一律拒絕。`readOnlyHint` 等 MCP annotation 只是描述。
- **權杖留在 adapter 程序。** 連線用的 `agent-daemon.token`（0600）由 adapter 讀取，不會出現在任何工具結果裡。
- **觀察者收不到終端位元組事件。** 背景服務只把已分享工作階段的 `state`／`closed`／`model`／`usage`／`queue` 事件推給觀察者，輸出一律用 cursor 主動讀，慢的 client 不會累積終端資料。
- **觀察者不算「有視窗連著」。** 對話排程的無視窗執行與閒置自動結束都不受 MCP 連線影響。

## 設定 client

### 升級時保留背景工作

MCP 觀察者使用獨立的背景服務協定 2；桌面仍用協定 1，以便連回升級前
已存在的工作階段。舊服務不認得 `observer` 角色，因此 adapter 必須先用
不同協定讓它拒絕握手，不能先取得所有工作階段再由 adapter 過濾。
桌面也會檢查握手中的 MCP 能力，不會把舊服務不認得的管理請求送出去。

背景服務在更新後會繼續用舊版執行檔跑。新版桌面開啟時，如果舊服務底下沒有任何
工作階段、也沒有排程正在執行，會自動把它停掉、換成新版，並重新交給它啟動項目；
有工作在跑就不動它，等你自己處理。沒被換掉的舊服務，新版加入的遠端工具
（例如 `list_saved_connections`）舊服務解析不了，收到會直接斷線。新版服務打招呼時
會列出自己認得的操作，adapter 據此先擋下不支援的工具，回 `needs_user_action` 並說明
要重啟背景服務，不把請求送過去。更早的服務沒有這份清單，adapter 只能照送；若服務
因此斷線，也改回 `needs_user_action`，不再誤報成「背景服務沒在執行」。

`get_capabilities` 的 `toolsNeedingServiceRestart` 列出服務明確不支援的工具，
`toolsUnconfirmedByService` 列出舊服務無法確認的工具，`backgroundServiceVersion` 是
服務版本（`null` 代表服務比這項檢查更早）。其他工具照常可用。

若看到「背景服務版本較舊」，既有 CLI 仍可操作，但 MCP 分享、控制與啟動
開關暫停使用。請先完成背景工作，再停止並重啟背景服務；更新不會自動
終止還在跑的工作階段。這是安全相容性限制，重開桌面視窗不等於重啟背景服務。

另一個獨立能力 `mcpOutputScopes` 表示可分開授權內容讀取。沒有這個能力
時，介面禁用新分享與內容權限切換，絕不把舊服務標成 metadata-only。
既有分享維持原先可讀內容的權限，仍可取消；等背景工作完成後再手動
停止並重啟服務。新版第一次分享會以單一請求送出
`shared: true, readOutput: false`，不先短暫開放內容再降權。

Windows 會優先使用正規化後的管道名稱；只有新管道不存在時，才嘗試同一
資料目錄原始寫法的舊管道。這可保留桌面更新前的背景連線，不會在權限被拒
或管道忙碌時改連其他服務。舊管道仍需原來的目錄寫法與相同權杖；等價路徑
統一識別適用於新版服務，不代表能猜出舊服務任意大小寫的啟動路徑。

Agent Fleet 頁的「分享給外部 AI（MCP）」區塊會顯示這台機器正確的指令（含執行檔路徑與資料目錄）並可複製。內容等同：

Claude Code：

```bash
claude mcp add latticeterm -- /path/to/lattice-term mcp --data-dir ~/.local/share/io.github.nickyclin.latticeterm
```

Codex CLI：

```bash
codex mcp add latticeterm -- /path/to/lattice-term mcp --data-dir ~/.local/share/io.github.nickyclin.latticeterm
```

這行會由 Codex 自己在 `~/.codex/config.toml` 寫入 `[mcp_servers.latticeterm]`，
不必手動編輯設定檔。

Gemini CLI、Cursor 等使用 `mcpServers` JSON 的工具：

```json
{
  "mcpServers": {
    "latticeterm": {
      "command": "/path/to/lattice-term",
      "args": ["mcp", "--data-dir", "/home/you/.local/share/io.github.nickyclin.latticeterm"]
    }
  }
}
```

`--data-dir` 可省略，預設是這個平台的應用程式資料目錄（Linux `~/.local/share/io.github.nickyclin.latticeterm`、macOS `~/Library/Application Support/io.github.nickyclin.latticeterm`、Windows `%APPDATA%\io.github.nickyclin.latticeterm`）；介面顯示的指令一律帶完整路徑，AppImage 會指向 AppImage 檔本身而不是暫時掛載點。Unix 上 adapter 會先讀資料目錄裡背景服務記下的 `agent-daemon.socket`，所以 client 環境沒有 `XDG_RUNTIME_DIR` 也找得到；Windows 的具名管道名稱來自正規化後的資料目錄（先 canonicalize，再統一反斜線、去尾斜線、忽略大小寫、拿掉 `\\?\`），`C:/x`、`C:\x\`、`c:\X` 都是同一個安裝。

## 工具

所有工具都回傳 `content`（JSON 文字）與 `structuredContent`（同一份 JSON）；可服務但無法完成的呼叫（背景服務沒在跑、工作階段未分享）回 `isError: true` 並說明；參數錯誤回 JSON-RPC `-32602`。

| 工具 | 參數 | 回傳 |
| --- | --- | --- |
| `get_capabilities` | 無 | `daemonRunning`、`backends`（背景 Fleet 與桌面 SSH/SFTP 的支援、可用狀態）、`mcpOutputScopes`、`sharedSessions`、`outputReadableSessions`、`controlledSessions`、`launchEnabled`、`launchablePlans`、`limits`、`limitations` 文字清單 |
| `list_agent_sessions` | 無 | `daemonRunning` 與 `sessions[]`：`sessionId`、`label`、`groupLabel`、`definitionId`、`model`、`workingDirectory`、`state`（`working`／`needsAttention`／`idle`／`done`）、`stateSource`（`integration` 為 CLI 官方 hook 回報，`heuristic` 為由輸出猜測）、`queuedPrompts`、`tokenUsage`（有才附）、`sandboxed`。不含執行檔、啟動參數、帳號目錄、PID 與原生對話 ID |
| `read_agent_output` | `sessionId`（必填，需 `readOutput: true`）、`cursor`（位元組位移，預設 0）、`maxBytes`（分頁大小，預設 16384，上限 65536，可超額至多 4096） 、`stripControlSequences`（預設 true） | `text`、`cursor`（實際起點）、`nextCursor`、`endOffset`、`availableFrom`、`truncated`、`hasMore` |
| `wait_agent_state` | `sessionId`（必填）、`timeoutMs`（預設 30000，上限 120000）、`state`（上次看到的狀態） | `session`（同 list 的單筆）、`changed`、`closed`（附 `reason`）、`revoked`（使用者取消分享，附 `reason`）、`timedOut` |
| `list_launch_plans` | 無 | `enabled` 與 `plans[]`：`planId`、`label`、`note`、`definitionId`、`workingDirectory`、`sandbox`。不含指令與參數 |
| `launch_agent` | `requestId`，另選 `planId` 或 `workingDirectory`＋`cli`；沿用權限時另帶 `planId` | `session`（同 list 的單筆，`access: control`）、`duplicate` |
| `send_agent_prompt` | `sessionId`（必填，需 `access: control`）、`text`（必填，≤16000 字元）、`mode`（`queue` 預設／`now`）、`requestId`（必填） | `sentImmediately`、`queued`（還在排隊的數量）、`state`、`stateSource`、`duplicate` |
| `capture_remote_screen` | `targetId`（必填，需 `screen` 授權） | MCP `image` 內容（JPEG）加上 `frameId`、`capturedAt`、`width`、`height`、`mimeType` |
| `cancel_agent_task` | `sessionId`（必填，需 `access: control`）、`scope`（`turn`／`queue`／`session`）、`requestId`（必填） | `turn`：`interrupted`（Codex／Claude）；`queue`：`dropped`；`session`：`ended` |

`list_agent_sessions` 的每筆含 `access`（`metadata`／`read`／`control`）與
獨立的 `readOutput` 布林值；`access: control` 不代表可讀內容。
`wait_agent_state` 在 metadata-only 下仍可等待狀態；內容降權會更新其權限
資訊，不把仍然有效的狀態分享誤報為全部撤銷。舊分享缺少 `readOutput`
時保持原本可讀內容的語意，不悄悄改掉使用者現有權限。

撤銷內容權限會拒絕仍在處理或排隊中的舊讀取，重新開放也不會讓舊回覆
恢復有效。若慢 client 的回覆已經送出部分 JSON frame，系統會關閉該
MCP／observer 連線，不繼續補完舊內容；client 可重新連線，既有 CLI、
狀態分享與控制權不會因此終止。已經傳出的位元組無法收回。

B 階段工具的語意：

- `send_agent_prompt` 以 bracketed paste 傳送文字，最後只補一次 Enter；拒絕 ESC、Ctrl+C 等控制字元。Windows Codex 的 MCP 提示另限單行、不可含 CR、LF、Tab、`@` 或 `$`，也不可用 `/` 或 `!` 起頭；`now` 與 `queue` 都在寫入或入隊前拒絕，不會默默改字。前幾種字元可能被轉成按鍵，後幾種會啟動 CLI 指令或補完選單，不能當一般文字送入。其他平台、CLI 與桌面手動輸入維持原行為。`queue` 與 `now` 都只有在 CLI 官方 hook 回報 `idle`／`done`、且使用者沒有編輯中的提示時才可派送。`queue` 會等待；`now` 在尚未就緒、等待人工操作或已有排隊指示時拒絕。沒有整合的 CLI（例如自訂 shell）不能用 `now` 略過檢查，需由使用者在終端操作。回傳的 `sentImmediately`／`queued` 只代表 PTY 寫入與排隊狀態，不代表 CLI 已開始新回合或任務成功；請用 `wait_agent_state` 與 `read_agent_output` 核對。
- Windows Codex 的自動輸入只對通過啟動設定檢查的工作階段開放。貼上後先送 End，讓已驗證的預設按鍵處理清掉貼上判定，再送唯一一次 Enter；不依賴固定等待。每個階段仍重查原授權、程序及人工接管狀態。若途中撤權、停止整個工作階段或寫入失敗，可能留下未提交的草稿，結果會標成不確定，不補送 Enter 或自動重試。此時拒絕當時等待輸入鎖的人工請求，終端顯示接管提示；請先檢查可見草稿，再決定如何繼續。仍須核對官方狀態與實際結果。
- `cancel_agent_task` 有三種範圍：
  - `turn` 送出該 CLI 自己介面上寫的中斷鍵，結束正在跑的回合，工作階段、佇列與使用者的工作都留著。只對 `get_capabilities.turnInterrupt.supportedDefinitionIds` 列出的 CLI 開放（目前 Codex 與 Claude Code，兩者的畫面都寫著「esc to interrupt」）；工作階段在等人回應（`needsAttention`）、有人有未送出的輸入、或五秒內已經中斷過一次時拒絕，代碼 `not_ready`。五秒冷卻是因為有些 CLI 把連按兩次 Esc 當成別的意思（Codex 是「編輯上一則訊息」）。回傳只代表按鍵送進去了，不代表 CLI 停了：請用 `wait_agent_state` 與 `read_agent_output` 核對。
  - `queue` 丟掉還沒送出的 MCP 指示，保留使用者排隊的工作與正在跑的回合。
  - `session` 結束整個 CLI 程序，不可復原，結束後自動取消分享。
  沒有列在 `turnInterrupt` 的 CLI 不會用猜的按鍵去試，一律回 `unsupported`；要中斷請使用者自己在終端機操作，或用 `session` 整個結束。
- `launch_agent` 可啟動保存項目；獨立的 `projectLaunch.enabled` 授權開啟後，也可用 `workingDirectory`＋`cli` 建立當次計畫。目錄必須在桌面登記的根目錄內，CLI 限 Codex／Claude／Gemini；不接受任意執行檔或參數。詳細設定、全權限風險與範例見 [操作指南](MCP_GUIDE.zh-TW.md)。
- **啟動有數量上限。** 同一個 client 最多同時持有 4 個由它啟動且仍存活的工作階段，所有 client 合計最多 8 個；超過就拒絕，回 `limit_reached`，要先停掉一個再啟動。使用者自己開的工作階段、以及手動分享給 MCP 的工作階段都不計入。能讀輸出的 CLI 可能在輸出裡看到「再開一個 agent」這種指示，上限由背景服務把關，不看模型自制。目前用量與上限在 `list_launch_plans` 與 `get_capabilities`（`launchedSessions`、`limits`）。
- **request ID 去重**：三個寫入工具都必須帶非空、最多 128 bytes 的 `requestId`。同一個 client（以 `initialize.clientInfo` 名稱與版本區分）同時重送完全相同的請求，只執行一次；完成後 15 分鐘內回傳原結果並標 `duplicate: true`。同 id 換工具、目標或內容會拒絕。背景服務最多保留 256 筆；額滿時拒絕新的寫入，不提早淘汰尚在保留期的結果。重送仍需通過目前授權檢查；已結束工作階段的取消結果可重取。
- **逾時不是未執行。** 原請求仍在執行或結果無法確認時，回覆會指出 outcome unknown；請保留相同 client 身分、相同 id 與相同內容重查，不要換新 id 盲目重送。背景服務重啟或結果超過保留期後不保證去重，必須先核對工作階段與輸出。
- 桌面輸入、MCP 派送及佇列釋放使用同一工作階段的輸入鎖。多行貼上尚未按 Enter 仍視為編輯中，終端自動回覆則不算人工輸入；啟動指示尚未送出時也會等待。兩筆同時到達的 MCP 指示不能同時使用同一個就緒狀態。撤權透過授權版本立即停用，重新授權不會讓舊提示復活；撤權與停止不等待塞住的 PTY writer。已接受的寫入不能收回，需要停止整個工作階段才能中斷。
- 啟動設定在後端保存時同步；修改沙箱、備註或共用指示也會更新。視窗重開會載入真實啟動開關，初始化期間新啟動的工作階段會併入清單；同步失敗會回報錯誤並嘗試撤銷啟動權限。

### 錯誤代碼

失敗的工具呼叫回 `isError: true`，`structuredContent` 同時帶 `error`（給人看的句子）與 `code`（給程式判斷的代碼）。完整清單在 `get_capabilities.errorCodes`：

| `code` | 意思 | 該怎麼辦 |
| --- | --- | --- |
| `not_authorized` | 使用者沒授權，或已撤銷 | 別重試；請使用者在 LatticeTerm 勾選 |
| `needs_user_action` | 要有人先在 LatticeTerm 動作（例如打開啟動開關、先連上並驗證主機） | 告訴使用者要做什麼，不要自己繞過 |
| `not_ready` | CLI 還沒回報就緒，或使用者正在打字 | 稍後再試，或改用 `queue` |
| `not_found` | 工作階段、啟動項目或目標不存在 | 重新列一次 |
| `limit_reached` | 碰到上限（同時啟動數、遠端同時操作數） | 先停掉一個，不要輪詢重試 |
| `unsupported` | 這個組合在這裡就是不支援（例如 Windows Codex 的輸入設定已失效） | 別自動重試或重啟 |
| `unknown_outcome` | 做了沒做不確定 | 用同一個 `requestId` 重查，先核對實際狀態 |
| `daemon_unavailable` | 無法連上或完成背景服務握手 | 先查看 `attachmentError`，不要直接認定服務未啟動或放寬權限 |
| `failed` | 其他 | 看 `error` 說明 |

遠端（SSH／SFTP）的失敗由桌面判定後照原樣帶回，不會被重新歸類；桌面自有而這裡沒有的代碼會對應到上表最接近的一個。

背景服務連線失敗時，`attachmentError` 保留安全的診斷欄位；
`get_capabilities` 與兩個背景清單工具仍保留原有離線回應，不會因此改成工具錯誤。
`daemonRunning: false` 表示 adapter 未完成連線，不足以證明服務程序已停止。

| `attachmentError.stage` | 失敗階段 |
| --- | --- |
| `socket_connect` | 本機 socket／named pipe 連線或端點存取失敗 |
| `peer_identity` | Unix 私有目錄、socket 權限或對端使用者驗證失敗 |
| `credential_access` | 無法安全存取服務憑證 |
| `observer_handshake` | 觀察者身分驗證或協定握手失敗 |
| `attach_timeout` | 在連線期限內未完成附掛 |

有底層 I/O 錯誤時，另帶 `errorKind` 與可取得的數字 `errno`；
errno 依作業系統解讀，不回傳原始錯誤文字、路徑、token 或握手內容。
請比較宿主與隔離環境的實際欄位再判斷原因，不能只憑
`daemon_unavailable` 要求重啟或調整權限。`--no-autostart` 仍不啟動背景服務。

### Windows Codex 的受控輸入限制

提示文字的第一個字元也不可是 ASCII `?`：預設快捷鍵會在空輸入框切換說明並消耗該字元。一般內文或句尾的問號仍可使用，不會被改字；依據見 [Codex 的空輸入框快捷鍵處理](https://github.com/openai/codex/blob/rust-v0.153.4/codex-rs/tui/src/bottom_pane/chat_composer.rs#L3849)。

Windows 的新 Codex 工作階段會先檢查原生 CLI 是否支援遠端終端、原生佇列與對應通訊協定，再讓終端和 MCP 共用同一個原生 app-server。這條路徑依能力驗證，不以版本號白名單判斷，CLI 更新或 alpha 標記本身不會直接擋住傳訊。服務使用僅限目前使用者存取的本機 socket 目錄，不接到全域 daemon，也不在既有工作階段旁偷偷重開一份對話。MCP 只向同一服務裡已載入、身分與工作目錄吻合的原對話送出 `thread/queue/add`，核對 `clientUserMessageId` 回執後，讓原生佇列以原子閒置檢查自行開始回合；不把文字寫進終端輸入框，也不把工作中的回合當作可插入指示的目標。服務已關閉、身分不符、等待確認或原生佇列未清空時不送；送出結果無法確認時不自動重試，也不退回 PTY 再送一次。

能力或啟動方式無法確認時，CLI 仍可使用原有終端方式手動操作，但不授予 MCP 自動傳訊；不以版本號推斷按鍵行為。原生路徑仍保留預設快捷鍵、Vim 關閉及設定來源檢查。LatticeTerm 沿用該次帳號環境與可支援的設定參數，透過官方 `config/read` 唯讀檢查；能力檢查不建立模型回合、不改快捷鍵、不關閉手動貼上的保護。帳號的 `CODEX_HOME` 可分開使用。官方 npm 的 `codex.cmd` 仍透過原 Node 啟動器執行，不繞過套件管理器；檢查會核對 Windows 套件版本、平台與實際原生執行檔，並保留啟動器、Node、套件描述檔與原生執行檔的指紋。設定來源限固定本機磁碟，拒絕網路路徑、junction 與需雲端召回的檔案。這不是對執行檔發行者的簽章驗證。

CLIProxyAPI 使用的 `--profile latticeterm-cliproxyapi[-連線識別]` 可走原生通訊路徑。原 TUI 保留這個參數，app-server 則只帶入已驗證的模型、推理、個性、服務等級與專案信任設定；兩邊使用同一個 `CODEX_HOME`，不複製帳號檔、不修改使用者的預設模型。設定檔會納入來源指紋，正常的 TUI 顯示紀錄例外也適用於這份檔案。若命名設定包含其他欄位、自訂按鍵、Vim、舊式同名 profile，或與專案設定的優先順序無法保持一致，就不取得 MCP 傳訊資格。任意 `--profile` 與舊式 `-p` 仍不支援，不能只刪掉參數後假裝驗證的是原設定。

這個資格只適用於同一個未被人工操作的 CLI 程序。人工輸入或排隊會先使資格失效，再進原有終端通道；不攔住人工操作，也不因重新勾選控制權就恢復自動送出。完整、嚴格白名單的終端查詢回覆不算人工輸入；未知或分段回覆採保守失效。入隊或派送前重驗發現設定來源或執行檔改變時也會失效；這不是檔案即時監看，不在既有 TUI 上猜測重新載入後的按鍵。 原生通訊路徑只排除 Codex 自行寫入的 `tui.screen_reader_detection_done` 布林值與 `tui.model_availability_nux` 顯示次數紀錄；快捷鍵、Vim、模型、提供者、工具、權限及其他設定仍須一致。不以未經能力驗證的終端按鍵替代原生通訊。

失效時仍可依原授權讀取輸出、清除 MCP 佇列或結束工作階段；不自動重啟 CLI、不丟掉對話。若要準備受控 worker，請在核准的啟動參數中提供初始提示，先完成一次官方回合，再交給 MCP；不要先在終端手動送字來取得就緒。初始提示也須符合前述單行與特殊字元限制，否則 CLI 仍啟動，但不取得自動輸入資格。既有 resume、啟動指示與歷史還原沒有被默默改成新對話，但不能把尚未取得官方就緒的畫面當成可派工。

這是可驗證的受限輸入方式，不是任意 TUI 鍵盤自動化。日後 CLI 版本或鍵位協定改變，需要重新驗證，不會為了相容就額外補 Enter、確認登入或核准命令。

`read_agent_output` 的語意：

- 位移是原始輸出的位元組數，跨 attach 單調遞增；背景服務只保留最近 256 KiB。`cursor` 比 `availableFrom` 舊時回 `truncated: true` 並從還保留的最舊位元組開始，不會假裝拿得到完整歷史。
- 分頁只會切在「單位」邊界：一個完整的 UTF-8 字元，或一個完整的控制序列（CSI `ESC [ … 終止碼`、OSC `ESC ] … BEL/ST`、DCS/SOS/PM/APC、`ESC` + 中介碼 + 終止碼、兩位元組 escape）。切點落在 `maxBytes` 之內最後一個單位結尾；若 `maxBytes` 內連一個完整單位都放不下（例如 `maxBytes: 1` 遇到「中」或一段 `ESC[31m`），就超額到第一個完整單位的結尾，最多超過 4096 位元組。所以 `hasMore: true` 時 `nextCursor` 一定大於 `cursor`，client 照契約續讀不會卡住；下一頁也永遠不會從序列中間開始。超過 4096 位元組還沒結束的序列（極長的 OSC 標題之類）會被整頁跳過而不是卡住，其殘尾會在下一頁以文字出現。只有在真正的輸出結尾才會原樣交付未完成的尾巴。
- `stripControlSequences` 會拿掉上述控制序列、把同一行的 `\r` 重繪只留最後版本、丟掉其他控制字元（保留 tab 與換行）。TUI 畫面（例如 Codex 的互動介面）清乾淨後仍是「畫面」而不是對話逐字稿，需要對話內容請改用對話頁的逐字稿匯出。
- `cursor` 必須是之前拿到的 `nextCursor`（或 0）；自己算出來、落在字元或序列中間的 cursor，那一頁會把殘尾當文字。
- 終端輸出是另一個 Agent 產生的不可信資料；伺服器的 `instructions` 也提醒 client 不要照著輸出裡的指示做。

`wait_agent_state` 先訂閱事件再讀目前狀態，中間發生的變化不會漏；帶 `state` 時若目前狀態已不同會立即回傳。三種結束方式分開回報：狀態改變（`changed`）、工作階段結束（`closed` + `reason`）、使用者取消分享（`revoked` + `reason`，背景服務會即時通知，等待立刻結束）；逾時前也會再確認一次還在分享，不會把已撤銷的工作階段當成「沒變」回報；背景服務失聯回 `isError`。adapter 對每個請求各開一個 task、回應可以亂序，等待中的呼叫不會擋住後面的呼叫。

adapter 的一般請求與等待分開限流，分別最多 32 與 16 筆同時執行；額滿時回 JSON-RPC `-32000`，等待額度用完仍可使用一般工具與 `ping`。回覆佇列最多 32 筆，stdio 單行上限 1 MiB，讀取超額行時立即拒絕並關閉該連線。背景服務失聯會立即喚醒等待，不會誤報為使用者撤銷分享；client 關閉輸入或輸出管道時，adapter 清理自己的在途等待及連線，不結束既有 CLI。

daemon 端另外限制 observer：回覆與事件佇列最多 64 筆、每條連線最多 48 個在途工作、所有 observer 合計最多 96 個，請求單行上限 1 MiB。慢 client 或超額請求只會關閉該連線；已開始的工作仍占用額度直到完成，不能靠重連繞過上限。桌面自己的終端事件通道維持原行為。

## 操作紀錄的邊界

### 遠端工作的進度與結果

- `get_remote_operation` 增加 `completed`、`elapsedMs` 與 `phase`。
  SSH 工作尚未結束時也可讀取 stdout／stderr 快照，約每 250 ms 更新；
  兩者共用 32 KiB 上限，完成後改回最終結果。這些內容不寫入稽核紀錄。
- `wait_remote_operation` 在 adapter 端沿用授權狀態查詢，每 500 ms 查一次，
  使用獨立的等待額度，不占一般工具的 32 筆額度。預設等待 30 秒，最多
  120 秒；每次查詢另受既有 RPC 逾時限制。等待結束不取消工作、不重送寫入，
  權限或連線失效時回錯誤，不回先前快取的輸出。
- `list_remote_operations` 只列出同一 client 與指定 target 的工作摘要，
  最新的在前面。包含操作 ID、request ID、類型、狀態、階段、耗時與錯誤
  代碼，不包含命令、路徑或輸出。沿用最多 256 筆的共用操作帳本，完成後
  保留 15 分鐘；不跨桌面重啟保存，也不能讀取已撤權或斷線目標的結果。
- `completed: true` 表示操作結束，包含失敗、取消與逾時，不代表成功。
  仍需核對 `state`、`exitStatus` 或個別操作的結果欄位。

這份工作清單與下方的稽核紀錄不同：它供原始 MCP client 找回自己的結果；
不開放其他 client 的工作或整份桌面稽核紀錄。

桌面只在握手確認 `mcpHistory: true` 後才送查詢。舊版沒有這個能力欄位時不送新指令，避免舊服務因不認得 request 而斷線，影響正在使用的背景工作階段。

紀錄只供桌面使用，observer 不能讀取，也不新增對外 MCP 工具。每 10 秒重新取得一次；舊背景服務或連線失敗會顯示「無法取得」，不假裝成空清單。記 client 名稱、動作、時間、結果類別與已知工作階段 ID；專案建立與啟動另記正規化目錄、CLI、權限模式及 sandbox，不保存指示內容、request ID、原始錯誤、啟動參數或憑證。失敗目標若不在 registry 裡，不把呼叫者傳入的任意字串存為工作階段 ID。

同一 request ID 的每次回覆各占一筆；成功的去重回覆標「重送」，不表示執行第二次。已接受只代表伺服器接受操作，不代表模型完成工作或測試通過；失敗也不保證沒有副作用。遠端操作另記已知的 opaque target ID，不記原始主機、指令或路徑。遠端授權／撤權會記錄；exec／傳檔完成結果由 `get_remote_operation` 查詢，不另追加背景完成事件。Agent 輸出讀取以五分鐘窗口折疊記錄次數；未回覆的在途呼叫、adapter 端拒絕的參數與 Agent 授權變更不在這份紀錄內。

讀取終端輸出（`read_agent_output`）也會入紀錄，動作是 `read`，只記「誰在什麼時候讀了哪個工作階段」，不記 cursor 範圍與任何輸出內容；被拒絕的讀取一樣記一筆（`failed`），方便看出有人試過。同一個 client 對同一個工作階段的連續讀取會併成一筆，帶 `repeated` 次數與 `firstAt`，5 分鐘沒再讀就另起一筆——否則輪詢式讀取會把其他紀錄擠掉。`list_agent_sessions` 與 `wait_agent_state` 不入紀錄：它們只回狀態，不含對話內容。

`agent-mcp-audit/history.json` 是最多 256 筆／256 KiB 的版本化快照。格式版本為 2（1 寫的檔可直接載入，缺少的折疊欄位視為單次操作）。背景 worker 最多留一份待寫快照，正常關閉最多等待 250ms；突然斷電或強制終止仍可能遺失尚未寫入的紀錄，並留下暫存檔。這不是 append-only、防竄改或完整稽核帳本，request ID 去重仍不跨重啟。

新目錄與檔案限制為目前使用者存取（Unix 0700／0600、Windows protected DACL）。拒絕偵測到的連結、junction、hardlink、不安全權限或外部修改；格式損壞、未知版本與寫入失敗不自動清空原檔，CLI 仍可使用，介面顯示無法儲存。這些檢查不構成對同一 OS 帳號惡意程序或管理員的隔離。

## C：SSH／SFTP 與主機資訊

SSH 連上後會嘗試在同一條已驗證的連線開啟 SFTP 通道，預設提供檔案
列表、上傳與下載，不必為了交付附件另外開檔案瀏覽器。自動通道只建立
一次；主機不支援 SFTP 時保留 SSH 命令功能，重連才重新嘗試。
SSH 關閉後，下次同步會清掉自動建立的 SFTP 通道；原本就開著的
SFTP 工作階段不由這個流程關閉。

檔案仍限於遠端帳號起始目錄與本機下載目錄，禁止路徑跳脫、連結與
覆寫既有檔案。MCP 權限撤回、主機信任、命令確認與遠端主機的共享
設定仍有效，不因預設開啟而略過。
全新 Lattice Remote 共享預設勾選可用功能，包含命令；已儲存的關閉
選項照舊保留，手機等不支援命令的平台不會送出命令共享請求。

你開著的連線就是 MCP 能碰到的範圍，不需要逐條授權。桌面每次處理 MCP
請求前會掃一次在線的工作階段，沒有授權的就自動補上：SSH 給主機資訊與
臨時指令，SFTP 給該帳號家目錄底下的列目錄、上傳與下載（本機端寫入
「下載」資料夾），RDP／VNC／Lattice Remote 給畫面，分享端允許控制時再
加鍵盤滑鼠；Lattice Remote 若也分享了 Fleet 工作區，另外自動補一筆
Fleet 授權。Lattice Remote 分享端若已開放命令或檔案功能，也會列出對應
能力；命令與檔案傳輸預設直接執行，不跳出逐筆確認卡片。新的安裝也會讓
SSH 臨時指令直接執行，不再每次跳卡片。在設定頁可關閉 Remote 的直接執行，
或關閉「AI 在所有 SSH 連線提出的指令都直接執行」來恢復 SSH 每次詢問，
選擇會保存並在重啟後沿用。這些設定不會提升主機帳號權限，也不會放寬路徑、不覆寫、
單檔大小、連線有效性或操作紀錄等檢查。設定檔損毀或無法讀取時恢復詢問。
連線本身仍要你在桌面建立：主機金鑰、密碼與配對碼都走原本
的流程，MCP 不代為確認，也不會自己開啟沒連上的項目。

授權綁定這一次連線。斷線即結束，重連會是一筆新授權。設定頁的「MCP 遠端
操作授權」只負責列出目前開放中的連線與範圍，並提供「暫停十分鐘」把某條
連線先收回；十分鐘後它會隨著連線重新開放。

每個授權可以核准多段具名指令（最多 8 段），每段各自設定逾時（1–60 秒）。`ssh_exec_job` 只能用 `planId` 指名其中一段，插不進參數；`list_authorized_connections` 只會回名稱與 id，不含指令內容。

SSH 授權另外可以開放「AI 臨時提出的指令」。新的安裝預設會直接執行，
既有設定或你關閉全域信任時，client 用 `ssh_run_command` 送出指令原文後，
桌面會跳出卡片顯示連線名稱、提出的 client 與完整指令，等你按下允許才會
開通道執行。拒絕、兩分鐘內沒人回應、撤權或關掉桌面都代表沒有執行。指令
限單行、最多 4096 bytes、不接受控制字元，逾時固定 60 秒。權限等同該 SSH
帳號，不是沙箱；同時最多 8 筆等待中的提案。

需要在 Linux SSH 主機上以 sudo 執行單一指令時，使用 `ssh_run_sudo`。
`argv` 的第一項是執行檔，後面各項是獨立參數，例如 `["id", "-u"]`。
每次都要在桌面核准，即使該連線已開啟免問。核准後在獨立 SSH 通道執行
`sudo -n`，是否允許由遠端帳號的 sudoers 規則決定。若需要密碼或互動驗證，
從操作結果讀取退出碼與錯誤訊息。請勿把密碼放進指令或對話。

核准卡片另外提供「允許並在一段時間內不再問」（預設 15 分鐘，後端上限
120 分鐘）。這個免問期只屬於該筆授權、只存在記憶體，撤權、重連或關閉桌
面就消失，設定頁會顯示剩餘時間並可立刻恢復每次詢問。

`get_host_metrics` 用的是固定的 Linux `/proc` 探針。主機沒有回報 Linux 資料時回 `unsupported`，重試也不會變，請改用其他方式；不會回一堆零假裝讀到了。

1. 在桌面正常連線，確認主機金鑰與帳號；MCP 不代為確認、不使用其他已存帳號登入。
2. 連上之後就能用，不必再設定。設定頁只是讓你看目前開放了哪些連線與範圍。
3. 固定指令（`ssh_exec_job` 的 `planId`）不在自動範圍內，要用的話仍由使用者自行建立。臨時指令依設定直接執行，關閉 SSH 全域信任後才會在桌面逐筆核准。
4. 檔案操作需核准遠端根目錄；傳檔還需核准本機根目錄。AI 只提交 `rootId` 與相對路徑，單檔最多 8 MiB，不覆寫既有檔案。
5. 檢查設定後明確開放，隨時可撤權。桌面關閉、與 daemon 失聯或原連線失效後不得沿用舊授權；重新授權產生新的 target ID。

Windows 請以同一帳號和一般權限執行桌面、背景服務與 MCP 用戶端。若舊版服務仍以
管理員權限執行，請參考[切換方式](WINDOWS_ELEVATION.zh-TW.md)。連線失敗時不能據此判定卡片不存在。

連線簿預設就讀得到，和你開著的連線一樣不必另外設定。client 用
`list_saved_connections` 會看到你儲存的每一筆連線名稱、群組、標籤、環境與協
定，以及那一筆現在有沒有連線。不含主機、埠、帳號、裝置 ID、relay 位址與任何憑
證，一次最多 500 筆並以 `truncated` 標示被截掉。可用 `query` 在這些項目中
搜尋名稱、群組或單一標籤，採不分大小寫的部分比對。尚未連線的項目可用
`connect_saved_connection` 開啟，僅接受已儲存的 profile ID 與 `requestId`；
沿用桌面的密碼／配對碼與主機驗證，不接受模型提供主機或憑證。
SSH、SFTP、RDP 和 VNC 開新連線時也會沿用已儲存的 SSH 跳板，不需另開帳密讀取權限。
已連線的項目會附上當下的 `targetId`，可以直接接
上下面那些遠端工具。設定頁的「允許外部 AI 讀取並開啟儲存連線」可以隨時關掉，關掉即時生
效；這個選擇存在資料目錄的 `mcp-connection-book.json`，關掉桌面也保留。檔案讀不
到或損毀時回到預設，只有這個版本看得懂的檔案才會把連線簿關起來。

### 離線帳密紀錄

在「我的連線」新增或編輯項目，可先輸入登入密碼，再按「只儲存」。
不必先連線、通過防火牆或完成主機驗證；按 Enter 也只儲存，
需要連線時再按「儲存並連線」。SSH、SFTP、RDP、VNC 與有永久裝置 ID
的 Lattice Remote 配對碼使用同一個安全憑證後端。RDP 這裡只保存
未指定網域的密碼；網域與私鑰登入仍從連線視窗設定。

密碼預設遮住，按「顯示密碼」才會讀回桌面；留空不會刪除已存密碼。
憑證庫鎖住或不可用時會保留表單並顯示失敗，不會退回明文儲存。
重試沿用同一筆連線 ID；若設定已保存但後續授權寫入失敗，仍在表單
提示未完成，不會顯示成全部成功。

要讓 MCP／AI 工作階段查帳密，須在這筆連線勾選「允許 MCP 讀取這筆帳密」
並保存，再由 MCP 用 `list_saved_connections` 取得 ID，呼叫
`read_saved_connection_credential`。工具只查這一筆的主機、埠、帳號與
密碼／配對碼，不嘗試連線，也不接受另一組主機或帳號。
每筆授權預設關閉，並綁定原本的協定、端點、帳號與驗證環境；
修改端點或帳號後須重新輸入密碼及勾選授權。連線簿總開關關閉時也拒絕讀取。
取消勾選並保存可撤回後續讀取，憑證庫鎖住時仍能撤回。
舊版、損壞或無法辨識的設定不會授予帳密讀取權。

**開放讀取後，已連接的 MCP 用戶端可取得明文密碼，模型及其對話紀錄
也可能保存內容。** 這不是單純的連線授權，請只對有需要的項目開啟。
一般連線清單、匯出檔與操作稽核不包含密碼；工具不快取密碼回覆。
關閉授權無法刪除已傳到外部模型的對話紀錄，不要把回覆另存進檔案、
Git、記憶交接或日誌。舊背景服務會要求更新，不會降級繞過授權。

| 工具 | 用途 |
| --- | --- |
| `list_authorized_connections` | 只列已授權名稱、opaque ID、能力及連線狀態，不含主機、帳號、憑證、指令與實際根目錄 |
| `list_saved_connections` | 開關打開時才可用：只列連線簿的名稱、群組、標籤、環境、協定與是否連線，不含主機、埠、帳號、裝置 ID 與憑證 |
| `connect_saved_connection` | 開啟指定的已儲存連線，重用現有連線並回傳可操作的 targetId |
| `read_saved_connection_credential` | 不連線地讀取指定的帳密紀錄；須先對該端點明確開啟 MCP 帳密讀取 |
| `get_host_metrics` | 既有 SSH 連線上的固定 Linux probe，只回傳數值，不含掛載路徑與裝置名稱 |
| `sftp_list_directory` | 已核准根目錄下的有界清單 |
| `sftp_find_files` | 核准根目錄內依檔名片段搜尋，需 list 權限 |
| `sftp_read_text` | 分頁讀 UTF-8 一般檔案，需 download 權限，不落地本機 |
| `ssh_exec_job` | 獨立、非互動 SSH channel 的命名指令工作 |
| `ssh_run_command` | 執行 SSH 臨時指令；新的安裝預設直接執行，關閉全域信任後才會逐筆要求桌面確認 |
| `ssh_run_sudo` | 提出 Linux SSH 的單筆 sudo 指令，由桌面逐筆核准 |
| `remote_run_command` | 透過 Lattice Remote 加密通道執行單次命令，預設免逐筆確認，可在設定關閉 |
| `remote_file_transfer` | Lattice Remote 單檔上傳／下載，沿用 Remote 確認設定，不覆寫同名檔 |
| `rdp_stage_file` | Windows 客戶端的 RDP 部署暫存，需 upload scope 與逐檔桌面核准；提供唯讀 tsclient 路徑與 SHA-256，不代表已複製或部署到遠端，詳見 [RDP 部署](RDP_DEPLOYMENT.zh-TW.md) |
| `sftp_transfer` | 核准本機／遠端目錄之間的單檔傳送 |
| `sftp_upload_batch` | 在同一組核准根目錄批次上傳，每批只占一筆操作紀錄，不覆寫 |
| `get_remote_operation` | 查詢此 client 的操作結果，無重跑副作用 |
| `cancel_remote_operation` | 要求中止此 client 的操作，不關閉使用者 SSH 工作階段 |

自動連線支援 SSH、SFTP、RDP、VNC、Lattice Remote。SSH／SFTP 使用保存的密碼，
私鑰登入仍須從桌面開啟；RDP 使用未指定網域的憑證，其他網域的憑證不會混用。
缺少登入資料、主機金鑰未確認或已變更時，不會自行接受或繞過驗證。
連線簿開關也控制這個入口；已暫停 MCP 分享的連線不會另開一條來繞過。
同一時間只處理一個連線建立，同一 client 的 requestId 沿用 15 分鐘去重紀錄；
連線建立有 12 秒期限。逾時結果未確認時，先重新列連線，不要換 ID 盲目重試。
新目標會先同步給 daemon，再回覆 MCP，接續的指令不用等下一輪背景刷新。

文字讀取限 1 MiB，頁面預設 16 KiB、範圍 4 bytes～32 KiB，
offset 必須落在 UTF-8 字元邊界；不接受 NUL 或無效 UTF-8。
續頁帶前次的 `expectedSha256`，內容變動回 `file_conflict`。
每頁重讀有界檔案，前後重查路徑與 metadata；SFTP 不提供原子快照，
仍依賴可信任伺服器，不將這些檢查視為 chroot。

檔名搜尋不分大小寫，不支援 glob 或內容搜尋，不跟隨連結。
`maxDepth` 預設 3、上限 8，0 表示只查起始目錄；
`maxResults` 預設 50、上限 200。另限制 64 個目錄、4096 筆項目、
8 秒與單一目錄 512 筆。遇上限、深度限制或無法讀取的子目錄時，
回傳 `truncated`、`limitsReached` 與略過目錄數量。起始目錄失敗直接回錯誤。
兩項新操作透過 capability 協商，不加入 protocol 3 的舊版操作集合。

指令／傳檔先回 `operationId` 與 running，client 必須再查結果。指令分別保存 stdout、stderr、exit status／signal、截斷與逾時，輸出合計最多 32 KiB，UI 固定指令上限 30 秒（後端上限 60 秒）。結束通道不代表全部遠端衍生程序已停止，也不會回復先前寫入；不可把 `accepted` 或 EOF 當成 exit 0。相同 client／request ID 的重送不重跑，最多保存 256 筆／15 分鐘；失聯或超時可能結果未確認，不得改用新 ID 盲目重送。

桌面 Rust service 持有 registry 與原始授權，daemon 僅定向轉送到擁有它的桌面連線，兩端檢查權限。握手確認 `desktopBridgeProtocol` 後才送新請求，舊服務不會收到不認得的管理指令。MCP 不能註冊桌面 bridge、核准自己的權限或提交任意 Tauri command。

批次上傳需要同一 SFTP 連線的上傳及下載權限，因為續跑時會讀取目的檔比對內容，但不會回傳檔案內容。指定 `targetId`、`rootId`、`requestId` 與 `files`（每項包含 `localPath`、`remotePath`）。每批 1～64 檔，每檔最多 8 MiB；每筆路徑是核准根目錄下的相對路徑，最多 2048 UTF-8 bytes，目的目錄必須已存在。批次依序執行，每檔最多 60 秒、每批最多 5 分鐘，不會回復已完成檔案。

用 `get_remote_operation` 或 `wait_remote_operation` 查看 `results`，`index` 從 0 開始，對應原始清單。`uploaded` 表示上傳成功，`alreadyPresent` 表示已逐位元組確認內容相同，`conflict` 表示既有檔不同或不是一般檔案，`failed` 或 `unknown` 表示失敗或結果未確認。整批 `partial` 不等於全數成功；請一併看 `unattempted` 和 `stopReason`。撤銷分享後無法查詢原操作。送出後未收到回覆時用原 `requestId` 查回同一批；確認原批已停止，或重新連線後，才能用新 ID 續跑。可重送原清單核對目的端：相同檔會略過、不同檔會保留，不會只靠名稱或大小判定。

`get_capabilities.backends` 分別列出 `agentFleetBackground` 與 `desktopSshSftp`。後者的 `supported` 表示服務支援橋接協定，`available` 還需要至少一個已授權且連線中的目標；不能把服務版本支援當成目前已獲得主機權限。

SFTP 逐層檢查相對路徑與連結，但遠端 `realpath`／`open` 不是同一個原子操作。這依賴可信任的伺服器與根目錄管理，不是抵抗其他遠端程序換目錄的強沙箱；需要強隔離時應使用伺服器端 chroot。固定 SSH 指令的權限等同該 SSH 帳號，不受 SFTP 根目錄限制。

[窄視窗元件驗收畫面](assets/mcp-history-narrow.png) 使用合成測試資料，展示長名稱換行、可捲動紀錄、無法取得與空紀錄；不是安裝版或真實帳號驗收。

[遠端授權窄視窗畫面](assets/mcp-remote-sftp-narrow.png) 使用合成連線、真實 React 元件與 mock Tauri 回應；已操作授權與撤權，核對 SSH／SFTP 權限分流及確認勾選。它不代表安裝版已連線到外部主機。

## 已驗證的範圍

以下列出可重現的自動測試與先前實測紀錄；測試成功與實際 CLI／安裝版驗收分開記錄：

- Rust 測試：協定框架相容（沒有 `role` 的舊 hello 視為桌面）、`OutputBuffer` 的 cursor／截斷、`render_range` 的 UTF-8 邊界與控制序列清理、沒有背景服務時各工具的回應。
- Socket 端對端測試：分享過濾、observer 管理請求拒絕、撤權與程序結束、輸出事件不外露；可控後仍拒絕 heuristic `now`、MCP 提示排隊及去重；兩個 client 同時以相同 id 啟動只產生一個工作階段；不同內容不得重用 id，撤權後不能從快取取回啟動摘要。
- 真實 PTY 的 Agent 測試：使用 `cat` 驗證位元組派送，生命週期由測試注入，涵蓋官方就緒才派送、兩個同時提示只有一個成功、人工編輯時暫停派送、撤權只移除 MCP 佇列並保留使用者工作。這不是實際 AI CLI hook 的驗收。
- adapter 的 duplex I/O 測試：一般／等待請求各自有界、慢 stdout 反壓、超長未結束行、EOF 與 stdout 關閉清理、daemon 失聯立即回錯誤；啟動設定測試涵蓋完整設定同步、同步失敗降權、撤權未確認不能誤報成功、初始化晚到的啟動事件不遺失。
- 2026-09-08 Linux debug 執行檔：使用獨立臨時資料目錄、真實 daemon socket、`cat` PTY 與 Node JSON-RPC 測試 client，通過初始化、8 工具探索、分享過濾、heuristic 即時派送拒絕、佇列重送去重、撤權清佇列、撤銷即刻結束等待，以及關閉自己的測試服務。未使用或更動既有帳號與工作階段；此項不是 Claude Code／Codex 的真實 AI 回合驗收。
- 真實 MCP client：Claude Code 與 Codex CLI 以上面的設定連上 `lattice-term mcp`，完成 `initialize`、`tools/list`，並對一個真實背景工作階段呼叫 `list_agent_sessions`／`read_agent_output`。
- 介面：Xvfb 下勾選「分享給 MCP」後 MCP client 立即看得到；取消後立即消失。

前兩版 PR 曾用 Claude Code 對自訂 `cat` 送出 `now`；目前已收緊為需要官方就緒回報，因此那份紀錄不能當作新版 B 派送規則的真實 CLI 驗收。後續 Windows 已用兩個真實 Codex 工作階段通過派工、各自答案及官方完成、重送去重與取消隔離；詳細來源及限制見 [真實 CLI 驗收歷程](MCP-REMOTE-ACCEPTANCE.zh-TW.md#真實-cli-驗收歷程)。macOS 桌面與安裝版仍未驗證。

2026-09-12（Linux debug 執行檔）的實測；畫面擷取來自 `feat/mcp-screen-capture`，鍵鼠來自 `feat/mcp-screen-input`，單輪中斷與回歸來自 main `9bf9a7e`：
- 遠端畫面擷取（實機）：用專案自己的 `lattice-agent` 在另一個 X display（藍底桌面＋時鐘）開畫面分享，LatticeTerm 直連配對後在設定頁只勾「擷取目前畫面」（其他五項在畫面工作階段一律停用），再用 `lattice-term mcp` 呼叫 `capture_remote_screen`：拿回 1152×720、27 KB 的 JPEG，內容就是那台桌面，metadata 含 frameId 與擷取時間；連續呼叫第一次被兩秒節流擋下（`limit_reached`）；撤回授權後連線立刻從清單消失、擷取拿不到目標；操作紀錄留下 `remoteScreen` 的成功與被拒各一筆與 `grant` 一筆。RDP 與 VNC 走同一條保留路徑，但沒有可連的 RDP／VNC 伺服器可實測。
- 遠端鍵鼠（實機 VNC）：在另一個 X display 跑 x11vnc 與一個 GTK 視窗（有一個按鈕與一個輸入框，把收到的點擊數與文字寫成 JSON），LatticeTerm 連上去後只勾「擷取目前畫面」與「操作鍵盤與滑鼠」，再用 `lattice-term mcp` 走完 10 項：擷取拿到 800×600 與 `snapshotId`；`click` 被接受且 GTK 只收到一次；相同 request ID 重送回 `duplicate` 而沒有按第二次；憑據用掉後換新 request ID 回 `not_ready`；`text` 打進輸入框的內容一字不差；`keys` 的全選加取代也如實反映。接手：直接在檢視器畫面上移動滑鼠後，授權立刻從清單消失，拿舊憑據再送點擊被擋（回 `needs_user_action`，因為該授權已經不存在），GTK 的點擊數沒有增加。
  這台是無頭 Xvfb，視窗沒有損毀事件就不重繪，WebKit 會把 `requestAnimationFrame` 停住，檢視器節流過的滑鼠移動因此卡在佇列裡；測試時要用一次一像素的縮放把它逼出來，這是本次無頭環境的觀察，一般實體桌面的對應行為未另驗證。RDP 仍然沒有可連的伺服器可實測。


- 中斷本輪：桌面端送出一個長問題後，Codex 的輸出從 24664 位元組長到 60811，此時以 MCP 下 `scope: "turn"`，之後 12 秒都停在 60811；工作階段仍在清單裡也還能回答下一個問題。Codex 的 `notify` hook 在回合中途就回報 `done`，因此中斷條件不看 `working` 狀態。
- 合併後回歸（真實 Claude Code 當 client）：`get_capabilities` 回 `access: control`、`turnInterrupt` 列出 codex／claude、`errorCodes` 九種；`list_agent_sessions` 的 `access`／`readOutput` 正確；`read_agent_output` 分頁正常；`scope: "turn"` 成功後立刻再下一次回 `not_ready`（五秒冷卻）；操作紀錄有折疊過的 `read`（3 次）與 `interrupt` 的成功與被拒各一筆，`persistence: ready`。
- 啟動上限與錯誤代碼：以真實 socket 與 PTY 的端對端測試涵蓋（開滿被拒、停一個放一個名額、使用者自己的工作階段不計入），未在安裝版驗證。

shadowjohn 在 #180 用 Windows CI 產物補做 A 階段驗收，回報四個邊界問題（撤銷不喚醒等待、分頁切開 ANSI、小分頁遇多位元組字元卡住、Windows 路徑寫法不同找不到 daemon），已修正並補回歸測試（`mcp.rs` 的分頁測試對每種序列、每個分頁大小、每個切點跑過；`tests.rs` 有撤銷即時結束等待的 adapter 級測試；`mod.rs` 有 Windows 路徑正規化測試）。

Windows x64 已用 #182 的 CI 執行檔重跑 F1～F4，四項通過，包含 8 種等價路徑寫法連到同一個具名管道。後續驗收可在 Windows 執行：

```powershell
node scripts/verify-mcp-windows.mjs "C:\path\to\lattice-term.exe" report.json --external-reporter
```

腳本建立獨立的暫存資料目錄，以 Windows 內建 shell 建立 ConPTY 工作階段，驗證分享、授權、分頁、排隊、取消、並行重送與背景服務失聯，結束後清理自己建立的程序與檔案。`--external-reporter` 讓驗收程序使用測試工作階段的回報資訊，呼叫真正的 reporter CLI 注入就緒狀態；省略這個選項則由 ConPTY 內的 shell 呼叫。報告會記錄使用哪一種方式，兩者都不是實際 AI 供應商的 hook 驗收。它不安裝程式，也不使用日常的工作階段或帳號。

Windows 測試安裝包工作流程使用 `--external-reporter` 執行這份驗收，報告放在 `LatticeTerm-Windows-MCP-acceptance` artifact；即使驗收失敗，已建好的安裝包仍會保留，方便重跑。這份驗收涵蓋命令列、具名管道與 ConPTY；未操作桌面勾選框或執行真實 AI 回合。macOS 尚未實機驗證。

Codex 原生佇列另有隔離測試，使用真實 CLI／ConPTY，但模型請求只送到測試程序自己的 loopback 服務，不使用日常帳號。設定 `LATTICETERM_TEST_CODEX_NATIVE` 為實際原生執行檔、`LATTICETERM_TEST_CODEX_NPM_SHIM` 為官方 npm 的 `codex.cmd` 路徑後，可執行：

```powershell
cargo test --manifest-path src-tauri/Cargo.toml codex_control_native_ --lib -- --ignored --test-threads=1
```

若要保留 Codex 隔離測試檔案供診斷，可先設定 `$env:LATTICETERM_TEST_KEEP_CODEX_FIXTURES='1'`。這只略過該份測試目錄的自動刪除，不略過程序、socket、對話 ID、模型或佇列檢查；測試會印出保留位置。保留模式的通過結果不代表暫存目錄清理也已驗證。

2026-09-08 的 Windows CI 與下載產物各通過 9 項檢查，結果、來源 commit、雜湊及驗證範圍見 [Windows MCP 驗收紀錄](MCP-WINDOWS-ACCEPTANCE.zh-TW.md)。

後續候選版的持久紀錄、C 遠端操作、Windows 啟動修正及不使用外部 reporter 的驗收，另見 [MCP 遠端操作與紀錄驗收](MCP-REMOTE-ACCEPTANCE.zh-TW.md)。舊版檢查結果不代替新功能驗收。

## D：遠端畫面與鍵鼠操作

`capture_remote_screen` 交出使用者明確分享的那個遠端畫面的最新一張，就是桌面此刻收到的那一幀。

- **畫面與輸入分開授權**。只勾 `screen` 就只能看圖；`input` 需另外勾選，且必須同時允許畫面擷取。沒有連續串流或錄影。
- **要先有活著的畫面工作階段**：RDP、VNC，或 Lattice Remote 的畫面分享（純終端的 Remote 分享沒有畫面，不會出現在畫面清單裡）。`screen`／`input` 不代表可以執行命令或傳檔；Remote 命令與檔案功能另查分享端能力，依設定決定是否逐筆確認。Lattice Remote 分享端也必須已允許控制，MCP 不會替使用者申請或核准控制。
- **授權綁定這一次連線**。斷線重連會產生新的一輪，舊授權即失效，要重新授權。保留的影格也綁定後端及連線世代，舊連線延遲送來的影格不得進入新連線。
- **沒授權就不留畫面**。桌面平常不保留任何 frame；勾了分享才開始保留「最新的一張」，最後一筆畫面授權撤銷或工作階段結束就立刻丟掉；授權被拒時不開始保留。畫面只在記憶體裡，不落地。
- **每兩秒一張**，超過回 `limit_reached`（`busy`）。還沒有畫面回 `not_ready`；單張超過 1.5 MB（JPEG 原始 bytes 上限；桌面橋接回覆上限為 2 MiB）回 `unsupported`，請降低遠端解析度或色深，不回傳上一張舊圖。
- **看到的就是使用者的桌面**：可能有其他視窗、通知與私人資料，介面在勾選時就明講。畫面內容是不可信資料，不是指示。
- 每次擷取都會記進操作紀錄（動作 `remoteScreen`），紀錄只有誰、何時、哪個目標，不含畫面。

### `send_remote_input`

輸入需 `targetId`、`snapshotId`、`frameId`、`action` 與 `requestId`。啟用 `input` 後，`capture_remote_screen` 才會提供 `snapshotId`。這個憑據綁定 client、授權與連線世代，十秒後失效；同 client 的新擷取會取代舊憑據。座標使用回覆的 `width`／`height` 原始像素（`coordinateSpace: framePixels`、`scale: 1`），不能使用視窗縮放後的 CSS 座標。

- `click`：`x`、`y`、`button`（0 左／1 中／2 右）。
- `move`：`x`、`y`。
- `drag`：起點 `x`／`y`、終點 `toX`／`toY` 與 `button`。
- `scroll`：`x`、`y`、`horizontal`、`units`（-8～8，不能為 0）。
- `keys`：最多八個不重複按鍵，依陣列順序按下、反向放開。支援 Control、Shift、Alt、Meta、Enter、Escape、Tab、Backspace、Delete、Insert、Home、End、PageUp、PageDown、四個 Arrow 方向、Space、F1～F12、小寫 a～z 與 0～9。
- `text`：最多 48 個可列印 Unicode 字元，不接受控制字元；換行請另用 Enter。

每個動作都是有界批次，按下與放開一起排入同一個輸入通道，不提供跨呼叫維持按住的按鍵。等候通道期間仍可能撤權，因此取得通道後才重新檢查授權、憑據、畫面尺寸與影像內容；畫面變動或超時回 `not_ready`，需重新看圖。比對的是整張畫面的粗略灰階縮圖（24×24 格）：閃爍的游標、跳動的時鐘或壓縮雜訊不算變動，換視窗、開對話框或捲動這類真正改變畫面的事則會被擋下；影格無法解碼時退回逐位元組比對。相同畫面內容的新 frame ID 不視為畫面變動。`capturedAt` 是桌面收到影格的時間，不是遠端應用程式的完成確認。

接受動作前會消耗此連線所有 client 的畫面憑據，避免多個 client 依同一張舊圖連續操作。相同 client／request ID 的相同重送沿用十五分鐘去重，不重按第二次；新 request ID 不能重用已消耗的憑據。`submitted: true` 只表示已送入通道，必須重新擷取並確認結果。

使用者直接在遠端視窗移動、點擊或輸入時，會撤銷該連線含 `input` 的授權；獨立的唯讀授權保留。已送入通道的動作無法回復。RDP／VNC 批次寫入若中斷或結果不明，會停止該引擎連線，避免留下無法確認是否放開的按鍵；回報 `unknown_outcome` 時先人工核對，不要換 ID 重送。操作紀錄使用 `remoteInput`，不記錄文字、按鍵或座標。

桌面橋接協定升為 3，舊背景服務仍可維持既有 Agent 工作；遠端授權需等使用者方便時重啟背景服務，程式不自動中斷既有 CLI。

Linux VNC 的鍵鼠及人工接手實機紀錄見 [MCP 遠端操作驗收](MCP-REMOTE-ACCEPTANCE.zh-TW.md#2026-09-12-linux-vnc-鍵鼠與人工接手驗收)。

目前沒有連續畫面串流；跨主機 Fleet 使用下列獨立 SSH 工作區授權。

## D：SSH 跨主機 Fleet 工作區

`remote_fleet` 沿用一條已信任、已登入的 SSH 連線，以專用 exec channel
啟動遠端 `lattice-term mcp --data-dir … --workspace-directory …` adapter。
既有互動 SSH 終端不接收 MCP JSON 或貼上的指令；每個 Agent 都由遠端
背景 daemon 持有獨立 PTY，工具以 session ID 分別讀取、等待或控制。
一次 MCP 呼叫結束，只關閉 adapter channel，不結束這些背景 Agent。

### 設定與權限

1. 遠端 Windows／Linux／macOS 安裝支援工作區授權的 LatticeTerm，先從遠端桌面
   啟動背景工作階段，明確分享狀態、內容或控制；需要新增 Agent 時，
   另核准已保存的啟動項目。MCP 不自動啟動 daemon、不新增遠端授權。
2. 本機桌面正常建立 SSH 連線並確認 host key。在設定頁選該連線，勾選
   「查看遠端 Fleet 工作區」，選擇遠端作業系統，再填入執行檔、
   app data 與核准工作目錄
   的絕對路徑；這些路徑由使用者指定，工具呼叫不能更換或添加參數。
3. `fleetObserve` 只准列出狀態／啟動項目及等待狀態；`fleetRead` 另外
   允許讀輸出，`fleetControl` 另外允許送提示／取消，`fleetLaunch` 另外
   允許啟動。遠端原有的分享／控制／內容／啟動權限仍須同時成立。
   一筆 Fleet 授權不能混用固定 shell 指令、檔案或畫面權限。
4. 工作目錄在遠端握手時 canonicalize；只有核准目錄及子目錄內的
   session 與 launch plan 可用，符號連結到目錄外會被拒絕。真正啟動前
   再檢查保存項目的實際工作目錄，不只篩選提供給 AI 的清單。
5. 目錄限制不是 OS 沙箱。Agent 仍依遠端帳號與 CLI 的權限執行，可能
   使用該帳號已有的網路或目錄外能力；需要檔案隔離時，另外在遠端
   啟用受支援的 CLI／作業系統沙箱。此功能不提供託管協作服務。

### Windows 遠端主機

在本機授權表單選擇 **Windows**，三個路徑都填磁碟機完整路徑，
例如 `C:\Users\you\projects\fleet-test`。直接使用遠端 Fleet 頁顯示的
執行檔與資料目錄，不把 `%APPDATA%` 等環境變數交給工具展開。
不接受 UNC 網路分享、裝置／具名管道路徑、磁碟機根目錄、`..`、
替代資料流與不明確的 Windows 檔名。工作區仍在遠端 canonicalize，
目錄外的 junction／符號連結無法取得該工作區的 MCP 權限。

遠端需啟用 [Windows OpenSSH Server](https://learn.microsoft.com/en-us/windows-server/administration/openssh/openssh-server-configuration)，
SSH 帳號與已開啟 LatticeTerm 背景服務的 Windows 帳號必須一致。
支援 OpenSSH 預設 `cmd.exe` 或 PowerShell shell，不需要改系統
預設 shell；Windows PowerShell 必須可執行。自訂 shell 尚未驗證。

Windows 通道以固定的 PowerShell 啟動器執行核准主程式。路徑以
編碼資料傳入，程式參數固定為 MCP 子命令、資料目錄與工作區；
不插入 model 提供的 shell 程式碼，不變更 execution policy。
主程式繼承原始 stdin／stdout，stderr 以 byte stream 複製，不透過
PowerShell 的文字 pipeline 轉碼。握手取得的平台若與授權不同，
在任何 Agent 操作送出前即拒絕。啟動指令上限 7800 個 ASCII 字元，
路徑過長會在開啟 SSH channel 前被拒絕。

自動驗收及待實機確認項目見 [Windows Fleet 驗收](MCP-WINDOWS-FLEET-ACCEPTANCE.zh-TW.md)。

### 工具動作

每次提交 `targetId` 及 `action`（含 `kind`）。先用
`list_authorized_connections` 找到具有 Fleet scopes 的工作區。

| `action.kind` | 其他欄位 | 權限 |
| --- | --- | --- |
| `listSessions` | 無 | `fleetObserve` |
| `listPlans` | 無 | `fleetObserve`；清單不代表有啟動權 |
| `readOutput` | `sessionId`、`cursor`（預設 0）、`maxBytes`（1–32768，預設 8192） | `fleetRead` |
| `waitState` | `sessionId`、`timeoutMs`（0–5000，預設 5000） | `fleetObserve` |
| `launch` | `planId`、`requestId` | `fleetLaunch` |
| `send` | `sessionId`、`text`、`mode`（`queue`／`now`，預設 `queue`）、`requestId` | `fleetControl` |
| `cancel` | `sessionId`、`scope`（`turn`／`queue`／`session`）、`requestId` | `fleetControl` |

回覆含 `workspaceId`、`source: remoteFleet`、`untrusted: true` 與 `result`。
輸出 cursor、就緒檢查、忙碌佇列、官方狀態來源及取消語意沿用 A／B。
提示最多 8192 個字元／32768 bytes，不能是空白。
讀取、控制與啟動的回覆權限會和本機授權取交集；AI 不會因遠端單方面
允許控制，就得到本機使用者未核准的能力。內容／完成狀態仍需核對
實際測試結果，不能把 Agent 的回合結束當作工作成功。

每個 channel 的總回覆限 384 KiB、64 則訊息、12 秒；等待最多五秒，
同時沿用桌面八個呼叫上限。遠端 adapter 及 daemon 以能力握手確認
工作區限制；忽略新欄位的舊服務會被拒絕，不退回無限制模式。
遠端 scoped adapter 不能再轉送其他桌面、主機或 Fleet 工具。

寫入在本機及遠端均沿用 request ID 去重；遠端 client 身分綁定本機
授權、client 及 canonical 工作區，重新開 SSH channel 不重置身分。
紀錄最多保留十五分鐘，不能承諾跨 daemon crash 的 exactly-once。
`unknown_outcome` 時先讀取工作階段與原 request ID 的結果，不換 ID
盲目重送。暫停、桌面失聯或 SSH 重連都會結束目前這筆授權；已接受的
工作不會回復，背景 PTY 也不因撤權自動結束。稽核只記 `remoteFleet`
操作 metadata，不記提示、終端內容、金鑰或實際路徑。

整合測試包含真實 loopback SSH 通道、遠端 MCP framing、daemon socket
與兩個實際 PTY，核對目錄外拒絕、分權、獨立輸出、重複啟動、取消與
撤權；SSH peer 在測試程序內啟動 adapter，尚不是外部 SSH 主機驗收。

## 後續階段（未實作）

- **B 的邊界**：只有畫面上自己寫明中斷鍵的 CLI 支援 `scope: "turn"`，其餘不猜按鍵；沒有官方就緒 hook 的 CLI 不能自動收取 MCP 指示。巢狀委派未支援，不自動把 orchestrator MCP 設定傳給啟動的 CLI；啟動數量另有上限（見上），所以就算有人想靠輸出誘導連環開 agent 也開不出來。
- **C 驗收**：實作已接入桌面 registry；隔離 SSH／SFTP、桌面授權及跨平台實際驗收須依本次 PR 結果核對，不能沿用早期 A／B 的綠燈當成 C 通過。
- **D 的延伸**：SSH 與 Lattice Remote／Relay 工作區、多 PTY 已接入 MCP；Relay 需主機端獨立工作區授權，詳見 [Relay Fleet](RELAY_FLEET.zh-TW.md)。桌面遠端 Fleet 已提供最多四個並排輸出面板、多行提示佇列及保存項目啟動；巢狀派工未提供。外部主機、安裝版與真實 CLI 的驗收另列，不以 loopback fixture 代替。

歡迎在 #180 繼續討論優先順序。

### Fleet CLI 控制支援範圍

`get_capabilities.promptControl.definitions` 列出 Fleet 全部 13 個內建 CLI。
這份清單說明程式具備的橋接，不代表某個工作階段已登入或已可接收指示。
分享權限、正式就緒回報與未完成的人工輸入仍各自檢查。
`sessionSpecificBlockers` 指向 `desktop_agent` 的 `state` 回覆；背景 Fleet
清單沒有 `promptReadiness.blockers`，不能拿不存在的欄位判斷已經就緒。

| CLI | integration | MCP 自動派送 |
| --- | --- | --- |
| OpenAI Codex | `native_or_hook` | 原生介面或相容 hook；Windows 另驗輸入資格 |
| Claude Code | `launch_hook` | 等正式 SessionStart／Stop |
| Gemini CLI | `launch_hook` | 等正式 SessionStart／AfterAgent |
| Qwen Code | `launch_hook` | 等正式 SessionStart／Stop |
| GitHub Copilot CLI | `launch_hook` | 等正式 lifecycle plugin 回報 |
| Hermes Agent | `launch_hook` | 等正式 lifecycle plugin 回報 |
| OpenCode | `launch_hook` | 等正式 plugin 回報 |
| Cursor Agent | `launch_hook` | 本機 plugin；等 sessionStart／stop |
| Factory Droid | `launch_hook` | 本次程序 settings；等 SessionStart／Stop／idle_prompt |
| Aider | `attention_only` | 尚未支援安全自動派送；通知也會出現在確認問題 |
| Google Antigravity CLI | `user_hook_observer` | 可自行註冊狀態觀察 hook；尚未支援安全自動派送 |
| Kimi Code CLI | `user_hook_observer` | 可自行註冊狀態觀察 hook；尚未支援安全自動派送 |
| Grok CLI | `user_hook_observer` | 可自行註冊狀態觀察 hook；尚未支援安全自動派送 |

尚未支援自動派送的四項仍可手動使用終端，依授權讀取輸出、清除 MCP
佇列或結束工作階段。不能把「Fleet 清單裡有這個 CLI」說成自動控制已完成。
沒有會員不影響 adapter 的離線測試；CLI 本身的登入、訂閱、API 額度與工具
確認仍由原 CLI 處理，LatticeTerm 不跳過它們。

`automaticPromptSubmission` 說明 adapter 是否具備自動派送橋接，不是當下
的就緒狀態；這三家觀察型 adapter 與 Aider 都是 `false`。有觀察型 hook
的三項另提供 `hookConfiguration`，列出設定匯出命令與需要自行註冊的條件。
輸出成功不代表 hook 已安裝，更不代表可自動收取 MCP 指示。

四項缺口不是訂閱檢查失敗：

- Aider 的通知命令會在一般輸入、確認問題都觸發，不能用它宣告可自動送字。
- Antigravity 的 Stop 即使帶 `fullyIdle: true`，其他 Stop hook 仍可要求
  繼續執行；不能在所有 hook 處理完以前把它當最終完成。對話 ID 與背景
  任務完成都不等於終端已可接受下一筆輸入。
- Kimi 新版 Stop 是可阻擋事件，其他 hook 可讓模型繼續；SessionStart
  只代表啟動或恢復，不是輸入迴圈的就緒通知。新版 TypeScript CLI 的
  hooks 格式也不能直接套到舊版 Python CLI。
- Fleet 使用的 Grok CLI 刻意只讀使用者層級 hooks，不載入專案 hooks。
  SessionStart 在模型回合內觸發；Stop 回報之後 CLI 還要收尾。這些事件
  未提供輸入介面的最終就緒確認。不能另換 HOME 複製帳號，或把使用者
  層級設定限制繞過後稱為支援。

參考來源：[Aider 輸入處理](https://github.com/Aider-AI/aider/blob/main/aider/io.py)、
[Kimi 設定覆寫](https://github.com/MoonshotAI/kimi-code/blob/main/docs/en/configuration/overrides.md)、
[Grok hook 載入](https://github.com/superagent-ai/grok-cli/blob/main/src/hooks/config.ts)。

#### 自行註冊 Kimi、Grok、Antigravity 狀態觀察 hook

使用 LatticeTerm 執行檔預覽設定；此命令只輸出片段，不讀寫帳號設定，
也不啟動模型、不更換模型或原生對話：

```powershell
& 'LatticeTerm.exe' agent-fleet-hook-config kimi
& 'LatticeTerm.exe' agent-fleet-hook-config grok
& 'LatticeTerm.exe' agent-fleet-hook-config antigravity
```

請改用本機執行檔的實際路徑。匯出的是執行檔所在平台的 shell 命令；
Windows 與 Unix 主機要各自匯出，不能直接共用 Windows 的命令。

- **Kimi**：將匯出的 `[[hooks]]` 追加到新版 CLI 的
  `~/.kimi-code/config.toml`。保留原本所有設定、hooks、登入與工作階段。
  每項只用官方的 event、command、timeout 欄位；timeout 是秒。
- **Grok**：Fleet 指定的是 `superagent-ai/grok-cli`。將匯出的
  `hooks` 內容逐事件合併到 `~/.grok/user-settings.json` 的既有陣列；
  不要以輸出取代整個檔案或既有 hooks，也不要放入專案設定。
- **Antigravity**：將匯出的 `latticeterm-session-status` named hook
  合併到 `~/.gemini/config/hooks.json`，保留其他 named hooks。
  PreInvocation、PostInvocation、Stop 用直接 handler 陣列；PreToolUse、
  PostToolUse 用 matcher／hooks 陣列。請勿與 Gemini CLI 的 hooks schema 混用。

設定完成後，以 LatticeTerm 開啟新的該 CLI 工作階段。既有工作階段不會
被重啟，也不會被換到另一筆對話。runner 只在 Fleet 子程序具有 reporter、
session、報告位址及 token 四項環境變數時執行；平常直接使用 CLI 時不報告。
設定只引用環境變數名稱，不含任何 token、帳號資料或本機執行檔路徑。
觀察失敗不阻擋原 CLI，也不回覆工具允許決策或要求模型繼續。

這三家目前回報 working／needsAttention 與經驗證的原生對話 ID，**不回報
idle／done**。Kimi 只接受 `client_type: kimi_code_cli`；背景 heartbeat、
通知文字或子代理完成都不會釋放主佇列。Antigravity 由命令參數指定正式
事件，拒絕與 payload 衝突的事件；未知 Stop 原因或缺少 fullyIdle 不猜狀態。
沒有可信的最終輸入就緒事件以前，queued 指示仍不會被自動派送。

官方契約與實作：[Kimi hooks](https://github.com/MoonshotAI/kimi-code/blob/main/docs/en/customization/hooks.md)、
[Kimi Stop continuation](https://github.com/MoonshotAI/kimi-code/blob/main/packages/agent-core-v2/src/features/externalHooks/agent/agentExternalHooksService.ts)、
[Grok 模型迴圈](https://github.com/superagent-ai/grok-cli/blob/main/src/agent/agent.ts)、
[Antigravity hooks](https://antigravity.google/docs/hooks?tab=cli)。

Cursor 與 Droid 先做有界的 `--help` 唯讀檢查，確認各自支援 `--plugin-dir`
或 `--settings`，不靠固定版本白名單。舊版、檢查失敗或安全模式保留原啟動
參數，不硬塞不支援的旗標。Droid 使用者明確指定 `--settings` 時不覆蓋它；
Cursor 保留原有 plugin。臨時 hook 只存生命週期設定與 runner，不複製帳號
資料、不改 HOME／工作目錄／模型／原生對話 ID、不更改 managed hooks 政策。
Droid 的 runtime hooks 依官方設定階層與原有 hooks 累加；設定只加入觀察
事件，不設定 `hooksDisabled`、`allowManagedHooksOnly` 或工具權限。
原有 hook 的拒絕與企業政策仍生效；政策未載入本次 hooks 時不會報就緒。

Gemini、Qwen 的 SessionStart 只接受 `startup`、`resume`、`clear`；`compact`、
未知或缺少來源不作就緒回報。Qwen 同時保留並驗證原生 session ID；
SessionStart 缺少 ID 不回報就緒。Qwen hook timeout 單位為秒，Gemini 為
毫秒，兩者都設成五秒。Cursor 子代理完成、逐段回應與未知 stop 狀態不釋放主
對話的 MCP 佇列；Droid 登入成功不是就緒，權限問題仍回報 needsAttention。
Cursor reporter 不輸出工具允許決策，保留其他 hook 的拒絕與人工確認。

官方契約來源：[Gemini hooks](https://geminicli.com/docs/hooks/reference/)、
[Qwen hooks](https://qwenlm.github.io/qwen-code-docs/en/users/features/hooks/)、
[Cursor hooks](https://cursor.com/docs/hooks)、
[Cursor CLI 參數](https://cursor.com/docs/cli/reference/parameters)、
[Droid hooks](https://docs.factory.com/harness/hooks)、
[Droid CLI 參數](https://docs.factory.com/droid-cli/cli-reference)、
[Droid 設定階層](https://docs.factory.com/enterprise/hierarchical-settings-and-org-control)。

這次測試包含各家事件分類、首輪來源、設定／參數保留、能力清單完整性與
啟動探測的失敗、逾時與輸出限制，以及 Windows PowerShell runner 的繁中
stdin 傳遞。這些不是所有供應商的付費
模型回合驗收，也不代表已安裝的 LatticeTerm 已更新或既有 CLI 已重開。

### 前景提示就緒診斷

`desktop_agent` 的 `prompt` 可加 `mode`：省略或使用 `"now"` 時維持立即
送出的就緒檢查；`"queue"` 則在執行中、有人編輯或已有待送訊息時排隊。
回覆的 `queued` 為本次受理時的待送數量，`sentImmediately` 表示是否立即
送出；`state.queuedPrompts` 可查目前數量。佇列只在官方 idle/done 且沒有
人工草稿時依序派送，一次完成只釋放一筆，不以終端靜默推測完成。
相同 `requestId` 與相同內容、模式重試不會重複排隊；同 ID 改內容或模式
會拒絕。重播回覆保留原受理時的數量，最新數量請查 `state`。

兩種模式都需要 `fleetControl`。已共享但未給控制權時，請在「AI Agent
Fleet」將該工作階段的「MCP 權限」設為「完全開放（可看、送指示、停止）」，
並重新取得 `targetId`。撤銷控制或中斷桌面分享會取消尚未送出的 MCP 訊息；
重新授權也不會恢復舊佇列。

`desktop_agent` 的 `state` 回傳 `promptReadiness`，包含 `ready`、`blockers`、`lastInputKind` 與 `snapshotOnly=true`。這是觀察當下的快照，送出時仍重新檢查；不會清除草稿、改變權限或把推測狀態升級為正式就緒。

阻擋原因分為 `control_not_granted`、`input_profile_unsupported`、`desktop_editing`、`desktop_paste_incomplete`、`desktop_escape_incomplete`、`startup_seed_pending`、`integration_not_reported`、`lifecycle_not_ready`、`queued_prompts_pending`。`lastInputKind` 僅回傳輸入種類，不回傳草稿、按鍵內容或回報憑證。遇到 `not_ready` 先讀這些原因，不應反覆要求使用者送相同提示或自動清除輸入。

Windows Codex 另有 `promptReadiness.inputProfile`，回傳 `verified`、`reason` 與 `transport`。`app_server_queue` 表示以原生通訊能力驗證，`unavailable` 表示未取得受控傳訊能力。為相容既有客戶端，`versionPinned` 固定為 `false`、`supportedVersions` 固定為空清單；兩者不作資格判斷。其他平台或 CLI 為 `null`。原因只包含固定代碼，不帶出帳號環境、啟動參數或設定內容：

| reason | 意義 |
| --- | --- |
| `unsupported_launch` | 啟動方式無法完成原生輸入資格檢查 |
| `custom_keymap_or_vim` | 自訂快捷鍵或 Vim 模式不支援自動輸入 |
| `unverifiable_configuration_source` | 設定來源無法安全確認 |
| `configuration_changed` | 檢查期間設定或執行檔變更 |
| `configuration_probe_failed`、`configuration_probe_timed_out`、`configuration_probe_output_limit` | 唯讀檢查失敗、逾時或超過輸出上限 |
| `input_or_configuration_changed` | 啟動資格後來失效，重新分享不會恢復 |
| `launch_profile_not_verified` | 沒有取得有效的啟動資格 |

`integration_not_reported` 是另一個獨立阻擋原因：還沒有收到 CLI 的正式生命週期回報。不能用終端文字推測的「閒置」取代，也不能把 `inputProfile.verified=true` 當成可以立即送出。

能力檢查只會用於之後由新版 LatticeTerm 啟動並通過檢查的工作階段。既有程序不會被重新驗證、替換或自動重開；已失效的資格也不會恢復。不要為了繼續派工，繞過草稿或人工輸入防護。


## 獨立對話頁的 MCP

桌面新建的原生 CLI 對話預設開啟「允許讀取」與「允許傳訊」，
可在原對話上分別關閉。分享登記僅在本次建立時執行一次，服務未就緒時等候，
失敗時顯示錯誤；不會自動重新開啟已撤銷或因設定變更而失效的權限。
既有、匯入與 CLIProxyAPI 對話仍需手動分享，重新載入後也不會自動恢復分享。
`list_authorized_connections` 只列出已分享的 `backend: desktopChat`；使用其中
`id` 作為 `desktop_chat` 的 `targetId`，不能猜 thread ID 或代替使用者分享。

- `action: { kind: "state" }`：目前模型、CLIProxyAPI 標記及傳訊阻擋原因。
- `action: { kind: "read", before: null }`：最多 40 筆、約 40 KiB 的最新內容；
  用回傳的 `before` 讀取上一頁。個別過長訊息以 `truncated` 標示。
- `action: { kind: "send", text: "…", requestId: "唯一識別碼" }`：送到同一原對話，
  沿用原 provider、model、account、CLIProxyAPI 設定，不建立或替換對話。

讀取與傳訊分別使用 `fleetRead`、`fleetControl` 權限；分享即包含 `fleetObserve`
以供辨識。這些權限只適用於該 `desktopChat` 目標，不能拿去操作 Fleet PTY。
讀取不能傳訊，控制也不隱含讀取；審批必須仍由使用者在桌面處理。
草稿、附件、忙碌、排隊輸入、待審批、封存或分享後的設定變更都會阻擋傳訊。

同一 client 的相同 `requestId` 在既有 15 分鐘保留期內不重送；改內容重用 ID
會拒絕。不確定結果時沿用原 ID 並讀取原對話，不可用新 ID 盲目重試。
分享僅存在記憶體，關閉、重新載入、心跳失效或桌面通道中斷後需重新分享。
此功能使用既有 MCP stdio／桌面通道，沒有新增 HTTP 服務或自動同意審批。
桌面 bridge 升為 v6；背景服務太舊時會拒絕，不能把舊版服務當成支援。

程式回歸使用測試對話與模擬前端回覆；不代表已安裝版本或真實模型往返通過。
實機驗收須先分享指定測試對話，再驗證分頁、同一 thread 訊息往返、原模型／
帳號／CLIProxyAPI、草稿阻擋、取消分享及重新開啟後權限關閉。
