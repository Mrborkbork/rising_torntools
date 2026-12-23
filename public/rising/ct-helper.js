/*
 * The Rising browser extension. Christmas Town helper module.
 *
 * Based on "Torn Christmas Town Helper" v1.2.1 (MIT licence, https://greasyfork.org/scripts/611809), which in turn credits
 * Hardy's "Christmas Town Helper" (sid-the-sloth1/torn-qol-scripts) for the Garland, Wreath, Snowball and Santa Claws ideas.
 * Changes for The Rising: packaged as an extension (it runs in the page's own context so Torn's page rules cannot block it),
 * branded for the faction, and a "Copy summary" button that writes your day's Christmas Town results for Discord.
 *
 * MIT License. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files, to deal in the software without restriction, including without limitation the rights to use, copy,
 * modify, merge, publish, distribute, sublicense, and/or sell copies, subject to the above credit being kept. The software
 * is provided "as is", without warranty of any kind.
 */
/*
 * How it works:
 *  - It only READS the responses Torn already sends to the Christmas Town page
 *    (initMap / move / miniGameAction / openChest). It never sends a request to Torn,
 *    never moves, never opens chests and never plays a move for you.
 *  - Minigame helpers only change what you SEE (answers, highlighted tiles, hidden decoys).
 *    Nothing is ever typed or clicked for you. (There's deliberately no Typocalypse
 *    auto-type, to stay within Torn's scripting rules.)
 *  - The only outside request is to api.torn.com, and only if you paste an API key in
 *    Settings and press "Load prices" (a Public-level key is enough).
 *  - Everything is stored in this browser's localStorage.
 *
 * Minigame assist ideas (Garland, Wreath, Snowball, Santa Claws image list)
 * come from Hardy's "Christmas Town Helper" (sid-the-sloth1/torn-qol-scripts).
 */
