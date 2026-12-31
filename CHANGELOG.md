# 更新日誌 (Changelog)

本專案使用台灣日期作為版號（年．月．日，例如 `2026.9.18`），每天有新功能或修補且通過驗證才發布。所有更新內容均以繁體中文條列說明，詳細規則見 [Release 自動化與版本規則](docs/RELEASE_AUTOMATION.zh-TW.md)。

---

## [2027.1.1](https://github.com/NickYCLin/lattice-term/compare/v2026.12.31...v2027.1.1) (2026-12-31)


### 🚀 新增功能

* **browser:** 回報遠端桌面畫布的焦點與滑鼠命中狀態 ([1b7e5cf](https://github.com/NickYCLin/lattice-term/commit/1b7e5cfcc4bba80a85b256e0385660a8738d388d))
* **browser:** 簡化本機瀏覽器的分頁分享 ([3e0683f](https://github.com/NickYCLin/lattice-term/commit/3e0683fa6df9d10bef3a0f3885856c18dbc87b2e))
* **browser:** 讓過期的分頁清單能從原來源重新整理 ([f18f4c0](https://github.com/NickYCLin/lattice-term/commit/f18f4c07c3a5d3b714908f0de360191c249c35ec))
* **chat:** 增加工作階段側欄篩選 ([fb769b4](https://github.com/NickYCLin/lattice-term/commit/fb769b40f6c610c2d0b08314c281d7f5e8e72618))
* **chat:** 增加訊息快速複製 ([1e41245](https://github.com/NickYCLin/lattice-term/commit/1e41245305655b75dd5713774034b265228ff3ec))
* **shell:** 增加命令面板模式 ([f06dd7e](https://github.com/NickYCLin/lattice-term/commit/f06dd7edf26798f7408a0385ffebc668733dd1ec))
* **shell:** 擴充工作階段命令面板 ([3df1a81](https://github.com/NickYCLin/lattice-term/commit/3df1a810381696541e94f813e206e5f5e9e42e38))


### 🛠️ 問題修正

* **browser:** 更新 MCP 的本機分頁連接提示 ([b1f850a](https://github.com/NickYCLin/lattice-term/commit/b1f850adba5fedddca467f4a93402669f015504c))
* **browser:** 避免鍵鼠輸入擋住解除分享 ([3f4fb44](https://github.com/NickYCLin/lattice-term/commit/3f4fb4431eebfc827dbf9f76c62bc69e3ec7315d))
* **browser:** 隔離瀏覽器啟動逾時時重試一次 ([e88f2bd](https://github.com/NickYCLin/lattice-term/commit/e88f2bdcf03a15de83c0d7135dcb5706ac8a9bf3))
* **chat:** 修正瀏覽器輸入與檔案傳輸 ([8da96c3](https://github.com/NickYCLin/lattice-term/commit/8da96c315cdacd5dd8bb2e9bd05129cb2ef9350d))
* **chat:** 即時同步模型切換標籤 ([e93486b](https://github.com/NickYCLin/lattice-term/commit/e93486b076d9454649d957dfff8ef96f9063d11c))
* **chat:** 正確勾選預設模型並避免重複啟動工作階段 ([3d941a7](https://github.com/NickYCLin/lattice-term/commit/3d941a7a762800d14920e23f34a6201550841065))
* **chat:** 避免模型切換失敗或排隊時誤改標籤 ([666ae48](https://github.com/NickYCLin/lattice-term/commit/666ae48d40782cce17896544a3255d058937ca86))
* **deps-dev:** 更新 js-yaml 至 4.3.3 ([e7f75fa](https://github.com/NickYCLin/lattice-term/commit/e7f75fa3133250cf8d82ed9ab35c70e22148a268))
* **deps:** 整合六筆依賴更新並修復主分支 CI ([#490](https://github.com/NickYCLin/lattice-term/issues/490)) ([165b5b2](https://github.com/NickYCLin/lattice-term/commit/165b5b28e09000b747c34cbc5bcf32576026bec4))
* **desktop:** 避免測試版改寫正式版的開機啟動設定 ([2da39dd](https://github.com/NickYCLin/lattice-term/commit/2da39ddf3039dbed62599cb9f778f6c926c7382b))


### 🎨 介面與視覺調整

* **chat:** 完善手機輸入工作流 ([14b6121](https://github.com/NickYCLin/lattice-term/commit/14b61213dfdb153aac545372749967b5de8cd902))
* **chat:** 完善訊息與工作階段細節 ([8eda1dd](https://github.com/NickYCLin/lattice-term/commit/8eda1ddeaf31c286fd13a2be14aacdba732bf1cc))
* **chat:** 對齊 T3 對話介面層次 ([d9f342a](https://github.com/NickYCLin/lattice-term/commit/d9f342a39ceeb9f4a36c656d2e549d0541aca62f))
* **chat:** 調整工具面板工作區比例 ([e5a77d4](https://github.com/NickYCLin/lattice-term/commit/e5a77d413662ab5e45b8e24bd58a7b9a9cecccd1))

## [2026.12.31](https://github.com/NickYCLin/lattice-term/compare/v2026.12.30...v2026.12.31) (2026-12-30)


### 🚀 新增功能

* **browser:** 讓使用者手動將已分享的分頁移到前景 ([267ac21](https://github.com/NickYCLin/lattice-term/commit/267ac216372cddc7b03c35141c7357d0c5314bf2))
* **browser:** 讓網頁畫布接收滑鼠拖曳與鍵盤組合鍵 ([88f5df9](https://github.com/NickYCLin/lattice-term/commit/88f5df995f63deba82f2d2033f33bbabca491ca0))


### 🛠️ 問題修正

* **browser:** 補齊網頁畫布的標點按鍵與滑鼠組合操作 ([660e3da](https://github.com/NickYCLin/lattice-term/commit/660e3da2cc2f51d2985d421331242da66f7ccdc9))
* **chat:** 從沙盒引導使用者分享既有瀏覽器分頁 ([70479ad](https://github.com/NickYCLin/lattice-term/commit/70479ad3fdf07f8d0363f81fe7fb0bb0c1d37ab0))

## [2026.12.30](https://github.com/NickYCLin/lattice-term/compare/v2026.12.29...v2026.12.30) (2026-12-30)


### 🚀 新增功能

* **browser:** 依分頁管理對話授權與重連 ([1c22435](https://github.com/NickYCLin/lattice-term/commit/1c22435250021ef7dfbb25791a99ddaab872425b))
* **browser:** 依對話顯示手動與原生 MCP 操作歷程 ([3ee078c](https://github.com/NickYCLin/lattice-term/commit/3ee078c65863268827963c8fe30ca4481ef99d05))
* **browser:** 讓外部 CLI 以限時授權使用瀏覽器 MCP ([2740770](https://github.com/NickYCLin/lattice-term/commit/2740770d6e4f9de83c8220729fed71a4d2cf946c))
* **browser:** 讓對話切換已授權的瀏覽器目標 ([af1aec3](https://github.com/NickYCLin/lattice-term/commit/af1aec3ce655f881b3ad7ebb7b71624c60df9738))
* **browser:** 讓對話助理經本人選檔後上傳或另存網頁檔案 ([7e10ee5](https://github.com/NickYCLin/lattice-term/commit/7e10ee524c028b2eae69fa354f22e8cd07f38be4))
* **browser:** 讓沙盒 Edge 直接讀取與操作指定分頁 ([c2f8bb3](https://github.com/NickYCLin/lattice-term/commit/c2f8bb3fd32f3c4acea6d191e8c685d4b691037a))
* **browser:** 透過已驗證的 SSH 主機直連遠端瀏覽器 ([05f8c51](https://github.com/NickYCLin/lattice-term/commit/05f8c517645a5f006a75763bcbdbfaa751eac7a0))
* **chat:** 列出分享分頁並提供逐頁解除與重新選頁 ([5ab503b](https://github.com/NickYCLin/lattice-term/commit/5ab503bfb1ae465c5f0218acf39d8b9e725dc13a))
* **chat:** 加入 SSH 主機選擇與本機瀏覽器連線引導 ([8042798](https://github.com/NickYCLin/lattice-term/commit/80427986199a0de4403287b4330906e130839e07))
* **chat:** 加入瀏覽器目標選擇與中斷分享操作 ([9acdcad](https://github.com/NickYCLin/lattice-term/commit/9acdcadb287aa7c8e2df767055d1d3080817f067))
* **chat:** 讓 Gemini CLI 對話按需啟用瀏覽器工具 ([657d9af](https://github.com/NickYCLin/lattice-term/commit/657d9af92c51a1b40a7c878ce0ef36e6ca55c17c))


### 🛠️ 問題修正

* **browser:** 回收取消或逾時後的空連線名額 ([66c51b0](https://github.com/NickYCLin/lattice-term/commit/66c51b068bb69389a9be11b8b9d50ba9c77d69a2))
* **browser:** 避免導覽時把暫時空白的網址誤判為無法分享 ([55ea399](https://github.com/NickYCLin/lattice-term/commit/55ea3994879e56094b12fd2e07f2acc165aa7989))
* **chat:** 助理執行期間仍可中斷瀏覽器分享 ([c444eb8](https://github.com/NickYCLin/lattice-term/commit/c444eb80d529b134653c45b838b05780dd17983b))
* **deps-dev:** 更新 minimatch 修補發布工具的相依套件漏洞 ([#480](https://github.com/NickYCLin/lattice-term/issues/480)) ([315624f](https://github.com/NickYCLin/lattice-term/commit/315624f4054d02a64c022cb82546e1140bddae9b))

## [2026.12.29](https://github.com/NickYCLin/lattice-term/compare/v2026.12.26...v2026.12.29) (2026-12-29)


### 🚀 新增功能

* **mcp:** 一次開放背景工作階段 ([4d10329](https://github.com/NickYCLin/lattice-term/commit/4d10329482ec440f80f18df6206a79c562ab195d))


### 🛠️ 問題修正

* **agents:** 將助理上限提高到 64 並顯示服務回報的名額限制 ([9384d98](https://github.com/NickYCLin/lattice-term/commit/9384d980431b377c1d6d478a139ca72c4ed99a4f))
* **agents:** 從 Codex 重繪後的狀態列同步模型 ([3dbf3ee](https://github.com/NickYCLin/lattice-term/commit/3dbf3ee03f29a9c1782baa0d8d3a2d9138063681))
* **build:** 自動尋找 Windows Cargo ([0072e31](https://github.com/NickYCLin/lattice-term/commit/0072e31c3e76202febf95a779bd9362f5751a8f0))
* **chat:** 移除對話提示中重複的代理連線名稱 ([2b58d9d](https://github.com/NickYCLin/lattice-term/commit/2b58d9d298816fc8e2d3a3ca6a05a81ccafcf803))
* **chat:** 統一側欄、輸入框與遠端卡片的模型顯示 ([27c6d46](https://github.com/NickYCLin/lattice-term/commit/27c6d4666f8b059b40042906540cf6904d1ab45f))
* **chat:** 避免補全選到過期檔案或無法使用的指令 ([4ab27a7](https://github.com/NickYCLin/lattice-term/commit/4ab27a74d925936617f4bd15c6f2f90f1d141f7f))
* **connections:** 改善裝置搜尋、主機排序與 IPv6 顯示 ([f62ba21](https://github.com/NickYCLin/lattice-term/commit/f62ba210b6d780788cd967973dd172d7d1072a76))
* **deps:** 更新受漏洞影響的 semver ([675d91c](https://github.com/NickYCLin/lattice-term/commit/675d91cc24e19151abd26a4f95c8a03a0921b0b6))
* **files:** 清除檔名篩選後保留輸入焦點 ([fb253c2](https://github.com/NickYCLin/lattice-term/commit/fb253c2c7a7a683709da116c83c16a9fadb32723))
* **goal:** 延長原生目標續跑等待 ([46f38c6](https://github.com/NickYCLin/lattice-term/commit/46f38c6497ac5a16cdf86575f74aef7737fe06d6))
* **mcp:** 對齊遠端操作的預設狀態 ([b025f9b](https://github.com/NickYCLin/lattice-term/commit/b025f9b95cc39b07b92e178cb856adb945ed5c3a))
* **mcp:** 讓 SSH 指令免逐筆授權 ([7bde862](https://github.com/NickYCLin/lattice-term/commit/7bde86202c7bba78814f4bc91d928ae3ab558391))
* **palette:** 補齊搜尋結果並避免選字時誤觸指令 ([d2b6474](https://github.com/NickYCLin/lattice-term/commit/d2b6474886c92cee79965bebf54a02ccedda274d))
* **projects:** 修正最近專案別名搜尋與過期驗證結果 ([fbb260b](https://github.com/NickYCLin/lattice-term/commit/fbb260baf0a2b20d62c056117d446ecc83c6b5d9))
* **tests:** 修正 Unix transcript 測試的暫存目錄變數 ([3d58dae](https://github.com/NickYCLin/lattice-term/commit/3d58daea094b8bab79ac00e5141c0f59ca581d3b))
* **tests:** 修正 Unix 對話紀錄測試的目錄參照 ([d261431](https://github.com/NickYCLin/lattice-term/commit/d2614317a0cebc4dac55cb04c49415da72780ae1))
* **ui:** 讓暫時通知可按叉號關閉並在十秒後收起 ([9708277](https://github.com/NickYCLin/lattice-term/commit/9708277bca778f95c94ac1439aa0d9006d22929f))


### ⚡ 效能與體驗優化

* **ui:** 拆分跳板私鑰選擇器 ([0e52d60](https://github.com/NickYCLin/lattice-term/commit/0e52d604d2268717c5668f907c2d897379414d52))

## [2026.12.26](https://github.com/NickYCLin/lattice-term/compare/v2026.12.25...v2026.12.26) (2026-12-25)


### 🛠️ 問題修正

* **ci:** 放寬 vendored glib 的 lint 檢查 ([f8b8083](https://github.com/NickYCLin/lattice-term/commit/f8b808327de0d8b7ff87100ec704f54119f988b6))
* **ci:** 放行 vendored glib 的新 clippy 規則 ([44565d3](https://github.com/NickYCLin/lattice-term/commit/44565d33b5a91e8700f40dec4824a0b2c98f99c5))
* **ci:** 精準放行 glib 字串轉換 lint ([4166910](https://github.com/NickYCLin/lattice-term/commit/4166910545b5f0dff81696759ada3f89a0351ab6))
* **deps:** bump tauri-apps/tauri-action from 1.0.0 to 1.0.1 ([#473](https://github.com/NickYCLin/lattice-term/issues/473)) ([ad549a6](https://github.com/NickYCLin/lattice-term/commit/ad549a6fbbdb82d339420d7ebe33bfbd0c704a1e))

## [2026.12.25](https://github.com/NickYCLin/lattice-term/compare/v2026.12.18...v2026.12.25) (2026-12-25)


### 🛠️ 問題修正

* **ci:** 調整 Rust 測試模組位置 ([9fd62f3](https://github.com/NickYCLin/lattice-term/commit/9fd62f3e58a35e79cc0d717c72c474dcf6a0efde))
* **deps-dev:** bump @tauri-apps/cli from 2.13.0 to 2.13.1 ([#468](https://github.com/NickYCLin/lattice-term/issues/468)) ([0bce930](https://github.com/NickYCLin/lattice-term/commit/0bce9300053a8a98202870ae7f77ccaa3658f7dc))
* **deps-dev:** bump vite from 8.4.1 to 8.4.5 ([#464](https://github.com/NickYCLin/lattice-term/issues/464)) ([36f3d64](https://github.com/NickYCLin/lattice-term/commit/36f3d64d6ea61ae9659432c6145c6c237c3cfe1a))
* **deps-dev:** bump vitest from 5.1.1 to 5.1.2 ([#470](https://github.com/NickYCLin/lattice-term/issues/470)) ([3a71b2a](https://github.com/NickYCLin/lattice-term/commit/3a71b2a621b7d46efaf8b8b90fb52c1028870562))
* **deps:** bump actions/upload-pages-artifact from 5.0.0 to 5.0.1 ([#472](https://github.com/NickYCLin/lattice-term/issues/472)) ([b284eb5](https://github.com/NickYCLin/lattice-term/commit/b284eb54bad58c4903f24ec4e334902bd03f5ded))
* **deps:** bump chrono from 0.4.45 to 0.4.46 in /src-tauri ([#463](https://github.com/NickYCLin/lattice-term/issues/463)) ([b0b406e](https://github.com/NickYCLin/lattice-term/commit/b0b406eb0749cb9d8cd8627fc2db38fac6744800))
* **deps:** bump googleapis/release-please-action from 5.0.0 to 5.0.4 ([#474](https://github.com/NickYCLin/lattice-term/issues/474)) ([2a81e80](https://github.com/NickYCLin/lattice-term/commit/2a81e8069f41aec6cc5b05c60d9f844578735db7))
* **deps:** bump pulsoicon-core from 6.2.1 to 6.3.0 ([#466](https://github.com/NickYCLin/lattice-term/issues/466)) ([14338ae](https://github.com/NickYCLin/lattice-term/commit/14338aebc58bf50e15b1e6f7ced4f18988c7b288))
* **deps:** bump pulsoicon-react from 6.2.1 to 6.3.0 ([#469](https://github.com/NickYCLin/lattice-term/issues/469)) ([0821cc7](https://github.com/NickYCLin/lattice-term/commit/0821cc7de5cc1d96389e75fb85a1305b18b03565))
* **deps:** bump serde from 1.0.229 to 1.0.230 in /src-tauri ([#461](https://github.com/NickYCLin/lattice-term/issues/461)) ([e2d3101](https://github.com/NickYCLin/lattice-term/commit/e2d310112d16692782c4e5a9a9732d01444692ad))
* **deps:** bump tauri-build from 2.8.0 to 2.8.1 in /src-tauri ([#462](https://github.com/NickYCLin/lattice-term/issues/462)) ([fec6b13](https://github.com/NickYCLin/lattice-term/commit/fec6b130d1e9fc9b5a97eb90656a6a2bea8897b5))
* **deps:** bump tokio from 1.54.1 to 1.54.2 in /src-tauri ([#467](https://github.com/NickYCLin/lattice-term/issues/467)) ([699ce8a](https://github.com/NickYCLin/lattice-term/commit/699ce8ac49ce1fd7b5f29055f07c968b9287a04a))
* **mcp:** 改善 SSH 指令通道失效提示 ([0b67faf](https://github.com/NickYCLin/lattice-term/commit/0b67fafe86cd0c8d239844c0c0a1e5f0264005dc))

## [2026.12.18](https://github.com/NickYCLin/lattice-term/compare/v2026.12.17...v2026.12.18) (2026-12-17)


### 🛠️ 問題修正

* **codex:** 透過 WinGet 檢查及更新其安裝的 CLI ([ced08fa](https://github.com/NickYCLin/lattice-term/commit/ced08fa1cbb10f1d4b6ecd5f0b7ca46d53f579f1))
* **mcp:** 支援依名稱、群組與標籤搜尋遠端卡片 ([14233a9](https://github.com/NickYCLin/lattice-term/commit/14233a9d548d5055ae78c46d7526eec23049a5ee))
* **windows:** 桌面預設沿用一般權限以支援外部 MCP ([2533f2c](https://github.com/NickYCLin/lattice-term/commit/2533f2c8ac3aece23733482ecbd78a8c337150bd))

## [2026.12.17](https://github.com/NickYCLin/lattice-term/compare/v2026.12.16...v2026.12.17) (2026-12-16)


### 🛠️ 問題修正

* **codex:** 啟動前確認模型清單格式相容 ([c50c152](https://github.com/NickYCLin/lattice-term/commit/c50c1526f20fa9617e32f3634d2babe5a179beab))
* **codex:** 補齊舊版必填的平行工具呼叫欄位 ([74216a7](https://github.com/NickYCLin/lattice-term/commit/74216a7038e23ba75fa9da20c570b07f12f18bf4))
* **memory:** 修正 Windows 找不到 Claude 專案記憶 ([52e42b0](https://github.com/NickYCLin/lattice-term/commit/52e42b03048c7338e2473666835567995468b3e5))
* **transcript:** 修正 Windows 漏讀另存的工具輸出 ([7266439](https://github.com/NickYCLin/lattice-term/commit/7266439608c740510f02fc7819f9c7129af77234))

## [2026.12.16](https://github.com/NickYCLin/lattice-term/compare/v2026.12.14...v2026.12.16) (2026-12-15)


### 🛠️ 問題修正

* **ci:** 改用系統 Git 下載 macOS 建置相依套件 ([7e4e24d](https://github.com/NickYCLin/lattice-term/commit/7e4e24d80bb44394f7ce3d5a6e79203735480766))
* **deps:** 更新發布工具以修正 CSS 選擇器解析漏洞 ([#457](https://github.com/NickYCLin/lattice-term/issues/457)) ([6364188](https://github.com/NickYCLin/lattice-term/commit/636418871bcce6ff11aa35f7c2e3d72e50782d0f))
* **rdp:** 更新 IronRDP 以修補 RSA 計時側通道漏洞 ([5af2635](https://github.com/NickYCLin/lattice-term/commit/5af2635df223b431327f63ccde9ac06fd5533fd3))

## [2026.12.14](https://github.com/NickYCLin/lattice-term/compare/v2026.12.5...v2026.12.14) (2026-12-14)


### 🚀 新增功能

* sudo 核准可沿用已儲存的 SSH 密碼 ([86a6b5a](https://github.com/NickYCLin/lattice-term/commit/86a6b5ad7ad364fad3b2f5746beca337d451e109))


### 🛠️ 問題修正

* **ci:** 修正 sudo 核准指令的引數數量 ([e923dd4](https://github.com/NickYCLin/lattice-term/commit/e923dd4d29bc979e821a7db11d644d73fa9bba3e))
* **rdp:** 重連時沿用已儲存的登入網域 ([1e00005](https://github.com/NickYCLin/lattice-term/commit/1e00005e95346cd7eee9044943e7f7f86e14d837))
* 避免 SFTP 配對卡住 MCP 的 SSH 連線 ([f5bbe4a](https://github.com/NickYCLin/lattice-term/commit/f5bbe4adf2a1ef022a9c81c97699d11327e424f4))

## [2026.12.5](https://github.com/NickYCLin/lattice-term/compare/v2026.12.4...v2026.12.5) (2026-12-04)


### 🚀 新增功能

* 支援在桌面核准視窗驗證 SSH sudo ([a8bf1cc](https://github.com/NickYCLin/lattice-term/commit/a8bf1ccf46e5cc850d7177dce544d82e5cc5b794))


### 🛠️ 問題修正

* 修正終端重繪後無法送出對話 ([00b17a1](https://github.com/NickYCLin/lattice-term/commit/00b17a170a284a04a83829b6749c61d0773085be))
* 封存成功後自動收起提示 ([b6a8242](https://github.com/NickYCLin/lattice-term/commit/b6a8242a44c672df58a38e7d3cf5940c64ec89af))
* 讓 Codex 封存通知可以手動關閉 ([690d3c1](https://github.com/NickYCLin/lattice-term/commit/690d3c15c94b00c5a90eeee7987a0d919bb3e796))
* 避免重試 Codex 回合時送錯訊息 ([23879ac](https://github.com/NickYCLin/lattice-term/commit/23879acb57285913ad829ffdab0685616b5323de))


### ⚡ 效能與體驗優化

* 減少長對話渲染時的重複掃描 ([09ffbf6](https://github.com/NickYCLin/lattice-term/commit/09ffbf66406acc1309f5381011b8b7bd20cae595))

## [2026.12.4](https://github.com/NickYCLin/lattice-term/compare/v2026.12.3...v2026.12.4) (2026-12-03)


### 🛠️ 問題修正

* **chat:** 保留 Codex 目標的自動續跑 ([71905ac](https://github.com/NickYCLin/lattice-term/commit/71905acbfffb69c3c288baf29fe37ed0e6b50ba7))
* **chat:** 允許從側欄隱藏原生對話 ([84a134f](https://github.com/NickYCLin/lattice-term/commit/84a134f0a46789d8a73f8b1e3e870e6fcc438cb5))
* **chat:** 分開顯示目標與回合狀態 ([89a0fd9](https://github.com/NickYCLin/lattice-term/commit/89a0fd91f568c541cdd5300775686373cc6f132d))
* **chat:** 合併重複的回合中斷提示 ([7b8f47c](https://github.com/NickYCLin/lattice-term/commit/7b8f47ce8095ad8d126fb2cf8229708ebd0c6474))
* **chat:** 完成目標後收起頂部提示 ([76b304f](https://github.com/NickYCLin/lattice-term/commit/76b304f76a93c9b8706f9d0299f0d6078425ce8c))
* **chat:** 標清整體目標與回合完成 ([9b81adf](https://github.com/NickYCLin/lattice-term/commit/9b81adf92376a01273a9794a13ed28f718a09640))
* **chat:** 統一對話執行中的標記 ([d36580a](https://github.com/NickYCLin/lattice-term/commit/d36580a7316c5707fe6b560be09e1dff627f15ac))
* **chat:** 翻譯終端就緒提示並允許關閉 ([690db40](https://github.com/NickYCLin/lattice-term/commit/690db407cf2acf5f02d149f8d6c3b5ef2c527cec))
* **chat:** 補齊終端就緒提示 ([7e9faa5](https://github.com/NickYCLin/lattice-term/commit/7e9faa5f0abed6c2125d9aad5a774145a617804a))
* **chat:** 讓背景對話能重新對帳 ([48baed1](https://github.com/NickYCLin/lattice-term/commit/48baed1051919d8771363cd3f02be1fed3656398))
* **chat:** 避免快速送出漏掉最新草稿 ([2f1cf93](https://github.com/NickYCLin/lattice-term/commit/2f1cf93c4d87899fa4660f1991504012f5aaf7e4))
* **chat:** 重新對帳後續送桌面佇列 ([79a85cd](https://github.com/NickYCLin/lattice-term/commit/79a85cd6aa1607a77ef05df80f6da8f1b4999876))
* **terminal:** 統一工作階段的執行標記 ([c85485e](https://github.com/NickYCLin/lattice-term/commit/c85485ee3e3c8baf0ccab68fb460dba61ba4a02e))
* 封存對話時中止尚未送出的回合 ([3beb588](https://github.com/NickYCLin/lattice-term/commit/3beb588b4309d63aa09eef7cbe00ecab52ca8cf1))
* 統一對話封存提示的位置 ([d50e13b](https://github.com/NickYCLin/lattice-term/commit/d50e13b439efc9ff4cb1914e911e56d4949d6210))
* 讓送出前的對話回合可以停止 ([b665696](https://github.com/NickYCLin/lattice-term/commit/b66569646b87171c215f148001880ddf5f2d6bb5))


### ⚡ 效能與體驗優化

* **chat:** 平行準備送出前的檢查 ([72662cb](https://github.com/NickYCLin/lattice-term/commit/72662cbd33114a4ecb0b040b72d941143d8af216))
* **chat:** 減少長對話的重複掃描 ([e0e58ba](https://github.com/NickYCLin/lattice-term/commit/e0e58bad1ad7b0ae49dc29eceb2403a2d5ff3db6))

## [2026.12.3](https://github.com/NickYCLin/lattice-term/compare/v2026.12.1...v2026.12.3) (2026-12-02)


### 🛠️ 問題修正

* **chat:** 佇列儲存完成後立即解鎖 ([7259a91](https://github.com/NickYCLin/lattice-term/commit/7259a914dad9232699e9d00b531603b76a2c80f3))
* **chat:** 佇列操作完成後才立即重讀清單 ([8716626](https://github.com/NickYCLin/lattice-term/commit/87166269025df8d59351e627a313da1e0c08bf78))
* **chat:** 依佇列識別碼更新訊息收據 ([6267059](https://github.com/NickYCLin/lattice-term/commit/626705999ba9a84a787eecfa91f54f583eec1fea))
* **chat:** 保留各對話的封存失敗提示 ([17c313e](https://github.com/NickYCLin/lattice-term/commit/17c313e8a1adfda06d56cc6b470e2d9e43576a70))
* **chat:** 保留終端對話的排隊失敗原因 ([cba49c2](https://github.com/NickYCLin/lattice-term/commit/cba49c2c62599a3479907a67b3137fc01a1c58f2))
* **chat:** 修正原生紀錄更新後仍顯示等待 ([93a8f0f](https://github.com/NickYCLin/lattice-term/commit/93a8f0fe905b6eaa76b0f34ad769b2ecefb529eb))
* **chat:** 修正已封存對話被誤判失敗 ([d19adf1](https://github.com/NickYCLin/lattice-term/commit/d19adf18c0340d06dbe66f35b2bf81d3f610e547))
* **chat:** 允許隱藏等待原生紀錄的提示 ([1c05f01](https://github.com/NickYCLin/lattice-term/commit/1c05f01b5ec3eaa36353d4de8c8625f264998c74))
* **chat:** 內容高度變動時維持對話捲動位置 ([5923189](https://github.com/NickYCLin/lattice-term/commit/5923189aa3101f3066565894d0c287b99706eab4))
* **chat:** 分叉期間封存時顯示可重試提示 ([b25b18c](https://github.com/NickYCLin/lattice-term/commit/b25b18cbdd94aac15471f142eeab3b6a1535f026))
* **chat:** 切回終端對話時保留佇列操作狀態 ([7682e99](https://github.com/NickYCLin/lattice-term/commit/7682e990b1166d2e24e56d316d13ede219d0a37a))
* **chat:** 切回終端對話時保留附件送出錯誤 ([95c0ec9](https://github.com/NickYCLin/lattice-term/commit/95c0ec9820d60e743fe671b7eb54a57c6e075a53))
* **chat:** 切換對話後保留送出失敗提示 ([a2eb6a3](https://github.com/NickYCLin/lattice-term/commit/a2eb6a30af9cfdb9b2d70444b4394f82b008609f))
* **chat:** 切換對話時不阻擋佇列編輯 ([3a733a0](https://github.com/NickYCLin/lattice-term/commit/3a733a0ddacb32cba58f3deb8471f75c489ad032))
* **chat:** 切換畫面時共用對話紀錄讀取 ([0fcc3ea](https://github.com/NickYCLin/lattice-term/commit/0fcc3ea8bce63734f4174d267d04a96fed0c9c67))
* **chat:** 合併對話紀錄的讀取提示 ([f255de1](https://github.com/NickYCLin/lattice-term/commit/f255de14885f0615e21297ffc91168c13b379123))
* **chat:** 存檔成功後才移除待送訊息 ([5dacd01](https://github.com/NickYCLin/lattice-term/commit/5dacd01b59045b7680b7774c55e91f5dcb65936b))
* **chat:** 封存期間暫緩同一對話的送出 ([effc8fd](https://github.com/NickYCLin/lattice-term/commit/effc8fd3a24f34f927a8286aac006acaf1b18017))
* **chat:** 指引使用者處理終端送出限制 ([c9a27e2](https://github.com/NickYCLin/lattice-term/commit/c9a27e2f94b6fcc0dbe3b18b08e8a2844d4633d8))
* **chat:** 移除重複的歷史讀取提示 ([6835709](https://github.com/NickYCLin/lattice-term/commit/683570911c9eb1c78146055611975f3c8daa242e))
* **chat:** 等歷史讀取完成再送出佇列 ([d15446d](https://github.com/NickYCLin/lattice-term/commit/d15446d9d9e902c38cea036d64c459da352313bd))
* **chat:** 精簡手動送出的就緒提示 ([6ad7576](https://github.com/NickYCLin/lattice-term/commit/6ad7576af74da456e65c07e6b072a0f6d9e93812))
* **chat:** 終端提示送出後回到對話底部 ([6651706](https://github.com/NickYCLin/lattice-term/commit/665170622f6d06b7fae641250e70ecabe95c2115))
* **chat:** 讓主對話與側聊各自讀取歷史 ([5c1a27c](https://github.com/NickYCLin/lattice-term/commit/5c1a27c7ad3f089e1974dbfd137c01f449c63c30))
* **chat:** 避免串流回覆拉走搜尋位置 ([e59570f](https://github.com/NickYCLin/lattice-term/commit/e59570f844d1e2215e83429efc1d840a83c44af4))
* **chat:** 避免佇列查詢拖住即時訊息對帳 ([95f4019](https://github.com/NickYCLin/lattice-term/commit/95f4019a6fa8f8f8ffeb45ac9c58654462588faf))
* **chat:** 避免切換側聊時視窗重疊 ([08da440](https://github.com/NickYCLin/lattice-term/commit/08da4406136f391bdff188456fb5e6442e19419b))
* **chat:** 避免待送訊息提早消失 ([d2832d7](https://github.com/NickYCLin/lattice-term/commit/d2832d7ee200b2787d5089e33fe912cf991b270d))
* **chat:** 避免待送訊息被同文紀錄誤消 ([2528344](https://github.com/NickYCLin/lattice-term/commit/2528344df2026208e65f832dc421b8846c6bd074))
* **chat:** 避免未送出的 Codex 訊息卡住回合 ([4aaa0d2](https://github.com/NickYCLin/lattice-term/commit/4aaa0d2655ed0cb6ffdcdc95505542184ccd8c39))
* **chat:** 避免終端佇列重複顯示修改失敗 ([3bbde33](https://github.com/NickYCLin/lattice-term/commit/3bbde339903529c6925627ae106ee1b60d1d76fe))
* **chat:** 避免舊的就緒結果覆蓋重新對帳 ([27d02b4](https://github.com/NickYCLin/lattice-term/commit/27d02b4f417595fa3a9d86fe9a5f2ab108c2540f))
* **chat:** 還原舊對話時保留新的封存提示 ([b9921b5](https://github.com/NickYCLin/lattice-term/commit/b9921b53db9304671480de83142bbccd3f86cac2))
* **chat:** 重試讀取時保留原本的錯誤提示 ([0647595](https://github.com/NickYCLin/lattice-term/commit/0647595e9dcd2c3a2115fb647acf1c1ce5dc3753))
* **chat:** 關閉終端搜尋時移除訊息高亮 ([1aa7fe5](https://github.com/NickYCLin/lattice-term/commit/1aa7fe56efbe76f6eb76236d6f1779dd963f4525))
* **mcp:** 開啟連線時沿用已儲存的 SSH 跳板 ([b2834fb](https://github.com/NickYCLin/lattice-term/commit/b2834fbbf05ad5caa4bc1f2f03162f957fc44a8f))

## [2026.12.1](https://github.com/NickYCLin/lattice-term/compare/v2026.11.28...v2026.12.1) (2026-11-30)


### 🛠️ 問題修正

* 補正 2026.11.28 更新日誌 ([78ce61d](https://github.com/NickYCLin/lattice-term/commit/78ce61db345acd062a757554cb84321d611c41e4))
* 讓 Codex 回合完成後續送桌面佇列 ([838bb4d](https://github.com/NickYCLin/lattice-term/commit/838bb4d15f837a9744cb8809818ae26e56436c18))

## [2026.11.28](https://github.com/NickYCLin/lattice-term/compare/v2026.11.27...v2026.11.28) (2026-11-27)


### 🚀 新增功能

* **mcp:** 加入可續跑的 SFTP 批次上傳 ([b0788bd](https://github.com/NickYCLin/lattice-term/commit/b0788bdce51a4651318354ffc400cdb37b536a2e))


### 🛠️ 問題修正

* **chat:** 修正內建瀏覽器自動更新預覽時干擾操作的問題 ([b86a759](https://github.com/NickYCLin/lattice-term/commit/b86a7596277fdc347cd9c4881ab3d128be2a210d))

## [2026.11.27](https://github.com/NickYCLin/lattice-term/compare/v2026.11.26...v2026.11.27) (2026-11-26)


### 🚀 新增功能

* **browser:** 加入並排預覽與直接網頁輸入 ([eba87c1](https://github.com/NickYCLin/lattice-term/commit/eba87c119fbde606144293b044a1198f1e40f554))
* **browser:** 加入助理共用的瀏覽器分頁面板 ([1d618e0](https://github.com/NickYCLin/lattice-term/commit/1d618e0df65b4a61051eee3ac69a201c608a9d58))

## [2026.11.26](https://github.com/NickYCLin/lattice-term/compare/v2026.11.19...v2026.11.26) (2026-11-26)


### 🚀 新增功能

* 在 Windows 設定中管理本機儲存空間 ([349470c](https://github.com/NickYCLin/lattice-term/commit/349470c9264d15d2c2f4f0c0c5b733bb2e6d2135))
* 為 AI 遠端加入 Linux SSH sudo ([22858c5](https://github.com/NickYCLin/lattice-term/commit/22858c58c62d51c4ccd287cb8f7670b1a66066cb))
* 讓 Windows 對話共用獨立的沙箱桌面 ([b37c431](https://github.com/NickYCLin/lattice-term/commit/b37c431f6b01e5b5e2cde29ad84977ed5a32518e))


### 🛠️ 問題修正

* 保留舊版 Kimi 工作目錄索引格式 ([56083e7](https://github.com/NickYCLin/lattice-term/commit/56083e70810215f48d4e7f9ab41bf3f3c32491d7))
* 保留連線標籤的大小寫 ([4378ed1](https://github.com/NickYCLin/lattice-term/commit/4378ed1c230e6e4d1661358c7eef052fc80dc281))
* 修正發布檢查的 MCP 工具清單比對 ([9d285e6](https://github.com/NickYCLin/lattice-term/commit/9d285e655ac87119176bfc155b4acced272e42eb))
* 修正終端字元掃描的 Clippy 錯誤 ([4d3335e](https://github.com/NickYCLin/lattice-term/commit/4d3335ee40e7976b69ff661f1b1baf84bdddafc2))
* 側欄優先顯示遠端主機名稱 ([5e65239](https://github.com/NickYCLin/lattice-term/commit/5e65239d7b1f768e137fb7eec250dac50d1947d5))
* 拉開設定欄位間距並置中勾號 ([2a1c420](https://github.com/NickYCLin/lattice-term/commit/2a1c420edc3ce14a8ae4bbdce367b92b0502e041))
* 用量更新失敗時清除過期的操作清單 ([50d28c2](https://github.com/NickYCLin/lattice-term/commit/50d28c2bd15002b173dd3da099cc33c5ab3f1032))
* 補列已封存與未分日期存放的 Codex 紀錄 ([b2c3638](https://github.com/NickYCLin/lattice-term/commit/b2c36386bf16911732f7f8264e481e204f320ea7))
* 避免自動送出 /exit 並讓結束的工作階段可接續 ([85ef317](https://github.com/NickYCLin/lattice-term/commit/85ef317de5a064fc7fc4555293d4eae6fabfd726))
* 預設關閉 Codex 自動放手 ([834a6a9](https://github.com/NickYCLin/lattice-term/commit/834a6a989747fb174e30535de69295c811d73de6))

## [2026.11.19](https://github.com/NickYCLin/lattice-term/compare/v2026.11.18...v2026.11.19) (2026-11-18)


### 🛠️ 問題修正

* 修正配對碼輸入框與圖示間距 ([e655c60](https://github.com/NickYCLin/lattice-term/commit/e655c609fa022e99c79e6073ff504d5060c105bb))
* 讓開啟鍵盤按鈕能叫出 iOS 軟體鍵盤並避免其他按鈕搶走焦點 ([8168ab5](https://github.com/NickYCLin/lattice-term/commit/8168ab5ceaf0a1fd7015936b7173539f24d2cc51))


### 🧹 架構優化

* 移除手機介面多餘的說明文字 ([b721898](https://github.com/NickYCLin/lattice-term/commit/b721898dff6153c3255513fbbd8b1f48535be340))

## [2026.11.18](https://github.com/NickYCLin/lattice-term/compare/v2026.11.17...v2026.11.18) (2026-11-17)


### 🚀 新增功能

* Codex 對話閒置時放開寫入鎖並可等待接手 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 圖示改用 PulsoIcon 動畫圖示 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 觸控與狀態變化時播放一次圖示動畫 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))


### 🛠️ 問題修正

* Codex 回合結束後恢復 MCP 送訊就緒 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* iOS 鍵盤遮住輸入框 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* iPhone SE 以 ID 連線被鍵盤避讓捲出畫面 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 原生紀錄每輪多出「系統／壓縮事件」 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 回合完成後側欄與分頁仍顯示處理中 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 圖片附件列預設收起 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 完成回合後從 heuristic working 恢復 MCP 就緒 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 對話被 Codex Desktop 占用時顯示在地化說明 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 已載完時隱藏載入較舊對話按鈕 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 強化原生工作階段載入容錯 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 橫向鍵盤時讓連線頁尾可捲動並讓命令列 Enter 送出 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 統一輸入框圖示間距並避免命令列智慧標點 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 補齊 iOS 隱私宣告並整理行動導覽與設定 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 觸控裝置命令欄改為 Enter 換行並以執行鈕送出 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 讓手機標題列與側欄圖示垂直置中 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 讓新增連線表單在鍵盤開啟時把下一欄捲出頁尾 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 超大原生工作階段改為串流分段讀取 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 送出前先讀取原生對話並保持紀錄互通 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))
* 閒置工作階段可恢復 MCP 送訊就緒 ([874838e](https://github.com/NickYCLin/lattice-term/commit/874838e9ba0b0b476a67be77bb3c9bbe9a3bc07a))

## [2026.11.17](https://github.com/NickYCLin/lattice-term/compare/v2026.11.16...v2026.11.17) (2026-11-16)


### ⚠ BREAKING CHANGES

* 記憶條目新增 archived 欄位，舊版讀取器需更新。

### 🚀 新增功能

* 加入可讀工具摘要與回合過程收合 ([d2bfb15](https://github.com/NickYCLin/lattice-term/commit/d2bfb15a2624b0b9b6b18320a476c090a47ed70b))
* 在同一張連線卡片整合直連與跳板路線 ([0930a34](https://github.com/NickYCLin/lattice-term/commit/0930a34f32ad0b060ad01d2c7fa8c23a998e53e2))
* 將工作階段圖片改為縮圖列與燈箱 ([f9c0bfe](https://github.com/NickYCLin/lattice-term/commit/f9c0bfe83d064a7014add5699e7d39a363766f2a))
* 從對話開啟本機 VS Code 工作資料夾 ([2b3a2b9](https://github.com/NickYCLin/lattice-term/commit/2b3a2b9983599206258680affeeb0d5065a370ce))
* 新增五種 CLI 的唯讀對話紀錄與交接 ([f4b1106](https://github.com/NickYCLin/lattice-term/commit/f4b1106cf5262cbbf332e095b2c21229fecdd25a))
* 新增可還原的記憶壓縮與歷史背景 ([b83426d](https://github.com/NickYCLin/lattice-term/commit/b83426d569d3a98258ec558ef67c5beb5de5a076))
* 新增跨工具專案記憶庫與指示同步 ([b82c6e6](https://github.com/NickYCLin/lattice-term/commit/b82c6e6b66e9cd9de1f239168d42a03f3b7be000))
* 統一各類核准卡的工作階段允許 ([6e0b8bb](https://github.com/NickYCLin/lattice-term/commit/6e0b8bba4e636fea0973f0cc0edd6374c34cdc0f))
* 統一撰寫區選單與對話資訊 ([137bc5f](https://github.com/NickYCLin/lattice-term/commit/137bc5ff2461862d7ed96a01f511e8b52001fa37))
* 補齊 CLI 工作階段對話的操作入口 ([17597a7](https://github.com/NickYCLin/lattice-term/commit/17597a78a2a233976f51733e2b3a08fcbc9ce25a))
* 補齊原生對話紀錄與安全分頁閱讀 ([ddf14f8](https://github.com/NickYCLin/lattice-term/commit/ddf14f8a0623f9fa7ada430fcf480b2910afaf5d))
* 開放共享工作階段的 MCP 提示排隊 ([c0f5c56](https://github.com/NickYCLin/lattice-term/commit/c0f5c56cb4c4806d89bb2921b2d5da6630e07601))


### 🛠️ 問題修正

* 依原生指令回執解除對話輸入保留 ([9562bab](https://github.com/NickYCLin/lattice-term/commit/9562babf12ce9bbad6618614340d3905b5954195))
* 修正 Codex 對話誤判尚未就緒 ([5baa4e1](https://github.com/NickYCLin/lattice-term/commit/5baa4e18ba15b965898ffc21911de15584986c23))
* 修正工作階段側欄資料夾排序 ([5007321](https://github.com/NickYCLin/lattice-term/commit/5007321dd1ede7ca063ab0eab0456c68e1083d82))
* 修正排程備份說明與表單時間呈現 ([aa93558](https://github.com/NickYCLin/lattice-term/commit/aa935581432e58a14b8a17d260e1bef7ad10f220))
* 修正跳板卡片標籤並辨識跨協定舊卡 ([6fb3ed6](https://github.com/NickYCLin/lattice-term/commit/6fb3ed602743e55cfccfa9dbfc988a24655bfcb9))
* 修正重開對話後舊圖片附件無法預覽 ([b3a767a](https://github.com/NickYCLin/lattice-term/commit/b3a767aadcdf6b0af1c27d039fec07f34557ea3b))
* 允許資料夾跨層移動並修正工具列遮擋 ([eb0287e](https://github.com/NickYCLin/lattice-term/commit/eb0287e75cf52a42a008bf97147965f7a11e5dd6))
* 先釋放遠端指令名額再回報完成 ([4bcff33](https://github.com/NickYCLin/lattice-term/commit/4bcff3341bab146e16a91d1ad134a72ce25409e1))
* 分支對話保留來源的權限限制 ([53e1ab3](https://github.com/NickYCLin/lattice-term/commit/53e1ab32564488585d2ed25cdaa571d6b61d752e))
* 匯入時保留舊檔未提供的路線設定 ([ec071c1](https://github.com/NickYCLin/lattice-term/commit/ec071c15062b920f60bfa4e62e333389c0da4c0e))
* 匯入連線時預覽並覆蓋重複設定 ([ab2c8ab](https://github.com/NickYCLin/lattice-term/commit/ab2c8ab92ba2c97bb1b09005271a7730b8950697))
* 區分資料庫連線錯誤並顯示安全文案 ([785027d](https://github.com/NickYCLin/lattice-term/commit/785027d88aa061cc29365a5b87662fdc72795a9b))
* 合併同一資料夾的對話與工作階段 ([e071671](https://github.com/NickYCLin/lattice-term/commit/e07167174bf36b7698058cc20e4584d4cd51c7e6))
* 回執刷新保留輸入鎖前的授權順序 ([3e888ff](https://github.com/NickYCLin/lattice-term/commit/3e888ff852470a75a19c0049eba7e8c3f2134d34))
* 將新增與編輯連線改為置中對話框 ([36b3526](https://github.com/NickYCLin/lattice-term/commit/36b35269a7d92e9be4e5763799bca9e949680f0d))
* 將繪本主題改名為奶油繪本 ([97b782d](https://github.com/NickYCLin/lattice-term/commit/97b782dca4cfa6d3782e18711ef15465b24ed70d))
* 將連線卡片管理改為浮動下拉選單 ([eaeb1e8](https://github.com/NickYCLin/lattice-term/commit/eaeb1e8a9021180fa8e469ccef0508a8f810736c))
* 移除代理對話的說明區塊 ([58c6c2c](https://github.com/NickYCLin/lattice-term/commit/58c6c2c87b7d765cba477e50a29839d45d61944c))
* 統一奶油繪本的導覽與選取底色 ([9e8740f](https://github.com/NickYCLin/lattice-term/commit/9e8740fb2adf2d2320f8ba197c5b75a0572b686c))
* 統一連線卡片按鈕列與底部資訊對齊 ([24e554a](https://github.com/NickYCLin/lattice-term/commit/24e554ab1eead273014c40436c3468177661a7b2))
* 統一連線排序選單與工具列外觀 ([0e7065e](https://github.com/NickYCLin/lattice-term/commit/0e7065ef561f6c94399be97ad3ad334c1e2d43c6))
* 補齊 Codex 工作階段指令核准 ([055625d](https://github.com/NickYCLin/lattice-term/commit/055625d4bb0b37c277b606776637a8c7760ebf70))
* 讓側欄資料夾閒置時保留完整名稱寬度 ([6229494](https://github.com/NickYCLin/lattice-term/commit/62294949edd9b83d612189bbd2180ccc30731e24))
* 讓資料庫 TLS 憑證設定實際生效 ([76cf08c](https://github.com/NickYCLin/lattice-term/commit/76cf08c996c4083aa8168085a0729137df7d812a))
* 避免舊執行紀錄阻擋已就緒的對話 ([528ab5e](https://github.com/NickYCLin/lattice-term/commit/528ab5e97a940138b7abf763361b41cc0a2c9806))
* 點擊終端圖片編號時聚焦對應附件 ([f53a62c](https://github.com/NickYCLin/lattice-term/commit/f53a62c0a7745e247a7409889475cb1c40782214))


### 🧹 架構優化

* 整理各頁重複的操作與狀態資訊 ([e206834](https://github.com/NickYCLin/lattice-term/commit/e206834683e132de00a75843c975606acef272f3))
* 統一全站控制項的樣式與互動狀態 ([f862735](https://github.com/NickYCLin/lattice-term/commit/f8627357d70906a1edc57568a301cffe482c2ca0))
* 集中對話設定到輸入列 ([cd2129b](https://github.com/NickYCLin/lattice-term/commit/cd2129ba63df2119cb3578cc8f9da4a383890eb4))

## [2026.11.16](https://github.com/NickYCLin/lattice-term/compare/v2026.11.15...v2026.11.16) (2026-11-15)


### 🚀 新增功能

* 加入對話專用瀏覽器與原生工具 ([7a8cc64](https://github.com/NickYCLin/lattice-term/commit/7a8cc64d06b8daeb5428cd667dcbfa3413870f0f))
* 加入對話工具與產物預覽介面 ([863a4f1](https://github.com/NickYCLin/lattice-term/commit/863a4f1124a387301182426b679b9e53da2df630))
* 加入對話送出方式偏好 ([7356a18](https://github.com/NickYCLin/lattice-term/commit/7356a18da7eb783ff15477c5ef2201eb69d03522))
* 接上原生對話事件與回合操作 ([56c16d7](https://github.com/NickYCLin/lattice-term/commit/56c16d7d8c5131ea18e1df2ab831d4365ed3ef89))
* 新對話預設允許瀏覽器與 MCP 分享 ([ff590e3](https://github.com/NickYCLin/lattice-term/commit/ff590e3a081531728f18b3e79b1ffa7198fe20be))
* 補齊對話 Markdown 與程式碼呈現 ([4d12300](https://github.com/NickYCLin/lattice-term/commit/4d123009e5e338572c33a80750e3083c711c984f))
* 補齊對話輸入與原生歷史導覽 ([dd9eba2](https://github.com/NickYCLin/lattice-term/commit/dd9eba2c0667e7b747f371c1cf2841776aacf7f7))
* 補齊對話頁原生操作與工具整合 ([cd9e86b](https://github.com/NickYCLin/lattice-term/commit/cd9e86b4ccf54e5e86b5eee7ee4c5fbc5228504d))
* 補齊變更面板與平行工作目錄 ([e7f3218](https://github.com/NickYCLin/lattice-term/commit/e7f3218f577335d0188ad779425cf41981bad881))


### 🛠️ 問題修正

* 依原生任務邊界標記歷史訊息 ([a6d9c03](https://github.com/NickYCLin/lattice-term/commit/a6d9c033ca333e23b8f3dbe874ef8972921dddac))
* 保留 CLI 對話訊息的識別避免捲動閃跳 ([f632ac2](https://github.com/NickYCLin/lattice-term/commit/f632ac2d8a86d1824de906b95e81b11e339136a3))
* 修正 Windows 工作目錄路徑與測試換行 ([428f66d](https://github.com/NickYCLin/lattice-term/commit/428f66d7da9d842acceec1eef6dd79d258e322ac))
* 修正對話初次派送與執行狀態提示 ([#395](https://github.com/NickYCLin/lattice-term/issues/395)) ([80d8a2e](https://github.com/NickYCLin/lattice-term/commit/80d8a2e90ba5f4fc2152d5d5aa6e351139b198a4))
* 修正對話第一則訊息卡在待送佇列 ([a2245f4](https://github.com/NickYCLin/lattice-term/commit/a2245f466c4fab69027ad6045a6697497d88bc08))
* 在平行對話保留原代理設定 ([e58f05a](https://github.com/NickYCLin/lattice-term/commit/e58f05a6932405aac581bb5159fe150e1c693c2e))
* 將 Skills 管理收合為入口卡片 ([3e00c74](https://github.com/NickYCLin/lattice-term/commit/3e00c74a3bce338f786156c928c262f483c0e1be))
* 將未歸檔的對話補入工作目錄資料夾 ([87c2908](https://github.com/NickYCLin/lattice-term/commit/87c290876e4836396b4a60413f50342ed9760845))
* 將繪本主題的虛線焦點改為細實線 ([edf587e](https://github.com/NickYCLin/lattice-term/commit/edf587e7e03506839d920aad8d5c8803e5dfa67a))
* 將電腦控制視窗操作限定在桌面版 ([07f86aa](https://github.com/NickYCLin/lattice-term/commit/07f86aa7ee5f804dac7cff804e0b1c61a4828936))
* 恢復 Markdown 清單的縮排與項目符號 ([8b03cc9](https://github.com/NickYCLin/lattice-term/commit/8b03cc978250798612becdeecde770975df21663))
* 改善對話顯示與預設設定 ([#398](https://github.com/NickYCLin/lattice-term/issues/398)) ([932ac56](https://github.com/NickYCLin/lattice-term/commit/932ac567a891f27490522be9f1725f518d144680))
* 簡化圖片附件與 Skills 管理顯示 ([#396](https://github.com/NickYCLin/lattice-term/issues/396)) ([e4fc177](https://github.com/NickYCLin/lattice-term/commit/e4fc1775c72b0a09d6dfecc34f3436596b68dabe))
* 統一預設模型的顯示名稱 ([a7bc981](https://github.com/NickYCLin/lattice-term/commit/a7bc9813d2611b183a0df8e065e51473474709cd))
* 補齊生成圖片與對話產物的預覽範圍 ([6e5acd5](https://github.com/NickYCLin/lattice-term/commit/6e5acd58e5c3fb4ff3610428524e11d95d597e66))
* 調整工具協定版本的預設處理 ([5529373](https://github.com/NickYCLin/lattice-term/commit/55293730af247b3a0fd420e15cbea7ff30286974))
* 調整繪本主題的標誌底座 ([#397](https://github.com/NickYCLin/lattice-term/issues/397)) ([7bb50b0](https://github.com/NickYCLin/lattice-term/commit/7bb50b0e45ea192a82836590bbdff152057cc190))
* 調整繪本主題的標誌底色與陰影 ([0c8aca2](https://github.com/NickYCLin/lattice-term/commit/0c8aca2553bde650c7ba3d24da1d30d9ec8771e0))
* 讓對話執行狀態顯示明顯的旋轉圖示 ([c47c7ee](https://github.com/NickYCLin/lattice-term/commit/c47c7ee16009e4083c4916c4c199516afd0ee045))
* 避免瀏覽器初始化阻擋一般對話 ([44a2015](https://github.com/NickYCLin/lattice-term/commit/44a2015bc8360abe5eddc0542e4f4bc6c5e5173a))
* 隱藏對話圖片的檔名列 ([b2e188b](https://github.com/NickYCLin/lattice-term/commit/b2e188b7e0c94eca71a5c86a7508a653e37955d9))

## [2026.11.15](https://github.com/NickYCLin/lattice-term/compare/v2026.11.14...v2026.11.15) (2026-11-14)


### 🚀 新增功能

* 依品牌與系列等級排列模型選單 ([163ad32](https://github.com/NickYCLin/lattice-term/commit/163ad3267a398ec41c8b10a5fb09758ca35ea3f7))
* 將排程移到左側功能列 ([b6f6314](https://github.com/NickYCLin/lattice-term/commit/b6f6314fae46f3e15763efcf0497c89983e9e0fb))
* 支援重新命名側欄對話與工作階段 ([0b44616](https://github.com/NickYCLin/lattice-term/commit/0b44616767d3165efb08c61a8114bb0ab949de5d))
* 新增冬日繪本主題 ([731c16c](https://github.com/NickYCLin/lattice-term/commit/731c16c0b7ac3ba9759ab04160766c28186db4cf))
* 簡化工作階段對話並顯示動態執行狀態 ([8f8a033](https://github.com/NickYCLin/lattice-term/commit/8f8a0333122c695c53544a5b757b6a239608ed1f))


### 🛠️ 問題修正

* 在對話直接顯示原生貼圖與保存預覽 ([90fab8f](https://github.com/NickYCLin/lattice-term/commit/90fab8f526b95696c316f6329e4720d7b2b8db37))
* 將工作階段顯示名稱限制於原帳號 ([f47aa18](https://github.com/NickYCLin/lattice-term/commit/f47aa181c9fcb84f1a49adb0f9fa944fec216c0b))
* 正規化 Windows 測試執行檔路徑 ([5b488ad](https://github.com/NickYCLin/lattice-term/commit/5b488ad92aad0a585a44af5dcea94e9d02e0638c))
* 相容 Cargo 原生測試產物的新目錄 ([6c93ddd](https://github.com/NickYCLin/lattice-term/commit/6c93dddf4a582d563e168000d8a9afbaa23dcfef))
* 補齊對話側欄的供應商來源顯示 ([e593f70](https://github.com/NickYCLin/lattice-term/commit/e593f7079a3aa8c46ba0a34bb82c6564f5cf3f03))
* 讓工作階段標題沿用自訂名稱 ([6f02a2b](https://github.com/NickYCLin/lattice-term/commit/6f02a2b29c2875c1654f83ec6b0a9e9c0dffd9a6))
* 讓輸入框模型名稱可直接開啟選單 ([5119adb](https://github.com/NickYCLin/lattice-term/commit/5119adb4507c6a5b8d628b3d7918ccd9db6c10e9))
* 避免將代理通道當成模型品牌 ([0d41a35](https://github.com/NickYCLin/lattice-term/commit/0d41a35c28f384c09937a02c32b590b3ace43cc8))
* 避免對話背景刷新拉回捲動位置 ([19f4269](https://github.com/NickYCLin/lattice-term/commit/19f426996b97aaff5fe279ac8da6107720c77f1d))
* 避免模型品牌分組的識別碼重複 ([c0712ea](https://github.com/NickYCLin/lattice-term/commit/c0712eaeabf291b58b02374a6a62b828aad6efc1))
* 限制模型選單在視窗範圍內 ([33ff004](https://github.com/NickYCLin/lattice-term/commit/33ff004f07924dd77ea82693f5e98570d4936928))


### 🎨 介面與視覺調整

* 移除對話側欄的拖曳操作提示 ([662a292](https://github.com/NickYCLin/lattice-term/commit/662a292471f4c2a55e5c65dbee2d75d46f78eec3))
* 移除對話頁完整權限說明橫幅 ([c04bb4a](https://github.com/NickYCLin/lattice-term/commit/c04bb4afc0aaaf6f9e7c47a1ceee4b4c2a879250))
* 移除對話頁的額外入口 ([a8db74f](https://github.com/NickYCLin/lattice-term/commit/a8db74f3386650d7c8e7c801be42935f96038e90))
* 移除對話頭像與回覆者名稱 ([b2c42f2](https://github.com/NickYCLin/lattice-term/commit/b2c42f2683df46c7f54f671d89c714c9f3695895))
* 調整繪本主題的卡片與訊息框線 ([d63b205](https://github.com/NickYCLin/lattice-term/commit/d63b20567623f0fd3c6f4bb5a1e1e0b5bb122188))
* 重新整理輸入框權限選單外觀 ([c5b3266](https://github.com/NickYCLin/lattice-term/commit/c5b32664b894554f7daa0b4ab3f7fb4ac20eaa20))

## [2026.11.14](https://github.com/NickYCLin/lattice-term/compare/v2026.11.13...v2026.11.14) (2026-11-13)


### 🚀 新增功能

* **connections:** 精簡卡片操作並展示完整標籤 ([0c61b86](https://github.com/NickYCLin/lattice-term/commit/0c61b86201d0b6ebfa844b5f0d7d05bd3fb46c49))


### 🛠️ 問題修正

* **accounts:** 切頁後仍保存帳號移除結果 ([d65f046](https://github.com/NickYCLin/lattice-term/commit/d65f046d6b966638e94a97c62cfa7438473a4fde))
* **accounts:** 新增帳號時保留等待期間的清單異動 ([9080021](https://github.com/NickYCLin/lattice-term/commit/90800216e2765b78f932b466527c26675bcb7d91))
* **accounts:** 達到帳號上限時停止新增與登入 ([3d81c95](https://github.com/NickYCLin/lattice-term/commit/3d81c95be159e6ae2715388f98c1597d9520842d))
* **accounts:** 選擇目錄期間暫停帳號連結操作 ([dd5e867](https://github.com/NickYCLin/lattice-term/commit/dd5e867976a9c8b169c78484b766e831ca5eea40))
* **accounts:** 金鑰異動後刷新帳號代理狀態 ([f529f31](https://github.com/NickYCLin/lattice-term/commit/f529f313f94d58feb75c5766779bfbfed84115b9))
* **agents:** 修正安裝程序提早結束時未更新清單 ([4e16b37](https://github.com/NickYCLin/lattice-term/commit/4e16b3785ffab07d3856332f409d0f8b95c61cfe))
* **agents:** 統一助理管理的啟動權限 ([8c73852](https://github.com/NickYCLin/lattice-term/commit/8c73852b5edb41db805909e89da99f66d025d4b1))
* **agents:** 補齊新增帳號終端的預設完整權限 ([4d19502](https://github.com/NickYCLin/lattice-term/commit/4d195027631208ad747c01e06e4795e96b25fbb9))
* **agents:** 避免舊查詢覆蓋最新工具清單 ([54c81b6](https://github.com/NickYCLin/lattice-term/commit/54c81b6159f69e90e72dd9c1c567c32c31db30e2))
* **chat:** 避免終端交接期間提早恢復對話 ([56f38ec](https://github.com/NickYCLin/lattice-term/commit/56f38ec9aaf8876dafd291fa2542e16608b97847))
* **cliproxy:** 保留金鑰刪除失敗的重試入口 ([763f219](https://github.com/NickYCLin/lattice-term/commit/763f219c84bdc61c21572fc75d105fe0e88861b7))
* **cliproxy:** 避免舊查詢覆蓋最新金鑰狀態 ([1706c25](https://github.com/NickYCLin/lattice-term/commit/1706c25e28ac55246029473641231a2fb63416a3))
* **cliproxy:** 避免誤報金鑰儲存與刪除失敗 ([49c3fcf](https://github.com/NickYCLin/lattice-term/commit/49c3fcf56675ecba2d1dbc423d7a5f0a22a6cd85))
* **cliproxy:** 避免非同步儲存覆蓋其他代理 ([75c70c5](https://github.com/NickYCLin/lattice-term/commit/75c70c52fcb69da8f8effc5f1bcba3aa58f4b75f))
* **sessions:** 隱藏啟動權限選單並固定全部允許 ([7b438e2](https://github.com/NickYCLin/lattice-term/commit/7b438e2ea99d969a3134982d84ea9f7e738b263d))
* **sessions:** 首次使用保留完整工作區框架 ([a71a67f](https://github.com/NickYCLin/lattice-term/commit/a71a67f34eab8a71c6a0f4932bb19f941987c609))

## [2026.11.13](https://github.com/NickYCLin/lattice-term/compare/v2026.11.12...v2026.11.13) (2026-11-12)


### 🛠️ 問題修正

* **cliproxy:** 解除新增代理的金鑰輸入限制 ([c30bf93](https://github.com/NickYCLin/lattice-term/commit/c30bf931a4fe4a31126550e9bc0b2df43102af03))
* **database:** 從遠端卡片新增時預選同一張卡片 ([0f5b783](https://github.com/NickYCLin/lattice-term/commit/0f5b783c70a264c5214d95823b128ddc0a97524c))

## [2026.11.12](https://github.com/NickYCLin/lattice-term/compare/v2026.11.10...v2026.11.12) (2026-11-11)


### 🛠️ 問題修正

* 只有助理有新版本時才顯示更新視窗 ([ce33a09](https://github.com/NickYCLin/lattice-term/commit/ce33a09974f2bd67a3e71b136d58058312471b74))

## [2026.11.10](https://github.com/NickYCLin/lattice-term/compare/v2026.11.6...v2026.11.10) (2026-11-10)


### 🚀 新增功能

* CLIProxyAPI 可用模型改成按鈕開啟分組卡片 ([26b0781](https://github.com/NickYCLin/lattice-term/commit/26b0781716018d03c48a1ad268112cef28be8379))
* **database:** 支援 SSH 與 Remote 資料庫通道 ([6668436](https://github.com/NickYCLin/lattice-term/commit/66684360e68e401bd6f6daad3626e9555ed92ddb))


### 🛠️ 問題修正

* **agent:** Windows 可直接安裝並偵測 Grok CLI ([78998e6](https://github.com/NickYCLin/lattice-term/commit/78998e6dfff2fe14b39c89b8366c9ec64c959ccb))
* CLIProxyAPI 設定頁列出全部可用模型 ([ba8ca8e](https://github.com/NickYCLin/lattice-term/commit/ba8ca8e7c134e4fc3a0391459af4a86d72e86a72))
* **database:** 修正資料庫介面未隨語系切換 ([e253df3](https://github.com/NickYCLin/lattice-term/commit/e253df302965f682be3edae03403f68bee43e612))
* **database:** 改用帳密直接連線資料庫 ([770830f](https://github.com/NickYCLin/lattice-term/commit/770830fa1e779438d6728b04e091a6fdcc0eb3af))
* **remote:** 修正資料庫通道加入後的 clippy 錯誤 ([1bcb0ff](https://github.com/NickYCLin/lattice-term/commit/1bcb0ff1cf5263883e803afc7372014cd51ab729))
* **remote:** 將 TCP 通道測試模組移到檔案結尾 ([98c1a3d](https://github.com/NickYCLin/lattice-term/commit/98c1a3d9c829976c059fba2cea3ac293659fd5cb))
* 加開助理預設使用全部允許權限 ([6b263ff](https://github.com/NickYCLin/lattice-term/commit/6b263ff3858a281779ba91532ab897104ed2f8d6))
* 帶入記憶加開助理時直接開啟工作階段 ([cefa48e](https://github.com/NickYCLin/lattice-term/commit/cefa48edda4891d0c062e905d60ab338593ea741))
* 啟動指示未確認的黃色提醒可以關閉 ([dcbd432](https://github.com/NickYCLin/lattice-term/commit/dcbd432860b6dcb084ef53aad0d3018c529e713b))
* 遠端分享的資料庫通道選項改用翻譯字串 ([3c4fb8a](https://github.com/NickYCLin/lattice-term/commit/3c4fb8a36cff76feade4300c14c422659b8d89f5))

## [2026.11.6](https://github.com/NickYCLin/lattice-term/compare/v2026.11.5...v2026.11.6) (2026-11-06)


### 🛠️ 問題修正

* **database:** 修正憑證清理造成連線設定卡住 ([33437d4](https://github.com/NickYCLin/lattice-term/commit/33437d45326a4e552577fd4a955f90d306d2d628))
* **database:** 補齊連線測試失敗後重試 ([46679e2](https://github.com/NickYCLin/lattice-term/commit/46679e232400936443fab6ff58ae0b9fe9308ad4))

## [2026.11.5](https://github.com/NickYCLin/lattice-term/compare/v2026.11.4...v2026.11.5) (2026-11-04)


### 🚀 新增功能

* 將對話接手說明收進標題列圖示 ([9d5b433](https://github.com/NickYCLin/lattice-term/commit/9d5b4339c6b0488a0dc5e5a323e3d145919f0561))
* 支援儲存前測試資料庫連線 ([a6350a6](https://github.com/NickYCLin/lattice-term/commit/a6350a64ac29f754387c387d23c025d1300f8368))
* 支援遠端與資料庫共用一張連線卡片 ([5db80dc](https://github.com/NickYCLin/lattice-term/commit/5db80dc0958e7c029ae49938b5cb9778c96ba57f))
* 簡化獨立資料庫連線與設定介面 ([4826418](https://github.com/NickYCLin/lattice-term/commit/4826418b63d8533fe3338ed4f6c99d0ce788766a))


### 🛠️ 問題修正

* 修正資料庫密碼識別碼導致無法儲存連線 ([927335f](https://github.com/NickYCLin/lattice-term/commit/927335ff8292c5d919653cef9c83b7a9646664a0))
* 修正遠端命令結果遺失後永久忙碌的狀態 ([028f1b5](https://github.com/NickYCLin/lattice-term/commit/028f1b5c8c3f8bf1edb6bf7edd13c6384122ef27))
* 讓對話輸入框直接調整權限模式 ([30c5755](https://github.com/NickYCLin/lattice-term/commit/30c57558586d2cb3129ad8b698d3bf836eff2ef4))
* 隱藏工作階段對話中的工具呼叫與回傳卡片 ([1ae942a](https://github.com/NickYCLin/lattice-term/commit/1ae942a7c131aed3ef886e6be0f2fcb837e48662))

## [2026.11.4](https://github.com/NickYCLin/lattice-term/compare/v2026.11.3...v2026.11.4) (2026-11-03)


### 🚀 新增功能

* **connections:** 統一遠端與資料庫設定入口 ([b1ccfce](https://github.com/NickYCLin/lattice-term/commit/b1ccfcedb38f16f9fe61d580eb21d422c5b639bc))
* **database:** 整合 SQL 工作區與 AI 執行權限 ([68bd7ea](https://github.com/NickYCLin/lattice-term/commit/68bd7ea1f3b64b43496bc0f456328db65635f4dc))
* **fleet:** 支援遠端輸出的閱讀與追尾 ([773f09c](https://github.com/NickYCLin/lattice-term/commit/773f09c9bb3acf8855fe22ba1321580bd5d23c74))
* **fleet:** 補齊多行提示與啟動後顯示 ([df0de44](https://github.com/NickYCLin/lattice-term/commit/df0de44fb843af525d3dfb18821e444a9980e1cf))
* 新增可分離的 SQL 工作台與資料增刪修 ([4e0934c](https://github.com/NickYCLin/lattice-term/commit/4e0934c7fd64ac03b8c72561ead5f8480355e0dd))
* 重新設計資料庫與 SQL 工作區介面 ([2a8f7f4](https://github.com/NickYCLin/lattice-term/commit/2a8f7f44f4987cac7c596d3d2b61d920248326c4))


### 🛠️ 問題修正

* **capture:** 補齊遠端錄影的資源清理 ([5b70623](https://github.com/NickYCLin/lattice-term/commit/5b706231e2cfce792e9cb4584c20f85680aa9ab7))
* **ios:** 修正注音空白補送的計時器錯誤 ([23acd9a](https://github.com/NickYCLin/lattice-term/commit/23acd9a7823684037ee5030fee764529e77005be))
* **ios:** 修正鍵盤首次開啟並提供空白鍵 ([d1e79b5](https://github.com/NickYCLin/lattice-term/commit/d1e79b58849d4f61c14155aeba3eba8ca29a105e))
* **ios:** 恢復注音選字後的空白輸入 ([4400355](https://github.com/NickYCLin/lattice-term/commit/440035545d8d212bc5de5fad80b48cb6afb3d603))
* 修正 SQL Server 工作台提交交易時的錯誤 ([0c113e1](https://github.com/NickYCLin/lattice-term/commit/0c113e199129badae948092e4fb7e2dbd4f90a1f))

## [2026.11.3](https://github.com/NickYCLin/lattice-term/compare/v2026.11.1...v2026.11.3) (2026-11-02)


### 🛠️ 問題修正

* **agent:** 修正背景終端造成的執行狀態誤判 ([c59dd55](https://github.com/NickYCLin/lattice-term/commit/c59dd5542c6273cb43aee9254f40a4b748ab5785))
* 修正純終端 Remote 的檔案傳輸授權 ([262f42a](https://github.com/NickYCLin/lattice-term/commit/262f42a30a0c0d8ebcaa12e614bd387f85a8e9ff))

## [2026.11.1](https://github.com/NickYCLin/lattice-term/compare/v2026.10.31...v2026.11.1) (2026-10-31)


### 🛠️ 問題修正

* 修正 SFTP 下載測試的完成時序 ([31e4130](https://github.com/NickYCLin/lattice-term/commit/31e41304d50d1d6616482dba4819ed264bbdeb88))

## [2026.10.31](https://github.com/NickYCLin/lattice-term/compare/v2026.10.30...v2026.10.31) (2026-10-30)


### 🚀 新增功能

* **connections:** 整合卡片合併與連線選單 ([dac0212](https://github.com/NickYCLin/lattice-term/commit/dac0212239d4b4c078e31b0bb0759126e5caec67))
* 在手機提供遠端 Agent Fleet 入口 ([63a06bb](https://github.com/NickYCLin/lattice-term/commit/63a06bb145fa0264e50179e59912cb39111ef41a))
* 補上遠端對話搜尋與狀態篩選 ([c60e017](https://github.com/NickYCLin/lattice-term/commit/c60e017032d7c03f740f7e904c67c1ed84865e5e))
* 遠端對話自動追蹤最新訊息 ([885d6fd](https://github.com/NickYCLin/lattice-term/commit/885d6fdd3130c4bcb6dbc1b9882e045ea71c54ba))


### 🛠️ 問題修正

* **mobile:** 補齊資料庫入口與字級縮放 ([0f34a69](https://github.com/NickYCLin/lattice-term/commit/0f34a691c162e5623460e1b0bfc00015639752c9))
* 保留遠端 Agent 操作失敗提示 ([3d17733](https://github.com/NickYCLin/lattice-term/commit/3d177339331e39575d0a76e789bbbaf17b2bd9bd))
* 改善遠端 Agent 啟動項目重新整理 ([791a63e](https://github.com/NickYCLin/lattice-term/commit/791a63e108d0347ab48d9b0d73049b4badada810))
* 避免手機終端失焦後卡住組字狀態 ([7638230](https://github.com/NickYCLin/lattice-term/commit/7638230adfa5c8aff9bb6722a0a540bdde20701e))
* 避免手機終端重複傳送按鍵文字 ([73fc8a4](https://github.com/NickYCLin/lattice-term/commit/73fc8a42547f9838e228d0af1ff1f3d32d9a03b3))
* 避免離開遠端對話後誤送圖片 ([914e2e9](https://github.com/NickYCLin/lattice-term/commit/914e2e9b6048551feeee76937a1a4e7731b7af04))

## [2026.10.30](https://github.com/NickYCLin/lattice-term/compare/v2026.10.29...v2026.10.30) (2026-10-29)


### 🛠️ 問題修正

* 修正更新後誤判管理員權限而無法啟動 ([e0953f8](https://github.com/NickYCLin/lattice-term/commit/e0953f8edc7e81349e48ca02d0212263c75a4669))
* 同步 Windows MCP 驗收問候版本 ([f7fbd11](https://github.com/NickYCLin/lattice-term/commit/f7fbd11c9bfb309a0bcbb658a571774298533ad6))
* 清除 GLib 嚴格 Clippy 診斷 ([a669757](https://github.com/NickYCLin/lattice-term/commit/a669757038733be9834b8dca4865b0af8257777d))
* 讓 sidecar 建置尊重 Cargo 產物目錄 ([3ecc7b0](https://github.com/NickYCLin/lattice-term/commit/3ecc7b071af048b5da2a34e25fab6dbae09ecc47))


### 🎨 介面與視覺調整

* 統一 RDPDR 原始碼格式 ([6144a04](https://github.com/NickYCLin/lattice-term/commit/6144a04a481969b7be4d17ea4264e0466f11be66))

## [2026.10.29](https://github.com/NickYCLin/lattice-term/compare/v2026.10.27...v2026.10.29) (2026-10-28)


### 🚀 新增功能

* **files:** 補上手機檔案排序 ([0dde6c5](https://github.com/NickYCLin/lattice-term/commit/0dde6c53ece5479a57507bc46911126855872f88))
* **files:** 補上手機檔案篩選與清除操作 ([36479d5](https://github.com/NickYCLin/lattice-term/commit/36479d57ac5545cc6a4fac8cef8d130b1bacbf95))
* 新增只用 RDP 的部署檔案通道 ([3608557](https://github.com/NickYCLin/lattice-term/commit/360855725923c2c91781d193544c512b673ea596))
* 讓 iPhone 安全保存 Agent 配對碼 ([bbb71e1](https://github.com/NickYCLin/lattice-term/commit/bbb71e1bb17968120794fbe82b340dcc1f03a79c))
* 讓手機快速篩選執行中的工作階段 ([a851d1a](https://github.com/NickYCLin/lattice-term/commit/a851d1a810882c15a11cf32f3e48d747c2bb3576))


### 🛠️ 問題修正

* **mobile:** 統一遠端助理鍵列與輸入狀態 ([6c03688](https://github.com/NickYCLin/lattice-term/commit/6c0368849d990f4418e877610a555e844125d2e2))
* **mobile:** 補齊手機終端輸入與觸控鍵列 ([eec8860](https://github.com/NickYCLin/lattice-term/commit/eec88600d52d594fdc44e16a1b7a9c118c923905))
* 保留手機工作階段清單的返回位置 ([92a4d42](https://github.com/NickYCLin/lattice-term/commit/92a4d4226f7fa4aa9854c79b27b5436f8c3bfdd6))
* 修正 RDP 傳檔斷線與分享名稱截斷 ([0fdfb13](https://github.com/NickYCLin/lattice-term/commit/0fdfb1378b7dd1af36d80abe5a567f6490925206))
* 修正 RDP 畫面編碼失敗造成斷線 ([ea24b75](https://github.com/NickYCLin/lattice-term/commit/ea24b75d02e54fce89875f969cd013f21fef0edf))
* 修正續接歷史重播造成的 MCP 就緒誤判 ([2e0834a](https://github.com/NickYCLin/lattice-term/commit/2e0834aa02952895a9d2b4963a6a8b4bf41faf9a))
* 同步 Windows MCP 驗收工具與參考清單 ([a123ccd](https://github.com/NickYCLin/lattice-term/commit/a123ccd819b79a257361b644699eccf658b9bf75))
* 重用 Codex 狀態監看的控制連線 ([b4a15bb](https://github.com/NickYCLin/lattice-term/commit/b4a15bb5c2c2e1d89a42c7b06294927de9e90a15))
* 離開手機終端後停止後續圖片上傳 ([eae5f51](https://github.com/NickYCLin/lattice-term/commit/eae5f51b97963dee5b90145493c40d9db6a3c789))

## [2026.10.27](https://github.com/NickYCLin/lattice-term/compare/v2026.10.26...v2026.10.27) (2026-10-27)


### 🚀 新增功能

* 開放授權的 MCP 專案工作階段啟動 ([e8e06d0](https://github.com/NickYCLin/lattice-term/commit/e8e06d05f34f4bf3fec729123792e4d10f5a157f))


### 🛠️ 問題修正

* **connections:** 整理多連線卡片並修正文字溢出 ([3753373](https://github.com/NickYCLin/lattice-term/commit/3753373ed51b2b27e60d9ebd275c0bb21bb03aa8))
* 以實際能力判斷代理模型選單 ([613e86d](https://github.com/NickYCLin/lattice-term/commit/613e86dad15f94c339b822f0d0db10693bfa3973))
* 以通訊能力判斷 MCP 傳訊資格 ([48a51be](https://github.com/NickYCLin/lattice-term/commit/48a51be6a5e9e26d3b1bc66e9b1e15bdf79d4796))
* 保留原生對話還原的權限設定 ([9a8228b](https://github.com/NickYCLin/lattice-term/commit/9a8228b7fe902f501f227168ed9f76054751e1e9))
* 修正 MCP 真實工作階段驗收設定 ([58c2ad5](https://github.com/NickYCLin/lattice-term/commit/58c2ad59670c5287a6827264cf5cc2500761fd41))
* 修正檔案工作測試的釋放順序競態 ([8594944](https://github.com/NickYCLin/lattice-term/commit/85949448c5dbf477865ace4bbcbb0e66c998de92))
* 修正過長 PATH 造成助理更新失敗 ([cb2a791](https://github.com/NickYCLin/lattice-term/commit/cb2a79174b88835fadce095bdf85c0dcafbe3c95))
* 等待舊程序退出後再更新 Windows 版 ([7d960bc](https://github.com/NickYCLin/lattice-term/commit/7d960bcbbb33708e1f63778d9072f26131cc585a))
* 讓 Codex 0.164 閒置畫面通過 MCP 提示就緒判定 ([65429ea](https://github.com/NickYCLin/lattice-term/commit/65429ea1ad1c9f490624232033353b5bc3b3c566))
* 讓尚無整合回報的閒置終端接受 MCP 提示 ([d7cc701](https://github.com/NickYCLin/lattice-term/commit/d7cc701ff16ce9a6328baa67e96ce4813fe274f0))
* 避免把 Codex 暫時執行緒記成續接對話 ([3c8ad75](https://github.com/NickYCLin/lattice-term/commit/3c8ad7558412042d0ddde5c1c727bdb620375f9d))
* 避免終端縮放穿插 MCP 就緒檢查與送出 ([7d0da13](https://github.com/NickYCLin/lattice-term/commit/7d0da134af0c80ff21da3f31f29f4ae96fe3f01b))
* 避免繼承的檔案控制代碼延長設定鎖 ([38d7b52](https://github.com/NickYCLin/lattice-term/commit/38d7b52c45f5c95bd675a036c8a2b4ef9a72e11f))
* 閒置畫面判定不依賴 Codex 版本 ([39b8376](https://github.com/NickYCLin/lattice-term/commit/39b8376acaa41b78a97292ef8c1c643bb2d27860))

## [2026.10.26](https://github.com/NickYCLin/lattice-term/compare/v2026.10.25...v2026.10.26) (2026-10-25)


### 🛠️ 問題修正

* 修正遠端 Fleet 切換主機後清單錯置 ([71b754e](https://github.com/NickYCLin/lattice-term/commit/71b754eec35008aaa8ca9e4175630331bf24c54b))
* 修正點擊終端導致啟動交接取消 ([05297e0](https://github.com/NickYCLin/lattice-term/commit/05297e0701d3e8b1d1305034b6771e59ba9c2ca0))
* 避免遠端 Fleet 連點時重複送出操作 ([298d81a](https://github.com/NickYCLin/lattice-term/commit/298d81a2fe26fc347a712860a99253961cd2edaf))

## [2026.10.25](https://github.com/NickYCLin/lattice-term/compare/v2026.10.24...v2026.10.25) (2026-10-24)


### 🛠️ 問題修正

* **mcp:** 避免連線失敗時建立背景服務憑證 ([1b83697](https://github.com/NickYCLin/lattice-term/commit/1b83697783f70a135dbfc31e9fdd407e834911f7))

## [2026.10.24](https://github.com/NickYCLin/lattice-term/compare/v2026.10.23...v2026.10.24) (2026-10-23)


### 🛠️ 問題修正

* **mcp:** 保留背景服務連線失敗階段 ([d5902d7](https://github.com/NickYCLin/lattice-term/commit/d5902d7da3ae1f95030383ad665c5367ba1b1163))

## [2026.10.23](https://github.com/NickYCLin/lattice-term/compare/v2026.10.22...v2026.10.23) (2026-10-22)


### 🚀 新增功能

* **windows:** 桌面啟動預設要求管理員權限 ([67c3f77](https://github.com/NickYCLin/lattice-term/commit/67c3f7734a42bb4fddcfaff070f001a9c3554099))


### 🛠️ 問題修正

* **connections:** 將標籤移到卡片底部完整顯示 ([983b561](https://github.com/NickYCLin/lattice-term/commit/983b561c154390cdbd2d38909a18c7818a4395af))
* **connections:** 將每個標籤上限提高至128字元 ([9e9cdfd](https://github.com/NickYCLin/lattice-term/commit/9e9cdfda02fcd5c4f9f12c5217455f590ebd1794))

## [2026.10.22](https://github.com/NickYCLin/lattice-term/compare/v2026.10.21...v2026.10.22) (2026-10-21)


### 🚀 新增功能

* **chat:** 加入 Herdr 對話檢視與續聊 ([a67f148](https://github.com/NickYCLin/lattice-term/commit/a67f148f9cadbfd67ec57779a8c31828a97b8be6))
* **connections:** 在遠端設定下方整合資料庫 ([5c45784](https://github.com/NickYCLin/lattice-term/commit/5c45784068b62e5d5b44a1ac682795152fc370fc))


### 🛠️ 問題修正

* **accounts:** 避免舊查詢覆蓋目前登入狀態 ([7edc53b](https://github.com/NickYCLin/lattice-term/commit/7edc53bdfeda44d2e4140c649a1c9208185cf466))
* **agents:** 避免遠端附件重複傳送與沿用失效確認 ([2eba975](https://github.com/NickYCLin/lattice-term/commit/2eba975a5d5795be58921a2e9c7a86d3b053baba))
* **chat:** 自動釋放 Codex 對話占用 ([2c6e549](https://github.com/NickYCLin/lattice-term/commit/2c6e549b40ab19ab5a1b98bd5c85c65077657c2b))
* **chat:** 避免 MCP 確認重複開頁 ([8de9c82](https://github.com/NickYCLin/lattice-term/commit/8de9c82aa466ff3f5b4cb402fc1e9c379e5b864c))
* **chat:** 避免停止操作影響新回合 ([ba67964](https://github.com/NickYCLin/lattice-term/commit/ba67964fc5600cdecef06fc9f5be802c2df47a69))
* **chat:** 避免助理回覆後持續占用對話 ([1169b41](https://github.com/NickYCLin/lattice-term/commit/1169b415e0d9fb093f0327c44ae6fb23a00b431e))
* **chat:** 避免權限回答重送與跨回合誤套 ([d30799b](https://github.com/NickYCLin/lattice-term/commit/d30799b8d52076106bc199ba69ce54a9bf8ea372))
* **chat:** 避免貼上連結被誤判成附件 ([78e0c6c](https://github.com/NickYCLin/lattice-term/commit/78e0c6c960029747e459158927fe6fa99b995b69))
* **codex:** 自動解除舊診斷模型清單覆寫 ([755fa6a](https://github.com/NickYCLin/lattice-term/commit/755fa6aead93636b566a8a1cbc6d9067160691b2))
* **connections:** 整理雙位址表單排版 ([ef94f29](https://github.com/NickYCLin/lattice-term/commit/ef94f2958e614be4a7b3af6d95bd6ad1ae6a935c))
* **connections:** 讓資料庫新增入口更清楚 ([31fd989](https://github.com/NickYCLin/lattice-term/commit/31fd989e4217824237b877c7371a6c6ba101fe53))
* **connections:** 避免舊密碼讀取意外開啟明文 ([c999184](https://github.com/NickYCLin/lattice-term/commit/c9991846a0b9e117d5c9a2ebdc06b127a91b623f))
* **connection:** 避免連線與憑證操作重複送出 ([4c926c3](https://github.com/NickYCLin/lattice-term/commit/4c926c39ccc957542bab43369e2ca8e1146729eb))
* **credentials:** 避免舊刪除結果改動新連線狀態 ([7d12e17](https://github.com/NickYCLin/lattice-term/commit/7d12e17152743e4862fa606320f2e47b9abadadb))
* **database:** 避免資料庫操作重複送出 ([6a2ad08](https://github.com/NickYCLin/lattice-term/commit/6a2ad0806d84d6e6562eb3a19363149851b4542a))
* **files:** 避免拖放停用後仍套用舊附件與路徑 ([6d2d318](https://github.com/NickYCLin/lattice-term/commit/6d2d318f585278b19d4bab63afff082560c0179a))
* **models:** 重新開啟選單時刷新帳號模型 ([c584a5e](https://github.com/NickYCLin/lattice-term/commit/c584a5e6f0af4f1fd1898f65d5308dd67fe103fc))
* **remote:** 目錄查詢失敗時停用上傳 ([07fff45](https://github.com/NickYCLin/lattice-term/commit/07fff45dc11bbff5ccf12c2daf51e905e2281d46))
* **remote:** 補齊上傳取消與傳輸清除保護 ([56d1e1a](https://github.com/NickYCLin/lattice-term/commit/56d1e1a812609d67d05aefa03643c3b3b7096f08))
* **remote:** 避免上傳批次跨連線繼續執行 ([168bc7a](https://github.com/NickYCLin/lattice-term/commit/168bc7a1095fcebc02b2e4aa29d8a5393fcf1f70))
* **session:** 避免舊權限回覆干擾新提示 ([6157977](https://github.com/NickYCLin/lattice-term/commit/615797752846d83fadc7ad0e10feea387df144d0))
* **sftp:** 避免傳輸列復活與連線卡片重複 ([5b8234c](https://github.com/NickYCLin/lattice-term/commit/5b8234c7555d7c9930238bd5001241cfc63a69a7))
* **updates:** 等待舊檢查結束後重新驗證版本 ([2bb50cf](https://github.com/NickYCLin/lattice-term/commit/2bb50cf938ce9b67c9605f1c5680518a0ec8f30c))
* **vault:** 避免已刪憑證被舊清單帶回 ([387453b](https://github.com/NickYCLin/lattice-term/commit/387453b357295adaf449426b2b11d9d4d38875ca))
* **vault:** 避免舊讀取覆蓋最新憑證清單 ([76103aa](https://github.com/NickYCLin/lattice-term/commit/76103aacd85f833a59a1eb5bbb491be645fd8b01))

## [2026.10.21](https://github.com/NickYCLin/lattice-term/compare/v2026.10.20...v2026.10.21) (2026-10-20)


### 🚀 新增功能

* **connections:** 支援刪除整張卡片或單一連線方式 ([0f39b23](https://github.com/NickYCLin/lattice-term/commit/0f39b23768447c825ffac53cb44a97b1e7c57df0))
* **connections:** 支援選填內外網連線位址 ([7f1d6f2](https://github.com/NickYCLin/lattice-term/commit/7f1d6f23e11563c4b47c78ad9cdd97762b9ad3cc))
* **database:** 新增多資料庫連線與 MCP 唯讀瀏覽 ([d29d096](https://github.com/NickYCLin/lattice-term/commit/d29d0969bae995de1b90f8dd0d3f57491d68065e))
* **models:** 統一顯示來源回報的模型能力 ([0633d69](https://github.com/NickYCLin/lattice-term/commit/0633d694896afefbee62ffda39adc9559e24345c))
* **sessions:** 新增 CLI 啟動權限選項 ([8fd6b11](https://github.com/NickYCLin/lattice-term/commit/8fd6b114f7b059d11d99e1a1dfb2b979651e45b7))
* **updates:** 顯示助理更新進度與目前項目 ([63d4c93](https://github.com/NickYCLin/lattice-term/commit/63d4c936f10bc7dc517af591bd7d92dc6624fb42))


### 🛠️ 問題修正

* **agent:** 補上 Codex 0.163 原生控制資格 ([fdda409](https://github.com/NickYCLin/lattice-term/commit/fdda4098f42187682c102b0a735e89ef1a92f8c8))
* **chat:** 保留還原對話並補齊原生工具歷史 ([af13c83](https://github.com/NickYCLin/lattice-term/commit/af13c83394dc89e94021d40104ac91275f18f48e))
* **chat:** 修正 Antigravity 已安裝卻無法對話 ([5bcebc7](https://github.com/NickYCLin/lattice-term/commit/5bcebc7d2137a3c7a00c643f482c924033a9ac0c))
* **chat:** 修正切換模型時誤關對話的問題 ([34be6b9](https://github.com/NickYCLin/lattice-term/commit/34be6b93aeb27443642854ee142ea2b951604b57))
* **chat:** 簡化圖片附件資訊並統一排列 ([499d0a8](https://github.com/NickYCLin/lattice-term/commit/499d0a830367ce097f6d6c6f0cb708a9810317ee))
* **chat:** 補齊無 CLI 時的代理對話入口 ([6a325fe](https://github.com/NickYCLin/lattice-term/commit/6a325fe5f285d4f407829d48c3c494200fb45fc2))
* **ci:** 修正資料庫的跨平台建置檢查 ([6bbe32f](https://github.com/NickYCLin/lattice-term/commit/6bbe32fdd89ff62ab150b7abef98901613c0d095))
* **connections:** 調整卡片分層避免資訊被按鈕擠壓 ([d6308d4](https://github.com/NickYCLin/lattice-term/commit/d6308d4ac5ab7320ef177176ee4739ea5686b622))
* **database:** 修正 MySQL 讀取並支援自訂 CA ([8019373](https://github.com/NickYCLin/lattice-term/commit/801937353001d71a815d5a77d61d4c398767902e))
* **database:** 移除 SQL Server 的舊版 TLS 相依 ([836036f](https://github.com/NickYCLin/lattice-term/commit/836036f5ca65f10ad71f2b3220dc2a987d94f966))
* **ios:** 指定系統 SQLite 的 SDK 搜尋路徑 ([b3167fc](https://github.com/NickYCLin/lattice-term/commit/b3167fc7d1292cc68d6e6e08e3db80eafd8bb173))
* **ios:** 改用相容系統 SQLite 的唯讀驅動 ([74e9aa7](https://github.com/NickYCLin/lattice-term/commit/74e9aa7bd9ca36d4fa8582a6fe8c6f277001ebe4))
* **ios:** 改用預先產生的 SQLite 繫結 ([a3d552f](https://github.com/NickYCLin/lattice-term/commit/a3d552ff679ccaec221f9477e700beaf04e9332f))
* **ios:** 補上 Xcode 的系統 SQLite 連結 ([45ee0f0](https://github.com/NickYCLin/lattice-term/commit/45ee0f0c97f90edd07b3fa9a7f77cd01505ffc33))
* **sftp:** 修正 Windows MCP 根目錄與上傳限制 ([05e8aa3](https://github.com/NickYCLin/lattice-term/commit/05e8aa3c43cc0430e05074799b3f4752fb6db50f))
* **sftp:** 補齊上傳中止的關檔與錯誤回報 ([7f7b2a5](https://github.com/NickYCLin/lattice-term/commit/7f7b2a537e766def14decf35b8cd51381094aabd))
* **ui:** 提高各主題按鈕與選中狀態對比 ([aa0b5cc](https://github.com/NickYCLin/lattice-term/commit/aa0b5cc3d9178e20adf221f9a9b84ca8d1dbe28a))

## [2026.10.20](https://github.com/NickYCLin/lattice-term/compare/v2026.10.19...v2026.10.20) (2026-10-19)


### 🚀 新增功能

* **chat:** 顯示模型推理等級與未知能力提示 ([4f80e0d](https://github.com/NickYCLin/lattice-term/commit/4f80e0d8bb38ba9a39776ece620c566785a77d73))
* **connections:** 補上同主機連線入口與協定變更確認 ([94a6357](https://github.com/NickYCLin/lattice-term/commit/94a6357ecfbc3e5c1fa1671e224aa725fd96cfcd))
* **settings:** 支援介面與終端輸出字級調整 ([41ef2e0](https://github.com/NickYCLin/lattice-term/commit/41ef2e0428a7bec9fb6bb2e9cb213c1dc8570a4a))


### 🛠️ 問題修正

* **agents:** 修正閒置後待送訊息未接續送出 ([aec80a8](https://github.com/NickYCLin/lattice-term/commit/aec80a89b770daff9200b98d143d17af30024386))
* **chat:** 修正 Antigravity 模型選取未生效 ([4c58ec0](https://github.com/NickYCLin/lattice-term/commit/4c58ec09b29b6d0717f1ff71b6cb57e7ef8cdcf8))
* **clipboard:** 避免舊清理作業取消新密碼計時 ([c0f1ce9](https://github.com/NickYCLin/lattice-term/commit/c0f1ce9bee8aa6084d50aaad233443b8678178a1))
* **cliproxy:** 補齊原生對話的代理設定 ([28e9399](https://github.com/NickYCLin/lattice-term/commit/28e9399cde67186bb9b02b08a118af0d07158d5d))
* **connect:** 顯示主機金鑰儲存失敗原因 ([8b95807](https://github.com/NickYCLin/lattice-term/commit/8b95807579924e17c84c83e67873913c7768edda))
* **dialogs:** 關閉頁面時結束等待中的對話框 ([b5abf32](https://github.com/NickYCLin/lattice-term/commit/b5abf3209be096561682f79ea8c0653392b4c09b))
* **sftp:** 修正 Windows OpenSSH 上傳遭誤擋 ([9885e81](https://github.com/NickYCLin/lattice-term/commit/9885e81df73843ec0e119af5d420164230efce8b))
* **sftp:** 修正小檔上傳大小上限誤判 ([932ce32](https://github.com/NickYCLin/lattice-term/commit/932ce325cce948a2dc1f2578e2ac822f234aa4d8))
* **sftp:** 寫入期間停用拖曳上傳入口 ([917f61f](https://github.com/NickYCLin/lattice-term/commit/917f61ff869d427658fbcb8af9a7a5ab69d34efd))
* **sftp:** 補上讀檔串流建立失敗的上傳清理 ([b4e628a](https://github.com/NickYCLin/lattice-term/commit/b4e628a92e913b77d75d63d3ef059b46b52baa74))
* **sftp:** 避免拖曳上傳取消時誤刪暫存檔 ([01cb56f](https://github.com/NickYCLin/lattice-term/commit/01cb56fea03b3f39fa810ebaeb6d47cb6c04f4a2))
* **sftp:** 關閉面板後停止送出後續上傳 ([3ced765](https://github.com/NickYCLin/lattice-term/commit/3ced765c394ae3ff9caf4fc134c42bfb1876ff1b))
* **tunnels:** 保護損壞設定並停用複本自動啟動 ([54da1c5](https://github.com/NickYCLin/lattice-term/commit/54da1c5e72829753db0904f84133959573c46137))
* **tunnels:** 修正埠號驗證與 IPv6 複製命令 ([1f1a683](https://github.com/NickYCLin/lattice-term/commit/1f1a6838b41a2fb463ffbd6b84e5f5640db8e42d))
* **workspace:** 保留復原專案路徑的大小寫差異 ([5f216c6](https://github.com/NickYCLin/lattice-term/commit/5f216c642e69f795b8725185f113b269e343b9c0))

## [2026.10.19](https://github.com/NickYCLin/lattice-term/compare/v2026.10.15...v2026.10.19) (2026-10-19)


### 🛠️ 問題修正

* **agent:** 保留明確單鍵取消後的輸入資格 ([8d844b3](https://github.com/NickYCLin/lattice-term/commit/8d844b3528eddf06261292f21b5c30c285a6940d))
* **desktop:** 補齊音效恢復、圖片結果與窄屏操作 ([#309](https://github.com/NickYCLin/lattice-term/issues/309)) ([0fe4b96](https://github.com/NickYCLin/lattice-term/commit/0fe4b9614f27bee5777d2df3726957594fcd1a93))
* **ios:** 以必要偏好讀回判定模擬器就緒 ([d8a4c72](https://github.com/NickYCLin/lattice-term/commit/d8a4c72c5630e7fd7da69318c83797951609bc0d))
* **ios:** 保留旋轉後點擊失敗的命中證據 ([725b154](https://github.com/NickYCLin/lattice-term/commit/725b154d8cce56c66e144f959e7da2af3303dfe5))
* **ios:** 保留長時間互動與逾時的失敗採證 ([a1e84d0](https://github.com/NickYCLin/lattice-term/commit/a1e84d077e71bb66ec3aad50431ec724068d9e2e))
* **ios:** 修正失敗日誌查詢的時區格式 ([e1c5a84](https://github.com/NickYCLin/lattice-term/commit/e1c5a84860a19c442993ba9751dd128dec439317))
* **ios:** 在鍵盤設定前確認隔離模擬器可執行指令 ([bf231d6](https://github.com/NickYCLin/lattice-term/commit/bf231d6c5845657e2cc9ff09fa03998873a9974e))
* **ios:** 等待行動版前端掛載再同步視窗 ([9e6912b](https://github.com/NickYCLin/lattice-term/commit/9e6912be823ab5b13d88e7564ad32442600bb279))
* **ios:** 補齊開機與觸控對照採證 ([de03ca7](https://github.com/NickYCLin/lattice-term/commit/de03ca7246543a619b2ce16e35740f5eeafe3c48))
* **ios:** 補齊限定裝置的啟動失敗日誌 ([5ec0e60](https://github.com/NickYCLin/lattice-term/commit/5ec0e6072acb5782cf68e1aa30225fb938c593df))
* **ios:** 讓短橫向空連線頁直接顯示新增按鈕 ([5c78af2](https://github.com/NickYCLin/lattice-term/commit/5c78af2519c41cf138a47b0b3639a37aeed464fe))
* **ios:** 載入頁面後同步原生可視範圍 ([5c7cc91](https://github.com/NickYCLin/lattice-term/commit/5c7cc919e0dac842b90b581cb27b47db37170008))
* **ios:** 避免排版診斷重入鎖定 ([38c9dfa](https://github.com/NickYCLin/lattice-term/commit/38c9dfa371917b5d46f0e3ee2a00981064e47ce5))
* **ios:** 避免觸控後採證查詢已消失的按鈕 ([4c21150](https://github.com/NickYCLin/lattice-term/commit/4c211500418387cbc147cb67164edd55b49964d3))
* **ios:** 鍵盤縮小版面後避開表單底列遮擋 ([4da6108](https://github.com/NickYCLin/lattice-term/commit/4da610807b08ae8c4b394d421438b522bf756f74))
* **mobile:** 讓橫向空連線頁可捲至操作按鈕 ([39ea6df](https://github.com/NickYCLin/lattice-term/commit/39ea6df5ddf5b51d0917875f2e3486570b3e3ae7))
* **remote:** 保留桌面失效連線並自動恢復擷取 ([f0cec3d](https://github.com/NickYCLin/lattice-term/commit/f0cec3deb07f81ff263d1632e9b655938675e071))
* **remote:** 保留桌面失效連線並自動恢復擷取 ([#323](https://github.com/NickYCLin/lattice-term/issues/323)) ([b10bffb](https://github.com/NickYCLin/lattice-term/commit/b10bffbbecfb9e5be37013d479f98d6d56b00cab))
* **remote:** 區分命令未送出與結果不確定 ([4d260bb](https://github.com/NickYCLin/lattice-term/commit/4d260bb7fb604ed4558be88bb3886e8c7d70082d))
* **remote:** 集中螢幕工作階段設定以通過檢查 ([2dfb991](https://github.com/NickYCLin/lattice-term/commit/2dfb991a7f8f2d0724b2c9fabede6004fca6f0ca))
* **windows:** 修正原生驗證的條件編譯警告 ([ca7d93b](https://github.com/NickYCLin/lattice-term/commit/ca7d93b1e89092adfc4868f3bc3a4e6c244a2564))
* **window:** 依工作區限制 Windows 還原視窗 ([1686869](https://github.com/NickYCLin/lattice-term/commit/1686869ecba1bac92759a428bfe7a5ffc7655318))
* 避免窄版聊天標題被操作列擠掉 ([32872a8](https://github.com/NickYCLin/lattice-term/commit/32872a8ae173551e7a3b19c8e368299017b0bae0)), refs [#309](https://github.com/NickYCLin/lattice-term/issues/309)
* 阻止行動版遞迴啟動桌面背景服務 ([a5080bc](https://github.com/NickYCLin/lattice-term/commit/a5080bc24c95e540e592b6784057746b4cc15ebf))

## [2026.10.15](https://github.com/NickYCLin/lattice-term/compare/v2026.10.14...v2026.10.15) (2026-10-14)


### 🚀 新增功能

* **desktop:** 補齊主機多路線與對話附件入口 ([8104de8](https://github.com/NickYCLin/lattice-term/commit/8104de84a4cf053e12ae52177dbc8443144cee07)), refs [#307](https://github.com/NickYCLin/lattice-term/issues/307)
* **desktop:** 補齊摘要交接與桌面操作回饋 ([ff216e6](https://github.com/NickYCLin/lattice-term/commit/ff216e6835964a9e9f16d52fcdd9bb988824c0e5))


### 🛠️ 問題修正

* **chat:** 保留點選對話的專案歸屬與排序 ([b6a0f4e](https://github.com/NickYCLin/lattice-term/commit/b6a0f4e3c432971fb5341319d5709c30de6673b0))

## [2026.10.14](https://github.com/NickYCLin/lattice-term/compare/v2026.10.13...v2026.10.14) (2026-10-13)


### 🚀 新增功能

* **agents:** 提供終端圖片附件清單與預覽 ([78441e2](https://github.com/NickYCLin/lattice-term/commit/78441e2b436b834fa5b3d5b44ddd63e224ff4d99))
* **chat:** 可保存專案的新對話預設值 ([4a6a8ec](https://github.com/NickYCLin/lattice-term/commit/4a6a8ec115fa78ce5eeeb58e66ab9106c0f77332))
* **chat:** 支援免 CLI 代理對話與子任務附件 ([6ce544c](https://github.com/NickYCLin/lattice-term/commit/6ce544c4c597b207cc11a890c3f09349713402bc))
* **mcp:** 預設開啟連線的檔案與命令功能 ([33ae24d](https://github.com/NickYCLin/lattice-term/commit/33ae24daa404d14ea22086ce1a68e35a35364b7a))


### 🛠️ 問題修正

* **chat:** 修正對話側欄重複與帳號誤接手 ([eb68910](https://github.com/NickYCLin/lattice-term/commit/eb68910b653026acb008cde075809fd1601c3912))
* **rdp:** 說明密碼到期並允許更新已存密碼 ([894aeaf](https://github.com/NickYCLin/lattice-term/commit/894aeaf0fd7b40c9f789440170445e2fe4688f68))
* **sessions:** 修正工作階段競態與專案路徑 ([a968c94](https://github.com/NickYCLin/lattice-term/commit/a968c94dc3587444fad66c6145f42e9e9f4a31bc))

## [2026.10.13](https://github.com/NickYCLin/lattice-term/compare/v2026.10.12...v2026.10.13) (2026-10-13)


### 🚀 新增功能

* **credentials:** 支援離線保存帳密與 MCP 查詢 ([9da5a2f](https://github.com/NickYCLin/lattice-term/commit/9da5a2f41e1122de258a03469c461510c656f647))
* **settings:** 加入 Windows 登入後自動開啟桌面 ([40d2682](https://github.com/NickYCLin/lattice-term/commit/40d26825f16346ed9071357be670d72bf04e0634))


### 🛠️ 問題修正

* **chat:** 補上歷史讀取狀態與已送圖片預覽 ([faf4be8](https://github.com/NickYCLin/lattice-term/commit/faf4be82fd8d5bfc8e80ac8bb0e88d1a12728c78))
* **chat:** 補齊送出回饋、排隊編輯與專案分類 ([38387ba](https://github.com/NickYCLin/lattice-term/commit/38387ba56a7368fe84fad5ffa2e08b7bd9e1b726))
* **mcp:** 重開後恢復同一工作階段的分享設定 ([d4afdc7](https://github.com/NickYCLin/lattice-term/commit/d4afdc78f3a3bf31715f8e03aafe064509ef7bb9))
* **sessions:** 修正還原期間無法接續其他對話 ([eacd0ee](https://github.com/NickYCLin/lattice-term/commit/eacd0ee828494843a206699451ef32997c3e41a7))
* **sessions:** 在快速對話加入代理來源 ([6471d26](https://github.com/NickYCLin/lattice-term/commit/6471d26843629158dd5a90014ec6adc5e2218321))
* **sessions:** 快速對話直接開啟啟動設定 ([3555459](https://github.com/NickYCLin/lattice-term/commit/3555459d00d07a809cb3e492cac4a233bcc049f7))
* **ssh:** 修正關閉誤報並加入連線保活 ([abafe75](https://github.com/NickYCLin/lattice-term/commit/abafe755ef27ea1f14ad000d2079547bb506f2ef))
* **terminal:** 修正捲軸遮字與軌道忽隱忽現 ([76b4439](https://github.com/NickYCLin/lattice-term/commit/76b4439a8fa446e79d55333bdb650af97101c32c))
* **terminal:** 讓滾輪優先回看助理輸出 ([b5b5e60](https://github.com/NickYCLin/lattice-term/commit/b5b5e606ad882017f62ad02b48dde16d80902b9f))

## [2026.10.12](https://github.com/NickYCLin/lattice-term/compare/v2026.10.11...v2026.10.12) (2026-10-12)


### 🚀 新增功能

* **mcp:** 補上三種 CLI 的狀態觀察橋接 ([93c32a7](https://github.com/NickYCLin/lattice-term/commit/93c32a7ac88f7d0bc1bfb43feb922ac2cb87fc45))


### 🛠️ 問題修正

* **mcp:** 修正發布檢查的 Clippy 錯誤 ([7624d0b](https://github.com/NickYCLin/lattice-term/commit/7624d0b842e633a963b379d87ca3d9b1104f28d0))
* **mcp:** 支援 npm Codex 與代理設定傳訊 ([0089aa6](https://github.com/NickYCLin/lattice-term/commit/0089aa6c9d72a6ee32ec0dc844ace689c3ae2c90))
* **mcp:** 補上 Fleet 就緒回報與控制診斷 ([ac3287a](https://github.com/NickYCLin/lattice-term/commit/ac3287a3af27216f50f073fb92ba335a6d1197e5))

## [2026.10.11](https://github.com/NickYCLin/lattice-term/compare/v2026.10.10...v2026.10.11) (2026-10-10)


### 🛠️ 問題修正

* **mcp:** 支援 Codex 0.162.1 並補上傳訊診斷 ([8f9dafb](https://github.com/NickYCLin/lattice-term/commit/8f9dafbfd49b6b88169c3572b93f01af5d32d634))
* **mcp:** 改用 Codex 原生佇列傳訊 ([d5c11ba](https://github.com/NickYCLin/lattice-term/commit/d5c11ba26516b8e0de0ebacbb6af148c0004f912))

## [2026.10.10](https://github.com/NickYCLin/lattice-term/compare/v2026.10.9...v2026.10.10) (2026-10-09)


### 🛠️ 問題修正

* **remote:** 主機先清理對話清單的路徑前綴 ([451a9ca](https://github.com/NickYCLin/lattice-term/commit/451a9cad1c730d6ff6a620f0adb619407c40776f))
* **交接:** 大型對話改讀末段而非判定紀錄遺失 ([ba5d336](https://github.com/NickYCLin/lattice-term/commit/ba5d336109c29c5d798dcacaf75463e233c6d9b1))
* **終端:** 移除多餘的原生空捲軸 ([b64de17](https://github.com/NickYCLin/lattice-term/commit/b64de17bdfb7b44e0e989cca4338174aea1e20a1))

## [2026.10.9](https://github.com/NickYCLin/lattice-term/compare/v2026.10.8...v2026.10.9) (2026-10-09)


### 🚀 新增功能

* **連線:** 縮小主機卡片並支援群組收合 ([0860719](https://github.com/NickYCLin/lattice-term/commit/08607194f12746428edf2be9539e2a843e8f2046))


### 🛠️ 問題修正

* **交接:** 依原對話讀取記憶並移出終端警告 ([7af9dad](https://github.com/NickYCLin/lattice-term/commit/7af9dade35e48a79a1fd413b317f717efd11f7bf))
* **側欄:** 統一工作階段與對話列的展示 ([e44ea28](https://github.com/NickYCLin/lattice-term/commit/e44ea2853e101e8a87f8c8f5b38f3dada7f38e69))
* **對話:** 修正輸入區錯位與短視窗溢出 ([cb87235](https://github.com/NickYCLin/lattice-term/commit/cb872355f15fe3055b0ef44b9ccab3f479b4d641))
* **對話:** 切換畫面時保留文字與截圖草稿 ([05d1eac](https://github.com/NickYCLin/lattice-term/commit/05d1eac1c49aab985d43386bee8a27127b99fd12))
* **對話:** 統一工作階段與內建對話的外觀 ([9c1cbf1](https://github.com/NickYCLin/lattice-term/commit/9c1cbf1558ad38351f97c08a9a99c11085403311))
* **對話:** 顯示還原就緒狀態並保留未送出的草稿 ([b401bc5](https://github.com/NickYCLin/lattice-term/commit/b401bc5c01ad532f2c6d9e179f3e7e9e55aa9ab2))
* **工作階段:** 避免同一 Codex 對話重複續接 ([a8e0203](https://github.com/NickYCLin/lattice-term/commit/a8e02032ca16083ccf2a139caa160da965ba9d67))
* **手機:** 讓頁首操作換行並保留標題寬度 ([924ce7c](https://github.com/NickYCLin/lattice-term/commit/924ce7ca92dcb75335fdccfb24ddaa755588c321))
* **終端:** 保留 Codex 捲動歷史並顯示捲軸 ([c4dd434](https://github.com/NickYCLin/lattice-term/commit/c4dd4349e53c8932a87f16e7fa8e2bf65c249ba3))
* **配對:** 在連線表單解鎖保管庫並保存配對碼 ([09268df](https://github.com/NickYCLin/lattice-term/commit/09268dff79f44acd24553eaa9f5c54b5492c5619))

## [2026.10.8](https://github.com/NickYCLin/lattice-term/compare/v2026.10.7...v2026.10.8) (2026-10-07)


### 🚀 新增功能

* **chat:** 接上本機聽寫並補齊圖片貼上 ([ad22615](https://github.com/NickYCLin/lattice-term/commit/ad2261510dd39d184608c06ce6ccdb78c3aa8dc7))
* **對話同步:** 共用原生紀錄並補上雙向續聊 ([0e46636](https://github.com/NickYCLin/lattice-term/commit/0e4663620d2b3fd408bd8a8755fe683de1e525ba))


### 🛠️ 問題修正

* **chat:** 統一代理模型的排序 ([ba855da](https://github.com/NickYCLin/lattice-term/commit/ba855da91a291a5c9329c1fbf4afee58e6978e39))
* **對話同步:** 補上終端續聊的鎖定提醒 ([8778599](https://github.com/NickYCLin/lattice-term/commit/87785995fd8931416ba00fcceb32aae488e25c19))
* **對話:** 統一輸入框並改用快捷鍵貼上 ([abb41e4](https://github.com/NickYCLin/lattice-term/commit/abb41e489070446b548a2d1a496aae73ba97cbc4))
* **記憶交接:** 修正 Claude 大型附件導致的對話漏讀 ([59bf378](https://github.com/NickYCLin/lattice-term/commit/59bf3786c2ae6e548acdd07cf32f2df4891d75d3))

## [2026.10.7](https://github.com/NickYCLin/lattice-term/compare/v2026.10.6...v2026.10.7) (2026-10-06)


### 🚀 新增功能

* **agents:** Claude 的權限確認可以交給對話頁回覆 ([42741e2](https://github.com/NickYCLin/lattice-term/commit/42741e214578265d643dec833673ce108eb51a8e))
* **agents:** Codex 的權限確認也能在對話頁回覆 ([2728cd4](https://github.com/NickYCLin/lattice-term/commit/2728cd429a431ac7cf0d38fd22027fbd42805f8e))
* **agents:** 背景服務的工作階段也能從對話頁回覆權限 ([ef4fb4f](https://github.com/NickYCLin/lattice-term/commit/ef4fb4fc05db9ee4c5ffb7a4c511ff4f810c3698))
* **chat:** 對話裡的圖片直接顯示出來 ([2fcd8a8](https://github.com/NickYCLin/lattice-term/commit/2fcd8a8bd3ccdb34809256b14cfa868e9349681f))
* **chat:** 對話頁直接允許或拒絕終端機裡的權限請求 ([b2b7458](https://github.com/NickYCLin/lattice-term/commit/b2b74582165eaa9b79df160edafab41deba95cc6))
* **chat:** 對話頁與終端機工作階段可以互相接續同一段對話 ([e5ffbc5](https://github.com/NickYCLin/lattice-term/commit/e5ffbc5fafeea3a183eded2ff803a325586937e6))
* **chat:** 工作階段輸入框可以直接換模型 ([bb155c7](https://github.com/NickYCLin/lattice-term/commit/bb155c7152849eaa22cc48e2bb647089a3e02103))
* **chat:** 從其他位置附加的圖片也能看到縮圖 ([14bb256](https://github.com/NickYCLin/lattice-term/commit/14bb2568755359a50f33f1fc53018f8de1e4ee13))
* **chat:** 顯示 Codex 工作階段的工具紀錄 ([1d75db4](https://github.com/NickYCLin/lattice-term/commit/1d75db4cd17ac1e19a68ffd47e161633bde19a89))
* **web:** 用 iPhone／iPad 掃 QR 後直接開啟 App Store ([7ad79b7](https://github.com/NickYCLin/lattice-term/commit/7ad79b71dff09c6e8cefdba1c427bc279473eff1))


### 🛠️ 問題修正

* **agents:** Codex 對話 ID 排除子代理並修正誤記的 ID ([edf1b9e](https://github.com/NickYCLin/lattice-term/commit/edf1b9e7eccc54ffa5e6b2ae4048983824bcbbf6))
* **agents:** 同一個帳號只列一次，知道帳號就顯示 ([1faf6b4](https://github.com/NickYCLin/lattice-term/commit/1faf6b4b78131ced0104f5242d1bc9f8b877759f))
* **agents:** 帳號選單顯示 API Key 登入的設定檔身分 ([8a58764](https://github.com/NickYCLin/lattice-term/commit/8a58764e4d88b49ee0e8e7748c9275d8d36d2f4a))
* **agents:** 恢復 Codex 時一定接回原本那段對話 ([236d410](https://github.com/NickYCLin/lattice-term/commit/236d41081531cf5e7a50ac3eadeba8fa552c0b75))
* **agents:** 恢復分頁時也接得回對話頁和 Codex Desktop 的對話 ([2a74824](https://github.com/NickYCLin/lattice-term/commit/2a7482403cc470951b4f0e6e8589c7ae2c700848))
* **agents:** 啟動指令要等 Claude 信任資料夾選完再送 ([12a3a83](https://github.com/NickYCLin/lattice-term/commit/12a3a83a635c8a7619b8a524abbd61e820dff99c))
* **agents:** 用 Codex 回合通知記下對話 ID ([2486545](https://github.com/NickYCLin/lattice-term/commit/24865459e308dd33b01784e3e0b55e48f1c5fefa))
* **agents:** 移除只剩測試在用的 Codex 通知判斷函式 ([340c9b7](https://github.com/NickYCLin/lattice-term/commit/340c9b710f0a01ffdb3a15898e34cb632dafaa92))
* **agents:** 連到 CLIProxyAPI 的帳號設定檔不再重複列出 ([af6353a](https://github.com/NickYCLin/lattice-term/commit/af6353a3ee90ae4687e26ff70f29092b7c9c6d44))
* **agents:** 連到 CLIProxyAPI 的帳號設定檔放進 CLIProxyAPI 群組 ([b3d54b4](https://github.com/NickYCLin/lattice-term/commit/b3d54b4bf44f02731317b1d8d3ff08c1354b92db))
* **agents:** 連到 CLIProxyAPI 的帳號設定檔標出實際去處 ([cd470ea](https://github.com/NickYCLin/lattice-term/commit/cd470ea73fa88ceb2bb12c42b69989057849c31f))
* **agents:** 避免記憶交接被終端回覆打斷 ([3591078](https://github.com/NickYCLin/lattice-term/commit/3591078b231b9c96b78b0b829887abbf8a0d8834))
* **agents:** 長時間的工作階段也能一直貼上圖片 ([2b4f735](https://github.com/NickYCLin/lattice-term/commit/2b4f7359ab2325ee8e8d27c2f94f7ade97ced6c6))
* **chat:** 修正對話頁終端輸出重複堆字 ([e574dec](https://github.com/NickYCLin/lattice-term/commit/e574deca318f018cae9f1b4ed102fde420b4a914))
* **chat:** 分清對話等待與紀錄省略狀態 ([84f30d4](https://github.com/NickYCLin/lattice-term/commit/84f30d461fa2aa78e45233d69a5edb58683553e5))
* **chat:** 對話設定列的欄位改成頂部對齊 ([8f97a32](https://github.com/NickYCLin/lattice-term/commit/8f97a32bcb92051f857f1c30d829920aaa276e31))
* **chat:** 對話頁 MCP 分享移進設定面板，分頁不再被擠出去 ([3a125eb](https://github.com/NickYCLin/lattice-term/commit/3a125eba57e5b0069c241abf8ed33a72f69048fc))
* **chat:** 滑鼠提示的路徑不再出現 \?\ 前綴 ([340ca4b](https://github.com/NickYCLin/lattice-term/commit/340ca4b0ad0e9fd220ce60bb77a38dd17a8242c2))
* **chat:** 終端機接手對話時，對話頁一律讓出 ([8f49cc4](https://github.com/NickYCLin/lattice-term/commit/8f49cc4dffed070b1b38e6a5c533db2190f98dde))
* **ci:** iPad 截圖卡住時改用已寫完的檔案辨識 ([9de6715](https://github.com/NickYCLin/lattice-term/commit/9de671583f08c197050ef5535672e45e3f97fa5b))
* **sessions:** 重開 Claude 時保留代理連線設定 ([7e81cc4](https://github.com/NickYCLin/lattice-term/commit/7e81cc4a54dee107cb6ae8d01feaa2f6cc700cd1))


### 🎨 介面與視覺調整

* **chat:** 拿掉對話頁常駐的「開啟終端機」大按鈕 ([a82ac24](https://github.com/NickYCLin/lattice-term/commit/a82ac2420686178cb1e26eb7692e542dc48ef459))

## [2026.10.6](https://github.com/NickYCLin/lattice-term/compare/v2026.10.5...v2026.10.6) (2026-10-05)


### 🚀 新增功能

* **chat:** 工作階段輸入框加入附件、聽寫與語音對話 ([4a477a6](https://github.com/NickYCLin/lattice-term/commit/4a477a6012ec66a68965a437da652b948212e973))
* **cliproxy:** 依模型改用對應的助理 CLI 啟動 ([0522018](https://github.com/NickYCLin/lattice-term/commit/052201865569ae2bfda09292cf412607ddfce55c))
* **cliproxy:** 對話頁代理模型改用同家 CLI 執行 ([fcc9f3d](https://github.com/NickYCLin/lattice-term/commit/fcc9f3d75defafad4aaf67aa835652f51e57455f))
* **cliproxy:** 設定頁可一鍵讓 Gemini CLI 走代理 ([81d876b](https://github.com/NickYCLin/lattice-term/commit/81d876bfab3e8c165f4be34c37d73680745b12cb))
* **history:** 讀取 Cursor 本機對話紀錄 ([0bbc321](https://github.com/NickYCLin/lattice-term/commit/0bbc321522bc0a92fda68f266d2afe0f23e1d887))


### 🛠️ 問題修正

* **chat:** 專案清單也列出只在 Codex 開過的資料夾 ([2337dba](https://github.com/NickYCLin/lattice-term/commit/2337dbae14752d4be6706adad6929d30d2defc58))
* **chat:** 隱藏 Codex 回覆結尾的記憶引用標籤 ([3a4fec2](https://github.com/NickYCLin/lattice-term/commit/3a4fec2c97533f2ba8ba72144205b730dd1b8777))
* **cli-updates:** 助理都更新完就自動關掉更新卡片 ([5fa6b78](https://github.com/NickYCLin/lattice-term/commit/5fa6b78722bb184c31f5e5cea44735a344039667))
* **cliproxy:** 修正 Gemini 登入狀態判斷被 clippy 擋下 ([0687792](https://github.com/NickYCLin/lattice-term/commit/068779290407bbde8a224d5786e6902c78d522c6))
* **cliproxy:** 走代理時不讓 Claude 帶上訂閱登入 ([6d8e84d](https://github.com/NickYCLin/lattice-term/commit/6d8e84d6fb751370895b10813af9321a23857f50))
* **cliproxy:** 顯示 Gemini CLI 回報的實際錯誤原因 ([d5d146c](https://github.com/NickYCLin/lattice-term/commit/d5d146c352158c9c8ad247483c54a6673ee6747d))
* **remote:** 手機資料夾路徑拿掉 Windows 前綴 ([9eca28a](https://github.com/NickYCLin/lattice-term/commit/9eca28a9f4474682c6f6f649827e37706d5e9122))


### 🎨 介面與視覺調整

* **agents:** 重新設計執行中 Agent 列表並移除等待選單 ([2f97f04](https://github.com/NickYCLin/lattice-term/commit/2f97f042f57080c5ecf0abe126b2079995e94652))
* **chat:** 工作階段輸入框改成卡片式設計 ([d37b0eb](https://github.com/NickYCLin/lattice-term/commit/d37b0eb03dfc87d487259c22ec7bdd0204983f49))
* **remote:** 手機對話頁輸入框改成跟桌面一樣的卡片 ([98a69cc](https://github.com/NickYCLin/lattice-term/commit/98a69cce34c3dedf6075cb58734ca189d4ac9c8d))


### 🧹 架構優化

* **agents:** 模型選單拆成先選來源再選模型 ([2be71b1](https://github.com/NickYCLin/lattice-term/commit/2be71b1dd34148140de4befa2073f453ca9c2606))

## [2026.10.5](https://github.com/NickYCLin/lattice-term/compare/v2026.10.3...v2026.10.5) (2026-10-04)


### 🚀 新增功能

* **sessions:** 點已存對話時顯示正在接續 ([1d12eb9](https://github.com/NickYCLin/lattice-term/commit/1d12eb9b76dd6962f8c9400c25793308ef8330c0))


### 🛠️ 問題修正

* **projects:** 清掉舊匯入捷徑留下的空專案 ([c39fdb9](https://github.com/NickYCLin/lattice-term/commit/c39fdb92fd502b04b582104d3eb0983c5adc7870))
* **sessions:** 拿掉工作階段頁的已存專案與復原區塊 ([c8cfd74](https://github.com/NickYCLin/lattice-term/commit/c8cfd740cf78a04aaaae916681009617b8f2a26b))

## [2026.10.3](https://github.com/NickYCLin/lattice-term/compare/v2026.10.1...v2026.10.3) (2026-10-03)


### 🚀 新增功能

* **chat:** 外部對話可續接 Gemini 與 Antigravity ([651a3ca](https://github.com/NickYCLin/lattice-term/commit/651a3ca14625c400a51e230e4834ef2036ab150c))
* **mcp:** 讓獨立對話可逐項分享讀取與傳訊 ([ad5fdeb](https://github.com/NickYCLin/lattice-term/commit/ad5fdeb94e4afa2c96d1568e8631157d0a288781))
* **remote:** 手機可傳圖片給遠端 CLI ([f172477](https://github.com/NickYCLin/lattice-term/commit/f1724776ef50941764abcd2774cbae82f3d7d0a0))
* **sessions:** 同步 Gemini 與 Antigravity 本機對話 ([76d0dff](https://github.com/NickYCLin/lattice-term/commit/76d0dff45223e6a886f5c5a078d82c36cf80f925))


### 🛠️ 問題修正

* **agent:** 改用 try_update 讓新版 Rust 能通過檢查 ([7c01b6a](https://github.com/NickYCLin/lattice-term/commit/7c01b6a06a48a7330730040c283684b2d8652725))
* **agent:** 模型選單不再把清單項目當成目前模型 ([fee9f6e](https://github.com/NickYCLin/lattice-term/commit/fee9f6e5e5735ef338a6c7432b6b9ec7a9c66046))
* **chat:** 移除外部對話入口，改為直接同步對話 ([ea24a38](https://github.com/NickYCLin/lattice-term/commit/ea24a385993062e444c208e0e7f15d878fb50750))
* **remote:** 手機操作遠端 CLI 時可輸入空白與標點 ([60a5bc0](https://github.com/NickYCLin/lattice-term/commit/60a5bc0bfbfe9b7e5253234b192ddc43b2a0bd33))
* **remote:** 改用 is_multiple_of 通過新版 Clippy ([d85d42d](https://github.com/NickYCLin/lattice-term/commit/d85d42dc3299ac013f693e6e677653de2c62ed0e))
* **sessions:** 原生對話區改為預設收合 ([e87f580](https://github.com/NickYCLin/lattice-term/commit/e87f580a5c914933d1ec892218e9337e12e79891))

## [2026.10.1](https://github.com/NickYCLin/lattice-term/compare/v2026.9.30...v2026.10.1) (2026-09-30)


### 🚀 新增功能

* **mcp:** Remote 命令與傳檔預設免確認 ([6540188](https://github.com/NickYCLin/lattice-term/commit/6540188a03ca4f5e7969588301f83344dc0750d9))
* **mcp:** 分享既有前景助理並保留代理對話 ([1e2841a](https://github.com/NickYCLin/lattice-term/commit/1e2841a11028a660975d12236e7d19fe8c6136f9))
* **mcp:** 加入遠端工作追蹤與即時輸出 ([09179ae](https://github.com/NickYCLin/lattice-term/commit/09179ae80fe0846e1c6bceab7f40bf6ef40120ca))
* **mcp:** 支援 Remote 命令與檔案傳輸 ([0d9d84b](https://github.com/NickYCLin/lattice-term/commit/0d9d84b9c8f452fe3a5135a7a509c0be52f7e074))
* **mcp:** 支援遠端文字分頁與檔名搜尋 ([1931f73](https://github.com/NickYCLin/lattice-term/commit/1931f73eee16950654cabecc190fc85813203c8b))
* **mcp:** 自動啟動服務並開啟儲存連線 ([4ef8725](https://github.com/NickYCLin/lattice-term/commit/4ef872585dcf42802254e8f2ff6a6f7ac288f8df))
* **remote:** 補齊Linux命令通道與獨立授權 ([34f9d52](https://github.com/NickYCLin/lattice-term/commit/34f9d52f9e3b811eecb378bc58aae6a9b51a15bd))


### 🛠️ 問題修正

* **chat:** 修正對話紀錄讀取與代理連線續接 ([9bbb272](https://github.com/NickYCLin/lattice-term/commit/9bbb27290f240e8f3eeb3feb88f31c50cf132cef))
* **chat:** 同步兩頁原生對話清單與最新訊息 ([6145222](https://github.com/NickYCLin/lattice-term/commit/6145222546ac148f739edec6a53d9d8646b5a2ba))
* **i18n:** 首次啟動依系統語言選擇介面 ([47d3a1b](https://github.com/NickYCLin/lattice-term/commit/47d3a1b5f8ba2133247625908c73237920d5bcb3))
* **mcp:** 同版號更新時辨識POSIX服務協定 ([45c5f49](https://github.com/NickYCLin/lattice-term/commit/45c5f49cb3a7db70a57d7e940b4d62c55ebcb0f5))
* **mcp:** 避免滑鼠移動誤判編輯與分享狀態倒退 ([d23ca4a](https://github.com/NickYCLin/lattice-term/commit/d23ca4ace416a6fde00ee871c2b751883e8d5556))
* **mcp:** 顯示前景提示受阻的精確原因 ([fcf6774](https://github.com/NickYCLin/lattice-term/commit/fcf67742b81f2647f551e2258772f0b472f084f2))
* **remote:** 修正 Windows 命令編碼與驗收逾時 ([5ed9595](https://github.com/NickYCLin/lattice-term/commit/5ed95950b1f287d0a79d3f8b4f26d2f5973bbd05))
* **sessions:** 避免舊匯入紀錄塞滿工作階段 ([3c5c0e9](https://github.com/NickYCLin/lattice-term/commit/3c5c0e9a3f29402122ac6f24ebd2925c775ad212))
* **session:** 避免歷史對話自動占滿助理名額 ([22f1b67](https://github.com/NickYCLin/lattice-term/commit/22f1b67716a2efc4cdf86c5c5910aa718c85f628))
* **windows:** 修正原生測試的視窗元件載入 ([8c6c0ec](https://github.com/NickYCLin/lattice-term/commit/8c6c0ec7c7ad4a4b48ccd9cc2295c68677f95ebd))
* **windows:** 避免背景程序閃出命令視窗 ([f902a98](https://github.com/NickYCLin/lattice-term/commit/f902a98a318d474e13bbe47b622e345d74baab44))


### 🧹 架構優化

* **chat:** 集中原生對話掃描選項 ([c247a41](https://github.com/NickYCLin/lattice-term/commit/c247a41ca61dc0b8d07e6f5ece5236c7cd59f006))

## [2026.9.30](https://github.com/NickYCLin/lattice-term/compare/v2026.9.29...v2026.9.30) (2026-09-29)


### 🚀 新增功能

* **connections:** 同一台電腦的不同連線可以合併成一張卡 ([be1817b](https://github.com/NickYCLin/lattice-term/commit/be1817bf72bcc53f9e137d9e96f2bab8f24bfd65))
* **remote:** 手機對話可以附上截圖 ([d417f6c](https://github.com/NickYCLin/lattice-term/commit/d417f6ce805c588c88bbb2e68d0f3b678e11c604))
* **remote:** 手機清單帶上專案、帳號與模型 ([4d4fecc](https://github.com/NickYCLin/lattice-term/commit/4d4feccdaa743ad0264e48a6c060cbb9c06de1a2))
* **remote:** 手機清單直接標出助理執行狀態與待核准 ([1d8a5dc](https://github.com/NickYCLin/lattice-term/commit/1d8a5dccc4b4c667c49515af0dcc62e58f7bf8d9))
* **remote:** 看工作階段或對話時暫停傳送桌面畫面 ([6330cb2](https://github.com/NickYCLin/lattice-term/commit/6330cb2aaa94cff4bbead48e8a7c8a2771499bc3))
* **session:** 刪除對話時同步移除 Codex 的紀錄 ([26c3895](https://github.com/NickYCLin/lattice-term/commit/26c3895ded9eb3944b065ce481f6a3baa77fc4ca))


### 🛠️ 問題修正

* **agent:** Mac 和 Linux 沒裝 Node.js 也能直接安裝 ([d4633cb](https://github.com/NickYCLin/lattice-term/commit/d4633cbcd5042bad3404481867d207ad3e75dbe4))
* **agent:** 加開助理用檔案交接時保留更多對話內容 ([d8c676a](https://github.com/NickYCLin/lattice-term/commit/d8c676aba153020185373f81d1e6ab804379a3e4))
* **agent:** 終端機自動回應不再取消加開助理的交接提示 ([4572abd](https://github.com/NickYCLin/lattice-term/commit/4572abd5e9e8f5c52976e7252424e54d874150c2))
* **chat:** skill 清單的來源標籤跟著介面語言顯示 ([b3c25fe](https://github.com/NickYCLin/lattice-term/commit/b3c25fe71786edec33aa71da15c6ade21d5fca0d))
* **i18n:** 其他語系的刪除說明改成會同步封存 ([58d8f77](https://github.com/NickYCLin/lattice-term/commit/58d8f77385c4ccb7ec08f2a316ab2fcebac8d184))
* **i18n:** 工作階段與 Fleet 文案統一稱為助理 ([269ee7d](https://github.com/NickYCLin/lattice-term/commit/269ee7df568ac237b2644c7c692e5511339b7a2a))
* **macos:** 從 Dock 開啟時也讀得到 shell 的 PATH ([f80bb70](https://github.com/NickYCLin/lattice-term/commit/f80bb704cdabf4589c667d2880472d5a0d0364d8))
* **remote:** 手機助理與對話頁不再擠成多行 ([ac9ba19](https://github.com/NickYCLin/lattice-term/commit/ac9ba19a100d9bc3409dcda38cb667d41763f2eb))
* **remote:** 手機助理頁加上鍵盤按鈕並顯示資料夾 ([3c69ab6](https://github.com/NickYCLin/lattice-term/commit/3c69ab6a5baa7a2504d8da040934c13bdcd1ec9c))
* **remote:** 手機清單卡片直接顯示資料夾 ([42a3594](https://github.com/NickYCLin/lattice-term/commit/42a3594314abc80b220ab4d06389d436fc965c3c))
* **remote:** 手機離開後把終端尺寸還給桌面 ([7504fdc](https://github.com/NickYCLin/lattice-term/commit/7504fdc4860ab1eb3861c002059aff4d6e181ff3))
* **session:** 點尚未啟動的對話失敗時直接提示原因 ([eb251a9](https://github.com/NickYCLin/lattice-term/commit/eb251a9951f6372d2271ea000a40ef5e84e87031))
* **ui:** 手機點過按鈕後不再卡著提示泡泡 ([e464ff7](https://github.com/NickYCLin/lattice-term/commit/e464ff78fe5553e626e89bb883b918183a3661a1))

## [2026.9.29](https://github.com/NickYCLin/lattice-term/compare/v2026.9.28...v2026.9.29) (2026-09-28)


### 🚀 新增功能

* **chat:** Codex 對話可直接選用 skill、外掛與 App ([886f8f5](https://github.com/NickYCLin/lattice-term/commit/886f8f594afb9f44d2f1e70c9d80a7c12824bd09))
* **mcp:** AI 遠端指令可以設定所有連線都不再詢問 ([3074a2c](https://github.com/NickYCLin/lattice-term/commit/3074a2cc8079449b566f7b918b62fbafcbcea81e))


### 🛠️ 問題修正

* **agent:** 更新後自動換掉閒置的舊版背景服務 ([64930ef](https://github.com/NickYCLin/lattice-term/commit/64930ef4374289f532627b528f6a16b793738455))
* **chat:** 工作階段對話頁顯示是否正在回覆 ([d09e041](https://github.com/NickYCLin/lattice-term/commit/d09e04110b471b2eebe1bc4e78d01c2c5f71fbd8))

## [2026.9.28](https://github.com/NickYCLin/lattice-term/compare/v2026.9.27...v2026.9.28) (2026-09-27)


### 🚀 新增功能

* **mcp:** AI 遠端指令可以對單一連線永遠允許 ([988ef7c](https://github.com/NickYCLin/lattice-term/commit/988ef7c773ee5a26eb0214c8f2f2a12d0e9075cc))
* **remote:** Lattice Remote 斷線後用已存的配對碼自動重連 ([0ffb005](https://github.com/NickYCLin/lattice-term/commit/0ffb005b390333248bbc95c5c9961a9212f57f1b))


### 🛠️ 問題修正

* **agent:** Gemini 工作階段不再自己檢查更新 ([bcddccc](https://github.com/NickYCLin/lattice-term/commit/bcddcccbcaba8824443088a640585c521e56a89c))
* **remote:** 自動重連可以中途停止，失敗時說明原因 ([3983cd6](https://github.com/NickYCLin/lattice-term/commit/3983cd65c6bac6112b012b707705c0976a7afb3f))
* **test:** 重連測試不用 Array.at，讓型別檢查通過 ([f932972](https://github.com/NickYCLin/lattice-term/commit/f9329722f1ecbb115cb5622bd358aeebe90037d2))

## [2026.9.27](https://github.com/NickYCLin/lattice-term/compare/v2026.9.26...v2026.9.27) (2026-09-26)


### 🛠️ 問題修正

* **i18n:** 補齊七種語言缺少的介面翻譯 ([3ada2ac](https://github.com/NickYCLin/lattice-term/commit/3ada2ac7da2ec1b379d2e9fa805cbdcf29f443dc))
* **mcp:** 顯示遠端 Fleet 被拒原因並清掉失效授權 ([2c34cea](https://github.com/NickYCLin/lattice-term/commit/2c34ceab2947e59e26920e0fa7df489203ae4192))

## [2026.9.26](https://github.com/NickYCLin/lattice-term/compare/v2026.9.25...v2026.9.26) (2026-09-25)


### 🛠️ 問題修正

* **agent:** Gemini、Qwen、Copilot 也不再自己檢查更新 ([c2aff6a](https://github.com/NickYCLin/lattice-term/commit/c2aff6a38a6520d5ede3c39ba21af0d44936a3a4))
* **agent:** 不是用 npm 裝的 CLI 改用它自己的更新指令 ([11376c8](https://github.com/NickYCLin/lattice-term/commit/11376c846668c3defe892434a5bc825f0fcc62f8))
* **agent:** 全部更新時一個 CLI 失敗不再中斷其他的 ([bea9868](https://github.com/NickYCLin/lattice-term/commit/bea9868e9130d179dd94cb212b0de6563987549d))
* **agent:** 拿掉對 Gemini 沒有作用的更新預設檔 ([b67881b](https://github.com/NickYCLin/lattice-term/commit/b67881bd3ae9156c5af362628c10ce2e4dc6404d))
* **agent:** 更新沒權限時直接告訴使用者要怎麼重跑 ([602a7ec](https://github.com/NickYCLin/lattice-term/commit/602a7eca1b5af51b0edfcbe4c4a554306c296d3c))
* **agent:** 開好的工作階段不再自己檢查 CLI 更新 ([52058b4](https://github.com/NickYCLin/lattice-term/commit/52058b458d9b141e0045acee77269c38f2ec28a3))

## [2026.9.25](https://github.com/NickYCLin/lattice-term/compare/v2026.9.24...v2026.9.25) (2026-09-24)


### 🚀 新增功能

* **agents:** 沒有 npm 時可先從卡片安裝 Node.js ([df1a0c9](https://github.com/NickYCLin/lattice-term/commit/df1a0c91dcf5adedd09d9bba62e1a8c4c12c6032))
* **cli:** 外接工具更新視窗支援直接更新 ([f94f626](https://github.com/NickYCLin/lattice-term/commit/f94f626cc1997b2832847a4ab35c46dab0098387))
* **session:** 同步刪除原生對話、支援專案移除並統一資料夾圖示尺寸 ([6f1eb8a](https://github.com/NickYCLin/lattice-term/commit/6f1eb8af9f97e92fe1607ee0d6b6c006792c19d6))


### 🛠️ 問題修正

* **build:** Windows sidecar 改為靜態連結 VC runtime ([c518aac](https://github.com/NickYCLin/lattice-term/commit/c518aac26b52f31ea1bf13a6e97f43ea03201aa4))
* **chat:** Codex 對話閒置一分鐘後釋放給 Codex Desktop ([9bbd744](https://github.com/NickYCLin/lattice-term/commit/9bbd7448b589849e0e91dfc103c85e76c91942d3))
* **mcp:** 連線簿改由桌面回應並自動授權已開啟的連線 ([a5ab691](https://github.com/NickYCLin/lattice-term/commit/a5ab6919263ca8cd0152ef7ce6812cb976a8e802))
* **notify:** 同時完成好幾個任務時只響一聲 ([192b1b0](https://github.com/NickYCLin/lattice-term/commit/192b1b052dcdd2dacdbba341a10b38c514e30013))

## [2026.9.24](https://github.com/NickYCLin/lattice-term/compare/v2026.9.23...v2026.9.24) (2026-09-23)


### 🚀 新增功能

* **chat:** Claude 對話也能回答 MCP 伺服器的表單 ([254d5e0](https://github.com/NickYCLin/lattice-term/commit/254d5e0995dace6c535c12587db44364aebf94ef))
* **chat:** MCP 表單支援帶標題的單選與多選 ([346e27b](https://github.com/NickYCLin/lattice-term/commit/346e27be60e2ffad4f000986f7f8eb96fb33f4dd))
* **chat:** 讓對話頁與終端機共用工作階段 ([5860ff4](https://github.com/NickYCLin/lattice-term/commit/5860ff4c8df50290948742b48c9e9818cd4e0ee1))
* **cliproxy:** 終端機的 /model 改列代理提供的模型 ([d01b123](https://github.com/NickYCLin/lattice-term/commit/d01b123e9c5e47a5c2ede4b21749bb9bdfe03de1))
* **cli:** 啟動時檢查外接工具更新 ([a6e0fab](https://github.com/NickYCLin/lattice-term/commit/a6e0fab6a86fa1a1e93b312069fb3b2c25a57f20))
* **jev:** 新增可選用的工作階段判讀 ([f0cebb1](https://github.com/NickYCLin/lattice-term/commit/f0cebb1adfb1b60220c037f01352a31f6a60a1a6))
* **mcp:** Codex 也用一行指令接上 LatticeTerm ([5467a62](https://github.com/NickYCLin/lattice-term/commit/5467a62ba330afeaab371c8216517146d40be34e))
* **workspace:** 獨立保存專案並提供復原入口 ([79863b5](https://github.com/NickYCLin/lattice-term/commit/79863b56d164acbe0719daacfcb24e71360eda90))


### 🛠️ 問題修正

* **cliproxy:** 代理模型清單讀不到時可就地重試 ([f1b2903](https://github.com/NickYCLin/lattice-term/commit/f1b2903fe08ea92f8ebe5bf180f095f6b0f039e3))
* **mcp:** 背景服務太舊時明講要重啟，不再誤報沒在執行 ([573c748](https://github.com/NickYCLin/lattice-term/commit/573c74898d688ea9aea5833fcb8678235c488ab5))
* **models:** 合併重複的代理模型入口 ([32ff8c1](https://github.com/NickYCLin/lattice-term/commit/32ff8c152cb59ae80f4e799586c5990cdfa5b69b))
* **ui:** 說清楚 CLI 更新視窗的按鈕用途 ([8f31cf2](https://github.com/NickYCLin/lattice-term/commit/8f31cf236007a506cc49c1b52af02aff34825425))
* **ui:** 避免加開 CLI 的按鈕遮住模型欄位 ([f5827c8](https://github.com/NickYCLin/lattice-term/commit/f5827c8850bbf71512fc46e736ca996d2ea586c9))
* **workspace:** 保留已退出但尚未關閉的工作階段 ([310a39b](https://github.com/NickYCLin/lattice-term/commit/310a39bb1d3e05e4ffe0c8f19d86f0a9c22386b5))
* **workspace:** 保留重開機後的背景專案紀錄 ([263d1b1](https://github.com/NickYCLin/lattice-term/commit/263d1b1486b0253693e2a8c6bd09fc62005de0d8))

## [2026.9.23](https://github.com/NickYCLin/lattice-term/compare/v2026.9.22...v2026.9.23) (2026-09-22)


### 🛠️ 問題修正

* **mcp:** 開好的 SSH 工作階段推送授權給背景服務 ([dfc0f80](https://github.com/NickYCLin/lattice-term/commit/dfc0f80744c646552efc8b25d1bfd0575f3b6fca))
* **發版:** 自動重跑失敗的桌面打包工作 ([cb3f258](https://github.com/NickYCLin/lattice-term/commit/cb3f2581fb04247a2ec523b44a19a0ab3fc90bf6))

## [2026.9.22](https://github.com/NickYCLin/lattice-term/compare/v2026.9.21...v2026.9.22) (2026-09-21)


### 🚀 新增功能

* **agent:** Codex 自我更新後自動接回工作階段 ([4c8c2e3](https://github.com/NickYCLin/lattice-term/commit/4c8c2e3a6f229f6b4d4febd2dd10e4d25170ae93))
* **mcp:** 讓外部 AI 讀得到連線簿 ([a534606](https://github.com/NickYCLin/lattice-term/commit/a5346060c139e4b7656dfa81a7e86cd44d2f14b6))


### 🛠️ 問題修正

* **mcp:** 移除測試模組重複的 glob 匯入 ([11ed84d](https://github.com/NickYCLin/lattice-term/commit/11ed84dec1a361914952ee23f5710c32a37191e8))
* **交接:** 修正帶入記憶失敗時的誤導說明 ([ed10f78](https://github.com/NickYCLin/lattice-term/commit/ed10f786e3fe66ec63f26a928423bd46a54e47a9))
* 修正移除帳號被拒與終端尺寸不同步 ([#255](https://github.com/NickYCLin/lattice-term/issues/255)) ([0dcc32b](https://github.com/NickYCLin/lattice-term/commit/0dcc32b4a8770bf686035cdd6b1add0a99f0198e))
* **背景服務:** 補上啟動入口與停止時的狀態 ([00e18f0](https://github.com/NickYCLin/lattice-term/commit/00e18f01be4d2b2e792de1f625d49d0a4cf7c7dc))

## [2026.9.21](https://github.com/NickYCLin/lattice-term/compare/v2026.9.20...v2026.9.21) (2026-09-21)


### ⚠ BREAKING CHANGES

* **remote:** 區網直連的配對碼在有效期間內可被多台控制端使用， 不再是一次性。需要單人獨占時請在碼過期前停止分享。

### 🚀 新增功能

* **chat:** MCP 表單支援從清單挑多個 ([04f3804](https://github.com/NickYCLin/lattice-term/commit/04f38045a59b32513cde688bb373c62647d63f89))
* **chat:** 子任務可以交給另一台機器做 ([26db16e](https://github.com/NickYCLin/lattice-term/commit/26db16e4b679a1617a8ef705302d63ab7c494f92))
* **daemon:** 背景服務起不來時說出實際原因 ([57913ca](https://github.com/NickYCLin/lattice-term/commit/57913cae046e129dd37c4b888cf2b0e6e6071572))
* **mcp:** 連上的連線自動開放給 MCP，不用逐條授權 ([e5fa22a](https://github.com/NickYCLin/lattice-term/commit/e5fa22ada954802dfafff78fb24b235eb6769ca7))
* **relay:** 人數滿了立刻回覆，不用等十二秒 ([ea3cfcd](https://github.com/NickYCLin/lattice-term/commit/ea3cfcd80e58fa600e0eccacd20167aa403aeae4))
* **remote:** 中繼同時連線人數提高到八人 ([a626230](https://github.com/NickYCLin/lattice-term/commit/a626230281cda6351a05217583714ff6c600b130))
* **remote:** 分享權限先選開放程度再談細項 ([a804807](https://github.com/NickYCLin/lattice-term/commit/a804807c8f191234d1d46bc102dfebe1e312756b))
* **remote:** 區網直連也能多人同時連 ([57a4a99](https://github.com/NickYCLin/lattice-term/commit/57a4a991c5f87ab338d3242768d3aa8755b5b4cc))
* **remote:** 多人同時操作時先動的人握住控制權 ([60ed972](https://github.com/NickYCLin/lattice-term/commit/60ed9724f37981e8c22c751f7921c00f7365e7e7))
* **remote:** 存過配對碼的主機直接連上去 ([6532cd4](https://github.com/NickYCLin/lattice-term/commit/6532cd4a2545f14bd8f71cd60f33489150ac7bab))
* **remote:** 新分享預設就是完全開放 ([16bb6e3](https://github.com/NickYCLin/lattice-term/commit/16bb6e347322710809daeb6dbcf3020e50873413))


### 🛠️ 問題修正

* **mcp:** 游標閃爍不再擋掉遠端輸入 ([5c85b1e](https://github.com/NickYCLin/lattice-term/commit/5c85b1e46d2e7bd6ada2cd5a8f1b704edd72470d))
* **remote:** macOS 的點擊落在正確位置 ([db147ae](https://github.com/NickYCLin/lattice-term/commit/db147ae81eab223242288341277c5b205fd03bd2))
* **remote:** 不能操控時分享端自己也顯示唯讀 ([890b1f2](https://github.com/NickYCLin/lattice-term/commit/890b1f21ab093c9ac3f070b78f42fe212b696040))
* **remote:** 中繼與底層連線也會放掉消失的對方 ([da0ae9e](https://github.com/NickYCLin/lattice-term/commit/da0ae9e34f7c5cb4b07ebb00c1b1a4c176d5a9aa))
* **remote:** 修掉程式碼審查找到的七個問題 ([f2087c6](https://github.com/NickYCLin/lattice-term/commit/f2087c620c0f3d76260d15e47002dbad1b59eab4))
* **remote:** 區網多人改成明確開啟，CLI 預設不變 ([336c80b](https://github.com/NickYCLin/lattice-term/commit/336c80bfdc7b6230e8133fe1b550d81b653c7146))
* **remote:** 對方消失時工作階段會自己結束 ([19ba4f8](https://github.com/NickYCLin/lattice-term/commit/19ba4f8c5dc0baf4184801123c7688eba838f75f))
* **remote:** 非 Windows 的自動待命不再被指令權限擋下 ([c0862f4](https://github.com/NickYCLin/lattice-term/commit/c0862f452bf59f6d62c39d6ba82b0f8fad5b9fda))
* **發布:** 上傳中斷後重跑不再撞到同名資產 ([a5fc9bf](https://github.com/NickYCLin/lattice-term/commit/a5fc9bfc01e9e56bc239bbd21746cb18ffe31941))
* **發布:** 等 PR 指向正規化後的 commit 再挑候選 ([a98d794](https://github.com/NickYCLin/lattice-term/commit/a98d79499a15643de95ff6644bed9c8918a4654f))


### 🎨 介面與視覺調整

* **agents:** 工作階段的選項排成一行 ([2aedc6c](https://github.com/NickYCLin/lattice-term/commit/2aedc6cebff21a41fd0f70855e8ebd3f7d34337f))
* **mcp:** 開放程度的兩個選項各佔一行 ([696971b](https://github.com/NickYCLin/lattice-term/commit/696971b487d8ae804e30fb34129080841c6c2890))

## [2026.9.20](https://github.com/NickYCLin/lattice-term/compare/v2026.9.19...v2026.9.20) (2026-09-19)


### 🚀 新增功能

* **agents:** 「留在背景」會記住上次的選擇 ([de2c5f2](https://github.com/NickYCLin/lattice-term/commit/de2c5f2cc9d5c7ce19d4112c348784f8833ab34f))
* **agents:** Aider 工作階段用官方通知指令回報狀態 ([0710cbc](https://github.com/NickYCLin/lattice-term/commit/0710cbce2c1301aa95a2bd819a0a85ab635f280c))
* **agents:** Claude 與 Codex 工作階段顯示累計 token ([4350180](https://github.com/NickYCLin/lattice-term/commit/4350180148ee841e3819325abe6e155952b2a98b))
* **agents:** Fleet 佇列可以等別的工作階段做完 ([e107da2](https://github.com/NickYCLin/lattice-term/commit/e107da23b98a18f8477ad556a500e59b6d1b6959))
* **agents:** Fleet 頁可以並排看遠端工作區的 Agent ([96391c2](https://github.com/NickYCLin/lattice-term/commit/96391c2c647ed30a0dc4db74acec259da1af4e79))
* **agents:** macOS 也能用沙箱啟動 CLI ([36f54de](https://github.com/NickYCLin/lattice-term/commit/36f54def9aded039b7ec42e7ef03f69361c4cdcb))
* **agents:** 執行中的 Agent 可以設等待對象與同時上限 ([82530e5](https://github.com/NickYCLin/lattice-term/commit/82530e5d31504b1ede397cdcea4aa6250b8a175f))
* **agents:** 背景服務可以在登入時自己啟動 ([d1fe9b3](https://github.com/NickYCLin/lattice-term/commit/d1fe9b33116e6342d165cdd0c3235a4f27787f8b))
* **backup:** 加密備份一併帶上排程對話 ([1b6b949](https://github.com/NickYCLin/lattice-term/commit/1b6b9490e6b44b45c7fd484e0042729460d69209))
* **chat:** Claude 對話也能開瀏覽器工具 ([d098170](https://github.com/NickYCLin/lattice-term/commit/d09817071ce15226a332e823d01ba0349aeaeec7))
* **chat:** diff 的每一行都可以留言給 AI ([7660299](https://github.com/NickYCLin/lattice-term/commit/76602995f443c318e5e14143800ff0396e95fefd))
* **chat:** macOS 與 Windows 點通知回來也會打開那個對話 ([88d03c6](https://github.com/NickYCLin/lattice-term/commit/88d03c698950dfe2c6bb7d4d4784b6d656dd45ef))
* **chat:** MCP 伺服器要求填資料或開網頁時可以直接回應 ([2bff315](https://github.com/NickYCLin/lattice-term/commit/2bff31558b9ffa823906bcc1f86dfd7d5cb9a041))
* **chat:** 側欄多了「專案」分頁，依資料夾找對話 ([9e9c407](https://github.com/NickYCLin/lattice-term/commit/9e9c407c5ed31d29fb8c462d095ebf32dfacde20))
* **chat:** 回覆完成時跳系統通知，點了回到那個對話 ([169d0ad](https://github.com/NickYCLin/lattice-term/commit/169d0ad702aa8e1837b2d65f518d1bd10f051d90))
* **chat:** 回覆提到的圖片直接在對話裡顯示縮圖 ([f4ef817](https://github.com/NickYCLin/lattice-term/commit/f4ef8171bd33bbb72f0a450d973d5efc7f8b4b42))
* **chat:** 在專案裡開新對話沿用這個專案的設定 ([4daf04d](https://github.com/NickYCLin/lattice-term/commit/4daf04d94f5b085a946b685b97428068d8e8bac0))
* **chat:** 在對話設定裡直接改使用者層的指示檔 ([012a00e](https://github.com/NickYCLin/lattice-term/commit/012a00e7eb5c260fd54d66a2f8889b69bd1fe9a5))
* **chat:** 在檔案管理員複製的檔案可以直接貼成附件 ([239b252](https://github.com/NickYCLin/lattice-term/commit/239b252da578d0803063505c49b8bb41d62d04c1))
* **chat:** 在輸入框直接挑 skill 附到訊息 ([8a007e6](https://github.com/NickYCLin/lattice-term/commit/8a007e6c39f1a61a59a39e41b53b40558221a941))
* **chat:** 子任務做完會在原對話留一張卡片 ([d218874](https://github.com/NickYCLin/lattice-term/commit/d218874866196127b7794d016799e10a5aefa805))
* **chat:** 對話可以從任一則訊息分支，也可以封存 ([05d7a31](https://github.com/NickYCLin/lattice-term/commit/05d7a31445b8e68bf43823311e93982aca131fbd))
* **chat:** 對話可以選推理深度 ([05e9f1f](https://github.com/NickYCLin/lattice-term/commit/05e9f1f889b17cea958d8524f88c5af2c12f4356))
* **chat:** 對話裡可以把子任務委派給其他助理 ([0b75dfd](https://github.com/NickYCLin/lattice-term/commit/0b75dfde07f368bb5217d103e7c55603d1396c60))
* **chat:** 對話裡可以看 diff、暫存和 commit ([377c137](https://github.com/NickYCLin/lattice-term/commit/377c137cd01cd623bb80eec42f88515eb13305d8))
* **chat:** 對話裡可以開終端機面板 ([98766ec](https://github.com/NickYCLin/lattice-term/commit/98766ec130acdce3a6d551df16bd1823df20655e))
* **chat:** 對話設定可以看到 AI 會載入的 MCP 伺服器 ([55fe4b9](https://github.com/NickYCLin/lattice-term/commit/55fe4b9b42c48fa16d18330fa6d4ea0b8236184d))
* **chat:** 對話設定裡可以看到 AI 會讀的指示檔 ([5d385a0](https://github.com/NickYCLin/lattice-term/commit/5d385a0a5e423fc25b0b085bf9852579f03ea3a1))
* **chat:** 工具卡片顯示結束碼、耗時與著色的 diff ([58a4890](https://github.com/NickYCLin/lattice-term/commit/58a4890e3bf4bd38d5f0b2562bd4d8c01dd9fe69))
* **chat:** 看得到 Claude 為這個專案記下的自動記憶 ([c68b84e](https://github.com/NickYCLin/lattice-term/commit/c68b84e9f5a74424d0a49adf2ced9b42494a546e))
* **chat:** 網頁搜尋的工具卡片列出來源連結 ([b1029a9](https://github.com/NickYCLin/lattice-term/commit/b1029a966fbce7a4a44155c71c4170f16841a547))
* **chat:** 說明 claude.ai 連接器不會列在 MCP 清單 ([2749f33](https://github.com/NickYCLin/lattice-term/commit/2749f33198251023629811d4c95f6e19ff97c219))
* **chat:** 讀檔與搜尋工具的卡片直接標出行數、結果數 ([d09c65f](https://github.com/NickYCLin/lattice-term/commit/d09c65fd53952aa42a8e22d4e506e1d875a2d4cc))
* **mcp:** AI 可提出臨時指令並逐筆核准 ([7e79d77](https://github.com/NickYCLin/lattice-term/commit/7e79d7703acb7c58b2d646ccdd391da8686ea372))
* **mcp:** 核准指令時可選一段時間內不再問 ([7f6b69f](https://github.com/NickYCLin/lattice-term/commit/7f6b69f5b28f34b009e9584203ef8b6ef3f62960))
* **mcp:** 權限改成只選「只能看」或「完全開放」 ([71c2e58](https://github.com/NickYCLin/lattice-term/commit/71c2e58527ada738710936310a2be917cacd1bde))
* **remote:** Fleet 工作區目錄留空就是整個家目錄 ([b337595](https://github.com/NickYCLin/lattice-term/commit/b3375956d3d843f5679a7277c17a326f579d05b3))


### 🛠️ 問題修正

* **agents:** Windows 上的 npm shim 改為直接啟動 node ([a36a3db](https://github.com/NickYCLin/lattice-term/commit/a36a3db2f5a5de84356acd138a9d4aeecfc24a89))
* **chat:** iOS 建置不再因為通知的視窗操作失敗 ([f4ca06c](https://github.com/NickYCLin/lattice-term/commit/f4ca06cb07564d604cf3fe4b7230aeb10bf659e8))
* **chat:** 變更面板擋下 Windows 上從磁碟根目錄開始的路徑 ([1236426](https://github.com/NickYCLin/lattice-term/commit/1236426c6af6ba256772fdf8e9c09dccfbe4193d))
* **remote:** 主機當掉留下的 cmd 暫存腳本會被清掉 ([0ee34e4](https://github.com/NickYCLin/lattice-term/commit/0ee34e4f1d4df5ea04dd6e7188a310c69313a528))
* **sidebar:** 側欄資料夾存檔壞掉時可以備份後重新儲存 ([19927d3](https://github.com/NickYCLin/lattice-term/commit/19927d3888412037fd388a46bf562ead06d22e85))


### 🎨 介面與視覺調整

* **rust:** 修掉 CI clippy 擋下的三處寫法 ([d830952](https://github.com/NickYCLin/lattice-term/commit/d83095210e0e33ba601308256474664dbeb2e9a5))

## [2026.9.19](https://github.com/NickYCLin/lattice-term/compare/v2026.9.18...v2026.9.19) (2026-09-18)


### 🚀 新增功能

* **agents:** Claude Code 工作階段自動接上 LatticeTerm MCP ([556f33f](https://github.com/NickYCLin/lattice-term/commit/556f33f7f4430c46050400b585badad415a6f081))
* **agents:** Copilot 工作階段也自動接上 MCP ([fae80d8](https://github.com/NickYCLin/lattice-term/commit/fae80d8c9cce79b799fb118421daa416eff2456c))
* **agents:** Gemini、Qwen、OpenCode 也自動接上 MCP ([bd278a7](https://github.com/NickYCLin/lattice-term/commit/bd278a7a5d1278e4e26a4d7449b963bad5af5944))
* **chat:** 對話側欄把工作階段與對話併成一棵樹 ([647f2c3](https://github.com/NickYCLin/lattice-term/commit/647f2c3d7e076839798e69c1180cd44005edd8e8))
* **cliproxy:** 代理模型選單依品牌分組並由強到弱排列 ([b57ade1](https://github.com/NickYCLin/lattice-term/commit/b57ade1445822ad1f8164b5e358b1f459ab663b2))
* **cliproxy:** 支援設定多組代理並各自保管金鑰 ([6c32122](https://github.com/NickYCLin/lattice-term/commit/6c321226b9786ec4e14eac33b612130fe12a4990))
* **cliproxy:** 讓終端機與對話直接沿用代理設定 ([64c61be](https://github.com/NickYCLin/lattice-term/commit/64c61bec7ff5aeb3ab4e1dca3de9da497aa13b54))


### 🛠️ 問題修正

* **agents:** 代理工作階段改用 CLIProxyAPI 命名 ([058af67](https://github.com/NickYCLin/lattice-term/commit/058af673b15a3c9a6d8416d6c5f0ae96fc062441))
* **cliproxy:** 將代理選項獨立分組並移到選單前方 ([4c07b4a](https://github.com/NickYCLin/lattice-term/commit/4c07b4ab7899a1a358bd7de2c066f3822336df5c))
* **sessions:** 加開 CLI 的啟動按鈕固定在彈窗底部 ([c211fbb](https://github.com/NickYCLin/lattice-term/commit/c211fbb2c85908074c61481d3deb0530d3c991a0))
* **settings:** 更新紀錄只列仍在發佈的日期版號 ([3890497](https://github.com/NickYCLin/lattice-term/commit/3890497c9cf975e4355dd71db03243b529ab941d))
* **settings:** 檢查更新改放面板標題列的主要按鈕 ([248eb2c](https://github.com/NickYCLin/lattice-term/commit/248eb2cf95f0e8a30a0154e5f79682c378aac54f))

## [2026.9.18](https://github.com/NickYCLin/lattice-term/compare/v2.4.0...v2026.9.18) (2026-09-18)


### ⚠ BREAKING CHANGES

* **發布:** 手動發版不再接受 force 參數， 同一天的正式版不可重複發布。

### 🚀 新增功能

* **chat:** 匯入並接續本機 Codex 與 Claude 對話 ([e33533f](https://github.com/NickYCLin/lattice-term/commit/e33533f0b2063140e77634fd6f6fc695c7e33790))
* **cliproxy:** 桌面端登記代理位址並列出它實際接受的模型 ([#248](https://github.com/NickYCLin/lattice-term/issues/248)) ([bce65bd](https://github.com/NickYCLin/lattice-term/commit/bce65bda833c344efca2cdaa6b8b189e846a1b4e))
* **發布:** 改用日期版號並每日檢查更新 ([#251](https://github.com/NickYCLin/lattice-term/issues/251)) ([4f4e5bf](https://github.com/NickYCLin/lattice-term/commit/4f4e5bf26d625778a35e65b530a7a416a3a69089))


### 🛠️ 問題修正

* **chat:** 修正對話匯入留下的 clippy 錯誤與測試污染 ([#247](https://github.com/NickYCLin/lattice-term/issues/247)) ([37d243a](https://github.com/NickYCLin/lattice-term/commit/37d243ad553b49ccdca11bda97a99a9e85dd7e3b))
* **ci:** iPad 截圖停擺不再吃掉 App 的啟動預算 ([#250](https://github.com/NickYCLin/lattice-term/issues/250)) ([c039953](https://github.com/NickYCLin/lattice-term/commit/c039953ce55e20b4280f5b6fb40317cf910ec850))
* **remote:** 分享中繼主機找不到時提示檢查位址 ([a5ab2d0](https://github.com/NickYCLin/lattice-term/commit/a5ab2d03565452ea26e324ada7e1b23efeb6ba88))

## [2.4.0](https://github.com/NickYCLin/lattice-term/compare/v2.3.0...v2.4.0) (2026-09-16)


### 🚀 新增功能

* **agent:** 支援加開 CLI 由 Google Antigravity 接手與對話匯出 ([2e30fcf](https://github.com/NickYCLin/lattice-term/commit/2e30fcf05d10b33de8b18ab41e79d37373173ad2))
* **chat:** 在對話側欄接回工作階段並提供刪除入口 ([89cb8eb](https://github.com/NickYCLin/lattice-term/commit/89cb8eba72adbf1167188f95120ecc7011f2f4cd))
* **chat:** 支援以 Google Antigravity 進行逐輪對話與模型探索 ([325294b](https://github.com/NickYCLin/lattice-term/commit/325294b9ddf30a80d5ce42933c66b8541bb9eae6))
* **desktop:** 擴充九語介面與檔案拖放並修正回歸問題 ([#232](https://github.com/NickYCLin/lattice-term/issues/232)) ([a03bb5d](https://github.com/NickYCLin/lattice-term/commit/a03bb5d772ccc49a944d123c6699f9606c2f6ca1))
* **fleet:** 加入 CLIProxyAPI 模型啟動選項 ([f79f89b](https://github.com/NickYCLin/lattice-term/commit/f79f89b94712074adc7a50a875d7cf79cf1ba770))
* **i18n:** 整合九語介面與語言選擇卡片 ([5c4584d](https://github.com/NickYCLin/lattice-term/commit/5c4584dd7ffdeb6335f3a1b7eb5898ef753d598a)), closes [#232](https://github.com/NickYCLin/lattice-term/issues/232)
* **mcp:** 讓已儲存連線可直接授權 ([92d35c4](https://github.com/NickYCLin/lattice-term/commit/92d35c4f1acc20dd95792f895c85482f1fd3a922))
* **remote:** 允許補充正在執行的 Codex 回合 ([6295be6](https://github.com/NickYCLin/lattice-term/commit/6295be64e413301b3935c87bca699466862e5716)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **remote:** 安全沿用無人值守密碼 ([#234](https://github.com/NickYCLin/lattice-term/issues/234)) ([06d1189](https://github.com/NickYCLin/lattice-term/commit/06d11896dbefe992045742f61fd7196a1db208f1))
* **remote:** 接入 Relay Fleet 工作區編排 ([7dc8be1](https://github.com/NickYCLin/lattice-term/commit/7dc8be1b9184b276f0db66b4d5f13902ca0bae05)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **remote:** 支援中繼多人連線與重複連線重用工作階段 ([fd2ddb4](https://github.com/NickYCLin/lattice-term/commit/fd2ddb4c5d05134fd817b687d699e69c0f9c3996))
* **sidebar:** 共用對話與工作階段的資料夾 ([5a6d364](https://github.com/NickYCLin/lattice-term/commit/5a6d364fe15605ecf15dcf377636983def738b2f))


### 🛠️ 問題修正

* **agent:** 修正 Codex 背景工作燈號誤判 ([bd9a08c](https://github.com/NickYCLin/lattice-term/commit/bd9a08c33e592d8a2838a57c5008421becd42860))
* **agent:** 讓 Codex 使用已授權的遠端連線 ([021a77b](https://github.com/NickYCLin/lattice-term/commit/021a77b0159af2f62e04bbbcdd81e8e165ce3961))
* **ci:** 補齊 Antigravity 與 CLIProxyAPI 之後過期的測試 ([#237](https://github.com/NickYCLin/lattice-term/issues/237)) ([9173eaf](https://github.com/NickYCLin/lattice-term/commit/9173eafb880a948de3c842f1ad10552deb035981))
* **remote:** 調整 Fleet 協定的測試模組順序 ([b5763da](https://github.com/NickYCLin/lattice-term/commit/b5763dace8316e3642f619ac9cb304c127dbba3a)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **sidebar:** 避免共用資料夾儲存失敗後遺失 ([0f3324b](https://github.com/NickYCLin/lattice-term/commit/0f3324bd259097a96dada533562d943b6b2701d3))
* **test:** 排除備存工作區的測試 ([cf95201](https://github.com/NickYCLin/lattice-term/commit/cf95201901255b07285ef0d0b3e12a9d4b5fe743))
* **workspace:** 避免匯出無法重新匯入的工作區 ([0410503](https://github.com/NickYCLin/lattice-term/commit/041050382ddc3f74c160a5ca03c266b8ac58d9e5))

## [2.3.0](https://github.com/NickYCLin/lattice-term/compare/v2.2.0...v2.3.0) (2026-09-13)


### 🚀 新增功能

* **remote:** 支援遠端既有 CLI 工作階段操作 ([5d5e8a5](https://github.com/NickYCLin/lattice-term/commit/5d5e8a5e0e55fad960c015b4b9640a31579ade1b))

## [2.2.0](https://github.com/NickYCLin/lattice-term/compare/v2.1.0...v2.2.0) (2026-09-13)


### 🚀 新增功能

* **mcp:** 依授權畫面送出遠端鍵鼠操作 ([#219](https://github.com/NickYCLin/lattice-term/issues/219)) ([f6dd64a](https://github.com/NickYCLin/lattice-term/commit/f6dd64a723c1c716fe5922ad8080e5b20affb7e1)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 把讀取終端輸出也記進操作紀錄 ([#212](https://github.com/NickYCLin/lattice-term/issues/212)) ([388407a](https://github.com/NickYCLin/lattice-term/commit/388407adf70c6d369e94011734874671edbe5336)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 提供已授權遠端畫面的單張擷取 ([#218](https://github.com/NickYCLin/lattice-term/issues/218)) ([b74c520](https://github.com/NickYCLin/lattice-term/commit/b74c520f8fb56bbd6349d7fafb298e8f9259431a)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 支援 Windows 遠端 Fleet 工作區 ([18bfe43](https://github.com/NickYCLin/lattice-term/commit/18bfe436dc6f602b86a5fb265e00b1f5bbc70666)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 支援中斷目前回合而不結束工作階段 ([#215](https://github.com/NickYCLin/lattice-term/issues/215)) ([9bf9a7e](https://github.com/NickYCLin/lattice-term/commit/9bf9a7e58936fc7fbd2d3386d2467b722bf81957)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 透過 SSH 編排核准工作區的 Agent ([#221](https://github.com/NickYCLin/lattice-term/issues/221)) ([c65a1cb](https://github.com/NickYCLin/lattice-term/commit/c65a1cbd1e12bbfc7a7ffa47935df8ad94f4887a)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 遠端授權可核准多段具名指令 ([#216](https://github.com/NickYCLin/lattice-term/issues/216)) ([cac8405](https://github.com/NickYCLin/lattice-term/commit/cac840575ab4c5e74f8973902946e0295bf650d2)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 限制 MCP 啟動數量並回傳錯誤代碼 ([#211](https://github.com/NickYCLin/lattice-term/issues/211)) ([5bef01e](https://github.com/NickYCLin/lattice-term/commit/5bef01eb6ffe9e53cf7123aacc539fc1dac0465c)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **remote:** 支援跨裝置對話與自動待命 ([#225](https://github.com/NickYCLin/lattice-term/issues/225)) ([2583581](https://github.com/NickYCLin/lattice-term/commit/258358199da41f16e65c0087fbd9cacec3106a91))
* **remote:** 新增 Windows 遠端命令面板 ([#223](https://github.com/NickYCLin/lattice-term/issues/223)) ([f949da7](https://github.com/NickYCLin/lattice-term/commit/f949da726fa580fca2258a8221f08232db0e8a99))
* **settings:** 重設音效並完善 Windows 遠端操作 ([#228](https://github.com/NickYCLin/lattice-term/issues/228)) ([183ee3e](https://github.com/NickYCLin/lattice-term/commit/183ee3e83b13c667bab58672e88d541f33dd049d))


### 🛠️ 問題修正

* **ios:** 更新 App Store 下載入口 ([#224](https://github.com/NickYCLin/lattice-term/issues/224)) ([f5e4614](https://github.com/NickYCLin/lattice-term/commit/f5e4614b1bd978941d2b40ef2367ddce96be098e))
* **mcp:** 使用者接手時立即同步撤權 ([#220](https://github.com/NickYCLin/lattice-term/issues/220)) ([1e6093e](https://github.com/NickYCLin/lattice-term/commit/1e6093e8f9018a578684f24e9d1eda94f2d0bd2b)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 非 Linux 主機的資源讀取回報為不支援 ([#214](https://github.com/NickYCLin/lattice-term/issues/214)) ([a104216](https://github.com/NickYCLin/lattice-term/commit/a104216874cf1e3067b90b03d2e156cc765ad5ff)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **remote:** 避免命令輸出混入進度 XML ([#226](https://github.com/NickYCLin/lattice-term/issues/226)) ([0ee633d](https://github.com/NickYCLin/lattice-term/commit/0ee633dd40d1a3f065aa38d910f43cdb2208d0ac))
* **remote:** 避免開啟權限設定時立即送出 ([#230](https://github.com/NickYCLin/lattice-term/issues/230)) ([64b61da](https://github.com/NickYCLin/lattice-term/commit/64b61da432a274747e775ed31881496bc9c7eb59))
* **sftp:** 避免檔案面板同時送出兩次目錄讀取 ([#206](https://github.com/NickYCLin/lattice-term/issues/206)) ([5c3042e](https://github.com/NickYCLin/lattice-term/commit/5c3042e757082533ebc0c27c7154ccdb2bbc6cc6))
* **更新:** 版本說明改成可讀的條列 ([#210](https://github.com/NickYCLin/lattice-term/issues/210)) ([54ff51e](https://github.com/NickYCLin/lattice-term/commit/54ff51ed7da6930af5b432cef08c20ea748d7395))
* **設定:** Android 安裝說明不再暗示已有安裝檔 ([#208](https://github.com/NickYCLin/lattice-term/issues/208)) ([dcaa14d](https://github.com/NickYCLin/lattice-term/commit/dcaa14dbf7c8ecb1fdba94c845afa34a645874fd))

## [2.1.0](https://github.com/NickYCLin/lattice-term/compare/v2.0.0...v2.1.0) (2026-09-11)


### 🚀 新增功能

* **files:** 支援遠端純文字線上編輯 ([#187](https://github.com/NickYCLin/lattice-term/issues/187)) ([4b7f7e8](https://github.com/NickYCLin/lattice-term/commit/4b7f7e829523bcc1b9bb53e6db158a8b368a18ce)), closes [#186](https://github.com/NickYCLin/lattice-term/issues/186)
* **MCP:** 加入唯讀 MCP Server，外部 AI 看得到分享的背景工作階段 ([#181](https://github.com/NickYCLin/lattice-term/issues/181)) ([d06f718](https://github.com/NickYCLin/lattice-term/commit/d06f718c1faea19d269509bb6a56276ffb6ec8ea)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 加入操作紀錄並修正升級連線 ([e241587](https://github.com/NickYCLin/lattice-term/commit/e241587d587fbc4ed101f595177e0b0397e7c9cf)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **MCP:** 外部 AI 可對授權的背景工作階段送指示、取消與啟動 ([#182](https://github.com/NickYCLin/lattice-term/issues/182)) ([46c39d1](https://github.com/NickYCLin/lattice-term/commit/46c39d10c2ef868e6e202ede3ff5af3c00677cf1)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 安全保存並還原操作紀錄 ([aeb58d3](https://github.com/NickYCLin/lattice-term/commit/aeb58d3c9b2fe058a7b58536bffa83790c42a4d1)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 補齊工作階段與遠端操作授權 ([#185](https://github.com/NickYCLin/lattice-term/issues/185)) ([14d263f](https://github.com/NickYCLin/lattice-term/commit/14d263fe05c73f40672702b893ea785bcd290ddf)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 開放明確授權的 SSH 與 SFTP 操作 ([00f07ca](https://github.com/NickYCLin/lattice-term/commit/00f07cabdcf617da20b243195fc85b650e41d1f3)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)


### 🛠️ 問題修正

* **agents:** 避免窄視窗的狀態蓋住權限選項 ([41ed0bf](https://github.com/NickYCLin/lattice-term/commit/41ed0bffc468dc463539c974112db4b8a26e8f84)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **agent:** 不把終端模式回報當成人工輸入 ([58c14fb](https://github.com/NickYCLin/lattice-term/commit/58c14fbca1f636483dd08df1f94cd571da2e73ec)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **agent:** 保留終端啟動時的程序環境 ([096a606](https://github.com/NickYCLin/lattice-term/commit/096a6067b3e9bd1b2a21f16bfcb257eb2fc24640)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **agent:** 續接 Codex 時沿用選定的專案目錄 ([0bbd8dd](https://github.com/NickYCLin/lattice-term/commit/0bbd8dd5f6bc841da18881e009377a66de304664))
* **agent:** 讓 Windows Codex 正確送出 MCP 指示 ([4be3aca](https://github.com/NickYCLin/lattice-term/commit/4be3aca508d03498945dabcc2fd41ab7fb8b6dd6)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **daemon:** 避免取消等待時切斷新管道連線 ([7d10c9d](https://github.com/NickYCLin/lattice-term/commit/7d10c9d1eef13fbeb2024782bbc8590b262e1d05)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **ios:** 改善手機終端機與主要頁面操作 ([b24dce1](https://github.com/NickYCLin/lattice-term/commit/b24dce1de2eeba864a358b919d4c218a649c8251))
* **mcp:** 修正 Windows 取消誤報並加入實機驗收 ([6d957a4](https://github.com/NickYCLin/lattice-term/commit/6d957a4ad950c7c4ac2868ada98427c6d18fb0ca)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 分開工作階段狀態與內容的授權 ([b89c44a](https://github.com/NickYCLin/lattice-term/commit/b89c44a6020ea9377de0629b0be43b02e6a5297f)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 核對 Codex 設定並修正積壓輸入 ([41f0cc8](https://github.com/NickYCLin/lattice-term/commit/41f0cc87ba6fabaf0f27678328b9911c044ded3d)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **MCP:** 補齊撤權與並行派送保護 ([#183](https://github.com/NickYCLin/lattice-term/issues/183)) ([d7dc826](https://github.com/NickYCLin/lattice-term/commit/d7dc8268bd39a8ba098ba9d56af895661332d2c7)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **mcp:** 限定 Windows Job 的提早釋放 ([2b0660e](https://github.com/NickYCLin/lattice-term/commit/2b0660ea59aedc4320891ac92531300c5e53c5ab)), closes [#180](https://github.com/NickYCLin/lattice-term/issues/180)
* **ui:** 避免側欄蓋住導覽提示 ([557ccae](https://github.com/NickYCLin/lattice-term/commit/557ccae026b73ccc58fd4338d7a4d20a4413476a))
* **連線:** 修正 SSH 金鑰路徑提示的反斜線被吃掉 ([7766ddf](https://github.com/NickYCLin/lattice-term/commit/7766ddf8596f71ed351f50123b467205bbadf1f9))
* **連線:** 支援選取 SSH 私鑰檔案 ([#199](https://github.com/NickYCLin/lattice-term/issues/199)) ([51029b5](https://github.com/NickYCLin/lattice-term/commit/51029b5a398e410ee9ef9481399174f89abb997e)), closes [#198](https://github.com/NickYCLin/lattice-term/issues/198)

## [2.0.0](https://github.com/NickYCLin/lattice-term/compare/v1.3.0...v2.0.0) (2026-09-07)


### ⚠ BREAKING CHANGES

* **remote:** 新分享端使用 v4 握手，連線端需支援 v4。 舊主機可由新版連線端明確選用相容模式，不自動降級。

### 🚀 新增功能

* **remote:** 支援自訂配對密碼與跨重啟防猜 ([afe722f](https://github.com/NickYCLin/lattice-term/commit/afe722fa8ae8c8564d6b8f76222b2ed0923a344b))

## [1.3.0](https://github.com/NickYCLin/lattice-term/compare/v1.2.0...v1.3.0) (2026-09-07)


### 🚀 新增功能

* **chat:** 加入可保存與暫停的訊息佇列 ([d2d0e45](https://github.com/NickYCLin/lattice-term/commit/d2d0e45d178b8a3d12173dd6949c88f6f015f87a))
* **chat:** 支援在 Codex 執行中立即補充指示 ([13ca2a0](https://github.com/NickYCLin/lattice-term/commit/13ca2a0f8aa4cca5dafb5af4eda6e148644ad0d0))
* **chat:** 支援貼上截圖並保存對話附件 ([405a092](https://github.com/NickYCLin/lattice-term/commit/405a092340d703629a9cfe28940a7b226bb17746))

## [1.2.0](https://github.com/NickYCLin/lattice-term/compare/v1.1.0...v1.2.0) (2026-09-07)


### 🚀 新增功能

* **appearance:** 重設主題並加入可預覽的完整動態 ([91283f5](https://github.com/NickYCLin/lattice-term/commit/91283f5c00fe2632a97b3abc09dacf269d7ccea8))
* **chat:** 補上一般對話、瀏覽器操作與完成提示 ([924e83c](https://github.com/NickYCLin/lattice-term/commit/924e83c39c93a34edf024b9804f75250a1440fd9))
* **remote:** 讓已信任舊主機沿用原本的遠端配對 ([14e0140](https://github.com/NickYCLin/lattice-term/commit/14e01405d9679a7c0810ec971da14fa047658695))


### 🛠️ 問題修正

* **sessions:** 固定側欄頂列並修正執行狀態 ([5f23c00](https://github.com/NickYCLin/lattice-term/commit/5f23c00a6899b88bc8559df84f15f866955de897))

## [1.1.0](https://github.com/NickYCLin/lattice-term/compare/v1.0.3...v1.1.0) (2026-09-07)


### 🚀 新增功能

* **模型:** 合併帳號選單並隱藏單帳號名稱 ([e89cc74](https://github.com/NickYCLin/lattice-term/commit/e89cc74317fdf6f9a9fcc052f8d6f0015abfcdc1))


### 🛠️ 問題修正

* **帳號:** 保留工作階段身分並隔離對話交接 ([0c070a0](https://github.com/NickYCLin/lattice-term/commit/0c070a0366f3cc03ac77b808a8cb11b0be81d279))
* **帳號:** 新增帳號自動開啟登入並移除資料夾選擇 ([e8f8abb](https://github.com/NickYCLin/lattice-term/commit/e8f8abb285290a35ee14d92ca491e47aa3e29c40))

## [1.0.3](https://github.com/NickYCLin/lattice-term/compare/v1.0.2...v1.0.3) (2026-09-06)


### 🛠️ 問題修正

* **分享:** 修正矮視窗無法操作底部按鈕 ([b57c13c](https://github.com/NickYCLin/lattice-term/commit/b57c13cff8109ac14b39b8fbc0090d15505eb457))

## [1.0.2](https://github.com/NickYCLin/lattice-term/compare/v1.0.1...v1.0.2) (2026-09-06)


### 🛠️ 問題修正

* **更新:** 補齊 Intel Mac 更新包與發布檢查 ([d8257e0](https://github.com/NickYCLin/lattice-term/commit/d8257e06f9bb3f3949d37a2578d1972a7a793323))

## [1.0.1](https://github.com/NickYCLin/lattice-term/compare/v1.0.0...v1.0.1) (2026-09-06)


### 🛠️ 問題修正

* **ci:** 修正審核主機工作語法 ([d9b6109](https://github.com/NickYCLin/lattice-term/commit/d9b6109177812d4ea66b3ffe9dbaa58c4572e8ff))
* **ios:** 保留模擬器產物並支援本機驗證 ([64c886a](https://github.com/NickYCLin/lattice-term/commit/64c886a7397881dfc2526045b942f64549925269))
* **對話:** 避免快速對話併入還原的舊分頁 ([ceff8da](https://github.com/NickYCLin/lattice-term/commit/ceff8da8c2bf28d4e44d0cdb06f1f4d0f1d7deb3))

## [1.0.0](https://github.com/NickYCLin/lattice-term/compare/v0.46.1...v1.0.0) (2026-09-05)


### ⚠ BREAKING CHANGES

* **remote:** 遠端分享與連線兩端須一起更新並重新產生配對碼。

### 🛠️ 問題修正

* **agent:** 補齊沙盒與本機程序的安全邊界 ([a121033](https://github.com/NickYCLin/lattice-term/commit/a121033c4fd6b32518d20243c9bbbbddfee2e838))
* **remote:** 改用高熵配對碼抵禦離線猜測 ([2804fe1](https://github.com/NickYCLin/lattice-term/commit/2804fe102cfebd2fc46e7ec2507ddcfb09b2fe49))
* **sftp:** 限制回應資源並保護傳輸檔案 ([69a5073](https://github.com/NickYCLin/lattice-term/commit/69a50739f1e0feb253eb16e7c0cebd26c809707c))

## [0.46.1](https://github.com/NickYCLin/lattice-term/compare/v0.46.0...v0.46.1) (2026-09-05)


### 🛠️ 問題修正

* **ios:** 修正 Release 模擬器函式庫連結 ([a75e649](https://github.com/NickYCLin/lattice-term/commit/a75e6499c9f66910ea68cd3408b25847e6cd60aa))
* **ios:** 在正式建置中指定已驗證的描述檔 ([3fb8751](https://github.com/NickYCLin/lattice-term/commit/3fb8751bc8fce2f02e2bdf444447a8a638c70849))
* **ios:** 補齊檔案匯出與下載的儲存位置 ([ad43719](https://github.com/NickYCLin/lattice-term/commit/ad43719149ffab418cff3f19cb41e1d65fcbfe6a))

## [0.46.0](https://github.com/NickYCLin/lattice-term/compare/v0.45.0...v0.46.0) (2026-09-05)


### 🚀 新增功能

* **ios:** 加入隱私說明與 Apple 更新指引 ([9498051](https://github.com/NickYCLin/lattice-term/commit/9498051fafd017add1a2f006397c9e87ab982478))
* **ios:** 補齊商店封裝與產物檢查 ([bfaef25](https://github.com/NickYCLin/lattice-term/commit/bfaef25075bdb8d2fdbb431e9e1b62227ef1b571))
* **對話:** 背景服務在 LatticeTerm 關著時執行排程任務，結果變成未讀對話 ([#168](https://github.com/NickYCLin/lattice-term/issues/168)) ([ee84545](https://github.com/NickYCLin/lattice-term/commit/ee845450e1bcb22973bde36a7a937b60012bcce3))


### 🛠️ 問題修正

* **ios:** 修正模擬器啟動與個人簽章 ([8fb28d8](https://github.com/NickYCLin/lattice-term/commit/8fb28d86a5a798e19969f84afac29a450bb6cd9f))

## [0.45.0](https://github.com/NickYCLin/lattice-term/compare/v0.44.0...v0.45.0) (2026-09-04)


### 🚀 新增功能

* **Agent Fleet:** 保存的啟動項目記住「留在背景」，還原時直接交給背景服務 ([#167](https://github.com/NickYCLin/lattice-term/issues/167)) ([f81999d](https://github.com/NickYCLin/lattice-term/commit/f81999d8f203f3acf40282a83fc47ed5743635a3))
* **Agent Fleet:** 跨程序背景服務，勾選「留在背景」的工作階段在關閉 LatticeTerm 後繼續執行 ([#166](https://github.com/NickYCLin/lattice-term/issues/166)) ([59d9b6a](https://github.com/NickYCLin/lattice-term/commit/59d9b6a1712c6e89a1e9746d451801229b4a1708))


### 🛠️ 問題修正

* **Agent Fleet:** 沙箱啟動前先建好 CLI 的狀態目錄，第一次登入才寫得進去 ([#160](https://github.com/NickYCLin/lattice-term/issues/160)) ([7535e04](https://github.com/NickYCLin/lattice-term/commit/7535e04104e822e161fb319d403c900a7f42b0ce))

## [0.44.0](https://github.com/NickYCLin/lattice-term/compare/v0.43.0...v0.44.0) (2026-09-04)


### 🚀 新增功能

* **Agent Fleet:** 多帳號改成看得懂的流程，顯示每個帳號的登入狀態 ([#156](https://github.com/NickYCLin/lattice-term/issues/156)) ([2738a33](https://github.com/NickYCLin/lattice-term/commit/2738a33ba76618304e3fdd8f9a6590e0ce872f77))


### 🛠️ 問題修正

* **憑證:** 查詢 keyring 狀態的指令改在背景執行緒跑，避免整個視窗卡住 ([#155](https://github.com/NickYCLin/lattice-term/issues/155)) ([80d3e1d](https://github.com/NickYCLin/lattice-term/commit/80d3e1dd4e94efe1207b6551881861dd8ba1c3b7))
* **檔案:** SFTP 與遠端檔案的刪除、覆寫、命名改用應用程式內對話框 ([#159](https://github.com/NickYCLin/lattice-term/issues/159)) ([13c261c](https://github.com/NickYCLin/lattice-term/commit/13c261c5eec93e47dfe8a31dff9345c8812d9c3a))

## [0.43.0](https://github.com/NickYCLin/lattice-term/compare/v0.42.0...v0.43.0) (2026-09-04)


### 🚀 新增功能

* **Agent Fleet:** 加開 CLI 的交接改寫成檔案，只貼一行指標 ([#151](https://github.com/NickYCLin/lattice-term/issues/151)) ([8766491](https://github.com/NickYCLin/lattice-term/commit/87664913f8cec29fc1633f6d5acd788b2313ec5a))
* **對話:** Codex 改為每個對話一個常駐 app-server ([#153](https://github.com/NickYCLin/lattice-term/issues/153)) ([a28251d](https://github.com/NickYCLin/lattice-term/commit/a28251dc19978a1f970947897b09d0655a7bd554))


### 🛠️ 問題修正

* **對話:** 修正審查發現的問題——排程從未送出訊息、停止殺不掉子程序等 ([#150](https://github.com/NickYCLin/lattice-term/issues/150)) ([226fba2](https://github.com/NickYCLin/lattice-term/commit/226fba2952ecf665d89efd289852444bf9fc4a15))

## [0.42.0](https://github.com/NickYCLin/lattice-term/compare/v0.41.0...v0.42.0) (2026-09-04)


### 🚀 新增功能

* **Agent Fleet:** Linux 可用 bubblewrap 沙箱啟動 CLI，只允許改工作目錄 ([#144](https://github.com/NickYCLin/lattice-term/issues/144)) ([ba90e05](https://github.com/NickYCLin/lattice-term/commit/ba90e055457623d55f803a6269b33a4c25adc9c6))
* **對話:** Codex 也支援逐項核准，走 app-server 的 JSON-RPC ([#146](https://github.com/NickYCLin/lattice-term/issues/146)) ([2dee4bf](https://github.com/NickYCLin/lattice-term/commit/2dee4bf725021454a079fbbc7b3123523572a3e9))


### 🛠️ 問題修正

* **對話:** 實機測試發現的版面與文案問題 ([#149](https://github.com/NickYCLin/lattice-term/issues/149)) ([0458e12](https://github.com/NickYCLin/lattice-term/commit/0458e12215c24911beec606bbc93ab728a9cd9cb))

## [0.41.0](https://github.com/NickYCLin/lattice-term/compare/v0.40.0...v0.41.0) (2026-09-04)


### 🚀 新增功能

* **對話:** 排程可接在其他排程之後執行，並限制同時執行數 ([#141](https://github.com/NickYCLin/lattice-term/issues/141)) ([400f110](https://github.com/NickYCLin/lattice-term/commit/400f11069799e4c6c20445e6a402c18cedc2478c))


### 🛠️ 問題修正

* **對話:** 統一設定列高度與登入提示；Fleet 帳號目錄自動建立、燈號安靜判定 ([#142](https://github.com/NickYCLin/lattice-term/issues/142)) ([f180e94](https://github.com/NickYCLin/lattice-term/commit/f180e946df7b9f3db1b914294218f770c809db62))
* **發行:** 累積夠就發版，不再等每天排程 ([#145](https://github.com/NickYCLin/lattice-term/issues/145)) ([633551f](https://github.com/NickYCLin/lattice-term/commit/633551fd3a6059740426f6f2211c7e989eaf2beb))

## [0.40.0](https://github.com/NickYCLin/lattice-term/compare/v0.39.0...v0.40.0) (2026-09-03)


### 🚀 新增功能

* **Agent Fleet:** 支援帳號設定檔啟動 ([#138](https://github.com/NickYCLin/lattice-term/issues/138)) ([185b241](https://github.com/NickYCLin/lattice-term/commit/185b2417eefa8102e8a9b3827700fd00981774d9))
* **Agent Fleet:** 自動保存並集中管理帳號與 Skills ([#140](https://github.com/NickYCLin/lattice-term/issues/140)) ([422b1ab](https://github.com/NickYCLin/lattice-term/commit/422b1abe34cd0175b51365c43497a5472e6684fd))

## [0.39.0](https://github.com/NickYCLin/lattice-term/compare/v0.38.0...v0.39.0) (2026-09-03)


### 🚀 新增功能

* **對話:** 支援帳號設定檔與 Skills ([#137](https://github.com/NickYCLin/lattice-term/issues/137)) ([1dbc36a](https://github.com/NickYCLin/lattice-term/commit/1dbc36ae065e0791e0183fb1c8da23eb5d8ee950))
* **對話:** 支援跨模型轉交與附件 ([#135](https://github.com/NickYCLin/lattice-term/issues/135)) ([81d1d5d](https://github.com/NickYCLin/lattice-term/commit/81d1d5d42c95773d51c7f2cc0de50e2ce476b814))

## [0.38.0](https://github.com/NickYCLin/lattice-term/compare/v0.37.2...v0.38.0) (2026-09-03)


### 🚀 新增功能

* **chat:** 整合 Gemini 與單一模型選單 ([c2b948a](https://github.com/NickYCLin/lattice-term/commit/c2b948a33630a9d372021399be065c2f11777a4b))


### 🛠️ 問題修正

* **chat:** 避免 Claude 認證更新互相衝突 ([54523c7](https://github.com/NickYCLin/lattice-term/commit/54523c73de88fdb4955bac5c69c67238003701b9))


### ⚡ 效能與體驗優化

* **前端:** 拆分穩定執行期分包 ([#134](https://github.com/NickYCLin/lattice-term/issues/134)) ([3542eb4](https://github.com/NickYCLin/lattice-term/commit/3542eb4b727ef84fafd883587597f479bde7e550))

## [0.37.2](https://github.com/NickYCLin/lattice-term/compare/v0.37.1...v0.37.2) (2026-09-03)


### 🛠️ 問題修正

* **session:** 恢復桌面工作階段資料位置 ([dfb12fd](https://github.com/NickYCLin/lattice-term/commit/dfb12fd9aa91acc27279a1466935d5ef6f24725d))

## [0.37.1](https://github.com/NickYCLin/lattice-term/compare/v0.37.0...v0.37.1) (2026-09-03)


### 🛠️ 問題修正

* **session:** 啟動失敗時仍保留工作目錄 ([e88fd2f](https://github.com/NickYCLin/lattice-term/commit/e88fd2fb7e6fcd25b5ee704263494ba96144aced))

## [0.37.0](https://github.com/NickYCLin/lattice-term/compare/v0.36.0...v0.37.0) (2026-09-03)


### 🚀 新增功能

* **agent:** 對話介面改版，文案不再提到 CLI ([#122](https://github.com/NickYCLin/lattice-term/issues/122)) ([91cf795](https://github.com/NickYCLin/lattice-term/commit/91cf795bc8a9ce88be4365f628da656bf39844f3))
* **agent:** 對話模式可從清單選模型；Windows 不再彈出主控台視窗 ([#121](https://github.com/NickYCLin/lattice-term/issues/121)) ([0d5c36d](https://github.com/NickYCLin/lattice-term/commit/0d5c36d23aadaac62c235cd35eedc30bbee0e362))
* **agent:** 對話模式支援逐項核准工具呼叫 ([#119](https://github.com/NickYCLin/lattice-term/issues/119)) ([782f4ef](https://github.com/NickYCLin/lattice-term/commit/782f4ef2af0b6ef0aa61b973eb2dd894f9a59abb))
* **agent:** 對話模式的排程任務 ([#120](https://github.com/NickYCLin/lattice-term/issues/120)) ([97aa36e](https://github.com/NickYCLin/lattice-term/commit/97aa36ea6ce31e822288483de6bcb0c3a18c2caa))
* **agent:** 對話清單支援自訂資料夾階層 ([#123](https://github.com/NickYCLin/lattice-term/issues/123)) ([4ed05cf](https://github.com/NickYCLin/lattice-term/commit/4ed05cf1afe4fca82bcee745cce55efa58d97884))
* **行動版:** 初始化 iOS Simulator 建置 ([13d9996](https://github.com/NickYCLin/lattice-term/commit/13d99964462706ab9aa9da3fe4a6d7914fc86145))


### 🛠️ 問題修正

* **發行:** 累積門檻只在每天排程與手動觸發時套用 ([#117](https://github.com/NickYCLin/lattice-term/issues/117)) ([1a5a1fc](https://github.com/NickYCLin/lattice-term/commit/1a5a1fc3bd89856e2b79ca9e9b15e560aab237e6))
* **行動版:** 套用 LatticeTerm In-House 簽署 ([f6a6c46](https://github.com/NickYCLin/lattice-term/commit/f6a6c463c32a2050cdaf43e557ca6f7862c28e23))
* **行動版:** 消除 iOS RDP 編譯警告 ([685306c](https://github.com/NickYCLin/lattice-term/commit/685306c96e222a13250f111b5abb91a3690280b6))

## [0.36.0](https://github.com/NickYCLin/lattice-term/compare/v0.35.0...v0.36.0) (2026-09-03)


### 🚀 新增功能

* **agent:** 每個工作階段的提示佇列 ([#112](https://github.com/NickYCLin/lattice-term/issues/112)) ([1858092](https://github.com/NickYCLin/lattice-term/commit/1858092655419f4b8c84db01c383dc757ee21071))
* **agent:** 用對話框跟 Claude Code 與 Codex 溝通 ([#116](https://github.com/NickYCLin/lattice-term/issues/116)) ([f054bfc](https://github.com/NickYCLin/lattice-term/commit/f054bfc520b925854019285a2837e3b34759eb1a))


### 🛠️ 問題修正

* **agent:** 補上活動測試 fixture 的佇列欄位 ([#115](https://github.com/NickYCLin/lattice-term/issues/115)) ([a0a3950](https://github.com/NickYCLin/lattice-term/commit/a0a395039904874ecb03dabf46ea99081999899e))

## [0.35.0](https://github.com/NickYCLin/lattice-term/compare/v0.34.0...v0.35.0) (2026-09-03)


### 🚀 新增功能

* **activity:** 加入 CLI 工作活動中心 ([ee8119e](https://github.com/NickYCLin/lattice-term/commit/ee8119e2cca850aa80b6b16e5b97c11e929c79f1))
* **remote:** 加入安全檔案部署 CLI ([0bd55ec](https://github.com/NickYCLin/lattice-term/commit/0bd55ec8aed1055714f8d6dbec35c0d582173b49))
* **remote:** 安全記住 Agent 配對碼 ([2e547e7](https://github.com/NickYCLin/lattice-term/commit/2e547e7987357cad7691f8eee75acca27e4fe863))

## [0.34.0](https://github.com/NickYCLin/lattice-term/compare/v0.33.0...v0.34.0) (2026-09-02)


### 🚀 新增功能

* **remote:** 讓不同版本之間仍能以 ID 連線 ([#110](https://github.com/NickYCLin/lattice-term/issues/110)) ([1172507](https://github.com/NickYCLin/lattice-term/commit/1172507991c5276efbf1bacfd55904a4cdf573e4))
* **發行:** 依累積政策自動合併 Release PR ([#111](https://github.com/NickYCLin/lattice-term/issues/111)) ([7cdaea9](https://github.com/NickYCLin/lattice-term/commit/7cdaea91aac7d9bd39c2ce235663b6ec9e6a57f5))


### 🛠️ 問題修正

* **relay:** 中繼限速涵蓋公網流量；記住並修復以 ID 連線的裝置 ([#107](https://github.com/NickYCLin/lattice-term/issues/107)) ([3369b9d](https://github.com/NickYCLin/lattice-term/commit/3369b9d7d3298d96b2c6d85dac722daba47baacf))
* **remote:** 只在選擇中繼模式時建立裝置身分 ([#108](https://github.com/NickYCLin/lattice-term/issues/108)) ([f4b51a4](https://github.com/NickYCLin/lattice-term/commit/f4b51a412066a7db50406d3030477fa3be67f5cf))

## [0.33.0](https://github.com/NickYCLin/lattice-term/compare/v0.32.0...v0.33.0) (2026-09-02)


### 🚀 新增功能

* **remote:** 顯示這台裝置的固定 ID ([a286c63](https://github.com/NickYCLin/lattice-term/commit/a286c639fb057dd73d52fec8b26ce7dd3ddcb1a2))


### 🛠️ 問題修正

* **agent:** Hook 啟動失敗時以安全模式重啟 Claude ([f735e9a](https://github.com/NickYCLin/lattice-term/commit/f735e9a5e22a3ce6e3ff941695ba23ce65b4217d))
* **agent:** 修正首次信任與執行狀態判斷 ([61d8028](https://github.com/NickYCLin/lattice-term/commit/61d80286a1974e2d1cbf3009f227d1ff7db7103f))
* **agent:** 排除 Windows AutoRun 啟動干擾 ([dbcd035](https://github.com/NickYCLin/lattice-term/commit/dbcd0358329d6895372a0dff7fa24be609bbdcf7))
* **agent:** 補齊 npm CLI 的 Node 路徑 ([c840e90](https://github.com/NickYCLin/lattice-term/commit/c840e9052a6c2ae8cefb9b56804194ebc3fa02bf))
* **agent:** 限制 Windows CLI 的 PATH 長度 ([b3193e3](https://github.com/NickYCLin/lattice-term/commit/b3193e32a1f70fede54f7ef04701853fd03b9401))
* **agent:** 隔離 Herdr 工作階段標記 ([630d303](https://github.com/NickYCLin/lattice-term/commit/630d303c131ab28708f9ad66c610251b2e8cc9bd))
* **remote:** 清除 Windows 檔案權限編譯警告 ([9e99201](https://github.com/NickYCLin/lattice-term/commit/9e992013480241584f9313c6fa0c5707ff264f15))
* **session:** 保留啟動失敗的工作階段 ([33e2acc](https://github.com/NickYCLin/lattice-term/commit/33e2acc69492b74cd1c6d00beb1e45a15bbeb8e9))
* **session:** 續接失敗時開啟可用 CLI ([06adb7a](https://github.com/NickYCLin/lattice-term/commit/06adb7a90596e54f5a40ab5fdcb3963917e3ad79))
* **session:** 重啟後保留工作階段與側欄配置 ([78ff181](https://github.com/NickYCLin/lattice-term/commit/78ff181b41d063564c358f0c0300afaf69f9ed7a))
* **session:** 重啟後續接 Claude 對話 ([cebf933](https://github.com/NickYCLin/lattice-term/commit/cebf9337ab83657d37d9a1f642b9a61ba2429034))
* **terminal:** 避免右鍵重送剪貼簿內容 ([b8e171b](https://github.com/NickYCLin/lattice-term/commit/b8e171b80b797e4808c4126c26a1351034c0417b))

## [0.32.0](https://github.com/NickYCLin/lattice-term/compare/v0.31.0...v0.32.0) (2026-09-01)


### 🚀 新增功能

* **Agent Fleet:** 統一三套 CLI 的專案規則 ([44ff85d](https://github.com/NickYCLin/lattice-term/commit/44ff85d5c0375706edc6d603fd53beff7327da94))
* **Agent Fleet:** 統一三套 CLI 的專案規則 ([#104](https://github.com/NickYCLin/lattice-term/issues/104)) ([641fd4f](https://github.com/NickYCLin/lattice-term/commit/641fd4f52fb76ffba3c80d5ce8beece939c2015f))


### 🛠️ 問題修正

* **Agent Fleet:** 通過共用規則的 Rust lint ([29f23ca](https://github.com/NickYCLin/lattice-term/commit/29f23cab39d573b199e5095582b20fe382524e2f))
* **工作階段:** 保留已結束的 CLI 畫面 ([3f6ddca](https://github.com/NickYCLin/lattice-term/commit/3f6ddcaac67af6e8575f70d2241896d465b744ff))

## [0.31.0](https://github.com/NickYCLin/lattice-term/compare/v0.30.1...v0.31.0) (2026-09-01)


### 🚀 新增功能

* **工作階段:** 支援新 CLI 記憶交接 ([#102](https://github.com/NickYCLin/lattice-term/issues/102)) ([d1c0837](https://github.com/NickYCLin/lattice-term/commit/d1c08370fdfb286e7520ac777cbbce0a0e2af7ea))

## [0.30.1](https://github.com/NickYCLin/lattice-term/compare/v0.30.0...v0.30.1) (2026-09-01)


### 🛠️ 問題修正

* 修正工作階段狀態誤判與側邊欄隱藏 ([02b0943](https://github.com/NickYCLin/lattice-term/commit/02b09432f280af8c1a26cf64b27cc6dd307ab91f))


### 🎨 介面與視覺調整

* **agent:** 套用 Rust 格式 ([212f4b1](https://github.com/NickYCLin/lattice-term/commit/212f4b1619760c98d961c343568595438708e0e6))

## [0.30.0](https://github.com/NickYCLin/lattice-term/compare/v0.29.2...v0.30.0) (2026-09-01)


### 🚀 新增功能

* **workspace:** 支援收合專案工作階段 ([2cde682](https://github.com/NickYCLin/lattice-term/commit/2cde6829394dbbe6acaeb63b87b4d168c8281d42))


### 🛠️ 問題修正

* **terminal:** 修正右鍵貼上與路徑顯示 ([23c29ff](https://github.com/NickYCLin/lattice-term/commit/23c29ff5ddcd15733a3837cf07d961fb503f4429))

## [0.29.2](https://github.com/NickYCLin/lattice-term/compare/v0.29.1...v0.29.2) (2026-08-31)


### 🛠️ 問題修正

* **agents:** 移除 CLI 卡片警告徽章 ([9f33b0b](https://github.com/NickYCLin/lattice-term/commit/9f33b0bd6d8c09a05dd37fc4c857d0cebce165b7))
* **agent:** 修正工作中誤顯示待確認 ([7c9505a](https://github.com/NickYCLin/lattice-term/commit/7c9505ad3f24aaeda5e73f1fb08d924b2f3ae13a))

## [0.29.1](https://github.com/NickYCLin/lattice-term/compare/v0.29.0...v0.29.1) (2026-08-31)


### 🛠️ 問題修正

* **agent:** 修正 CLI 偵測與初始狀態 ([e1a54ef](https://github.com/NickYCLin/lattice-term/commit/e1a54efc745b74600d010ce8b03f9a3f941fcc94))
* **notifications:** 依序播放完成提示音 ([1bfdb72](https://github.com/NickYCLin/lattice-term/commit/1bfdb7212101ba4f28a7e3c6dae6215e05e756b3))
* **workspace:** 保留還原失敗的工作階段 ([5ecd397](https://github.com/NickYCLin/lattice-term/commit/5ecd397a4b60de23e68f542cb09931fa7c701553))
* **workspace:** 修正多 CLI 工作階段名稱顯示 ([749c295](https://github.com/NickYCLin/lattice-term/commit/749c295f75295e80c1bd9db85dce05b0024bea15))
* **workspace:** 在側邊欄展開多個 CLI ([180f1bc](https://github.com/NickYCLin/lattice-term/commit/180f1bcaec85d41b0bfb919e8df7a2f143bbc43b))
* **workspace:** 改善狀態提示與匯出位置 ([d0d332d](https://github.com/NickYCLin/lattice-term/commit/d0d332d1cc5100b3fcd5d73cec5cb87570a43ed6))

## [0.29.0](https://github.com/NickYCLin/lattice-term/compare/v0.28.0...v0.29.0) (2026-08-30)


### 🚀 新增功能

* **agents:** 以官方 hook 同步 Copilot 狀態 ([e4fad9b](https://github.com/NickYCLin/lattice-term/commit/e4fad9badb29b10b6b8bfae96d77134f30c6c066))
* **agents:** 以官方 hook 同步 Gemini 狀態 ([048fa43](https://github.com/NickYCLin/lattice-term/commit/048fa437ab476ed616c3714d4ffeae1d60d28ff3))
* **agents:** 以官方 hook 同步 Qwen 狀態 ([3005c39](https://github.com/NickYCLin/lattice-term/commit/3005c39b8c8100c9b65678b0d3e942e018520e43))
* **agents:** 以官方事件同步 OpenCode 狀態 ([6ab4931](https://github.com/NickYCLin/lattice-term/commit/6ab4931e0265f2dc887bb4e8690d19aaa5ef52d9))
* **agents:** 以官方生命週期同步 Hermes 狀態 ([2520999](https://github.com/NickYCLin/lattice-term/commit/2520999cb46000e04225aef7867f3757f488acd3))
* **agents:** 支援 Cursor 工作階段續接 ([34d7d1a](https://github.com/NickYCLin/lattice-term/commit/34d7d1ac08b6a4f34bf38596a15a65941bdf8de2))
* **agents:** 顯示 Hermes token 用量 ([defb732](https://github.com/NickYCLin/lattice-term/commit/defb7322363d39f4304ade8a47d8c855bbd9be24))


### 🛠️ 問題修正

* **a11y:** 保留手機側欄搜尋狀態 ([afb9005](https://github.com/NickYCLin/lattice-term/commit/afb9005a69284c12303c1993e30afcac3a62fb36))
* **a11y:** 修正彈出控制鍵盤行為 ([7887af2](https://github.com/NickYCLin/lattice-term/commit/7887af225eaa591b77554c0953ae1a54163208c2))
* **a11y:** 修正階層清單與命令面板語意 ([45c8405](https://github.com/NickYCLin/lattice-term/commit/45c8405fff62448073963c4e812026ee22ba11dd))
* **a11y:** 支援分頁鍵盤導覽 ([0cc8da1](https://github.com/NickYCLin/lattice-term/commit/0cc8da1908b044019c8ca42141b865388c124e57))
* **a11y:** 統一選項群組鍵盤操作 ([3c39008](https://github.com/NickYCLin/lattice-term/commit/3c39008ef22a3f53548a8f16292579c7044d183f))
* **a11y:** 補齊剩餘視窗焦點管理 ([8b0bb0a](https://github.com/NickYCLin/lattice-term/commit/8b0bb0a46f79fcc4894496a3f8f062980d6451ee))
* **a11y:** 鎖定執行中的確認視窗 ([ce839b0](https://github.com/NickYCLin/lattice-term/commit/ce839b0ce89df1c837db1b402d9574f664213712))
* **a11y:** 鎖定手機工作階段側欄焦點 ([5199956](https://github.com/NickYCLin/lattice-term/commit/51999568f9ca9456c834d7b84fd912ed81e8889e))
* **a11y:** 鎖定核心對話框焦點 ([705caef](https://github.com/NickYCLin/lattice-term/commit/705caefe05b5804d11e1b016d10571f467e112ed))
* **agents:** 以官方 hook 同步 Claude 狀態 ([924e1dd](https://github.com/NickYCLin/lattice-term/commit/924e1dd2c5a68ee7fab59130beab5e5f152704bb))
* **agents:** 保留啟動期間的狀態事件 ([a610694](https://github.com/NickYCLin/lattice-term/commit/a6106948885cd35ccfc4eb4e6ab4cec992454327))
* **agents:** 對話匯出失敗時保留原工作階段 ([3923d56](https://github.com/NickYCLin/lattice-term/commit/3923d56300945124a9767fa26277d3b3b58818e4))
* **agents:** 清除貼上的暫存圖片 ([4ebd09e](https://github.com/NickYCLin/lattice-term/commit/4ebd09e434f1a1ec6353c5e38f473239a1817208))
* **agents:** 禁止 Gemini hook 再用完成猜測 ([8f37267](https://github.com/NickYCLin/lattice-term/commit/8f37267168d14a2fc1462d238c7fe159ee8c7299))
* **agents:** 避免跨封包提示誤標完成 ([b997ee9](https://github.com/NickYCLin/lattice-term/commit/b997ee9cfa38a4084b90a6fa458f822a071344dc))
* **agents:** 防止快速退出的工作階段復活 ([0a313c5](https://github.com/NickYCLin/lattice-term/commit/0a313c5b5420a687d92757434f3c2c203091dc17))
* **agents:** 隔離跨 CLI 對話交接 ([78a89bb](https://github.com/NickYCLin/lattice-term/commit/78a89bbaf09e6d90420dd6ccb7231bdab5821eeb))
* **ci:** 鎖定 Actions 並限縮發版權限 ([0cb483f](https://github.com/NickYCLin/lattice-term/commit/0cb483f8eee3d7bca1c534898031f6e01e042363))
* **clipboard:** 完整支援 Linux 終端複製貼上 ([0309dfb](https://github.com/NickYCLin/lattice-term/commit/0309dfbff4d50ac9f654e810e4cf04d989c0b311))
* **mobile:** 依執行環境限制連線能力 ([639f8b8](https://github.com/NickYCLin/lattice-term/commit/639f8b8890f29ceb0456e256fe470c10f1b67523))
* **mobile:** 修復遠端入口與窄螢幕介面 ([fa889eb](https://github.com/NickYCLin/lattice-term/commit/fa889eb3209fa2be7f64bb1fae9c05195b73a04f))
* **mobile:** 加入可操作的連線篩選抽屜 ([359e424](https://github.com/NickYCLin/lattice-term/commit/359e424ecffe6e174837fed13487e1f6dbc1e881))
* **mobile:** 支援遠端檔案與軟體鍵盤 ([b658a43](https://github.com/NickYCLin/lattice-term/commit/b658a4322cc75a68acae67ef3a0a9fed004e6296))
* **remote:** 保留終端初始輸出 ([01a9a43](https://github.com/NickYCLin/lattice-term/commit/01a9a43aa17081a1aedd415db68606c33b36b8bf))
* **remote:** 修復遠端畫布鍵鼠與觸控操作 ([18c1f01](https://github.com/NickYCLin/lattice-term/commit/18c1f0106b27574b100709ec6f4997750015b7ab))
* **remote:** 回收遠端終端子程序 ([99ec77f](https://github.com/NickYCLin/lattice-term/commit/99ec77f5a8025087c50c41c6c891e16252255721))
* **remote:** 支援 Linux 終端剪貼簿 ([de803e9](https://github.com/NickYCLin/lattice-term/commit/de803e98d7dd6a802c053c3c92f460a4f52f0612))
* **remote:** 防止配對失敗污染裝置釘選 ([a4981cf](https://github.com/NickYCLin/lattice-term/commit/a4981cf9b46c1569849f2371b0da91fe4f3eaff9))
* **remote:** 限制並保護遠端檔案工作 ([c7ddc59](https://github.com/NickYCLin/lattice-term/commit/c7ddc59cf510f138dcc85044e5304587382e6eff))
* **remote:** 限制並回收檢視端連線 ([9eb5a90](https://github.com/NickYCLin/lattice-term/commit/9eb5a908570e3d9c08428a8ab38279efea6c04e7))
* **remote:** 限制中繼連線與待配對資源 ([5cbde09](https://github.com/NickYCLin/lattice-term/commit/5cbde0947dbc1d2d2e98c007666f90361fcc41d5))
* **remote:** 限制遠端輸入與終端資源 ([2d27990](https://github.com/NickYCLin/lattice-term/commit/2d27990f7eed9f996360288ddfd28d8292673a3f))
* **security:** 修補 Linux glib 迭代器未定義行為 ([0850946](https://github.com/NickYCLin/lattice-term/commit/08509460320f57fa4fb032ddd7e6f10e488b75d6))
* **security:** 將 RDP 憑證核准移出前端 ([a596246](https://github.com/NickYCLin/lattice-term/commit/a596246eb7415b7edfa429353a935533f17ee8e8))
* **security:** 綁定憑證與實際連線端點 ([50e8551](https://github.com/NickYCLin/lattice-term/commit/50e8551f012f0b1e5301f5a2f6b13edd4d823037))
* **sessions:** 封住遠端工作階段生命週期競態 ([edc7b6b](https://github.com/NickYCLin/lattice-term/commit/edc7b6ba87b3a032969eadd340767674b83164f4))
* **sftp:** 防止並行下載覆寫或誤刪檔案 ([f58b001](https://github.com/NickYCLin/lattice-term/commit/f58b001962a89f3e7fc70d3b5b9bce36d19ebb9a))
* **tunnel:** 修復斷線後無法重新啟動 ([0066cf8](https://github.com/NickYCLin/lattice-term/commit/0066cf8122cf930e6c2ead26404418f04fa4e998))
* **tunnel:** 避免啟停競態與遠端埠殘留 ([31b12b7](https://github.com/NickYCLin/lattice-term/commit/31b12b732d1580378bacba0a789f17c92ee3b18f))
* **tunnel:** 限制資源並完整回收連線 ([aa9be9d](https://github.com/NickYCLin/lattice-term/commit/aa9be9d00dc1f1dd0b0b545d4dbe6c432316cbcd))
* **workspace:** 避免工作中誤標為完成 ([a8d0bb5](https://github.com/NickYCLin/lattice-term/commit/a8d0bb5b4c1fcd91ebd6369395a4469ab836f116))
* **終端機:** 修復 Linux 文字複製貼上 ([d7c9b96](https://github.com/NickYCLin/lattice-term/commit/d7c9b961cec40633a6fd347d095509f92c84872e))
* **連線:** 支援選項鍵盤導覽 ([167e8a7](https://github.com/NickYCLin/lattice-term/commit/167e8a742b1c5193588ce4311f5a40ff9f4f2701))
* **連線:** 鎖定忙碌中的連線視窗 ([fbaab2f](https://github.com/NickYCLin/lattice-term/commit/fbaab2f6c75e43db5c683f9a69c5c9ef69ff622c))

## [0.28.0](https://github.com/NickYCLin/lattice-term/compare/v0.27.0...v0.28.0) (2026-08-28)


### 🚀 新增功能

* **agents:** 支援透過 Remote 交付檔案 ([dfc06aa](https://github.com/NickYCLin/lattice-term/commit/dfc06aaf144ac820514df2c797e367856563c063))
* **agents:** 顯示 Remote 檔案傳送進度 ([ba37426](https://github.com/NickYCLin/lattice-term/commit/ba3742692586fecd38cb24ec0152ae96abddd972))
* **connections:** 改版新增連結流程 ([0dd7246](https://github.com/NickYCLin/lattice-term/commit/0dd72460837d484c3c96dd92d26d0c4416a91ceb))
* **workspace:** 加入搜尋與精簡狀態提示 ([87ad71b](https://github.com/NickYCLin/lattice-term/commit/87ad71b3e4e05397f41a0f5cd4637504cb72b2cb))
* **workspace:** 補齊工作階段整理、移轉與完成通知 ([08b35a2](https://github.com/NickYCLin/lattice-term/commit/08b35a2e68d5b5091a1e65c4702a4ae3afc446bd))


### 🛠️ 問題修正

* **agents:** 修正 Gemini 個人帳號啟動流程 ([648ee6e](https://github.com/NickYCLin/lattice-term/commit/648ee6e7690ad101a140ef00e78cd666b322d993))
* **notifications:** 避免漏掉 CLI 完成提示音 ([ffd5737](https://github.com/NickYCLin/lattice-term/commit/ffd5737a5b522b95d20cbca2da6c82b4e2a0d717))
* **sessions:** 支援從側欄移除工作階段 ([77d5b26](https://github.com/NickYCLin/lattice-term/commit/77d5b261699918889427b4122b5b0adc67e972e9))
* **terminal:** 支援 Linux CLI 貼上剪貼簿圖片 ([f118de2](https://github.com/NickYCLin/lattice-term/commit/f118de26be34af60c312329be312dba9f1ae7aa1))

## [0.27.0](https://github.com/NickYCLin/lattice-term/compare/v0.26.1...v0.27.0) (2026-08-27)


### 🚀 新增功能

* **remote:** 日常連線不再顯示中繼位址 ([0d0fd75](https://github.com/NickYCLin/lattice-term/commit/0d0fd75314e044d0a21b0f2a08648554b63a63e7))
* **remote:** 純文字主機支援終端分享模式 ([b9116bd](https://github.com/NickYCLin/lattice-term/commit/b9116bd4aaafc64dedcf8b430145fee8e68206ef))
* **terminal:** 終端支援右鍵複製與貼上 ([8e5b381](https://github.com/NickYCLin/lattice-term/commit/8e5b3817476059780269e26d7f17f886f17e6ced))
* **workspace:** 標題列同時顯示工作階段與目前 CLI ([8250492](https://github.com/NickYCLin/lattice-term/commit/825049225761d2ece7071598c6f9f094c525b13b))
* **workspace:** 顯示各 CLI 即時狀態並支援快速對話 ([cbabb7e](https://github.com/NickYCLin/lattice-term/commit/cbabb7e1b4f4ee29ce07513ce7baaff2c58b2735))


### 🛠️ 問題修正

* **agent:** 偵測到的執行檔路徑去除 \\?\ 前綴 ([bfef6a4](https://github.com/NickYCLin/lattice-term/commit/bfef6a42cfac2ab3f268d895fe708678f1bfde35))
* **agent:** 模型切換即時更新、工作目錄去除 \\?\ 前綴 ([687aa06](https://github.com/NickYCLin/lattice-term/commit/687aa06c1903d57d444f217a21859fae103134fd))
* **deploy:** 部署腳本處理改綁 localhost 的舊環境 ([2ab64fd](https://github.com/NickYCLin/lattice-term/commit/2ab64fd7d13114655433f3ab15704d7e09491005))
* **relay:** 握手前先限流並豁免 loopback ([22e5ba1](https://github.com/NickYCLin/lattice-term/commit/22e5ba1308a581a03533ba54f9da1ee2301500c2))
* **remote:** 保護裝置身分與固定配對碼 ([e2e5ccf](https://github.com/NickYCLin/lattice-term/commit/e2e5ccfd65dd8f2b6031bff68e88d3d8c576fbce))
* **workspace:** SSH 分頁自動顯示檔案側欄與主機資源 ([ecc6d3c](https://github.com/NickYCLin/lattice-term/commit/ecc6d3c07cddf1c1b135c638a5c011446f6aa9e7))
* **workspace:** 側欄拖曳改用指標事件 ([525fa1e](https://github.com/NickYCLin/lattice-term/commit/525fa1e8f9f9d32d936397f24a437de639c903de))


### 🧹 架構優化

* **remote:** 直連改回共用 SecureConnection::connect ([fd235c5](https://github.com/NickYCLin/lattice-term/commit/fd235c50b75d141629f3801f309ba67e2bff91e4))
* **workspace:** 移除專案列的加號按鈕 ([0525fad](https://github.com/NickYCLin/lattice-term/commit/0525fad68ed44c3151b09b427f4502411b5954d4))

## [0.26.1](https://github.com/NickYCLin/lattice-term/compare/v0.26.0...v0.26.1) (2026-08-27)


### 🛠️ 問題修正

* **remote:** 限制中繼登錄檔權限 ([#79](https://github.com/NickYCLin/lattice-term/issues/79)) ([61dd840](https://github.com/NickYCLin/lattice-term/commit/61dd840a62421c4fb74f356f3759f8b5b252d033))

## [0.26.0](https://github.com/NickYCLin/lattice-term/compare/v0.25.0...v0.26.0) (2026-08-27)


### 🚀 新增功能

* **remote:** 以裝置 ID 經自架中繼連線 ([7c12190](https://github.com/NickYCLin/lattice-term/commit/7c12190786291155201f82d02b092a13a79b2c8a))
* **remote:** 支援以 WSS 穿越 HTTPS 中繼入口 ([8157a4f](https://github.com/NickYCLin/lattice-term/commit/8157a4f5bd7cc183e7ef3772c5f941f954b96381))
* **remote:** 釘選裝置金鑰並限制中繼撥號頻率 ([403a5d8](https://github.com/NickYCLin/lattice-term/commit/403a5d898bf6ed6bdc3abff21b17610f09a6e611))


### 🛠️ 問題修正

* **remote:** 依 clippy 改用 is_multiple_of 檢查十六進位長度 ([d87484e](https://github.com/NickYCLin/lattice-term/commit/d87484e0ad2b12444ee80229a5013f4af014b0a5))
* **workspace:** 修正工作階段搬移與完成提示音 ([7593414](https://github.com/NickYCLin/lattice-term/commit/7593414473824f5c3cee1a2db1b0320305ec40d6))


### 🧹 架構優化

* **workspace:** 改以側欄為唯一的工作階段切換入口 ([e18a4b6](https://github.com/NickYCLin/lattice-term/commit/e18a4b6c8c1b89228aa97d1c372c3ff2bd74bdda))

## [0.25.0](https://github.com/NickYCLin/lattice-term/compare/v0.24.0...v0.25.0) (2026-08-27)


### 🚀 新增功能

* **workspace:** 加密還原 Agent 終端輸出 ([70372f0](https://github.com/NickYCLin/lattice-term/commit/70372f0da102f063c04b07b8cbf8c311904d4f19))


### 🛠️ 問題修正

* **workspace:** 修正工作階段整理與桌面互動 ([720f96d](https://github.com/NickYCLin/lattice-term/commit/720f96ddbf2011cb7e1af417246bc5ece7c025df))

## [0.24.0](https://github.com/NickYCLin/lattice-term/compare/v0.23.0...v0.24.0) (2026-08-26)


### 🚀 新增功能

* **workspace:** 完善工作階段整理與操作體驗 ([d42da3e](https://github.com/NickYCLin/lattice-term/commit/d42da3ef443dbd75ba3dfb2aee21a270bf8e0073))


### 🛠️ 問題修正

* **ci:** 在測試前建置桌面 sidecar ([ed88c41](https://github.com/NickYCLin/lattice-term/commit/ed88c415f1fe1ba5465338148b063fcbfc24249a))

## [0.23.0](https://github.com/NickYCLin/lattice-term/compare/v0.22.0...v0.23.0) (2026-08-26)


### 🚀 新增功能

* **agent:** 完善 CLI 安裝與模型偵測 ([36deedb](https://github.com/NickYCLin/lattice-term/commit/36deedb99c5063098ee0cc5966c363891b22f099))
* **workspace:** 支援選擇資料夾啟動 CLI ([9af2bb5](https://github.com/NickYCLin/lattice-term/commit/9af2bb55a189561b0e4a4963b70691672a304730))


### 🛠️ 問題修正

* **終端機:** 修正 Linux 注音重複輸入與字距 ([#73](https://github.com/NickYCLin/lattice-term/issues/73)) ([75691c2](https://github.com/NickYCLin/lattice-term/commit/75691c29c2438afee150a1cc79886b2d98817dc1))
* **終端機:** 避免輸入法組字重繪閃爍 ([fa44c14](https://github.com/NickYCLin/lattice-term/commit/fa44c14c4c37d39617caf0dec9f629b292046805))

## [0.22.0](https://github.com/NickYCLin/lattice-term/compare/v0.21.1...v0.22.0) (2026-08-26)


### 🚀 新增功能

* **workspace:** 還原並分組工作階段 ([fd57961](https://github.com/NickYCLin/lattice-term/commit/fd579610671dde6a5a161a8da3e818b36f7b03c9))

## [0.21.1](https://github.com/NickYCLin/lattice-term/compare/v0.21.0...v0.21.1) (2026-08-26)


### 🛠️ 問題修正

* **終端機:** 縮緊 Linux 字元欄距 ([b837bf9](https://github.com/NickYCLin/lattice-term/commit/b837bf995454bf216d1d377dd215dbc109a87564))

## [0.21.0](https://github.com/NickYCLin/lattice-term/compare/v0.20.0...v0.21.0) (2026-08-25)


### 🚀 新增功能

* **app:** 完善工作階段與桌面使用體驗 ([6afbcdd](https://github.com/NickYCLin/lattice-term/commit/6afbcdd7daff842ea58a7774cbdee3540cad6ae0))
* **遠端:** 支援主機檔案瀏覽與傳輸 ([#69](https://github.com/NickYCLin/lattice-term/issues/69)) ([87606ae](https://github.com/NickYCLin/lattice-term/commit/87606ae7ff29f3c06f8661c3bdc5b6504dce974f))


### 🛠️ 問題修正

* **終端機:** 修正 Linux 重複輸入與字距 ([8a41bf5](https://github.com/NickYCLin/lattice-term/commit/8a41bf58ce9e4f491d9c9f638a2950bef92c256b))

## [0.20.0](https://github.com/NickYCLin/lattice-term/compare/v0.19.0...v0.20.0) (2026-08-25)


### 🚀 新增功能

* **Agent Fleet:** 補上 CLI 安裝與模型資訊 ([0d7b72a](https://github.com/NickYCLin/lattice-term/commit/0d7b72aa55112264bb8a6f4aa2fdd25bf3094e55))
* **行動版:** 一個 QR 掃碼自動辨識手機下載，並建置發布 Android APK ([672db00](https://github.com/NickYCLin/lattice-term/commit/672db00f3c4e0203e712c9423fc46507878a1ddb))


### 🛠️ 問題修正

* **終端:** 修正底部遮擋與畫面閃跳 ([727a8ad](https://github.com/NickYCLin/lattice-term/commit/727a8adb7118be666c334402f29e6cc34c5cba82))


### 🎨 介面與視覺調整

* **Rust:** 補齊續接程式格式 ([d090e38](https://github.com/NickYCLin/lattice-term/commit/d090e38639b06cd3b677225f23ba050930f1d1cb))

## [0.19.0](https://github.com/NickYCLin/lattice-term/compare/v0.18.0...v0.19.0) (2026-08-25)


### 🚀 新增功能

* **Agent Fleet:** 加開 CLI 可帶入目前對話，讓新 CLI 接續脈絡 ([810d2a0](https://github.com/NickYCLin/lattice-term/commit/810d2a03ba68847ad6b0c4df3990b7622a5cb756))

## [0.18.0](https://github.com/NickYCLin/lattice-term/compare/v0.17.0...v0.18.0) (2026-08-25)


### 🚀 新增功能

* **Agent Fleet:** 同一分頁掛多個 CLI，一鍵切換、都保持在跑 ([2dfb1b0](https://github.com/NickYCLin/lattice-term/commit/2dfb1b0148e465597325f79255e0612fffc4be88))


### 🛠️ 問題修正

* **SSH:** 檔案總管改緊湊，日期不再折成三行、窄側欄自動精簡欄位 ([c4cbb28](https://github.com/NickYCLin/lattice-term/commit/c4cbb28fee49437daef9178b241749057bf5ba49))

## [0.17.0](https://github.com/NickYCLin/lattice-term/compare/v0.16.0...v0.17.0) (2026-08-25)


### 🚀 新增功能

* **SSH:** SSH 分頁旁邊直接開檔案總管，可拖曳上傳／下載 ([00dacd8](https://github.com/NickYCLin/lattice-term/commit/00dacd828bf0d53b3b61e8bbadc9e2a151c188e3))
* **更新:** 開啟程式時自動偵測新版本並跳出更新提示 ([83d6515](https://github.com/NickYCLin/lattice-term/commit/83d651523bc7a4a55a2ca69d2d62355905a2dad3))
* **終端機:** 支援 Ctrl+C 複製 / Ctrl+V 貼上，本機 CLI 可貼圖 ([672cba4](https://github.com/NickYCLin/lattice-term/commit/672cba4aad9feadee97a801a3bdb79c205b3180b))


### 🛠️ 問題修正

* **終端機:** 修好 CLI 黑字黑底看不清楚的問題 ([72a4837](https://github.com/NickYCLin/lattice-term/commit/72a4837aa05df50cdd4e51399be1df8a3b40ac9d))
* **終端機:** 修好 Windows 上打字偶爾重複送出的問題 ([b829577](https://github.com/NickYCLin/lattice-term/commit/b8295776c2581c92e0c9d0c853c8618bd41b884e))
* **終端機:** 終端機一律用深色底，不再跟著淺色主題走 ([75a7cb2](https://github.com/NickYCLin/lattice-term/commit/75a7cb2425bee5d41418072bdca773246af89258))


### 🎨 介面與視覺調整

* **Agent Fleet:** 把 rename 測試那行照 rustfmt 壓回單行 ([0b51eaa](https://github.com/NickYCLin/lattice-term/commit/0b51eaad46169ea901bbe3c246b66103a0e6df6b))

## [0.16.0](https://github.com/NickYCLin/lattice-term/compare/v0.15.0...v0.16.0) (2026-08-24)


### 🚀 新增功能

* **Agent Fleet:** 一般啟動的保存項目也能加備註 ([7580140](https://github.com/NickYCLin/lattice-term/commit/75801404a90c77b9120c7ecd3e9b48c403cdd557))
* **Agent Fleet:** 執行中的分頁可以就地改名 ([f28f546](https://github.com/NickYCLin/lattice-term/commit/f28f546b5da598d268bdaded4e9ee1759064d947))
* **SSH:** 從 SSH 分頁一鍵開啟 SFTP 檔案總管 ([3bc1aa8](https://github.com/NickYCLin/lattice-term/commit/3bc1aa886db6b17abaea52ea171a9345584fa670))

## [0.15.0](https://github.com/NickYCLin/lattice-term/compare/v0.14.0...v0.15.0) (2026-08-24)


### 🚀 新增功能

* **Agent Fleet:** 保存續接項目可以加備註 ([0291b26](https://github.com/NickYCLin/lattice-term/commit/0291b26b4f8528a470abc109dc0d7eea386fe440))

## [0.14.0](https://github.com/NickYCLin/lattice-term/compare/v0.13.8...v0.14.0) (2026-08-24)


### 🚀 新增功能

* **SFTP:** 檔案總管支援拖曳上傳 ([0828167](https://github.com/NickYCLin/lattice-term/commit/082816758c01d6eebf925092480e06a411877beb))
* **遠端:** Lattice Remote 加上遠端滑鼠鍵盤控制 ([20cb5cc](https://github.com/NickYCLin/lattice-term/commit/20cb5ccb2e76856c0c327dd1922e7e3ecbd22301))


### 🛠️ 問題修正

* **Agent Fleet:** 偵測得到 Windows 的 .cmd/.bat 版 CLI（例如 npm 裝的 Claude Code） ([aa70459](https://github.com/NickYCLin/lattice-term/commit/aa704592e3f75a38a88e58977591cc056c649a0a))
* **macOS:** 相容遠端控制 Insert 鍵 ([e7e4328](https://github.com/NickYCLin/lattice-term/commit/e7e4328c155c913a71dd2312b5641cee32178ea2))
* **SFTP:** 修正拖曳上傳完成狀態 ([e7f3a5f](https://github.com/NickYCLin/lattice-term/commit/e7f3a5ff9cb97021a588c2d97a8373ee2103cc1e))
* **SFTP:** 防止變動中的拖曳檔案被發布 ([b1e8484](https://github.com/NickYCLin/lattice-term/commit/b1e8484423d2dc99eb9c617a6cc205ca3efc765e))
* **介面:** 修正設定操作狀態與翻譯熱更新 ([9bae4c1](https://github.com/NickYCLin/lattice-term/commit/9bae4c1c5914cbdae69802470c67dd707d5cbf5d))
* **桌面:** 防止重複啟動造成空白視窗 ([f37c3a7](https://github.com/NickYCLin/lattice-term/commit/f37c3a70792e38522c15203985c550f3b3480acf))
* **測試:** 防止端到端測試殘留 Agent 程序 ([f0a2df4](https://github.com/NickYCLin/lattice-term/commit/f0a2df43b8878b9db0f96953e5347b8e20bccbce))

## [0.13.8](https://github.com/NickYCLin/lattice-term/compare/v0.13.7...v0.13.8) (2026-08-23)


### 🛠️ 問題修正

* **Linux:** 修正 NVIDIA X11 啟動黑畫面 ([8e1920c](https://github.com/NickYCLin/lattice-term/commit/8e1920c5048349e6e88a435331959519ef5b5d5a))
* **執行環境:** 阻止瀏覽器預覽誤觸桌面後端 ([7a8d0b8](https://github.com/NickYCLin/lattice-term/commit/7a8d0b81178830345a8b100bb5d886883c7a842c))
* **終端:** 補送 WebKit 遺失的中文輸入 ([23d2984](https://github.com/NickYCLin/lattice-term/commit/23d2984420de0269296a9bb0e6039527bed83fda))

## [0.13.7](https://github.com/NickYCLin/lattice-term/compare/v0.13.6...v0.13.7) (2026-08-23)


### 🛠️ 問題修正

* **代理:** 關閉工作階段時終止程序群組 ([d12e53d](https://github.com/NickYCLin/lattice-term/commit/d12e53d92e600d3ba841891cfa66581d4ee7a877))
* **連線:** 修改欄位時清除驗證錯誤 ([5c7c756](https://github.com/NickYCLin/lattice-term/commit/5c7c756875c2aac03d2a0a4a9585ae092d453b98))

## [0.13.6](https://github.com/NickYCLin/lattice-term/compare/v0.13.5...v0.13.6) (2026-08-23)


### 🛠️ 問題修正

* **終端:** 修正 Agent Fleet 中文輸入法 ([c861b2f](https://github.com/NickYCLin/lattice-term/commit/c861b2fe33adfbc27980eafa4135630a272f11b4))
* **開發:** 排除 Rust 產物監看 ([4dc83a2](https://github.com/NickYCLin/lattice-term/commit/4dc83a24613fad18c77b78c9b520dccc81198291))

## [0.13.5](https://github.com/NickYCLin/lattice-term/compare/v0.13.4...v0.13.5) (2026-08-22)


### 🛠️ 問題修正

* **分頁:** 避免背景工作階段關閉切換目前分頁 ([80e9905](https://github.com/NickYCLin/lattice-term/commit/80e9905b73658179c3a1d405eb497e14f384009a))

## [0.13.4](https://github.com/NickYCLin/lattice-term/compare/v0.13.3...v0.13.4) (2026-08-22)


### 🛠️ 問題修正

* **工作階段:** 保留 Agent 與 SSH 非預期中斷原因 ([a338099](https://github.com/NickYCLin/lattice-term/commit/a33809968f47977464d4afd8615ec3a072c8ac13))

## [0.13.3](https://github.com/NickYCLin/lattice-term/compare/v0.13.2...v0.13.3) (2026-08-22)


### 🛠️ 問題修正

* **SFTP:** 修正傳輸清除狀態同步 ([e4284c9](https://github.com/NickYCLin/lattice-term/commit/e4284c9baf6bbdb08f299d05390585f662953fd9))

## [0.13.2](https://github.com/NickYCLin/lattice-term/compare/v0.13.1...v0.13.2) (2026-08-22)


### 🛠️ 問題修正

* **遠端:** 修正分享狀態同步競態 ([2e2989b](https://github.com/NickYCLin/lattice-term/commit/2e2989bba2f65d3ebb0d0e6d1a1d525ab14fee53))

## [0.13.1](https://github.com/NickYCLin/lattice-term/compare/v0.13.0...v0.13.1) (2026-08-22)


### 🛠️ 問題修正

* **遠端:** 限制畫面協定資源使用 ([ab2f5e2](https://github.com/NickYCLin/lattice-term/commit/ab2f5e205834c50d5ffb9eaab38dbde12232cb76))

## [0.13.0](https://github.com/NickYCLin/lattice-term/compare/v0.12.1...v0.13.0) (2026-08-22)


### 🚀 新增功能

* **代理:** 支援同程序工作階段重新連接 ([76d0560](https://github.com/NickYCLin/lattice-term/commit/76d0560f9603bd2be11f061be6a41a313e1cf545))

## [0.12.1](https://github.com/NickYCLin/lattice-term/compare/v0.12.0...v0.12.1) (2026-08-22)


### ⚡ 效能與體驗優化

* **介面:** 拆分大型前端啟動模組 ([3ba7345](https://github.com/NickYCLin/lattice-term/commit/3ba7345dee3eceaf27fa760a4b0c46af1d6093df))

## [0.12.0](https://github.com/NickYCLin/lattice-term/compare/v0.11.0...v0.12.0) (2026-08-22)


### 🚀 新增功能

* **備份:** 加入完整工作區加密匯出與還原 ([fc36800](https://github.com/NickYCLin/lattice-term/commit/fc36800c2c97ee1004ddbfdb3ab58bc6a38dd035))


### 🛠️ 問題修正

* **介面:** 強化停用按鈕的視覺狀態 ([07f76ba](https://github.com/NickYCLin/lattice-term/commit/07f76ba06e7bd7611356153a6a38abe1b3df70ad))

## [0.11.0](https://github.com/NickYCLin/lattice-term/compare/v0.10.0...v0.11.0) (2026-08-22)


### 🚀 新增功能

* **安全性:** 加入敏感剪貼簿自動清除 ([3e8e185](https://github.com/NickYCLin/lattice-term/commit/3e8e185495e26648afe633e15bb02cf7db4f2222))

## [0.10.0](https://github.com/NickYCLin/lattice-term/compare/v0.9.9...v0.10.0) (2026-08-22)


### 🚀 新增功能

* **保管庫:** 加入閒置與背景自動鎖定 ([fd0375d](https://github.com/NickYCLin/lattice-term/commit/fd0375d0ea67e0029a52d7e8213239727717febe))

## [0.9.9](https://github.com/NickYCLin/lattice-term/compare/v0.9.8...v0.9.9) (2026-08-22)


### 🛠️ 問題修正

* **儲存:** 確保批次匯入採用原子寫入 ([842c8fe](https://github.com/NickYCLin/lattice-term/commit/842c8fe96193a8971a6f23db2937439dbb0c122d))
* **工作階段:** 重載後恢復現有連線 ([0b3cfcf](https://github.com/NickYCLin/lattice-term/commit/0b3cfcfdf4ec8668929b3df83167c09d8ca83676))
* **遠端:** 顯示非預期中斷原因 ([7f8d6b6](https://github.com/NickYCLin/lattice-term/commit/7f8d6b67f26ae9415685c16fb9bdfac212d5eab7))

## [0.9.8](https://github.com/NickYCLin/lattice-term/compare/v0.9.7...v0.9.8) (2026-08-22)


### 🛠️ 問題修正

* **發布:** 避免版本標題重複分類 ([0cb4296](https://github.com/NickYCLin/lattice-term/commit/0cb42969963fe16846326edd8a9a47c1fbf44831))

## [0.9.7](https://github.com/NickYCLin/lattice-term/compare/v0.9.6...v0.9.7) (2026-08-22)


### 🛠️ 問題修正

* **RDP:** 修正遠端畫面色彩通道 ([8a43683](https://github.com/NickYCLin/lattice-term/commit/8a436839e41b76cbf96d18bbd4a9b1e8c0682669))
* **RDP:** 區分憑證拒絕與連線失敗 ([740e75f](https://github.com/NickYCLin/lattice-term/commit/740e75f09e67ab7e5aac22722460043846fbf260))
* **VNC:** 防止畫面越界與遠端輸入卡住 ([253aeb4](https://github.com/NickYCLin/lattice-term/commit/253aeb4dba8d697e0394684877b5cf0b7306d37e))
* **發布:** 統一版本說明項目符號 ([d1497c0](https://github.com/NickYCLin/lattice-term/commit/d1497c0d0d1fd44b3c066c73c6b46e9f1d50e747))
* **通道:** 保留停止失敗的活躍設定 ([73cd7c7](https://github.com/NickYCLin/lattice-term/commit/73cd7c70e7a3abfc307559df3fd13eb2107a46ff))

## [0.9.6](https://github.com/NickYCLin/lattice-term/compare/v0.9.5...v0.9.6) (2026-08-21)


### 🛠️ 問題修正

* **SFTP:** 保護串流覆寫的原始檔案 ([835a4c5](https://github.com/NickYCLin/lattice-term/commit/835a4c5bf73ae67790eb95ed34b9811e2190d69d))

## [0.9.5](https://github.com/NickYCLin/lattice-term/compare/v0.9.4...v0.9.5) (2026-08-21)


### 🛠️ 問題修正

* **發布:** 排除版本標題參照連結 ([#39](https://github.com/NickYCLin/lattice-term/issues/39)) ([e2dda53](https://github.com/NickYCLin/lattice-term/commit/e2dda53ef6e41c96d6f16b79c8438ee569f015e8))

## [0.9.4](https://github.com/NickYCLin/lattice-term/compare/v0.9.3...v0.9.4) (2026-08-21)


### 🛠️ 問題修正

* **更新:** 安裝完成後自動重新啟動 ([#37](https://github.com/NickYCLin/lattice-term/issues/37)) ([33192e5](https://github.com/NickYCLin/lattice-term/commit/33192e53c8ab43833aabdc578c29047d9fa0c5c9))

## [0.9.3](https://github.com/NickYCLin/lattice-term/compare/v0.9.2...v0.9.3) (2026-08-21)


### 🛠️ 問題修正

* **發布:** 統一版本說明格式 ([57a49e6](https://github.com/NickYCLin/lattice-term/commit/57a49e691e37d5cbbb2665c2cd31a35bd6aa0885))

## [0.9.2](https://github.com/NickYCLin/lattice-term/compare/v0.9.1...v0.9.2) (2026-08-21)


### 🛠️ 問題修正

* **VNC:** 補發新版 Rust 像素分塊相容修正 ([73a3155](https://github.com/NickYCLin/lattice-term/commit/73a3155415c2109d315d9e1bab3ad554bb93607c))

## [0.9.1](https://github.com/NickYCLin/lattice-term/compare/v0.9.0...v0.9.1) (2026-08-21)


### 🛠️ 問題修正

* **更新:** 修好「有下載卻沒安裝」，更新改成全自動不跳安裝視窗 ([69f53c3](https://github.com/NickYCLin/lattice-term/commit/69f53c3faa0747310c3b350c36782f4ba928a428))

## [0.9.0](https://github.com/NickYCLin/lattice-term/compare/v0.8.0...v0.9.0) (2026-08-21)

### 🚀 新增功能
* **左側功能列圖示最佳化**：
  - 活動紀錄 (Activity)：替換為直觀的「條列日誌記事本 (Audit Logsheet)」，消除醫療心電圖感。
  - 設定 (Settings)：替換為標準的「一體連通式高精度機械齒輪 (Solid Mechanical Gear)」，徹底消除太陽放射感。
* **SFTP 大檔案串流佇列**：
  - SFTP 檔案傳輸升級為分塊串流佇列架構，正式解除 32MB 上傳與下載大小限制，支援大型檔案穩定傳輸。
* **VNC 遠端桌面協定支援**：
  - 新增 VNC 遠端連線模式，並修復切換視圖分頁時畫面偶發空白的問題。
* **獨立加密保管庫 (Encrypted Vault)**：
  - 新增本機加密保管庫功能，讓 SSH 與遠端主機認證資料多一個安全可靠的獨立儲存選擇。
* **AI Agent Session ID 智慧擷取**：
  - 自動從 CLI 輸出中識別並捕獲 Session ID，一鍵輕鬆續接歷史工作階段，無需手動複製貼上。
* **行動版支援架構**：
  - 完成 Android 行動裝置執行支援與跨端適配。

## [0.8.0](https://github.com/NickYCLin/lattice-term/compare/v0.7.0...v0.8.0) (2026-08-21)

### 🚀 新增功能

- **SSH 通道與連接埠轉送**：
  - 支援本機轉送（`-L`）、SOCKS5 動態代理（`-D`）與遠端轉送（`-R`）。
  - 提供即時狀態、連線數、傳輸流量與標準 OpenSSH 指令。
- **主機資源監控**：
  - 活躍 SSH 工作階段可讀取真實 CPU、記憶體、磁碟與開機時間。
- **SSH 私鑰登入**：
  - 可使用本機 OpenSSH 私鑰與密語登入，不再只支援密碼。

### 🛠️ 問題修正與優化

- **SSH 通道資料路徑**：修正轉送流量，確保資料真正經過 SSH 連線。
- **通道安全邊界**：強化無驗證 SOCKS5 綁定與遠端轉送的介面語意。

### 🎨 介面與視覺調整

- **主導覽圖示**：重新繪製七個主要功能的向量圖示。

## [0.7.0](https://github.com/NickYCLin/lattice-term/compare/v0.6.0...v0.7.0) (2026-08-21)

### 🚀 新增功能

- **AI Agent 工作階段原生續接**：
  - 新增 Codex、Claude Code、Gemini CLI 與 Hermes 的版本化續接 Adapter。
  - 續接識別值以單一參數直接傳遞，不經 shell，並拒絕控制字元、前導 `-` 與額外參數混用。
  - 介面可直接續接既有 CLI 脈絡，或由使用者明確選擇是否保存到安全啟動工作區。

---

## [0.6.0](https://github.com/NickYCLin/lattice-term/compare/v0.5.0...v0.6.0) (2026-08-20)

### 🚀 新增功能
* **工作區命名與拖曳排序**：
  - 支援為多個 AI Agent 工作區自訂名稱並自由拖曳調整排列順序。
  - 啟動偏好設定自動持久化儲存，重新開啟 App 後立即恢復上次佈局。

### 🛠️ 問題修正
* **工作區安全性檢驗**：增加本機磁碟儲存路徑的安全名稱過濾，防止非法字元或路徑穿越。
* **版本號精準同步**：介面版號與建置資訊直接連動，確保各處顯示的版本號完全一致。

---

## [0.5.0](https://github.com/NickYCLin/lattice-term/compare/v0.4.0...v0.5.0) (2026-08-20)

### 🚀 新增功能
* **工作區獨立儲存**：
  - 實作安全隔離的工作區設定儲存，保護個別工作區的命令參數與工作目錄。
  - 新增工作區快速切換面板，簡化多專案多任務之間的切換流程。

---

## [0.4.0](https://github.com/NickYCLin/lattice-term/compare/v0.3.0...v0.4.0) (2026-08-20)

### 🚀 新增功能
* **批次指令廣播 (Fleet Broadcast)**：
  - 支援同時勾選多個活躍工作階段並一鍵廣播傳送指令或提示詞。
  - 提供即時送達狀態回饋，方便多主機或多 Agent 同步操作。

---

## [0.3.0](https://github.com/NickYCLin/lattice-term/compare/v0.2.0...v0.3.0) (2026-08-20)

### 🚀 新增功能
* **AI Agent Fleet 多工作階段管理**：
  - 內建本機 PTY 虛擬終端核心，支援多個 CLI Agent 並行執行與狀態監控。
  - 提供 Working / Waiting / Needs Attention / Done 四種即時生命週期識別。
* **SFTP 檔案傳輸工作區**：
  - 整合純 Rust `russh-sftp` 檔案瀏覽器，支援遠端目錄瀏覽、檔案上傳、下載、重新命名與權限檢視。
* **Lattice Remote 遠端桌面與主機分享**：
  - 支援本機螢幕唯讀畫面串流分享與 Web RDP 遠端連線畫布。
  - 支援一鍵擷取高解析度截圖（PNG）與畫面錄影下載（WebM）。
* **系統金鑰保管庫 (Key Vault)**：
  - SSH 與 RDP 密碼採用作業系統原生認證儲存區（Windows Credential Manager / macOS Keychain / Linux Secret Service）加密保護。
  - 主機金鑰指紋（Host Keys）在首次連線時比對防護（TOFU），伺服器變更金鑰時主動攔截警示。
* **App 內建自動更新**：
  - 整合數位簽章驗證的自動更新機制，可在「設定」介面直接檢查最新版本並就地更新。

### 🛠️ 問題修正
* **檔案覆寫防呆**：SFTP 上傳同名檔案時強制跳出覆寫確認對話框。
* **視窗與焦點優化**：修正在關閉對話框時鍵盤焦點丟失的問題。
* **跨平台相容性**：優化 Linux 環境下的系統相依性，提升各發行版安裝穩定度。
