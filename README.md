# MEC 實況斗內系統

區塊鏈版的實況斗內。觀眾用 **ME Pass** 轉 **MEC** 給實況主，直播畫面即時跳出「感謝 XXX 斗內 N MEC ✓真人認證」，並有公開排行榜。

- 錢直接進實況主錢包，不經過金流公司
- 每筆斗內都記在 ME Hub 區塊鏈上，公開可查、無法偽造或撤回
- 用 ME ID KYC 顯示「✓真人認證」標章，防止洗榜

> BEACON 黑客松參賽作品｜賽道：消費產品與支付｜使用 ME Hub 測試網（`mechain_400-1`）

## 線上體驗

**產品首頁：** <https://mec-donation.github.io/>（四個頁面的入口）

### 實況主怎麼開始用

1. 打開產品首頁，輸入自己的 ME Hub 測試網錢包地址，可再設定名稱、頭像（表情符號或圖片網址）與自我介紹
2. 網站會產生一整套專屬網址：斗內頁、直播通知、排行榜、後台
3. 把斗內頁分享給觀眾，把直播通知網址貼進 OBS

不需要註冊、不需要登入，也不會要求助記詞或私鑰。任何實況主都能用同一個網站。

| 頁面 | 網址 | 用途 |
|---|---|---|
| 斗內頁 | https://mec-donation.github.io/donate.html | 給觀眾（手機優先）：收款位址、QR code、斗內教學、最近斗內 |
| 直播疊加畫面 | https://mec-donation.github.io/overlay.html | 放進 OBS「瀏覽器」來源；透明背景，有新斗內就跳通知（`?demo=1` 示範、`?test=1` 開播測試） |
| 排行榜 | https://mec-donation.github.io/leaderboard.html | 累計排名與全部斗內紀錄（`?obs=1` 為 OBS 透明版） |
| 實況主後台 | https://mec-donation.github.io/dashboard.html | 收入統計、OBS 網址、匯出 CSV、修改名稱／頭像／介紹 |

實況主資料放在網址參數裡（網站沒有資料庫）：

| 參數 | 說明 |
|---|---|
| `streamer` | 實況主的錢包地址（必填，`me1` 開頭） |
| `name` | 實況主名稱 |
| `avatar` | 頭像：`https://` 圖片網址或一個表情符號 |
| `bio` | 自我介紹 |

網址沒有帶 `streamer` 時，斗內頁與排行榜會請使用者輸入錢包地址，直播通知畫面會顯示設定提示。

## 依賴

無。純靜態網站（HTML／CSS／JavaScript），不需要後端、資料庫或安裝套件。
QR code 使用 cdnjs 上的 [qrcodejs](https://cdnjs.com/libraries/qrcodejs)。

## 設定

一般使用不需要改任何設定，實況主在首頁輸入錢包地址即可。

[`config.js`](config.js) 可調整：輪詢間隔、通知顯示秒數與音效、要排除的位址（例如水龍頭）、觀眾暱稱。
自己架站只給一位實況主用時，可以填 `STREAMER_ADDRESS` 等欄位當作預設實況主（預設為空）。

## 本機啟動

直接用瀏覽器打開 `index.html`（產品首頁）或其他頁面即可，不需要任何安裝。

## ME 使用方式

- **斗內＝ME Hub 測試網上的 MEC 轉帳**（`/cosmos.bank.v1beta1.MsgSend`），留言寫在交易的 memo
- 網站透過 Hub REST API 依收款人查詢交易：
  `GET /cosmos/tx/v1beta1/txs?events=transfer.recipient='me1...'&order_by=ORDER_BY_DESC&limit=50&page=1`
- **真人認證**：`GET /metaearth/kyc/DID?address=me1...`，`KYC_LEVEL_ONE` 顯示「✓真人認證」、`KYC_LEVEL_TWO` 顯示「✓進階認證」
- 金額換算：1 MEC = 100,000,000 umec（鏈上 denom metadata `exponent: 8`）
- 網站只讀取鏈上公開資料，不碰任何私鑰或助記詞

## ME 使用證據

| 交易 Hash | 區塊瀏覽器 | 對應功能 |
|---|---|---|
| `0666CB718ADDC6BBA878F7AE62A35D28947C0E0D5333090A2DD2C482C0A6C269` | [查看](https://www.explorer-testnet.me/zh-TW/transactions/0666CB718ADDC6BBA878F7AE62A35D28947C0E0D5333090A2DD2C482C0A6C269?netType=hub) | 第一筆測試斗內 0.1 MEC，留言「測試斗內」 |
| `3DA43C352BDA6ED6A2E783C2EF82AD046BC9B725ADAD9F3A9AC8E9853DFA0180` | [查看](https://www.explorer-testnet.me/zh-TW/transactions/3DA43C352BDA6ED6A2E783C2EF82AD046BC9B725ADAD9F3A9AC8E9853DFA0180?netType=hub) | 第二筆測試斗內 0.2 MEC，同一位觀眾累加到排行榜 |

（Demo 錄影時的斗內紀錄會再補上）

## 開發紀錄

- [開發規格](docs/MEC實況斗內_開發規格.md)：開發初期的需求規格
- [測試網驗證結果](docs/第5節驗證結果.md)：動工前實際驗證 ME Hub 測試網行為（查詢 API、CORS、金額單位、memo、交易網址）的紀錄與證據
