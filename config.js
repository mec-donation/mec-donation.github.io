// ============================================================
// MEC 實況斗內系統 — 設定檔
// 要換實況主、名稱、介紹，只要改這個檔案就好。
// 改完存檔，重新整理網頁就會生效。
// ============================================================
const CONFIG = {
  // ---- 實況主資料（顯示在斗內頁）----
  STREAMER_NAME: "示範實況主",
  STREAMER_BIO: "歡迎來到我的直播！用 ME Pass 斗內 MEC，直播畫面會即時跳出你的名字 🎉",
  STREAMER_AVATAR: "", // 頭像圖片網址；留空會顯示名字的第一個字
  STREAMER_ADDRESS: "me16q6z2fx0k70h670qakl8282f2usdug439zkx4c", // 實況主的測試網錢包位址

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

  // ---- 直播通知 ----
  ALERT_DURATION_MS: 6000, // 每則通知顯示幾毫秒
  ALERT_SOUND: true, // 跳通知時要不要播放提示音

  // ---- 觀眾暱稱（選填）：位址 → 想顯示的名字 ----
  NICKNAMES: {
    // "me1xxxx...": "小明",
  },
};