(function () {
  "use strict";
  // The extension sets this flag for linked faction members who have the helper switched on (christmas-town.content.ts).
  // It arrives a moment after this file, so wait for it. Without it nothing below runs and the page is left alone.
  const root = document.documentElement;
  const allowed = () => root.dataset.risingCt === "on";
  if (allowed()) return start();
  const gate = new MutationObserver(() => { if (allowed()) { gate.disconnect(); start(); } });
  gate.observe(root, { attributes: true, attributeFilter: ["data-rising-ct"] });

  function start() {
  if (window.__tctLoaded) return;
  window.__tctLoaded = true;

  const VERSION = "2.2.0";
  const LS_KEY = "tctHelper.v1";

  // ============================== data ==============================

  // Christmas words seen in Hangman / Word Fixer. Add missing ones in Settings → Extra words.
  const BASE_WORDS = [
    "elf", "eve", "fir", "ham", "icy", "ivy", "joy", "pie", "toy", "card", "coal", "gift", "give", "gold", "hope",
    "list", "love", "nice", "noel", "sled", "snow", "star", "tree", "wish", "wrap", "xmas", "yule", "angel", "bells",
    "bonus", "candy", "cider", "elves", "goose", "happy", "holly", "jesus", "jolly", "kings", "merry", "myrrh", "party",
    "scarf", "skate", "snowy", "socks", "visit", "candle", "carols", "cookie", "creche", "eggnog", "family", "frosty",
    "icicle", "joyful", "lights", "manger", "parade", "season", "sleigh", "spirit", "tinsel", "turkey", "unwrap",
    "winter", "wonder", "wreath", "charity", "chimney", "festive", "holiday", "krampus", "mittens", "naughty",
    "package", "pageant", "rejoice", "rudolph", "scrooge", "snowman", "sweater", "tidings", "wassail", "blizzard",
    "firewood", "goodwill", "nativity", "presents", "pinecone", "reindeer", "shopping", "snowball", "stocking",
    "toboggan", "trimming", "vacation", "workshop", "yuletide", "chestnuts", "christmas", "fireplace", "fruitcake",
    "greetings", "mistletoe", "ornaments", "partridge", "snowflake", "sugarplum", "tradition", "decoration",
    "nutcracker", "gingerbread", "frankincense", "advent", "bauble", "baubles", "carol", "chill", "cocoa", "december",
    "feast", "frost", "garland", "gifts", "glove", "gloves", "grinch", "icing", "jingle", "lantern", "nick", "north",
    "pudding", "ribbon", "santa", "sleighbells", "snowmen", "stockings", "sugar", "wrapping", "yeti",
    "candy cane", "ice skates", "jack frost", "mince pie", "north pole", "saint nick", "wise men", "yule log",
    "holly and ivy", "christmas tree", "father christmas", "santa claus", "silent night", "snow angel",
  ];

  // Minigames: key → display name + tip. Keys are matched loosely against the gameType
  // Torn sends (e.g. "gameWordFixer" → "wordfixer"). `assist` = has a toggle in Settings.
  const GAMES = [
    { key: "wordfixer", name: "Word Fixer", assist: "Show the unscrambled answer", tip: "Unscramble a Christmas word. The helper shows the answer above the map." },
    { key: "hangman", name: "Hangman", assist: "Show possible words + best letters", tip: "The helper narrows the word list and gives the odds for each letter." },
    { key: "garland", name: "Garland Assemble", assist: "Solve it and mark tiles to click", tip: "Click each tile marked with a number that many times (once per click). Go slowly." },
    { key: "typocalypse", name: "Typocalypse", tip: "Type the falling words yourself, lowest one first. Short words are quick wins." },
    { key: "wreath", name: "Christmas Wreath", assist: "Hide the wreath image so decorations stand out", tip: "Click the decorations before the timer runs out. Sweep in one direction." },
    { key: "gingerbread", name: "Gingerbread Men", tip: "Catch falling cookies in the basket. Stay near the middle and move late." },
    { key: "snowball", name: "Snowball Shooter", assist: "Hide Santa targets (only the Grinch is left)", tip: "Hit the Grinch. With the helper on, anything you can see is safe to hit." },
    { key: "santaclaw", name: "Santa Claws", assist: "Hide the decoy pictures", tip: "With the helper on, the decoys are hidden. Pick what's left." },
    { key: "present", name: "Present Pick", tip: "Pure luck. Fine as a 5th game if you have no better option." },
  ];
  const COUPONS_PER_DAY = 5;

  // Santa Claws: start of the data-URL for decoy pictures (hidden when the assist is on).
  const CLAWS_PREFIX = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAABkCAMAAABHPGVmAAA";
  const CLAWS_DECOYS = [
    "DAFBMVEUAAADuy", "DAFBMVEUAAADu4", "DAFBMVEUAAADms", "DAFBMVEUAAADjr", "DAFBMVEUAAADj4", "DAFBMVEUAAADSx", "DAFBMVEUAAADPy", "DAFBMVEUAAADOx",
    "DAFBMVEUAAADLx", "DAFBMVEUAAADKq", "DAFBMVEUAAADCS", "DAFBMVEUAAAD03", "DAFBMVEUAAACun", "DAFBMVEUAAACnk", "DAFBMVEUAAACmg", "DAFBMVEUAAACSe",
    "DAFBMVEUAAACGL", "DAFBMVEUAAAC1U", "DAFBMVEUAAAC0w", "DAFBMVEUAAAByX", "DAFBMVEUAAABsX", "DAFBMVEUAAAB7g", "CzVBMVEUAAACTM", "C9FBMVEUAAADlw",
    "C9FBMVEUAAAD67", "C9FBMVEUAAACnR", "C91BMVEUAAADy2", "C91BMVEUAAADrw", "C91BMVEUAAADlt", "C91BMVEUAAADl5", "C91BMVEUAAADgp", "C91BMVEUAAADgo",
    "C91BMVEUAAADak", "C91BMVEUAAADKx", "C91BMVEUAAADJn", "C91BMVEUAAAD9+", "C91BMVEUAAAD57", "C91BMVEUAAAD16", "C91BMVEUAAAClR", "C91BMVEUAAACdN",
    "C91BMVEUAAAC0R", "C91BMVEUAAABxW", "C8VBMVEUAAADKe", "C8VBMVEUAAADKc", "C7lBMVEUAAACXN", "C/VBMVEUAAADy1", "C/VBMVEUAAADw7", "C/VBMVEUAAADvz",
    "C/VBMVEUAAADu6", "C/VBMVEUAAADsx", "C/VBMVEUAAADrx", "C/VBMVEUAAADr1", "C/VBMVEUAAADpv", "C/VBMVEUAAADnt", "C/VBMVEUAAADe6", "C/VBMVEUAAADc2",
    "C/VBMVEUAAADVg", "C/VBMVEUAAADOv", "C/VBMVEUAAADLh", "C/VBMVEUAAADFV", "C/VBMVEUAAADEx", "C/VBMVEUAAAD68", "C/VBMVEUAAAD28", "C/VBMVEUAAACup",
    "C/VBMVEUAAACQN", "C/VBMVEUAAAC0p", "C/VBMVEUAAAC0l", "C/VBMVEUAAABsX", "C/VBMVEUAAABpe", "C/VBMVEUAAAB2V", "C/VBMVEUAAAB/e", "C+lBMVEUAAADy1",
    "C+lBMVEUAAADt5", "C+lBMVEUAAADj4", "C+lBMVEUAAADf0", "C+lBMVEUAAADcr", "C+lBMVEUAAADal", "C+lBMVEUAAADLv", "C+lBMVEUAAADJx", "C+lBMVEUAAAD9+",
    "C+lBMVEUAAACnl", "C+lBMVEUAAACWM", "C+lBMVEUAAACMh", "C+lBMVEUAAAC+Y",
  ];

  const HL_TYPES = [
    { k: "gold", label: "Gold chests", color: "#ffd54a" },
    { k: "silver", label: "Silver chests", color: "#cfd8dc" },
    { k: "combo", label: "Combination chests", color: "#c58bff" },
    { k: "bronze", label: "Bronze chests", color: "#d7975b" },
    { k: "key", label: "Keys", color: "#7fdcff" },
    { k: "item", label: "Gifts / items", color: "#a5e59c" },
    { k: "santa", label: "Santa", color: "#ff6200" },
    { k: "npc", label: "Other NPCs (Grinch…)", color: "#ff3b3b" },
  ];

  // ============================== storage ==============================

  const DEFAULTS = {
    settings: {
      highlight: true,
      hl: Object.fromEntries(HL_TYPES.map((t) => [t.k, true])),
      colors: Object.fromEntries(HL_TYPES.map((t) => [t.k, t.color])),
      games: Object.fromEntries(GAMES.filter((g) => g.assist).map((g) => [g.key, true])),
      clearVignette: true,
      mapScale: 0,          // big map size: 0 = fit the screen, otherwise a multiplier
      mapKey: true,         // M toggles the big map, Esc closes it
      chirp: false,
      chirpFor: "chests",   // "chests" (chests + keys) | "any"
      apiKey: "",
    },
    days: {},          // "YYYY-MM-DD" (TCT) → { games:{key:{played,won}}, loot:{k:n}, steps, finds }
    loot: {},          // k → { name, id, n }   (whole event)
    customWords: "",
    itemDb: null,      // id → [name, marketValue]
    itemDbAt: 0,
    ui: { collapsed: false, tab: "today", lootView: "today", pos: null, bigMap: false },   // pos: {x, y} after dragging
  };
  const store = loadStore();

  function loadStore() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {}; } catch (e) { s = {}; }
    const ss = s.settings || {};
    return {
      ...DEFAULTS, ...s,
      settings: {
        ...DEFAULTS.settings, ...ss,
        hl: { ...DEFAULTS.settings.hl, ...(ss.hl || {}) },
        colors: { ...DEFAULTS.settings.colors, ...(ss.colors || {}) },
        games: { ...DEFAULTS.settings.games, ...(ss.games || {}) },
      },
      ui: { ...DEFAULTS.ui, ...(s.ui || {}) },
      days: s.days || {}, loot: s.loot || {},
    };
  }
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) { /* quota */ }
    }, 250);
  }
  const tctDate = () => new Date().toISOString().slice(0, 10); // TCT is UTC
  function today() {
    const d = tctDate();
    if (!store.days[d]) store.days[d] = { games: {}, loot: {}, steps: 0, finds: 0 };
    return store.days[d];
  }

  // ============================== runtime state ==============================

  const state = {
    items: [],            // [{kind, name, rank, cls, x, y}]
    pos: null,            // {x, y} if Torn tells us
    mods: { spawn: null, speed: null },
    keys: [],             // [{name, qty}]
    game: null,           // {key, name, html, ...helper data}
    seen: new Set(),
    lastChirp: 0,
  };

  // ============================== helpers ==============================

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtMoney = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const safeColor = (c, def) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? c : def);
  const canonGame = (raw) => {
    const s = String(raw || "").replace(/^game/i, "").toLowerCase().replace(/[^a-z]/g, "");
    const hit = GAMES.find((g) => s.includes(g.key) || (s && g.key.includes(s)));
    return hit ? hit.key : s || "unknown";
  };
  const gameName = (key) => (GAMES.find((g) => g.key === key) || {}).name || key.replace(/^\w/, (c) => c.toUpperCase());
  const assistOn = (key) => store.settings.games[key] !== false;

  function classify(url) {
    const u = String(url || "");
    if (u.includes("/keys/")) {
      if (u.includes("gold")) return { kind: "key", name: "Gold key", rank: 4, cls: "key" };
      if (u.includes("silver")) return { kind: "key", name: "Silver key", rank: 4, cls: "key" };
      return { kind: "key", name: "Bronze key", rank: 4, cls: "key" };
    }
    if (u.includes("/combinationChest/")) return { kind: "chest", name: "Combination chest", rank: 2, cls: "combo" };
    if (u.includes("/chests/")) {
      if (/1\.(gif|png)/.test(u)) return { kind: "chest", name: "Gold chest", rank: 0, cls: "gold" };
      if (/2\.(gif|png)/.test(u)) return { kind: "chest", name: "Silver chest", rank: 1, cls: "silver" };
      return { kind: "chest", name: "Bronze chest", rank: 3, cls: "bronze" };
    }
    return { kind: "item", name: "Gift / item", rank: 5, cls: "item" };
  }

  function itemName(id, fallback) {
    if (fallback) return fallback;
    const rec = store.itemDb && store.itemDb[id];
    return rec ? rec[0] : "Item #" + id;
  }

  function addLoot(k, name, id, qty) {
    qty = Number(qty) > 0 ? Number(qty) : 1;
    const t = store.loot[k] || (store.loot[k] = { name, id, n: 0 });
    if (name && (!t.name || /^Item #/.test(t.name))) t.name = name;
    t.n += qty;
    const d = today();
    d.loot[k] = (d.loot[k] || 0) + qty;
    d.finds += qty;
    save();
  }

  function recordPrizes(prizes) {
    for (const p of prizes || []) {
      if (!p) continue;
      if (p.category === "tornItems" && p.type != null) {
        addLoot("i" + p.type, itemName(p.type, p.name), String(p.type), p.quantity || p.amount);
      } else {
        const label = p.name || p.title || [p.category, p.type].filter(Boolean).join(" ") || "Prize";
        addLoot("o:" + (p.category || "") + ":" + (p.type || label), label, null, p.quantity || p.amount);
      }
    }
  }

  // Short beep (no external sound file), at most once a minute.
  function chirp(force) {
    if (!store.settings.chirp && !force) return;
    if (!force && Date.now() - state.lastChirp < 60000) return;
    state.lastChirp = Date.now();
    try {
      const ctx = chirp.ctx || (chirp.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.06;
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.12);
    } catch (e) { /* audio blocked until the user interacts */ }
  }

  // ============================== network (read-only) ==============================

  // The PAGE's window. When the script manager runs us in an isolated "content" world
  // (Firefox, Violentmonkey, or when the site's security policy blocks page injection),
  // hooking our own `window.fetch` would never see Torn's requests, so we hook the page's.
  const PAGE = window;
  const toPage = (fn) => (typeof exportFunction === "function" && PAGE !== window ? exportFunction(fn, PAGE) : fn);
  const CT_URL = /christmas_?town/i;
  const net = { n: 0, last: 0, q: "" };   // diagnostics, shown in Settings

  function bodyText(b) {
    try {
      if (b == null) return null;
      if (typeof b === "string") return b;
      const tag = Object.prototype.toString.call(b);
      if (tag === "[object URLSearchParams]") return String(b);
      if (tag === "[object FormData]") {
        const out = [];
        b.forEach((v, k) => { if (typeof v === "string") out.push([k, v]); });
        return new URLSearchParams(out).toString();
      }
    } catch (e) { /* unknown body type */ }
    return null;
  }

  function parseBody(body) {
    if (!body || typeof body !== "string") return null;
    try { return JSON.parse(body); } catch (e) { /* not JSON */ }
    try {
      const o = Object.fromEntries(new URLSearchParams(body));
      if (o["result[character]"] && !o.result) o.result = { character: o["result[character]"] };
      return o;
    } catch (e) { return null; }
  }

  function handle(url, rawBody, data) {
    if (!data || typeof data !== "object") return;
    // Some responses wrap the payload: {success, data:{...}}
    if (!data.mapData && !data.progress && !data.prizes && data.data && typeof data.data === "object") data = data.data;
    const body = parseBody(rawBody);
    const q = (String(url).match(/[?&]q=([A-Za-z]+)/) || [])[1] || (body && (body.q || body.step)) || "";
    net.n++; net.last = Date.now(); net.q = q || "?";
    try {
      if (data.mapData) onMap(q, data);
      else if (q === "miniGameAction" || (body && body.gameType) || data.progress || garlandGrid(data)) onGame(body, data);
      else if (/openchest/i.test(q) && Array.isArray(data.prizes)) recordPrizes(data.prizes);
    } catch (e) {
      console.warn("[The Rising]", e);
    }
    scheduleRender();
  }

  const handleText = (url, body, text) => {
    let d = null;
    try { d = JSON.parse(String(text)); } catch (e) { return; }   // parsed in OUR world, so it's readable everywhere
    handle(url, body, d);
  };

  const origFetch = PAGE.fetch;
  if (typeof origFetch === "function") {
    PAGE.fetch = toPage(function (input, init) {
      let url = "", bodyP = null;
      try {
        const isReq = input && typeof input === "object" && typeof input.url === "string" && typeof input.clone === "function";
        url = isReq ? input.url : String((input && input.href) || input || "");
        if (CT_URL.test(url)) {
          const ib = init && init.body != null ? bodyText(init.body) : null;
          // A Request's body can only be read once, so copy it BEFORE the real fetch uses it.
          bodyP = ib == null && isReq ? input.clone().text().catch(() => null) : Promise.resolve(ib);
        }
      } catch (e) { bodyP = null; /* never break the page */ }
      const p = origFetch.apply(PAGE, arguments);
      if (bodyP) {
        try {
          Promise.all([bodyP, p.then((res) => res.clone().text())])
            .then(([b, t]) => handleText(url, b, t))
            .catch(() => {});
        } catch (e) { /* never break the page */ }
      }
      return p;
    });
  }
  const XP = PAGE.XMLHttpRequest && PAGE.XMLHttpRequest.prototype;
  if (XP) {
    const XO = XP.open, XS = XP.send;
    XP.open = toPage(function (m, u) { try { this.__tctUrl = String(u || ""); } catch (e) { /* */ } return XO.apply(this, arguments); });
    XP.send = toPage(function (b) {
      try {
        const url = this.__tctUrl;
        if (url && CT_URL.test(url)) {
          const body = bodyText(b), xhr = this;
          xhr.addEventListener("load", toPage(() => {
            try { handleText(url, body, xhr.responseType === "json" ? JSON.stringify(xhr.response) : xhr.responseText); } catch (e) { /* not JSON */ }
          }));
        }
      } catch (e) { /* never break the page */ }
      return XS.apply(this, arguments);
    });
  }

  // ============================== map ==============================

  function readPos(m, d) {
    const cands = [m.position, m.user && m.user.position, m.player && m.player.position, d.position];
    for (const p of cands) if (p && isFinite(p.x) && isFinite(p.y)) return { x: +p.x, y: +p.y };
    return null;
  }

  function onMap(q, d) {
    const m = d.mapData;
    if (!m) return;
    if (state.game) endGame();
    if (q === "move") today().steps++;
    const p = readPos(m, d);
    if (p) state.pos = p;

    if (Array.isArray(m.items)) {
      state.items = m.items
        .filter((it) => it && it.position)
        .map((it) => ({ ...classify(it.image && it.image.url), x: +it.position.x, y: +it.position.y }));
      let fresh = false;
      for (const it of state.items) {
        const id = it.cls + "@" + it.x + "," + it.y;
        if (!state.seen.has(id)) {
          state.seen.add(id);
          if (store.settings.chirpFor === "any" || it.kind !== "item") fresh = true;
        }
      }
      if (state.seen.size > 500) state.seen.clear();
      if (fresh) chirp();
    }

    if (Array.isArray(m.inventory)) {
      let spawn = 0, speed = 0;
      const keys = {};
      for (const it of m.inventory) {
        if (!it) continue;
        if (it.category === "ornaments") {
          if (it.modifierType === "itemSpawn") spawn += Number(it.modifier) || 0;
          else if (it.modifierType === "speed") speed += Number(it.modifier) || 0;
        }
        const cat = String(it.category || "").toLowerCase();
        if (cat.includes("key")) {
          const nm = it.name || it.title || (String(it.type || "key") + " key");
          keys[nm] = (keys[nm] || 0) + (Number(it.quantity || it.amount) || 1);
        }
      }
      state.mods = { spawn, speed };
      state.keys = Object.entries(keys).map(([name, qty]) => ({ name, qty }));
    }

    const t = m.trigger;
    if (t && t.item && /you find/i.test(t.message || "")) {
      const mm = String((t.item.image && t.item.image.url) || "").match(/\/images\/items\/(\d+)\//);
      if (mm) addLoot("i" + mm[1], itemName(mm[1], t.item.name), mm[1], t.item.quantity);
      else addLoot("o:find:" + (t.item.name || "gift"), t.item.name || "Gift", null, 1);
    }
    if (m.cellEvent && Array.isArray(m.cellEvent.prizes)) recordPrizes(m.cellEvent.prizes);

    setTimeout(paintMap, 30);
    setTimeout(paintMap, 400);
  }

  function paintMap() {
    if (!store.settings.highlight) return;
    for (const el of document.querySelectorAll(".items-layer .ct-item")) {
      const img = el.querySelector("img");
      if (img) el.setAttribute("data-tct", classify(img.src).cls);
    }
    for (const npc of document.querySelectorAll(".ct-user.npc")) {
      const svg = npc.querySelector("svg");
      const fill = svg ? String(svg.getAttribute("fill") || "").toUpperCase() : "";
      npc.setAttribute("data-tct-npc", fill === "#FA5B27" ? "santa" : "other");
    }
  }

  // ============================== minigames ==============================

  function wordList() {
    const extra = String(store.customWords || "").split(/[\n,]+/).map((w) => w.trim().toLowerCase()).filter(Boolean);
    return [...new Set([...BASE_WORDS, ...extra])].map((w) => w.toUpperCase());
  }
  const sortLetters = (w) => w.replace(/[^A-Z]/gi, "").toUpperCase().split("").sort().join("");

  function markGame(key, field) {
    const d = today();
    const g = d.games[key] || (d.games[key] = { played: false, won: false });
    g[field] = true;
    if (field === "won") g.played = true;
    save();
  }

  function onGame(body, d) {
    const prevKey = state.game && state.game.key;
    let gameType = body && body.action === "start" && body.gameType;
    // If the request body couldn't be read, recognise a new game from the response itself.
    if (!gameType && !state.game && !d.finished) {
      const pr = d.progress || {};
      gameType = garlandGrid(d) ? "garland" : Array.isArray(pr.words) ? "hangman" : typeof pr.word === "string" ? "wordfixer" : "";
    }
    if (gameType) {
      const key = canonGame(gameType);
      markGame(key, "played");
      if (state.game) endGame();
      state.game = { key, name: gameName(key) };
      const tip = esc((GAMES.find((g) => g.key === key) || {}).tip || "Good luck!");
      if (key === "wordfixer" && assistOn(key)) solveWordFixer(d.progress && d.progress.word);
      else if (key === "hangman" && assistOn(key)) hangmanStart(d.progress && d.progress.words);
      else if (key === "garland" && assistOn(key)) garlandStart(d);
      else state.game.html = tip;
    } else if (state.game) {
      const k = state.game.key;
      if (d.finished && k !== "hangman") endGame();
      else if (k === "wordfixer" && assistOn(k)) {
        if (d.progress && d.progress.word) solveWordFixer(d.progress.word);
      } else if (k === "hangman" && assistOn(k)) {
        const letter = body && body.result && body.result.character;
        if (d.mistakes >= 6 || d.finished || /congrat/i.test(d.message || "")) endGame();
        else if (letter) hangmanGuess(String(letter).toUpperCase(), Array.isArray(d.positions) ? d.positions : []);
      } else if (k === "garland" && state.game.garland) {
        const grid = garlandGrid(d);
        if (grid) garlandRecount(grid);
      }
    }
    const won = (Array.isArray(d.prizes) && d.prizes.length > 0) || /congrat|you (have )?won|you win/i.test(d.message || "");
    if (Array.isArray(d.prizes)) recordPrizes(d.prizes);
    const wonKey = (state.game && state.game.key) || prevKey;
    if (won && wonKey) markGame(wonKey, "won");
    showGameBox();
  }

  // ---- Word Fixer ----
  function solveWordFixer(jumbled) {
    if (!jumbled) return;
    const target = sortLetters(String(jumbled));
    const hits = wordList().filter((w) => sortLetters(w) === target);
    state.game.html = hits.length
      ? `Scrambled <b>${esc(String(jumbled).toUpperCase())}</b> → <span class="tct-answer">${hits.map(esc).join(" / ")}</span><div class="tct-dim">Type it yourself.</div>`
      : `No match for <b>${esc(jumbled)}</b>. When you solve it, add it under Settings → Extra words.`;
  }

  // ---- Hangman ----
  function hangmanStart(lengths) {
    const L = (Array.isArray(lengths) ? lengths : [lengths]).map(Number).filter((n) => n > 0);
    state.game.hm = {
      lengths: L, guessed: [],
      list: wordList().filter((w) => {
        const parts = w.split(" ");
        return parts.length === L.length && parts.every((p, i) => p.length === L[i]);
      }),
    };
    hangmanRender();
  }

  function hangmanGuess(letter, positions) {
    const hm = state.game.hm;
    if (!hm) return;
    hm.guessed.push(letter);
    hm.list = hm.list.filter((w) => {
      if (!positions.length) return !w.includes(letter);
      const count = w.split("").filter((c) => c === letter).length;
      return count === positions.length && positions.every((i) => w[i] === letter);
    });
    hangmanRender();
  }

  function hangmanRender() {
    const hm = state.game.hm;
    const freq = {};
    for (const w of hm.list) for (const c of new Set(w.replace(/[^A-Z]/g, ""))) if (!hm.guessed.includes(c)) freq[c] = (freq[c] || 0) + 1;
    let best = Object.entries(freq).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5)
      .map(([c, n]) => `${c} <span class="tct-dim">(${Math.round((n / hm.list.length) * 100)}%)</span>`);
    if (!best.length) best = "ETAOINSRHLDCUMFPGWYBVKXJQZ".split("").filter((c) => !hm.guessed.includes(c)).slice(0, 5);
    const shown = hm.list.slice(0, 20);
    state.game.html =
      `Pattern: ${hm.lengths.join(" + ")} letters · guessed: ${esc(hm.guessed.join(" ") || "—")}` +
      `<div>Best letters: <span class="tct-answer">${best.join(", ")}</span></div>` +
      (hm.list.length
        ? `<div>${hm.list.length} possible: ${shown.map((w) => `<b>${esc(w)}</b>`).join(", ")}${hm.list.length > shown.length ? "…" : ""}</div>`
        : `<div class="tct-dim">No word in the list fits. Guess common letters; add the answer under Settings → Extra words afterwards.</div>`);
  }

  // ---- Garland Assemble ----
  // Grid: tails[row][col] = {imageName, rotation, connections} | null; ends: [{position:[row,col], side}]
  // Each click on a tile rotates it +90°. We solve with backtracking and mark how many clicks each tile needs.
  const G_DIRS = { t: [-1, 0], b: [1, 0], l: [0, -1], r: [0, 1] };
  const G_OPP = { t: "b", b: "t", l: "r", r: "l" };
  const normRot = (r) => (((Number(r) || 0) % 360) + 360) % 360;

  function tileConns(img, rot) {
    rot = normRot(rot);
    if (/cross/i.test(img)) return ["t", "r", "b", "l"];
    if (/straight/i.test(img)) return rot % 180 === 0 ? ["l", "r"] : ["t", "b"];
    if (/angle/i.test(img)) return { 0: ["r", "t"], 90: ["r", "b"], 180: ["b", "l"], 270: ["l", "t"] }[rot] || null;
    return null;
  }
  function tileRotations(cell) {
    const img = cell.imageName || "";
    if (/cross/i.test(img)) return [normRot(cell.rotation)];
    if (/straight/i.test(img)) return [0, 90];
    if (/angle/i.test(img)) return [0, 90, 180, 270];
    return [normRot(cell.rotation)];
  }
  function clicksNeeded(cell, target) {
    const img = cell.imageName || "", cur = normRot(cell.rotation);
    if (/straight/i.test(img)) return cur % 180 === target % 180 ? 0 : 1;
    if (/angle/i.test(img)) return ((target - cur + 360) % 360) / 90;
    return 0;
  }

  function garlandGrid(d) {
    for (const c of [d, d && d.progress, d && d.board, d && d.grid]) {
      if (c && Array.isArray(c.tails) && Array.isArray(c.ends)) return c;
    }
    return null;
  }

  function solveGarland(grid) {
    const T = grid.tails, R = T.length, C = (T[0] || []).length;
    const has = (a, b) => a >= 0 && a < R && b >= 0 && b < C && T[a][b] != null;
    const endAt = {};
    for (const e of grid.ends || []) if (e && Array.isArray(e.position)) endAt[e.position[0] + "_" + e.position[1]] = e.side;
    const cells = [];
    for (let a = 0; a < R; a++) for (let b = 0; b < C; b++) if (has(a, b)) cells.push([a, b]);
    const pick = {};

    const fits = (a, b, conns) => {
      const end = endAt[a + "_" + b];
      if (end && !conns.includes(end)) return false;
      for (const dir of ["t", "b", "l", "r"]) {
        const na = a + G_DIRS[dir][0], nb = b + G_DIRS[dir][1];
        const open = conns.includes(dir);
        if (!has(na, nb)) { if (open && dir !== end) return false; continue; }
        const other = pick[na + "_" + nb];
        if (other && open !== other.conns.includes(G_OPP[dir])) return false;
      }
      return true;
    };
    const go = (i) => {
      if (i === cells.length) return true;
      const [a, b] = cells[i], cell = T[a][b];
      for (const rot of tileRotations(cell)) {
        const conns = tileConns(cell.imageName || "", rot) || cell.connections || [];
        if (!fits(a, b, conns)) continue;
        pick[a + "_" + b] = { rot, conns };
        if (go(i + 1)) return true;
        delete pick[a + "_" + b];
      }
      return false;
    };
    return go(0) ? pick : null;
  }

  function garlandStart(d) {
    const grid = garlandGrid(d);
    if (!grid) { state.game.html = "Couldn't read the puzzle. Rotate so both ends join with no gaps."; return; }
    const sol = solveGarland(grid);
    if (!sol) { state.game.html = "No solution found for this board. Rotate so both ends join with no gaps."; return; }
    state.game.garland = { sol, rows: grid.tails.length, cols: (grid.tails[0] || []).length, counts: {} };
    garlandRecount(grid);
    state.game.timer = setInterval(garlandMark, 700);
  }

  function garlandRecount(grid) {
    const g = state.game.garland;
    g.counts = {};
    let total = 0;
    for (const [k, v] of Object.entries(g.sol)) {
      const [a, b] = k.split("_").map(Number);
      const n = clicksNeeded(grid.tails[a][b], v.rot);
      g.counts[k] = n;
      total += n;
    }
    garlandHtml(total);
    setTimeout(garlandMark, 50);
  }
  function garlandHtml(total) {
    state.game.html = total
      ? `Click each <span class="tct-answer">numbered</span> tile that many times (<b>${total}</b> clicks in all). Go slowly; the number goes down as you click. Leave unmarked tiles alone.`
      : `<span class="tct-answer">All tiles are in place.</span>`;
  }

  function garlandTiles() {
    const rows = document.querySelectorAll('div[class^="ctMiniGameWrapper"] div[class^="fixedSizeBoard"] div[class^="tileRow"]');
    const out = [];
    rows.forEach((row, a) => {
      let tiles = row.querySelectorAll(':scope > div[class^="tile"]');
      if (!tiles.length) tiles = row.querySelectorAll('div[class^="tile"]');
      tiles.forEach((el, b) => out.push([a, b, el]));
    });
    return out;
  }

  function garlandMark() {
    const g = state.game && state.game.garland;
    if (!g) return;
    for (const [a, b, el] of garlandTiles()) {
      const n = g.counts[a + "_" + b] || 0;
      if (n > 0) el.setAttribute("data-tct-garland", String(n));
      else el.removeAttribute("data-tct-garland");
      if (!el.__tctBound) {
        el.__tctBound = true;
        el.addEventListener("click", () => {
          const gg = state.game && state.game.garland;
          if (!gg) return;
          const k = a + "_" + b;
          if (gg.counts[k] > 0) {
            gg.counts[k]--;
            garlandHtml(Object.values(gg.counts).reduce((s, x) => s + x, 0));
            garlandMark();
            showGameBox();
          }
        }, true);
      }
    }
  }

  // ---- shared ----
  function endGame() {
    if (state.game && state.game.timer) clearInterval(state.game.timer);
    for (const el of document.querySelectorAll("[data-tct-garland]")) el.removeAttribute("data-tct-garland");
    state.game = null;
    showGameBox();
  }

  function showGameBox() {
    let box = document.getElementById("tct-gamebox");
    if (!state.game || !state.game.html) { if (box) box.remove(); return; }
    if (!box) {
      const anchor = document.querySelector(".ct-wrap");
      if (!anchor || !anchor.parentNode) return;
      box = document.createElement("div");
      box.id = "tct-gamebox";
      anchor.parentNode.insertBefore(box, anchor);
    }
    box.innerHTML = `<div class="tct-gb-title">🎄 ${esc(state.game.name)} helper</div><div>${state.game.html}</div>`;
  }

  // ============================== API prices (optional) ==============================

  async function loadPrices() {
    const key = String(store.settings.apiKey || "").trim();
    if (!/^[A-Za-z0-9]{16}$/.test(key)) { flash("Paste a 16-character Torn API key in Settings first."); return; }
    flash("Loading item prices…");
    const db = {};
    try {
      const r = await origFetch.call(window, "https://api.torn.com/v2/torn/items?key=" + encodeURIComponent(key));
      const j = await r.json();
      if (j.error) throw new Error(j.error.error || "API error");
      for (const it of j.items || []) db[it.id] = [it.name, (it.value && (it.value.market_price || it.value.sell_price)) || 0];
    } catch (e) {
      try {
        const r = await origFetch.call(window, "https://api.torn.com/torn/?selections=items&key=" + encodeURIComponent(key));
        const j = await r.json();
        if (j.error) throw new Error(j.error.error || "API error");
        for (const [id, it] of Object.entries(j.items || {})) db[id] = [it.name, it.market_value || 0];
      } catch (e2) {
        flash("Couldn't load prices: " + (e2.message || e2));
        return;
      }
    }
    store.itemDb = db;
    store.itemDbAt = Date.now();
    for (const t of Object.values(store.loot)) if (t.id && db[t.id]) t.name = db[t.id][0];
    save();
    flash("Prices loaded for " + Object.keys(db).length + " items.");
    scheduleRender();
  }

  // ============================== styles ==============================

  const CSS = `
  #tct-panel{--bg:#110c0b;--panel:#1a1312;--raised:#251a17;--line:#33241f;--line2:#4c362d;--text:#f3eadf;--muted:#a9978b;--gold:#d6a94f;--goldtext:#e3bd68;--blood:#b3241a;--ok:#7fc28f;
    position:fixed;right:14px;bottom:14px;width:min(356px,94vw);max-height:74vh;display:flex;flex-direction:column;overflow:hidden;
    background:var(--bg);color:var(--text);font:12.5px/1.45 system-ui,"Segoe UI",Roboto,sans-serif;border:1px solid var(--line2);border-radius:10px;z-index:99999;
    box-shadow:0 10px 30px rgba(0,0,0,.55)}
  #tct-panel *{box-sizing:border-box}
  #tct-panel .tct-head{display:flex;align-items:center;gap:9px;padding:9px 11px;cursor:move;user-select:none;touch-action:none;
    background:linear-gradient(90deg,#4a120d 0%,#241512 55%,var(--panel) 100%);border-bottom:2px solid var(--blood)}
  #tct-panel .tct-mark{flex:none;width:26px;height:26px;border-radius:7px;background:#0d0908;border:1px solid var(--line2);display:grid;place-items:center}
  #tct-panel .tct-title{display:flex;flex-direction:column;line-height:1.1;min-width:0}
  #tct-panel .tct-title b{font:700 15px Georgia,"Times New Roman",serif;color:var(--goldtext)}
  #tct-panel .tct-title i{font-style:normal;font-size:11px;color:var(--muted);margin-top:2px}
  #tct-panel .tct-sum{margin-left:auto;font-size:11.5px;color:var(--text);background:#0d0908;border:1px solid var(--line);border-radius:999px;padding:2px 9px;white-space:nowrap}
  #tct-panel.tct-dragging{opacity:.88;transition:none}
  #tct-panel.tct-collapsed .tct-head{border-bottom-color:transparent}
  #tct-panel.tct-collapsed .tct-tabs,#tct-panel.tct-collapsed .tct-body{display:none}
  #tct-panel .tct-tabs{display:flex;gap:2px;padding:6px 8px 0;background:var(--panel);border-bottom:1px solid var(--line);overflow-x:auto}
  #tct-panel .tct-tabs button{flex:1 0 auto;background:none;border:0;border-bottom:2px solid transparent;color:var(--muted);padding:6px 8px 7px;cursor:pointer;font:inherit;font-size:12px;border-radius:5px 5px 0 0}
  #tct-panel .tct-tabs button:hover{color:var(--text);background:var(--raised)}
  #tct-panel .tct-tabs button.on{color:var(--goldtext);border-bottom-color:var(--gold);font-weight:600}
  #tct-panel .tct-body{overflow:auto;padding:10px 12px 12px;background:var(--bg);scrollbar-width:thin;scrollbar-color:var(--line2) transparent}
  #tct-panel h4{margin:12px 0 5px;font:700 12.5px Georgia,serif;color:var(--goldtext)}
  #tct-panel h4:first-child{margin-top:0}
  #tct-panel table{width:100%;border-collapse:collapse;color:var(--text);background:none}
  #tct-panel td{color:var(--text);font-size:12.5px;padding:4px 3px;border-bottom:1px solid var(--line);vertical-align:middle}
  #tct-panel td.n{text-align:right;white-space:nowrap}
  #tct-panel td img{height:20px;display:block}
  #tct-panel .tct-row{display:flex;justify-content:space-between;gap:8px}
  #tct-panel .tct-bar{height:6px;background:var(--raised);border-radius:3px;overflow:hidden;margin:4px 0 8px}
  #tct-panel .tct-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--blood),var(--gold))}
  #tct-panel .tct-game{cursor:pointer}
  #tct-panel .tct-game:hover{background:var(--panel)}
  #tct-panel .tct-dim,#tct-gamebox .tct-dim{color:var(--muted)}
  #tct-panel input[type=text],#tct-panel input[type=password],#tct-panel textarea,#tct-panel select{width:100%;background:#0d0908;color:var(--text);border:1px solid var(--line2);border-radius:6px;padding:5px 7px;font:inherit}
  #tct-panel select{width:auto}
  #tct-panel input[type=color]{width:26px;height:18px;padding:0;border:0;background:none;vertical-align:middle;cursor:pointer}
  #tct-panel input[type=checkbox]{accent-color:var(--gold)}
  #tct-panel .tct-opt{display:flex;align-items:center;gap:6px;margin:3px 0}
  #tct-panel .tct-opt label{flex:1}
  #tct-panel textarea{height:70px}
  #tct-panel .tct-btn{display:inline-block;background:var(--gold);color:#1a1006;border:0;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit;font-weight:600;margin:5px 5px 0 0;text-decoration:none}
  #tct-panel .tct-btn:hover{background:#e8c26a}
  #tct-panel .tct-btn.red{background:#5a1a14;color:#ffd9d3}
  #tct-panel .tct-btn.off{background:var(--raised);color:var(--muted)}
  #tct-panel .tct-btn.ghost{background:transparent;color:var(--goldtext);border:1px solid var(--line2)}
  #tct-panel .tct-btn.ghost:hover{background:var(--raised)}
  #tct-panel .tct-link{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;margin:5px 0;background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--blood);border-radius:6px;color:var(--text);text-decoration:none}
  #tct-panel .tct-link:hover{background:var(--raised);border-left-color:var(--gold)}
  #tct-panel .tct-link small{color:var(--muted);font-size:11px}
  #tct-panel ul{margin:2px 0 6px 16px;padding:0}
  #tct-panel li{margin:3px 0}
  #tct-panel .tct-flash{color:#efcd8b;min-height:14px}
  #tct-panel .c-gold{color:#ffd54a}#tct-panel .c-silver{color:#cfd8dc}#tct-panel .c-bronze{color:#d7975b}
  #tct-panel .c-combo{color:#c58bff}#tct-panel .c-key{color:#7fdcff}#tct-panel .c-item{color:#a5e59c}
  #tct-gamebox{margin:6px 0;padding:9px 11px;background:#110c0b;color:#f3eadf;border:1px solid #4c362d;border-left:4px solid #d6a94f;border-radius:8px;font:13px/1.5 system-ui,"Segoe UI",sans-serif}
  #tct-gamebox .tct-gb-title{font:700 13px Georgia,serif;color:#e3bd68;margin-bottom:2px}
  #tct-gamebox .tct-answer{font-weight:700;font-size:15px;color:#ffd54a;letter-spacing:.5px}
  [data-tct-garland]{position:relative;outline:3px solid #ffd54a;outline-offset:-3px;background-color:rgba(255,213,74,.35)!important}
  [data-tct-garland]::after{content:attr(data-tct-garland);position:absolute;top:2px;right:4px;min-width:16px;padding:0 3px;border-radius:8px;
    background:#b3241a;color:#fff;font:bold 12px/16px Arial,sans-serif;text-align:center;pointer-events:none;z-index:5}
  html.tct-bigmap .ct-user-wrap{position:fixed!important;left:50%!important;top:50%!important;margin:0!important;z-index:99990!important;
    transform:translate(-50%,-50%) scale(var(--tct-s,2))!important;transform-origin:center center!important;
    box-shadow:0 0 0 4000px rgba(10,6,5,.86),0 0 0 3px #d6a94f!important}
  #tct-panel .tct-hbtn{flex:none;background:#0d0908;color:#e3bd68;border:1px solid #4c362d;border-radius:6px;padding:3px 8px;font:inherit;font-size:11.5px;cursor:pointer}
  #tct-panel .tct-hbtn:hover,#tct-panel .tct-hbtn.on{background:#d6a94f;color:#1a1006}
  @keyframes tctPulse{0%,100%{opacity:1}50%{opacity:.55}}
  @keyframes tctNpc{0%,100%{transform:translate(-50%,-50%) scale(1);opacity:.9}50%{transform:translate(-50%,-50%) scale(1.6);opacity:.35}}
  `;

  // Map highlight rules, rebuilt whenever a highlight setting or colour changes.
  function highlightCss() {
    const s = store.settings;
    if (!s.highlight) return "";
    const out = [];
    for (const t of HL_TYPES) {
      if (!s.hl[t.k]) continue;
      const c = safeColor(s.colors[t.k], t.color);
      if (t.k === "santa" || t.k === "npc") {
        const sel = `.ct-user.npc[data-tct-npc=${t.k === "santa" ? "santa" : "other"}]`;
        out.push(`${sel}{position:relative;z-index:10}${sel}::before{content:"";position:absolute;left:50%;top:50%;width:64px;height:64px;border-radius:50%;` +
          `transform:translate(-50%,-50%);border:6px solid ${c};animation:tctNpc 1s ease-in-out infinite;pointer-events:none}`);
      } else {
        const big = t.k === "gold" || t.k === "silver";
        out.push(`.items-layer .ct-item[data-tct=${t.k}]{border-radius:50%;box-shadow:0 0 0 ${big ? 4 : 3}px ${c},0 0 ${big ? 20 : 14}px ${big ? 8 : 4}px ${c};` +
          `animation:tctPulse ${t.k === "gold" ? 1.2 : 1.6}s ease-in-out infinite}`);
      }
    }
    return out.join("\n");
  }

  // Minigame visual assists + map tweaks, rebuilt when settings change.
  function assistCss() {
    const s = store.settings, out = [];
    if (s.clearVignette) out.push(".ct-user-wrap .user-map:before{display:none!important}");
    if (s.games.wreath) out.push("img[alt='christmas wreath']{display:none!important}");
    if (s.games.snowball) out.push("div[class^='moving-block'] img[alt^='santa']{display:none!important}");
    if (s.games.santaclaw) out.push(CLAWS_DECOYS.map((x) => `[class^='cell'] img[src^='${CLAWS_PREFIX}${x}']`).join(",") + "{display:none!important}");
    return out.join("\n");
  }

  function applyStyles() {
    const set = (id, css) => {
      let el = document.getElementById(id);
      if (!el) { el = document.createElement("style"); el.id = id; (document.head || document.documentElement).appendChild(el); }
      el.textContent = css;
    };
    set("tct-style-base", CSS);
    set("tct-style-hl", highlightCss());
    set("tct-style-assist", assistCss());
  }

  // ============================== UI ==============================

  const GUIDE_HTML = `
    <h4>Every day (≈20 min)</h4>
    <ul>
      <li><b>Win 5 different minigames.</b> The first win of each game per day gives 1 Prize Coupon (max ${COUPONS_PER_DAY}/day) plus 0–3 Christmas Bucks. With this helper the easy ones are Word Fixer, Hangman, Garland, Santa Claws and Snowball Shooter.</li>
      <li>Each minigame can only be played once a day, so don't waste a game you're bad at before you've banked the easy ones.</li>
      <li>Then walk. Loot spawns as you move, so steps = loot.</li>
    </ul>
    <h4>Spend in this order</h4>
    <ul>
      <li><b>Speed ornaments first</b>, from the <b>Ornaments Shop</b> in CT, paid in Christmas Bucks. Each gives +5% walk speed: Snowshoes 30, Skis 85, Snowboard 120, Sleigh 270, Snowmobile 495. Snowshoes are the best value. Bucks carry over to next year, so save for the next one rather than wasting them.</li>
      <li><b>Spawn-rate ornaments</b> (+1% / +3%) come from chests and games. Ornaments <b>carry over to next year</b>, so every one you get is permanent.</li>
      <li>Prize coupons: prefer permanent upgrades over one-off junk.</li>
    </ul>
    <h4>Keys & chests</h4>
    <ul>
      <li>Bronze/Silver/Gold chests need the matching key. Grab every key you see. <b>Unused keys carry over</b> to next year, so don't panic-spend them.</li>
      <li>Chest priority: Gold &gt; Silver &gt; Bronze. Combination chests need the code; skip them unless you have it.</li>
      <li><b>Avoid Santa and the Grinch</b> (pulsing rings). They roam the map and go after your keys and tickets.</li>
    </ul>
    <h4>Walking efficiently</h4>
    <ul>
      <li>Use big, open maps with few walls and buildings. Items can spawn on player-made maps too, not just the official one.</li>
      <li>Check the <b>Nearby</b> tab: chests first, then keys, then gifts. Don't walk 20 tiles for a plain gift when the map is empty.</li>
      <li>Several shorter sessions spread over the event beat one marathon. A daily drop cap was reported in 2025 (not officially confirmed). If finds suddenly stop, come back tomorrow.</li>
    </ul>
    <h4>Turning loot into money</h4>
    <ul>
      <li>Add an API key in Settings and press <b>Load prices</b> to see what your haul is worth.</li>
      <li>Prices usually dip while everyone dumps loot during the event. Sell common junk early and hold the rarer stuff until the flood passes.</li>
      <li>Keep a few event items if you collect for museum sets or awards.</li>
    </ul>
    <div class="tct-dim">The event normally runs about the last 2–3 weeks of December. Day 1 opens in a random slot between 10:00 and 16:00 TCT. Rules can change each year, so check the in-game news.</div>`;

  const TABS = [["today", "Today"], ["nearby", "Nearby"], ["loot", "Loot"], ["guide", "Guide"], ["faction", "Faction"], ["settings", "Settings"]];
  const MARK_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 12 8 6l6 6" fill="none" stroke="#d6a94f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 14.5 8 11l3.5 3.5" fill="none" stroke="#b3241a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8" cy="2.6" r="1.6" fill="#d6a94f"/></svg>`;
  const FACTION = { name: "The Rising", id: 54645, site: "https://web-production-91e0d.up.railway.app", torn: "https://www.torn.com/factions.php?step=profile&ID=54645" };

  let panel, flashMsg = "", flashTimer = 0;
  function flash(msg) {
    flashMsg = msg;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { flashMsg = ""; scheduleRender(); }, 5000);
    scheduleRender();
  }

  let renderQueued = false;
  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    setTimeout(() => { renderQueued = false; render(); }, 30);
  }

  // Hide the panel in the map editor / "my maps" pages, where it's just in the way.
  function updateVisibility() {
    if (!panel) return;
    const editor = /mapeditor|parametereditor|mymaps/i.test(location.href);
    panel.style.display = editor ? "none" : "";
  }

  // ---- big map: the map pops out in the middle of the screen, scaled up. Arrow keys / WASD still walk. ----
  const mapEl = () => document.querySelector(".ct-user-wrap");

  function applyBigMap() {
    const el = mapEl(), on = !!store.ui.bigMap;
    const btn = panel && panel.querySelector(".tct-hbtn");
    if (btn) { btn.classList.toggle("on", on); btn.textContent = on ? "Close map" : "Big map"; }
    if (!on) {
      document.documentElement.classList.remove("tct-bigmap");
      if (el) { el.style.removeProperty("--tct-s"); el.style.removeProperty("width"); el.style.removeProperty("height"); }
      return;
    }
    if (!el) { store.ui.bigMap = false; applyBigMap(); flash("Couldn't find the map on this page."); return; }
    if (!document.documentElement.classList.contains("tct-bigmap")) {
      // Freeze the map at its normal size before it leaves the page layout, so it doesn't collapse.
      const r = el.getBoundingClientRect();
      if (r.width > 0) { el.style.width = r.width + "px"; el.style.height = r.height + "px"; }
      document.documentElement.classList.add("tct-bigmap");
    }
    const w = el.offsetWidth || 330, h = el.offsetHeight || 330;
    const fit = Math.max(1, Math.min((window.innerWidth * 0.94) / w, (window.innerHeight * 0.94) / h));
    const want = store.settings.mapScale;
    el.style.setProperty("--tct-s", String(want > 0 ? Math.min(want, fit) : fit));
  }

  function toggleBigMap(force) {
    store.ui.bigMap = typeof force === "boolean" ? force : !store.ui.bigMap;
    save(); applyBigMap(); render();
  }

  function onBigMapKey(e) {
    if (!store.settings.mapKey || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if (typing) return;
    if (e.key === "Escape" && store.ui.bigMap) { toggleBigMap(false); }
    else if (e.key === "m" || e.key === "M") { toggleBigMap(); }
  }

  function buildUI() {
    if (document.getElementById("tct-panel")) return;
    applyStyles();

    panel = document.createElement("div");
    panel.id = "tct-panel";
    panel.innerHTML = `
      <div class="tct-head" title="Drag to move · click to collapse">
        <span class="tct-mark">${MARK_SVG}</span>
        <span class="tct-title"><b>The Rising</b><i>Christmas Town</i></span>
        <span class="tct-sum"></span>
        <button class="tct-hbtn" data-act="bigmap" title="Make the map bigger (M)">Big map</button>
      </div>
      <div class="tct-tabs">
        ${TABS.map(([k, label]) => `<button data-tab="${k}">${label}</button>`).join("")}
      </div>
      <div class="tct-body"></div>`;
    document.body.appendChild(panel);

    setupDrag(panel.querySelector(".tct-head"));
    window.addEventListener("resize", applyPos);
    panel.querySelector(".tct-hbtn").addEventListener("click", (e) => { e.stopPropagation(); toggleBigMap(); });
    window.addEventListener("keydown", onBigMapKey, true);
    window.addEventListener("resize", () => { if (store.ui.bigMap) applyBigMap(); });
    panel.querySelector(".tct-tabs").addEventListener("click", (e) => {
      const t = e.target.closest("button[data-tab]");
      if (t) { store.ui.tab = t.dataset.tab; save(); render(); }
    });
    // Hide item pictures that fail to load. (Inline handler attributes are blocked by the Torn page content security policy.)
    panel.querySelector(".tct-body").addEventListener("error", (e) => { if (e.target && e.target.tagName === "IMG") e.target.style.display = "none"; }, true);
    panel.querySelector(".tct-body").addEventListener("click", onBodyClick);
    panel.querySelector(".tct-body").addEventListener("change", onBodyChange);

    const mo = new MutationObserver((recs) => {
      if (recs.every((r) => panel.contains(r.target))) return;
      clearTimeout(mo.t); mo.t = setTimeout(() => { paintMap(); if (store.ui.tab === "nearby" && !state.items.length) scheduleRender(); }, 80);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    setInterval(() => {
      const el = panel.querySelector(".tct-clock");
      if (el) el.textContent = clockText();
    }, 1000);
    window.addEventListener("hashchange", updateVisibility);
    updateVisibility();
    render();
    showGameBox();
    if (store.ui.bigMap) setTimeout(applyBigMap, 600);   // reopen big if it was left on
  }

  // ---- moving the panel: drag the red header (mouse or finger). A short tap still collapses it. ----
  function applyPos() {
    if (!panel) return;
    const p = store.ui.pos;
    if (!p) { panel.style.left = panel.style.top = ""; panel.style.right = panel.style.bottom = ""; return; }
    const w = panel.offsetWidth || 340, h = panel.offsetHeight || 40;
    const x = Math.min(Math.max(0, p.x), Math.max(0, window.innerWidth - w));
    const y = Math.min(Math.max(0, p.y), Math.max(0, window.innerHeight - h));
    panel.style.left = x + "px"; panel.style.top = y + "px";
    panel.style.right = "auto"; panel.style.bottom = "auto";
  }

  function setupDrag(head) {
    let start = null, moved = false;
    head.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest && e.target.closest(".tct-hbtn")) return;   // the Big map button is a button, not a drag handle
      const r = panel.getBoundingClientRect();
      start = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, id: e.pointerId };
      moved = false;
      try { head.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
    });
    head.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.px, dy = e.clientY - start.py;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 6) return;   // small wobble = still a tap
      moved = true;
      panel.classList.add("tct-dragging");
      store.ui.pos = { x: start.x + dx, y: start.y + dy };
      applyPos();
      e.preventDefault();
    });
    const finish = (e) => {
      if (!start || (e && e.pointerId !== start.id)) return;
      panel.classList.remove("tct-dragging");
      if (moved) {
        const r = panel.getBoundingClientRect();
        store.ui.pos = { x: Math.round(r.left), y: Math.round(r.top) };   // save the clamped spot
        save();
      } else if (e && e.type === "pointerup") {
        store.ui.collapsed = !store.ui.collapsed; save(); render();
      }
      start = null;
    };
    head.addEventListener("pointerup", finish);
    head.addEventListener("pointercancel", finish);
  }

  function clockText() {
    const now = new Date();
    const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    const s = Math.max(0, Math.floor((next - now.getTime()) / 1000));
    const hh = String(Math.floor(s / 3600)).padStart(2, "0"), mm = String(Math.floor(s / 60) % 60).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
    return `TCT ${now.toISOString().slice(11, 19)} · daily reset in ${hh}:${mm}:${ss}`;
  }

  function onBodyClick(e) {
    const g = e.target.closest("[data-game]");
    if (g) {
      // Manual override: cycle not played → played → won → not played
      const d = today(), k = g.dataset.game;
      const cur = d.games[k] || { played: false, won: false };
      d.games[k] = cur.won ? { played: false, won: false } : cur.played ? { played: true, won: true } : { played: true, won: false };
      save(); render(); return;
    }
    const act = e.target.closest("[data-act]");
    if (!act) return;
    const a = act.dataset.act;
    if (a === "lootToday") { store.ui.lootView = "today"; save(); render(); }
    else if (a === "lootAll") { store.ui.lootView = "all"; save(); render(); }
    else if (a === "prices") loadPrices();
    else if (a === "bigmap") toggleBigMap();
    else if (a === "mapsize") { store.settings.mapScale = Number(act.dataset.v) || 0; save(); if (store.ui.bigMap) applyBigMap(); else toggleBigMap(true); render(); }
    else if (a === "testBeep") chirp(true);
    else if (a === "resetPos") { store.ui.pos = null; save(); applyPos(); }
    else if (a === "resetColors") {
      store.settings.colors = { ...DEFAULTS.settings.colors }; save(); applyStyles(); render();
    } else if (a === "copySummary") {
      copySummary(act);
    } else if (a === "export") {
      const blob = new Blob([JSON.stringify(store, (k, v) => (k === "apiKey" || k === "itemDb" ? undefined : v), 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "ct-helper-" + tctDate() + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    } else if (a === "resetToday") {
      if (confirm("Clear today's checklist and loot counts?")) { delete store.days[tctDate()]; save(); render(); }
    } else if (a === "resetAll") {
      if (confirm("Clear ALL The Rising extension data (loot history, checklists)? Settings and API key are kept.")) {
        store.days = {}; store.loot = {}; save(); render();
      }
    }
  }

  // A short plain-text recap of today's Christmas Town, ready to paste into Discord.
  function summaryText() {
    const d = today();
    const played = Object.entries(d.games || {}).filter(([, g]) => g && (g.played || g.won));
    const won = played.filter(([, g]) => g.won).length;
    const loot = Object.entries(d.loot || {}).map(([k, n]) => {
      const meta = store.loot[k] || { name: k };
      const unit = meta.id && store.itemDb && store.itemDb[meta.id] ? store.itemDb[meta.id][1] : null;
      return { name: meta.name, n, total: unit ? unit * n : 0 };
    }).sort((a, b) => b.total - a.total || b.n - a.n);
    const value = loot.reduce((s, r) => s + r.total, 0);
    const lines = [
      "🎄 Christmas Town " + tctDate(),
      "Minigames: " + played.length + " played, " + won + " won",
      "Steps: " + d.steps.toLocaleString("en-US") + " · Finds: " + d.finds.toLocaleString("en-US"),
    ];
    if (loot.length) lines.push("Loot: " + loot.slice(0, 8).map((r) => r.n + "× " + r.name).join(", ") + (loot.length > 8 ? " …" : ""));
    if (value > 0) lines.push("Estimated value: " + fmtMoney(value));
    return lines.join("\n");
  }

  function copySummary(btn) {
    const text = summaryText();
    const done = (ok) => { const old = btn.textContent; btn.textContent = ok ? "Copied!" : "Copy failed"; setTimeout(() => { btn.textContent = old; }, 1500); };
    try {
      navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    } catch (e) { done(false); }
  }

  function onBodyChange(e) {
    const t = e.target, n = t.name || "", s = store.settings;
    if (n === "highlight") { s.highlight = t.checked; if (t.checked) paintMap(); }
    else if (n.startsWith("hl:")) s.hl[n.slice(3)] = t.checked;
    else if (n.startsWith("color:")) s.colors[n.slice(6)] = safeColor(t.value, s.colors[n.slice(6)]);
    else if (n.startsWith("game:")) {
      s.games[n.slice(5)] = t.checked;
    }
    else if (n === "vignette") s.clearVignette = t.checked;
    else if (n === "mapKey") s.mapKey = t.checked;
    else if (n === "chirp") s.chirp = t.checked;
    else if (n === "chirpFor") s.chirpFor = t.value === "any" ? "any" : "chests";
    else if (n === "apiKey") s.apiKey = t.value.trim();
    else if (n === "words") store.customWords = t.value;
    save();
    applyStyles();
  }

  function render() {
    if (!panel) return;
    panel.classList.toggle("tct-collapsed", !!store.ui.collapsed);
    setTimeout(applyPos, 0);   // keep it on screen after it grows (e.g. expanding at the bottom edge)
    for (const b of panel.querySelectorAll(".tct-tabs button")) b.classList.toggle("on", b.dataset.tab === store.ui.tab);
    const d = today();
    const won = GAMES.filter((g) => d.games[g.key] && d.games[g.key].won).length +
      Object.keys(d.games).filter((k) => !GAMES.some((g) => g.key === k) && d.games[k].won).length;
    const chests = state.items.filter((i) => i.kind === "chest").length;
    panel.querySelector(".tct-sum").textContent = `🎟 ${Math.min(won, COUPONS_PER_DAY)}/${COUPONS_PER_DAY}` + (chests ? ` · 📦 ${chests}` : "") + ` · 🎁 ${d.finds}`;
    if (store.ui.collapsed) return;

    const body = panel.querySelector(".tct-body");
    // Don't clobber a field the user is typing in.
    if (body.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const tab = store.ui.tab;
    body.innerHTML =
      (tab === "today" ? renderToday(d, won)
        : tab === "nearby" ? renderNearby() + renderMapControls()
          : tab === "loot" ? renderLoot(d)
            : tab === "guide" ? GUIDE_HTML
              : tab === "faction" ? renderFaction(d)
                : renderSettings()) +
      `<div class="tct-flash">${esc(flashMsg)}</div>`;
  }

  function renderFaction(d) {
    return `
      <h4>The Rising</h4>
      <div class="tct-dim">Faction tools and links. Your Christmas Town numbers stay in this browser unless you copy them out yourself.</div>
      <a class="tct-link" href="${FACTION.site}/dashboard" target="_blank" rel="noopener noreferrer"><span>Faction site<br><small>Dashboard, war, chains, bank, games</small></span><span>↗</span></a>
      <a class="tct-link" href="${FACTION.site}/extension" target="_blank" rel="noopener noreferrer"><span>Extension page<br><small>Updates and install help</small></span><span>↗</span></a>
      <a class="tct-link" href="${FACTION.torn}" target="_blank" rel="noopener noreferrer"><span>Faction on Torn<br><small>Profile page</small></span><span>↗</span></a>
      <h4>Share your day</h4>
      <div class="tct-dim">Today: ${d.steps.toLocaleString("en-US")} steps, ${d.finds.toLocaleString("en-US")} finds.</div>
      <button class="tct-btn" data-act="copySummary">Copy summary for Discord</button>`;
  }

  function renderToday(d, won) {
    const pct = Math.min(100, (won / COUPONS_PER_DAY) * 100);
    const extraKeys = Object.keys(d.games).filter((k) => !GAMES.some((g) => g.key === k));
    const rows = [...GAMES.map((g) => g.key), ...extraKeys].map((k) => {
      const s = d.games[k] || {};
      const icon = s.won ? "✅" : s.played ? "🟡" : "⬜";
      const meta = GAMES.find((g) => g.key === k) || {};
      const helped = meta.assist && assistOn(k) ? ` <span class="tct-dim" title="Helper on">🤖</span>` : "";
      return `<tr class="tct-game" data-game="${esc(k)}" title="${esc(meta.tip || "")}"><td>${icon}</td><td>${esc(gameName(k))}${helped}</td><td class="n tct-dim">${s.won ? "won" : s.played ? "played" : ""}</td></tr>`;
    }).join("");
    const todo = [];
    if (won < COUPONS_PER_DAY) todo.push(`Win ${COUPONS_PER_DAY - won} more different minigame${COUPONS_PER_DAY - won === 1 ? "" : "s"} for coupons (🤖 = helper does the hard part).`);
    else todo.push("All 5 coupons banked today. Now just walk and loot.");
    todo.push("Got Christmas Bucks? Save up for speed ornaments in the Ornaments Shop (Snowshoes 30 first).");
    if (state.items.some((i) => i.kind === "chest")) todo.push("There's a chest on screen. Check the Nearby tab.");
    const keys = state.keys.length ? state.keys.map((k) => `${esc(k.name)} ×${k.qty}`).join(", ") : "<span class=\"tct-dim\">— (shown after the map loads)</span>";
    const mods = state.mods.spawn === null ? "<span class=\"tct-dim\">— (shown after the map loads)</span>"
      : `spawn +${state.mods.spawn}% · speed +${state.mods.speed}%`;
    return `
      <div class="tct-dim tct-clock">${clockText()}</div>
      <h4>What to do now</h4><ul>${todo.map((t) => `<li>${t}</li>`).join("")}</ul>
      <h4>Prize coupons today: ${Math.min(won, COUPONS_PER_DAY)} / ${COUPONS_PER_DAY}</h4>
      <div class="tct-bar"><i style="width:${pct}%"></i></div>
      <table>${rows}</table>
      <div class="tct-dim">Ticks itself when you play or win. Tap a row to fix it by hand.</div>
      <h4>You</h4>
      <div class="tct-row"><span>Ornaments</span><span>${mods}</span></div>
      <div class="tct-row"><span>Keys</span><span>${keys}</span></div>
      <div class="tct-row"><span>Steps today</span><span>${d.steps.toLocaleString()}</span></div>
      <div class="tct-row"><span>Finds today</span><span>${d.finds.toLocaleString()}</span></div>`;
  }

  const NO_DATA_HINT = `<div class="tct-dim" style="margin-top:6px">⚠ The helper hasn't received any Christmas Town data yet, so Nearby, Hangman,
    Word Fixer and Garland can't work. Reload the page (F5). If it stays like this: Chrome → Extensions → your script
    manager → Details → turn on <b>Allow user scripts</b>; and make sure you're on the latest version of this script.</div>`;

  function renderMapControls() {
    const on = !!store.ui.bigMap, sc = store.settings.mapScale;
    const sizes = [[0, "Fit"], [1.5, "1.5×"], [2, "2×"], [3, "3×"]];
    return `<h4>Map size</h4>
      <button class="tct-btn ${on ? "red" : ""}" data-act="bigmap">${on ? "Back to normal size" : "Big map"}</button>
      <div class="tct-opt">Size ${sizes.map(([v, l]) => `<button class="tct-btn ${sc === v ? "" : "off"}" data-act="mapsize" data-v="${v}">${l}</button>`).join("")}</div>
      <div class="tct-dim">Press <b>M</b> to switch, <b>Esc</b> to close. Walking keys still work while it's big.</div>`;
  }

  function renderNearby() {
    if (!state.items.length) {
      // Fallback: read what's drawn on the map (no coordinates, but still useful).
      const onScreen = [...document.querySelectorAll(".items-layer .ct-item img")].map((img) => classify(img.src))
        .sort((a, b) => a.rank - b.rank);
      const hint = net.n ? "" : NO_DATA_HINT;
      if (!onScreen.length) return `<div class="tct-dim">Nothing in view. Keep walking. Highlights show up on the map as soon as something spawns.</div>` + hint;
      return `<div class="tct-dim">On screen now (look for the glowing rings):</div>
        <table>${onScreen.map((i) => `<tr><td class="c-${i.cls}">${esc(i.name)}</td></tr>`).join("")}</table>` + hint;
    }
    const P = state.pos;
    const list = state.items.map((i) => ({ ...i, dist: P ? Math.max(Math.abs(i.x - P.x), Math.abs(i.y - P.y)) : null }))
      .sort((a, b) => a.rank - b.rank || (a.dist ?? 0) - (b.dist ?? 0));
    const chests = list.filter((i) => i.kind === "chest").length;
    return `<div class="tct-dim">${chests} chest${chests === 1 ? "" : "s"} · ${list.length - chests} other</div>
      <table>${list.map((i) => `<tr><td class="c-${i.cls}">${esc(i.name)}</td><td class="n">(${i.x}, ${i.y})</td>` +
      `<td class="n tct-dim">${i.dist == null ? "" : i.dist + " step" + (i.dist === 1 ? "" : "s")}</td></tr>`).join("")}</table>
      ${P ? `<div class="tct-dim">You: (${P.x}, ${P.y})</div>` : `<div class="tct-dim">Coordinates are map tiles. Look for the glowing rings.</div>`}`;
  }

  function renderLoot(d) {
    const all = store.ui.lootView === "all";
    const src = all ? Object.fromEntries(Object.entries(store.loot).map(([k, v]) => [k, v.n])) : d.loot;
    const rows = Object.entries(src).map(([k, n]) => {
      const meta = store.loot[k] || { name: k };
      const unit = meta.id && store.itemDb && store.itemDb[meta.id] ? store.itemDb[meta.id][1] : null;
      return { id: meta.id, name: meta.name, n, unit, total: unit ? unit * n : 0 };
    }).sort((a, b) => b.total - a.total || b.n - a.n);
    const sum = rows.reduce((s, r) => s + r.total, 0);
    const itemRows = rows.filter((r) => r.id);
    const itemCount = itemRows.reduce((s, r) => s + r.n, 0);
    const priced = !!store.itemDb;
    const age = store.itemDbAt ? Math.round((Date.now() - store.itemDbAt) / 3600000) : null;
    const img = (id) => (/^\d+$/.test(String(id)) ? `<img src="/images/items/${id}/small.png" alt="" loading="lazy">` : "");
    return `
      <div><button class="tct-btn ${all ? "off" : ""}" data-act="lootToday">Today</button><button class="tct-btn ${all ? "" : "off"}" data-act="lootAll">Whole event</button>
      <button class="tct-btn" data-act="prices">Load prices</button></div>
      ${priced ? `<h4>Estimated value: ${fmtMoney(sum)}</h4>
        <div class="tct-dim">${itemCount} items${itemCount ? ` · avg ${fmtMoney(sum / itemCount)} each` : ""} · prices from ${age === 0 ? "<1" : age} h ago. Bucks, coupons and ornaments aren't valued.</div>`
        : `<div class="tct-dim">Add an API key in Settings, then press Load prices to see values.</div>`}
      ${rows.length ? `<table>${rows.map((r) => `<tr><td>${img(r.id)}</td><td>${esc(r.name)}</td><td class="n">×${r.n}</td>` +
        `<td class="n tct-dim">${r.unit ? fmtMoney(r.unit) : ""}</td><td class="n">${r.unit ? fmtMoney(r.total) : ""}</td></tr>`).join("")}</table>`
        : `<div class="tct-dim" style="margin-top:6px">No loot recorded ${all ? "yet" : "today"}.</div>`}`;
  }

  function renderSettings() {
    const s = store.settings;
    const chk = (name, on) => `<input type="checkbox" name="${name}" ${on ? "checked" : ""}>`;
    return `
      <h4>Map highlights</h4>
      <div class="tct-opt"><label>${chk("highlight", s.highlight)} Highlights on</label></div>
      ${HL_TYPES.map((t) => `<div class="tct-opt"><label>${chk("hl:" + t.k, s.hl[t.k])} ${esc(t.label)}</label>` +
        `<input type="color" name="color:${t.k}" value="${esc(safeColor(s.colors[t.k], t.color))}"></div>`).join("")}
      <button class="tct-btn off" data-act="resetColors">Reset colours</button>
      <div class="tct-opt"><label>${chk("vignette", s.clearVignette)} Remove the dark edge shading on the map</label></div>
      ${renderMapControls()}
      <div class="tct-opt"><label>${chk("mapKey", s.mapKey)} M and Esc keys control the big map</label></div>
      <h4>Panel</h4>
      <div class="tct-dim">Drag the red header to move this panel. Click it to collapse.</div>
      <button class="tct-btn off" data-act="resetPos">Reset panel position</button>
      <h4>Beep</h4>
      <div class="tct-opt"><label>${chk("chirp", s.chirp)} Beep when something spawns (max once a minute)</label></div>
      <div class="tct-opt">for <select name="chirpFor"><option value="chests" ${s.chirpFor !== "any" ? "selected" : ""}>chests &amp; keys</option>` +
      `<option value="any" ${s.chirpFor === "any" ? "selected" : ""}>anything</option></select><button class="tct-btn off" data-act="testBeep">Test</button></div>
      <h4>Minigame helpers</h4>
      ${GAMES.filter((g) => g.assist).map((g) => `<div class="tct-opt"><label>${chk("game:" + g.key, assistOn(g.key))} <b>${esc(g.name)}</b>: ${esc(g.assist)}</label></div>`).join("")}
      <div class="tct-dim">Picture assists (Wreath, Snowball, Santa Claws) take effect immediately. The others start with the next game.</div>
      <h4>Torn API key (optional, for loot prices)</h4>
      <input type="password" name="apiKey" value="${esc(s.apiKey)}" placeholder="16 characters, Public access is enough" autocomplete="off">
      <div class="tct-dim">Only sent to api.torn.com, and only when you press Load prices. Stored in this browser only.</div>
      <h4>Extra words for Hangman / Word Fixer</h4>
      <textarea name="words" placeholder="one per line, e.g. snow globe">${esc(store.customWords)}</textarea>
      <h4>Data</h4>
      <button class="tct-btn" data-act="export">Export JSON</button>
      <button class="tct-btn red" data-act="resetToday">Reset today</button>
      <button class="tct-btn red" data-act="resetAll">Reset all</button>
      <div class="tct-dim" style="margin-top:6px">v${VERSION}. Never moves, opens chests or plays moves for you.</div>
      <div class="tct-dim">Game data: ${net.n ? `${net.n} response${net.n === 1 ? "" : "s"} read, last ${Math.round((Date.now() - net.last) / 1000)}s ago (${esc(net.q)})` : "<b>none received yet</b>"}</div>
      ${net.n ? "" : NO_DATA_HINT}`;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", buildUI);
  else buildUI();
  }
})();
