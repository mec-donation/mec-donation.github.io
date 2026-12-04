# MEC 實況斗內系統

區塊鏈版的實況斗內。觀眾用 **ME Pass** 轉 **MEC** 給實況主，直播畫面即時跳出「感謝 XXX 斗內 N MEC ✓真人認證」，並有公開排行榜。

- 錢直接進實況主錢包，不經過金流公司
- 每筆斗內都記在 ME Hub 區塊鏈上，公開可查、無法偽造或撤回
- 用 ME ID KYC 顯示「✓真人認證」標章，防止洗榜

> BEACON 黑客松參賽作品｜賽道：消費產品與支付｜使用 ME Hub 測試網（`mechain_400-1`）

## 專案說明

### 目標使用者
- **實況主**：中小型實況主、想接受加密貨幣贊助的創作者
- **觀眾**：想支持實況主、已經有或願意申請 ME ID 的觀眾

### 待解問題
- 現有斗內平台會抽成、金流要等好幾天才入帳，實況主拿到的比觀眾付的少
- 斗內紀錄由平台保管，觀眾無法自己確認錢有沒有真的給到實況主
- 排行榜容易被假帳號、分身帳號洗榜，實況主和觀眾分不出誰是真人

### 核心功能
1. **斗內頁**：收款 QR code、位址、斗內教學與最近斗內，手機優先
2. **直播通知**：放進 OBS，有新斗內 5～10 秒內跳出動畫、提示音與留言
3. **真人認證標章**：讀取 ME ID KYC 等級，顯示「✓真人認證」「✓進階認證」
4. **排行榜**：依鏈上紀錄累計排名，每一筆都能點到區塊瀏覽器查證
5. **實況主後台**：收入統計、OBS 網址產生、防洗版門檻、匯出 CSV
6. **任何實況主都能用**：輸入錢包地址即可，不需註冊、不碰私鑰

### 本次新增
全新專案，所有程式皆於本次黑客松期間從零開發。


## 線上體驗

**產品首頁：** <https://mec-donation.github.io/>（四個頁面的入口）

### 評審快速體驗（不需要錢包）

