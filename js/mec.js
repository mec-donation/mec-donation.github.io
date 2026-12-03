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

  // ---------- 實況主資料：從網址參數帶入（任何實況主都能用同一個網站）----------
  // ?streamer=錢包地址 &name=名稱 &avatar=頭像（https 圖片網址或表情符號）&bio=介紹
  // bech32 驗證碼：ME 地址最後 6 個字是驗證碼，打錯任何一個字都會對不上
  const BECH32_CHARS = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
  function bech32Valid(addr) {
    const pos = addr.lastIndexOf("1");
    const hrp = addr.slice(0, pos), data = addr.slice(pos + 1);
    if (hrp !== "me" || data.length < 7) return false;
    const values = [];
    for (const c of data) {
      const v = BECH32_CHARS.indexOf(c);
      if (v < 0) return false;
      values.push(v);
    }
    const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
    let chk = 1;
    const expanded = [...[...hrp].map((c) => c.charCodeAt(0) >> 5), 0, ...[...hrp].map((c) => c.charCodeAt(0) & 31), ...values];
    for (const v of expanded) {
      const top = chk >>> 25;
      chk = (((chk & 0x1ffffff) << 5) ^ v) >>> 0;
      for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk = (chk ^ GEN[i]) >>> 0;
    }
    return chk === 1;
  }
  function cleanAddr(s) {
    s = String(s || "").trim().toLowerCase();
    return ADDR_RE.test(s) && bech32Valid(s) ? s : "";
  }
  const clip = (s, n) => Array.from(String(s || "").trim()).slice(0, n).join("");
  const cleanName = (s) => clip(s, 40);
  const cleanBio = (s) => clip(s, 120);
  function cleanAvatar(s) {
    s = String(s || "").trim();
    if (!s) return "";
    if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s.length <= 600 ? s : "";
    if (/^[a-z]+:/i.test(s) || /[<>"'\s]/.test(s)) return ""; // 只接受 https 圖片或短的表情符號
    return Array.from(s).length <= 8 ? s : "";
  }
  function cleanProfile(o) {
    o = o || {};
    return { streamer: cleanAddr(o.streamer), name: cleanName(o.name), avatar: cleanAvatar(o.avatar), bio: cleanBio(o.bio) };
  }

  const fromUrl = cleanAddr(params.get("streamer"));
  const fromCfg = cleanAddr(C.STREAMER_ADDRESS); // 自己架站時可以在 config.js 設預設實況主（預設為空）
  const useCfg = !fromUrl && !!fromCfg;
  const profile = {
    streamer: fromUrl || fromCfg,
    name: cleanName(params.get("name")) || (useCfg ? cleanName(C.STREAMER_NAME) : ""),
    avatar: cleanAvatar(params.get("avatar")) || (useCfg ? cleanAvatar(C.STREAMER_AVATAR) : ""),
    bio: cleanBio(params.get("bio")) || (useCfg ? cleanBio(C.STREAMER_BIO) : ""),
  };
  const streamer = profile.streamer;
  const hasStreamer = !!streamer;
  const streamerName = profile.name || "實況主";

  // 不算斗內的位址：設定檔的忽略清單 + 實況主自己
  const ignoreBase = (C.IGNORE_ADDRESSES || []).map((a) => a.toLowerCase());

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
  function parseTx(tr, addr, ignore) {
    if (!tr || tr.code !== 0) return []; // 失敗的交易不算
    const body = (tr.tx && tr.tx.body) || {};
    const memo = typeof body.memo === "string" ? body.memo : "";
    const bySender = new Map();
    for (const m of body.messages || []) {
      if (m["@type"] !== "/cosmos.bank.v1beta1.MsgSend") continue;
      const to = (m.to_address || "").toLowerCase();
      const from = (m.from_address || "").toLowerCase();
      if (to !== addr || ignore.has(from)) continue;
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
  // limit：每頁幾筆；maxPages：最多讀幾頁（排行榜要讀完整紀錄）；address：不填＝目前網址的實況主
  async function fetchDonations({ limit = 50, maxPages = 1, address } = {}) {
    const addr = address ? cleanAddr(address) : streamer;
    if (!addr) throw new Error("還沒有設定實況主的錢包地址");
    const ignore = new Set([...ignoreBase, addr]); // 實況主自己轉給自己不算
    const q = encodeURIComponent(`transfer.recipient='${addr}'`);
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
        for (const d of parseTx(tr, addr, ignore)) {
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

  // ---------- 產生本網站其他頁面的網址（帶上實況主資料）----------
  function profileParams(p) {
    const o = {};
    for (const k of ["streamer", "name", "avatar", "bio"]) if (p && p[k]) o[k] = p[k];
    return o;
  }
  function pageUrl(page, extra = {}, who) {
    const u = new URL(page, location.href);
    const p = who || (fromUrl ? profile : {});
    for (const [k, v] of Object.entries({ ...profileParams(p), ...extra })) u.searchParams.set(k, v);
    return u.href;
  }

  // ---------- 記住實況主自己上次輸入的資料（只存在這台裝置的瀏覽器）----------
  const LS_KEY = "mec-donation:profile";
  function saveProfile(p) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(profileParams(cleanProfile(p)))); } catch (e) { /* 無痕模式等情況存不了也沒關係 */ }
  }
  function loadProfile() {
    try {
      const p = cleanProfile(JSON.parse(localStorage.getItem(LS_KEY) || "null"));
      return p.streamer ? p : null;
    } catch (e) { return null; }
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
        // 回傳：1＝真人、2＝進階、null＝確定沒有認證、undefined＝查不到（網路問題，稍後再試）
        const final = !!(r.ok || (r.body && r.body.code === 13));
        if (!final) level = undefined;
        kycCache.set(address, { level, at: Date.now(), final });
        return level;
      } catch (e) {
        kycCache.set(address, { level: undefined, at: Date.now(), final: false });
        return undefined;
      }
    })();
    kycCache.set(address, { level: undefined, at: 0, final: false, pending });
    return pending;
  }

  // ---------- 把「0.01」這種 MEC 金額轉成 umec（BigInt）；格式不對回傳 null ----------
  function parseMEC(str) {
    const m = /^\s*(\d{1,12})(?:\.(\d+))?\s*$/.exec(String(str == null ? "" : str));
    if (!m) return null;
    const frac = (m[2] || "").slice(0, Number(DEC)).padEnd(Number(DEC), "0");
    return BigInt(m[1]) * BASE + BigInt(frac || "0");
  }
  // 防洗版門檻：低於這個金額的留言不公開顯示
  const minUmec = parseMEC(C.ALERT_MIN_MEC) ?? 0n;
  const memoVisible = (d) => d.amount >= minUmec;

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

  // ---------- 頭像：圖片網址、表情符號，或名字第一個字 ----------
  function avatarEl(p, cls = "av") {
    const box = h("div", { class: cls });
    const initial = () => { box.replaceChildren(); box.classList.remove("av-img"); box.textContent = Array.from((p && p.name) || "★")[0]; };
    const a = p && p.avatar;
    if (a && /^https:/i.test(a)) {
      const img = h("img", { src: a, alt: "", referrerpolicy: "no-referrer" });
      img.addEventListener("error", initial); // 圖片網址失效時改顯示名字第一個字
      box.classList.add("av-img");
      box.append(img);
    } else if (a) {
      box.textContent = a;
      box.classList.add("av-emoji");
    } else initial();
    return box;
  }

  // ---------- 實況主資料輸入表單（首頁、後台、斗內頁、排行榜共用）----------
  // mode: "full"＝地址＋名稱＋頭像＋介紹；"address"＝只輸入地址
  const EMOJIS = ["🎮", "🎤", "🎨", "🎸", "🐱", "🐶", "🌟", "🔥", "🍜", "💜"];
  function setupForm(container, { initial = {}, mode = "full", submitText = "建立我的斗內頁", onSubmit,
    hint = "在 ME Pass 的「收款」畫面可以複製你的 MEC 位址。請用 ME Hub 測試網的位址。" } = {}) {
    const init = cleanProfile(initial);
    const addr = h("input", { type: "text", placeholder: "請輸入錢包地址（me1 開頭）", autocomplete: "off", spellcheck: "false", inputmode: "latin" });
    addr.value = init.streamer;
    const err = h("div", { class: "sf-err", role: "alert" });
    const fields = [
      h("label", { class: "sf-field" },
        h("span", { class: "sf-label" }, "錢包地址", h("em", {}, "必填")),
        addr,
        h("small", {}, hint)),
    ];
    let name, bio, avatar, preview;
    if (mode === "full") {
      name = h("input", { type: "text", placeholder: "例如：小美愛直播", maxlength: "40", autocomplete: "off" });
      name.value = init.name;
      bio = h("textarea", { rows: "2", maxlength: "120", placeholder: "一句話介紹自己，會顯示在斗內頁（選填）" });
      bio.value = init.bio;
      avatar = h("input", { type: "text", placeholder: "或貼上頭像圖片網址（https:// 開頭）", autocomplete: "off", spellcheck: "false" });
      avatar.value = init.avatar;
      preview = h("div", { class: "sf-preview" });
      const refresh = () => preview.replaceChildren(avatarEl({ name: name.value, avatar: cleanAvatar(avatar.value) }, "av sf-av"));
      name.addEventListener("input", refresh);
      avatar.addEventListener("input", refresh);
      refresh();
      const picks = h("div", { class: "sf-emojis" },
        EMOJIS.map((e) => h("button", { type: "button", class: "sf-emoji", title: "用 " + e + " 當頭像",
          onclick: () => { avatar.value = e; refresh(); } }, e)),
        h("button", { type: "button", class: "sf-emoji sf-clear", title: "不用頭像，顯示名字第一個字",
          onclick: () => { avatar.value = ""; refresh(); } }, "✕"));
      fields.push(
        h("label", { class: "sf-field" }, h("span", { class: "sf-label" }, "實況主名稱"), name),
        h("div", { class: "sf-field" },
          h("span", { class: "sf-label" }, "頭像"),
          h("div", { class: "sf-avatar-row" }, preview, h("div", { class: "sf-avatar-inputs" }, picks, avatar)),
          h("small", {}, "點一個表情符號，或貼上圖片網址（例如在 YouTube／Twitch 頭像上按右鍵「複製圖片網址」）。")),
        h("label", { class: "sf-field" }, h("span", { class: "sf-label" }, "自我介紹"), bio));
    }
    const btn = h("button", { type: "submit", class: "btn" }, submitText);
    const form = h("form", { class: "setup-form", novalidate: "" }, fields, err, btn);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      err.textContent = "";
      const a = cleanAddr(addr.value);
      if (!a) {
        const typed = addr.value.trim().toLowerCase();
        err.textContent = !typed
          ? "請輸入錢包地址。"
          : ADDR_RE.test(typed)
            ? "這個地址有字打錯了（驗證碼對不上）。請直接從 ME Pass 複製貼上，不要手打，以免觀眾的錢轉到錯的地址。"
            : "這不是正確的錢包地址：要是 me1 開頭的完整位址，請直接複製貼上。";
        addr.focus();
        return;
      }
      const p = { streamer: a };
      if (mode === "full") {
        if (avatar.value.trim() && !cleanAvatar(avatar.value)) {
          err.textContent = "頭像要是 https:// 開頭的圖片網址，或一個表情符號。";
          avatar.focus();
          return;
        }
        Object.assign(p, { name: cleanName(name.value), avatar: cleanAvatar(avatar.value), bio: cleanBio(bio.value) });
      }
      onSubmit && onSubmit(p);
    });
    container.replaceChildren(form);
    return form;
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
    config: C, streamer, streamerName, profile, hasStreamer, params, ADDR_RE,
    cleanProfile, saveProfile, loadProfile, avatarEl, setupForm,
    parseMEC, minUmec, memoVisible,
    fetchDonations, fetchBalance, pageUrl, getKyc, formatMEC, shortAddr, displayName,
    formatTime, timeAgo, txUrl, h, badge, poll,
  };
})();
