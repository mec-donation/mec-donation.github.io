// ============================================================
// 共用程式：從 ME Hub 測試網讀斗內紀錄、查真人認證、格式化金額
// 三個頁面（斗內頁、疊加畫面、排行榜）都會用到這個檔案。
// 這裡只「讀」鏈上公開資料，不碰任何私鑰。
// ============================================================
(function () {
  "use strict";
  // config.js 用 const 宣告，不會掛在 window 上，所以直接取用
  const C = typeof CONFIG !== "undefined" ? CONFIG : window.CONFIG;
  const params = new URLSearchParams(location.search);

  // ME 位址格式（bech32，me1 開頭）
  const ADDR_RE = /^me1[02-9ac-hj-np-z]{38,58}$/;

  // 網址參數 ?streamer=me1... 可以切換實況主（多位實況主共用同一個網站）
  let streamer = C.STREAMER_ADDRESS.trim().toLowerCase();
  const qStreamer = (params.get("streamer") || "").trim().toLowerCase();
  if (qStreamer && ADDR_RE.test(qStreamer)) streamer = qStreamer;
  const streamerName = (params.get("name") || "").trim().slice(0, 40) || C.STREAMER_NAME;

  // 不算斗內的位址：設定檔的忽略清單 + 實況主自己
  const ignore = new Set((C.IGNORE_ADDRESSES || []).map((a) => a.toLowerCase()));
  ignore.add(streamer);

  const DEC = BigInt(C.DECIMALS);
  const BASE = 10n ** DEC;

  // ---------- 網路請求 ----------
  async function getJSON(url, timeoutMs = 15000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
      const body = await res.json().catch(() => null);
      return { ok: res.ok, status: res.status, body };
    } finally {
      clearTimeout(timer);
    }
  }

  // ---------- 解析一筆交易，取出「給實況主的 MsgSend」----------
  // 一筆交易可能有多個 MsgSend；同一個送出者的金額加總成一筆斗內。
  function parseTx(tr) {
    if (!tr || tr.code !== 0) return []; // 失敗的交易不算
    const body = (tr.tx && tr.tx.body) || {};
    const memo = typeof body.memo === "string" ? body.memo : "";
    const bySender = new Map();
    for (const m of body.messages || []) {
      if (m["@type"] !== "/cosmos.bank.v1beta1.MsgSend") continue;
      const to = (m.to_address || "").toLowerCase();
      const from = (m.from_address || "").toLowerCase();
      if (to !== streamer || ignore.has(from)) continue;
      let sum = 0n;
      for (const coin of m.amount || []) {
        if (coin.denom === C.DENOM && /^\d+$/.test(coin.amount)) sum += BigInt(coin.amount);
      }
      if (sum > 0n) bySender.set(from, (bySender.get(from) || 0n) + sum);
    }
    const out = [];
    for (const [from, amount] of bySender) {
      out.push({
        id: tr.txhash + ":" + from,
        hash: tr.txhash,
        height: Number(tr.height),
        time: new Date(tr.timestamp),
        from,
        amount, // BigInt，單位 umec
        memo,
      });
    }
    return out;
  }

  // ---------- 讀取斗內紀錄（新的在前）----------
  // limit：每頁幾筆；maxPages：最多讀幾頁（排行榜要讀完整紀錄）
  async function fetchDonations({ limit = 50, maxPages = 1 } = {}) {
    const q = encodeURIComponent(`transfer.recipient='${streamer}'`);
    const seen = new Set();
    const list = [];
    for (let page = 1; page <= maxPages; page++) {
      const url =
        `${C.REST_URL}/cosmos/tx/v1beta1/txs?events=${q}` +
        `&order_by=ORDER_BY_DESC&limit=${limit}&page=${page}`;
      const r = await getJSON(url, 20000);
      if (!r.ok || !r.body) {
        // 還沒有任何交易時，部分節點會回錯誤；第一頁以外的錯誤就停止翻頁
        if (page === 1) throw new Error(`讀取區塊鏈失敗（HTTP ${r.status}）`);
        break;
      }
      const txs = r.body.tx_responses || [];
      for (const tr of txs) {
        for (const d of parseTx(tr)) {
          if (!seen.has(d.id)) {
            seen.add(d.id);
            list.push(d);
          }
        }
      }
      const total = Number(r.body.total || 0);
      if (txs.length < limit || page * limit >= total) break;
    }
    list.sort((a, b) => b.height - a.height || b.time - a.time);
    return list;
  }

  // ---------- 錢包餘額（umec，BigInt）----------
  async function fetchBalance(address) {
    const r = await getJSON(`${C.REST_URL}/cosmos/bank/v1beta1/balances/${encodeURIComponent(address)}`);
    if (!r.ok || !r.body) throw new Error(`讀取餘額失敗（HTTP ${r.status}）`);
    const coin = (r.body.balances || []).find((c) => c.denom === C.DENOM);
    return coin && /^\d+$/.test(coin.amount) ? BigInt(coin.amount) : 0n;
  }

  // ---------- 產生本網站其他頁面的網址（保留 ?streamer= 與 ?name=）----------
  function pageUrl(page, extra = {}, who = {}) {
    const u = new URL(page, location.href);
    const addr = who.streamer || (qStreamer && ADDR_RE.test(qStreamer) ? streamer : "");
    const name = who.name != null ? who.name : (params.get("name") || "");
    if (addr) u.searchParams.set("streamer", addr);
    if (name) u.searchParams.set("name", name);
    for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
    return u.href;
  }

  // ---------- 真人認證（ME ID KYC），同一位址只查一次 ----------
  const kycCache = new Map(); // address -> { level, at }
  const KYC_RETRY_MS = 60000; // 查詢失敗（網路問題）時，一分鐘後再試
  async function getKyc(address) {
    const hit = kycCache.get(address);
    if (hit && (hit.final || Date.now() - hit.at < KYC_RETRY_MS)) return hit.level;
    if (hit && hit.pending) return hit.pending;
    const pending = (async () => {
      try {
        const r = await getJSON(`${C.REST_URL}/metaearth/kyc/DID?address=${encodeURIComponent(address)}`);
        const lvl = r.body && r.body.info && r.body.info.kycLevel;
        let level = null;
        if (lvl === "KYC_LEVEL_ONE") level = 1;
        else if (lvl === "KYC_LEVEL_TWO") level = 2;
        // 有回應（包含「did not found」）就當作確定結果快取起來
        const final = r.ok || (r.body && r.body.code === 13);
        kycCache.set(address, { level, at: Date.now(), final });
        return level;
      } catch (e) {
        kycCache.set(address, { level: null, at: Date.now(), final: false });
        return null;
      }
    })();
    kycCache.set(address, { level: null, at: 0, final: false, pending });
    return pending;
  }

  // ---------- 格式化 ----------
  function formatMEC(umec) {
    const v = typeof umec === "bigint" ? umec : BigInt(umec);
    const whole = v / BASE;
    const frac = (v % BASE).toString().padStart(Number(DEC), "0").replace(/0+$/, "");
    return whole.toLocaleString("en-US") + (frac ? "." + frac : "");
  }
  function shortAddr(a) {
    return a.length > 16 ? a.slice(0, 8) + "…" + a.slice(-4) : a;
  }
  function displayName(a) {
    const nick = C.NICKNAMES && C.NICKNAMES[a];
    return nick ? String(nick) : shortAddr(a);
  }
  function formatTime(d) {
    return d.toLocaleString("zh-TW", {
      hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  }
  function timeAgo(d) {
    const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
    if (s < 60) return "剛剛";
    if (s < 3600) return Math.floor(s / 60) + " 分鐘前";
    if (s < 86400) return Math.floor(s / 3600) + " 小時前";
    return Math.floor(s / 86400) + " 天前";
  }
  function txUrl(hash) {
    return C.EXPLORER_TX_URL.replace("{hash}", encodeURIComponent(hash));
  }

  // ---------- 安全地建立畫面元素（留言是觀眾打的字，一律當純文字）----------
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  function badge(level) {
    if (level === 2) return h("span", { class: "badge badge-adv", title: "ME ID 進階認證" }, "✓ 進階認證");
    if (level === 1) return h("span", { class: "badge", title: "ME ID 真人認證" }, "✓ 真人認證");
    return null;
  }

  // ---------- 定時輪詢（上一次還沒跑完就不會重疊）----------
  function poll(fn, ms = C.POLL_INTERVAL_MS) {
    let stopped = false;
    async function tick() {
      if (stopped) return;
      try { await fn(); } catch (e) { console.warn(e); }
      if (!stopped) setTimeout(tick, ms);
    }
    tick();
    return () => { stopped = true; };
  }

  window.MEC = {
    config: C, streamer, streamerName, params, ADDR_RE,
    fetchDonations, fetchBalance, pageUrl, getKyc, formatMEC, shortAddr, displayName,
    formatTime, timeAgo, txUrl, h, badge, poll,
  };
})();