- **直播通知動畫（示範模式，會循環播放）**：[開啟](https://mec-donation.github.io/overlay.html?demo=1)
- **已有斗內紀錄的範例斗內頁**：[開啟](https://mec-donation.github.io/donate.html?streamer=me16q6z2fx0k70h670qakl8282f2usdug439zkx4c&name=%E7%AF%84%E4%BE%8B%E5%AF%A6%E6%B3%81%E4%B8%BB)
- **範例排行榜**：[開啟](https://mec-donation.github.io/leaderboard.html?streamer=me16q6z2fx0k70h670qakl8282f2usdug439zkx4c&name=%E7%AF%84%E4%BE%8B%E5%AF%A6%E6%B3%81%E4%B8%BB)
- **範例實況主後台**：[開啟](https://mec-donation.github.io/dashboard.html?streamer=me16q6z2fx0k70h670qakl8282f2usdug439zkx4c&name=%E7%AF%84%E4%BE%8B%E5%AF%A6%E6%B3%81%E4%B8%BB)

範例實況主是開發團隊的測試網錢包，上面的斗內都是真實的測試網交易（見下方「ME 使用證據」）。

### 實際斗內一筆

1. 準備一個 ME Hub 測試網錢包，到 [官方水龍頭](https://www.mec.me/zh-TW/faucet) 領測試 MEC
2. 打開範例斗內頁，轉 0.01 MEC 以上到頁面上的位址，可在備註（memo）寫留言
3. 同時開著直播通知頁（把網址裡的 `demo=1` 換成 `streamer=實況主位址`），約 5～10 秒後會跳出通知

### 實況主怎麼開始用

1. 打開產品首頁，輸入自己的 ME Hub 測試網錢包地址，可再設定名稱、頭像（表情符號或圖片網址）與自我介紹
2. 網站會產生一整套專屬網址：斗內頁、直播通知、排行榜、後台
3. 把斗內頁分享給觀眾，把直播通知網址貼進 OBS

不需要註冊、不需要登入，也不會要求助記詞或私鑰。任何實況主都能用同一個網站。

| 頁面 | 用途 |
|---|---|
| [斗內頁](https://mec-donation.github.io/donate.html) | 給觀眾（手機優先）：收款位址、QR code、斗內教學、最近斗內 |
| [直播疊加畫面](https://mec-donation.github.io/overlay.html) | 放進 OBS「瀏覽器」來源；透明背景，有新斗內就跳通知（`?demo=1` 示範、`?test=1` 開播測試） |
| [排行榜](https://mec-donation.github.io/leaderboard.html) | 累計排名與全部斗內紀錄（`?obs=1` 為 OBS 透明版） |
| [實況主後台](https://mec-donation.github.io/dashboard.html) | 收入統計、OBS 網址、匯出 CSV、修改名稱／頭像／介紹 |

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

不需要安裝任何套件，電腦需要能連上網路（網站會連到 ME Hub 測試網讀取資料）。

1. 下載程式碼：`git clone https://github.com/mec-donation/mec-donation.github.io.git`，或在 GitHub 按 Code → Download ZIP 後解壓縮
2. 用瀏覽器打開資料夾裡的 `index.html` 即可

如果瀏覽器擋住本機檔案，可改用任一靜態伺服器，例如在資料夾裡執行：

```
python -m http.server 8080
```

再打開 <http://localhost:8080/>。

## ME 使用方式

- **斗內＝ME Hub 測試網上的 MEC 轉帳**（`/cosmos.bank.v1beta1.MsgSend`），留言寫在交易的 memo
- 網站透過 Hub REST API 依收款人查詢交易：
  `GET /cosmos/tx/v1beta1/txs?events=transfer.recipient='me1...'&order_by=ORDER_BY_DESC&limit=50&page=1`
- **真人認證**：`GET /metaearth/kyc/DID?address=me1...`，`KYC_LEVEL_ONE` 顯示「✓真人認證」、`KYC_LEVEL_TWO` 顯示「✓進階認證」
- 金額換算：1 MEC = 100,000,000 umec（鏈上 denom metadata `exponent: 8`）
- 網站只讀取鏈上公開資料，不碰任何私鑰或助記詞

## ME 使用證據

本作品直接使用 **ME Hub 測試網（`mechain_400-1`）** 的原生 MEC 轉帳與 ME ID KYC 模組，沒有部署智能合約或 Rollapp。

- 收款位址（範例實況主）：`me16q6z2fx0k70h670qakl8282f2usdug439zkx4c`
- 斗內觀眾位址：`me18xjrl9ecgux47xqct7dykjnx7tawx9kwmmgfvc`


| 對應功能 | 交易（點開看區塊瀏覽器） |
|---|---|
| 第一筆測試斗內 0.1 MEC，留言「測試斗內」 | [`0666CB71…C269`](https://www.explorer-testnet.me/zh-TW/transactions/0666CB718ADDC6BBA878F7AE62A35D28947C0E0D5333090A2DD2C482C0A6C269?netType=hub) |
| 第二筆測試斗內 0.2 MEC，同一位觀眾累加到排行榜 | [`3DA43C35…0180`](https://www.explorer-testnet.me/zh-TW/transactions/3DA43C352BDA6ED6A2E783C2EF82AD046BC9B725ADAD9F3A9AC8E9853DFA0180?netType=hub) |

完整交易 Hash：

```
0666CB718ADDC6BBA878F7AE62A35D28947C0E0D5333090A2DD2C482C0A6C269
3DA43C352BDA6ED6A2E783C2EF82AD046BC9B725ADAD9F3A9AC8E9853DFA0180
```

（Demo 錄影時的斗內紀錄會再補上）

## 開發紀錄

- [開發規格](docs/MEC實況斗內_開發規格.md)：開發初期的需求規格
- [測試網驗證結果](docs/第5節驗證結果.md)：動工前實際驗證 ME Hub 測試網行為（查詢 API、CORS、金額單位、memo、交易網址）的紀錄與證據
