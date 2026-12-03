# MEC 實況斗內系統 — 給 Claude Code 的開發規格

> 📝 **開發過程紀錄**：這是開發初期（2026/12/1）的規格。之後經實測修正了部分內容，例如 `DECIMALS` 應為 **8**（1 MEC = 100,000,000 umec）、分頁參數用 `limit`／`page`、斗內頁改名為 `donate.html` 並新增產品首頁與實況主後台。**最新內容以 [README](../README.md) 為準。**

> 給 Claude Code：這份是 BEACON 黑客松參賽作品的開發規格。團隊成員**都不會寫程式**，請你負責實作，並且：
> - 每一步用白話中文解釋你在做什麼、使用者要做什麼（例如「請在終端機貼上這行」）。
> - 需要使用者動手的事（建 GitHub 帳號、拿錢包位址、到網頁點按鈕）要一步一步講清楚。
> - 絕對不要要求使用者提供私鑰或助記詞，也不要把它們寫進任何檔案。
> - 截止日是 **2026/12/6 23:59（UTC+8）**，請優先做出能動的最小版本，再加功能。
> - 同一個專案裡的「BEACON黑客松資訊整理」文件有所有網址與主辦方確認的規則。

## 1. 作品概念
「區塊鏈版的綠界／歐付寶斗內」。實況主放一個斗內頁和 OBS 疊加畫面；觀眾用 ME Pass App 轉 MEC 給實況主，直播畫面即時跳出「感謝 XXX 斗內 N MEC ✓真人認證」，並有排行榜。

- 賽道：消費產品與支付
- 賣點：錢直接進實況主錢包、不經金流公司；每筆斗內都在鏈上可查、無法偽造或撤回；用 ME ID 顯示「真人認證」防洗榜
- ME 使用方式：斗內＝ME Hub 測試網上的 MEC 轉帳（MsgSend）；用 ME ID KYC API 判斷斗內者是否為真人

## 2. 頁面（純前端靜態網站，部署到 GitHub Pages）
不需要後端、資料庫或登入。所有資料都從鏈上讀。

1. **斗內頁 `index.html`（給觀眾，手機優先）**
   - 實況主名稱、頭像、介紹
   - 實況主錢包位址 + QR code + 「複製位址」按鈕
   - 斗內教學：打開 ME Pass → 切到測試網 → 轉帳 MEC 到此位址 →（若 ME Pass 支援）在備註（memo）寫留言
   - 最近斗內列表（簡版）
2. **OBS 疊加畫面 `overlay.html`（給實況主放進 OBS「瀏覽器來源」）**
   - 透明背景
   - 每隔幾秒查詢一次；有新斗內就播放動畫通知：斗內者（縮短的位址或暱稱）、金額、留言、✓真人認證標章；顯示約 6 秒後消失，多筆排隊依序顯示
   - 第一次載入時不要把舊紀錄全部當新斗內播放
3. **排行榜 `leaderboard.html`（也可放 OBS 或 Demo Day 大螢幕）**
   - 依斗內者累計金額排序（同一位址多次斗內要加總）
   - 全部斗內紀錄：時間、斗內者、金額、留言、真人認證、「在區塊瀏覽器查看」連結

可加分（有時間再做）：觀眾暱稱對照、音效、主題色設定、多位實況主（用網址參數 `?streamer=me1...` 切換）。

## 3. 設定檔 `config.js`
```js
const CONFIG = {
  STREAMER_NAME: "示範實況主",
  STREAMER_ADDRESS: "me1...",            // 實況主的測試網錢包位址（由團隊提供）
  REST_URL: "https://beta-hub-1317.explorer-testnet.me",
  EXPLORER_URL: "https://www.explorer-testnet.me",
  DENOM: "umec",
  DECIMALS: 6,                            // 待確認：1 MEC = 10^6 umec？
  POLL_INTERVAL_MS: 5000,
};
```

## 4. 鏈上資料
**ME Hub 測試網**（Cosmos SDK 架構），Chain ID `mechain_400-1`
- REST：`https://beta-hub-1317.explorer-testnet.me`
- RPC：`https://beta-hub-26657.explorer-testnet.me`
- 區塊瀏覽器：`https://www.explorer-testnet.me/`（選 ME Hub）
- 水龍頭（領測試 MEC）：`https://www.mec.me/zh-TW/faucet`

