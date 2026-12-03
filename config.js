// ============================================================
// MEC 實況斗內系統 — 設定檔
// 一般使用不需要改這個檔案：實況主在網站首頁輸入自己的錢包地址，
// 網站就會產生帶有實況主資料的專屬網址（?streamer=…&name=…&avatar=…&bio=…）。
// ============================================================
const CONFIG = {
  // ---- 預設實況主（選填）----
  // 留空＝網站給任何實況主使用（建議）。
  // 自己架站只給一位實況主用時，才在這裡填，網址不帶參數也會顯示這位實況主。
  STREAMER_ADDRESS: "", // 例如 "me1..."（ME Hub 測試網位址）
  STREAMER_NAME: "",
  STREAMER_BIO: "",
  STREAMER_AVATAR: "", // https 圖片網址或一個表情符號

  // ---- 區塊鏈設定（ME Hub 測試網，通常不用改）----
  REST_URL: "https://beta-hub-1317.explorer-testnet.me",
  EXPLORER_TX_URL: "https://www.explorer-testnet.me/zh-TW/transactions/{hash}?netType=hub",
  DENOM: "umec",
  DECIMALS: 8, // 已驗證：1 MEC = 100,000,000 umec
  POLL_INTERVAL_MS: 5000, // 每幾毫秒查一次新斗內（5000 = 5 秒）

  // ---- 不算斗內的位址（例如水龍頭）----
  IGNORE_ADDRESSES: [
    "me179xwehdna9e3j0g70hphydk0ve08gfuz30kq53", // 測試網水龍頭
  ],

  // ---- 防洗版 ----
  // 低於這個金額（MEC）的斗內：直播畫面不跳通知，斗內頁與排行榜也不顯示留言（金額仍會計入排行榜）
  // 實況主可以在後台的 OBS 設定裡改自己的通知門檻
  ALERT_MIN_MEC: "0.01",

  // ---- 直播通知 ----
  ALERT_DURATION_MS: 6000, // 每則通知顯示幾毫秒
  ALERT_SOUND: true, // 跳通知時要不要播放提示音

  // ---- 觀眾暱稱（選填）：位址 → 想顯示的名字 ----
  NICKNAMES: {
    // "me1xxxx...": "小明",
  },
};