**查詢斗內紀錄（實況主位址收到的轉帳）**
- 先試 Cosmos SDK 標準寫法（兩種參數格式，看哪個有效）：
  - `GET {REST}/cosmos/tx/v1beta1/txs?query=transfer.recipient='me1...'&order_by=ORDER_BY_DESC&limit=50`
  - `GET {REST}/cosmos/tx/v1beta1/txs?events=transfer.recipient='me1...'&order_by=ORDER_BY_DESC&pagination.limit=50`
- 備案 1：改查 Tendermint RPC `{RPC}/tx_search?query="transfer.recipient='me1...'"&order_by="desc"`
- 備案 2：照區塊瀏覽器網站自己使用的 API（用開發者工具 Network 分頁找）
- 從每筆交易取出：`txhash`、`timestamp`、`tx.body.memo`（留言）、`tx.body.messages` 中 `@type` 為 `/cosmos.bank.v1beta1.MsgSend` 且 `to_address` 為實況主的那幾筆的 `from_address` 與 `amount`（只算 denom 為 `umec` 的）
- 排除：實況主自己轉出的交易、失敗的交易（`code != 0`）

**真人認證（ME ID KYC）**
- `GET {REST}/metaearth/kyc/DID?address=me1...`
- 看回傳的 `kycLevel`：`KYC_LEVEL_ONE`＝真人認證、`KYC_LEVEL_TWO`＝進階認證；兩者都顯示「✓真人認證」標章（進階可另外標示）。`hasMeId: true` 不代表已認證。查不到或錯誤時就不顯示標章。
- 同一位址的結果要快取，不要每次輪詢都重查。

**交易連結**
- 區塊瀏覽器單筆交易網址格式待確認（請到瀏覽器實際點一筆交易，看網址列）。

## 5. 一開始就要驗證的未知事項（先做這些，再寫畫面）
1. 上面的交易查詢網址，哪一個在測試網真的能用、回傳格式長怎樣
2. **CORS**：從瀏覽器（GitHub Pages 網域）直接 fetch REST 會不會被擋。若被擋，改用備案（例如 Cloudflare Worker 小代理），並向使用者解釋
3. 1 MEC 等於多少 umec（用水龍頭領到的金額、ME Pass 顯示的金額對照鏈上 umec 數字）
4. ME Pass 轉帳時能不能填 memo（留言）；不能的話，留言功能改成可選
5. 區塊瀏覽器的交易網址格式

如果某項驗證需要網路而你的環境連不到，請把測試用的網址或指令給使用者，請他們在自己的瀏覽器打開，把結果貼回來。

## 6. 測試清單
| # | 測試 | 預期 |
|---|---|---|
| 1 | B 斗內 1 MEC 給實況主 | 幾秒內疊加畫面跳出通知，金額、時間與區塊瀏覽器一致 |
| 2 | 金額換算 | umec 正確轉成 MEC |
| 3 | 三人斗內不同金額 | 排行榜排序正確 |
| 4 | 同一人斗內兩次 | 金額累加 |
| 5 | 轉給別的錢包 | 不出現 |
| 6 | 實況主自己轉出 | 不算斗內 |
| 7 | 已認證／未認證錢包各一 | 只有已認證有標章 |
| 8 | 重新整理 | 紀錄還在、舊斗內不重播通知 |
| 9 | 手機開斗內頁、電腦開疊加畫面 | 都正常 |
| 10 | 5 人同時斗內 | 通知依序全部播完 |
| 11 | 放進 OBS 瀏覽器來源 | 背景透明、通知正常 |

## 7. 繳交需要（主辦方規定）
- GitHub 倉庫（公開最簡單；私有要開權限給評審），交件時指定 commit
- **README**：專案介紹、依賴（純靜態網站可寫「無」）、設定（改 `config.js`）、啟動步驟（本機開啟方式 + 線上網址）、ME 使用說明
- 線上體驗入口：GitHub Pages 網址
- ME 使用證據：在 README 或專案說明放一張表——交易 hash、區塊瀏覽器連結、對應功能（例如「Demo 斗內第一筆，排行榜第一名」）
- Demo 影片 3–5 分鐘（團隊自己錄，流程：手機斗內 → 直播畫面跳通知 → 排行榜更新 → 點連結到區塊瀏覽器對照）

## 8. 建議進度
- 12/1–2：驗證第 5 節的未知事項；做出能讀到斗內紀錄的最小版本
- 12/3：完成三個頁面與真人認證
- 12/4：部署 GitHub Pages、跑測試清單、修 bug
- 12/5：README、ME 使用證據表、錄 Demo 影片
- 12/6：提早繳交

## 9. 安全
- 這個網站只讀鏈上公開資料，不碰任何私鑰
- 只用測試網，不用主網真錢
