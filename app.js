/* ============================================================
   Melo v3.6 "Daylight Round" application (audit 001 fixes 1-11)
   Views: Home (brief + dashboard), Inbox/Folders, Settings
   Multi-account identity, category wash engine, smart composer
   (templates + smart fields, schedule send, drive mentions,
   corrections, snippets, dictation), expandable sidebar,
   compose-position control, squircle roundness dial.
   Data in data.js, local agent in agent.js
   ============================================================ */
import { Agent } from "./agent.js";

const D = window.MELO_DATA;
const LS_KEY = "melo_state_v3";

/* ---------------- state ---------------- */
const DEFAULTS = {
  theme: "light",
  inboxMode: "unified",     // unified | both | accounts
  route: "home",
  folder: "inbox",
  acct: "all",
  cat: "all",
  q: "",
  aiOn: true,
  onboarded: false,
  washIntensity: 1,
  catHues: {},
  hiddenAccts: [],
  sidebarExpanded: true,
  composePos: "both",        // topbar | sidebar | floating | both
  roundness: "squircle",     // standard | squircle | max
  widgets: { cal: true, radar: true, day: true },
  calOffset: 0,              // month paging for the mini calendar
  modelState: "none",
  modelProgress: 0,
  wispr: "disconnected",
  syncIssue: true,
  syncing: false,
  loading: false,
  notif: { quiet: true, nudges: true, sound: false },
  read: {}, star: {}, flagged: {}, archived: {},
  log: [
    { t: "08:12", what: "Morning brief created, 3 items flagged for you" },
    { t: "08:12", what: "News sorted out of your way (2 items)" }
  ]
};
let S;
try { S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(LS_KEY) || "{}")); }
catch (e) { S = Object.assign({}, DEFAULTS); }
S.widgets = Object.assign({}, DEFAULTS.widgets, S.widgets || {});
S.notif = Object.assign({}, DEFAULTS.notif, S.notif || {});
const save = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {} };

/* ---------------- helpers ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function rgba(hex, a) {
  let h = String(hex || "#888888").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function shade(hex, amt) {
  let h = String(hex || "#888888").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `#${((1 << 24) + (f((n >> 16) & 255) << 16) + (f((n >> 8) & 255) << 8) + f(n & 255)).toString(16).slice(1)}`;
}
const cat = (id) => D.categories.find((c) => c.id === id) || D.categories[0];
const catHue = (id) => S.catHues[id] || cat(id).hue;
const acct = (id) => D.accounts.find((a) => a.id === id) || D.accounts[0];
const isDark = () => S.theme === "dark" ||
  (S.theme === "system" && typeof matchMedia === "function" &&
   matchMedia("(prefers-color-scheme: dark)").matches);
function applyTheme() {
  document.documentElement.dataset.theme = isDark() ? "dark" : "light";
}
if (typeof matchMedia === "function") {
  try {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (S.theme === "system") { applyTheme(); renderChrome(); renderView(); }
    });
  } catch (e) { /* older webviews */ }
}
const washA = (catId) => (isDark() ? 0.20 : 0.13) * S.washIntensity * (catId === "news" ? 0.6 : 1);
/* measured AA text colour on category washes (R-25, see audit 001) */
const tagColor = (hue) => shade(hue, isDark() ? 70 : -65);
/* measured: white icon on tile needs a darker hue (>=3:1 graphics) */
const tileBg = (hue) => shade(hue, -30);

/* icons */
const ICONS = {
  home: '<path d="M4 11l8-7 8 7v8a2 2 0 0 1-2 2h-4v-6h-4v6H6a2 2 0 0 1-2-2z"/>',
  inbox: '<path d="M4 5h16v10h-5l-3 3-3-3H4z"/><path d="M4 15l2-6h12l2 6"/>',
  star: '<path d="M12 3.6l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.4l3 1.8"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  send: '<path d="M4 12l16-7-6 16-2.5-6.5z"/><path d="M11.5 14.5L20 5"/>',
  edit: '<path d="M5 19h3l9.5-9.5-3-3L5 16z"/><path d="M14.5 6.5l3 3"/>',
  archive: '<rect x="4" y="5" width="16" height="4" rx="1.5"/><path d="M5.5 9v8.5A2.5 2.5 0 0 0 8 20h8a2.5 2.5 0 0 0 2.5-2.5V9"/><path d="M10 13h4"/>',
  trash: '<path d="M6 8h12l-1 11a2 2 0 0 1-2 1.8H9A2 2 0 0 1 7 19z"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 8h16"/>',
  alert: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5M12 16h.01"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5 6 6 0 0 0 19 14.5z"/>',
  bell: '<path d="M6 10a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  help: '<circle cx="12" cy="12" r="8"/><path d="M9.8 9.5a2.3 2.3 0 1 1 3.4 2c-.8.5-1.2 1-1.2 2M12 16.5h.01"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  chevronL: '<path d="M14 6l-6 6 6 6"/>',
  chevronR: '<path d="M10 6l6 6-6 6"/>',
  mic: '<rect x="9" y="4" width="6" height="11" rx="3"/><path d="M6 12a6 6 0 0 0 12 0M12 18v3"/>',
  sparkle: '<path d="M12 4l1.8 4.6L18.5 10l-4.7 1.4L12 16l-1.8-4.6L5.5 10l4.7-1.4z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  folder: '<path d="M4 7a2 2 0 0 1 2-2h3.5l2 2.5H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
  drive: '<path d="M9 4h6l6 10-3 5H6l-3-5z"/><path d="M9 4L3 14h6l6-10zM9 14h12"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.5 1.5M16.2 16.2l1.5 1.5M6.3 17.7l1.5-1.5M16.2 7.8l1.5-1.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  undo: '<path d="M8 10H4V6"/><path d="M4.5 10a8 8 0 1 1 2 8"/>',
  refresh: '<path d="M19 8a8 8 0 1 0 1 6"/><path d="M19 4v4h-4"/>',
  mail: '<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M4.5 7.5L12 13l7.5-5.5"/>',
  user: '<circle cx="12" cy="9" r="3.2"/><path d="M5.5 19a6.5 6.5 0 0 1 13 0"/>',
  share: '<circle cx="7" cy="12" r="2.2"/><circle cx="17" cy="7" r="2.2"/><circle cx="17" cy="17" r="2.2"/><path d="M9 11l6-3M9 13l6 3"/>',
  menu: '<path d="M5 8h14M5 12h14M5 16h14"/>',
  file: '<path d="M7 4h7l4 4v12H7z"/><path d="M14 4v4h4"/>',
  chart: '<path d="M5 19V9M10 19V5M15 19v-7M20 19v-4"/>',
  layers: '<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 16l8 4 8-4"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-2.8 8-7 10-4.2-2-7-5.5-7-10V6z"/>',
  info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>'
};
function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* toasts + log */
function toast(msg, undoFn) {
  const root = $("#toasts");
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<span>${esc(msg)}</span>`;
  if (undoFn) {
    const b = document.createElement("button");
    b.className = "undo"; b.textContent = "Undo";
    b.setAttribute("aria-label", "Undo last change");
    b.onclick = () => { undoFn(); t.remove(); };
    t.appendChild(b);
  }
  root.appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 200); }, undoFn ? 6500 : 3200);
}
function logAction(what) {
  const t = new Date();
  S.log.unshift({ t: `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`, what });
  S.log = S.log.slice(0, 24); save();
}

/* ---- animated exits + anchored overlays (apple-design A1/A4) ---- */
function dismissOverlay(target) {
  const el = typeof target === "string" ? $(target) : target;
  if (!el) return;
  el.classList.add("out");
  setTimeout(() => el.remove(), 170);
}
function closeModalAnimated() {
  const root = $("#modal-root");
  if (!root) return;
  if (!root.firstChild) return;
  root.querySelectorAll(".overlay").forEach((o) => o.classList.add("out"));
  setTimeout(() => { root.innerHTML = ""; }, 190);
}
function anchorModal() {
  const trig = window.__meloLastTrigger;
  let ox = "50%", oy = "55%";
  if (trig && trig.getBoundingClientRect) {
    const r = trig.getBoundingClientRect();
    if (r.width) {
      ox = Math.max(2, Math.min(98, ((r.left + r.width / 2) / window.innerWidth) * 100)).toFixed(1) + "%";
      oy = Math.max(2, Math.min(98, ((r.top + r.height / 2) / window.innerHeight) * 100)).toFixed(1) + "%";
    }
  }
  $$("#modal-root .overlay > .modal").forEach((m) => { m.style.transformOrigin = ox + " " + oy; });
}
/* ---- runtime visual guard (gstack B1: catch layout issues jsdom cannot) ---- */
function visualGuard() {
  try {
    const issues = [];
    document.querySelectorAll(".sidebar, .topbar, .view-inner, .stats, .set-row, .needs").forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) issues.push("overflow-x in ." + (el.className || "?"));
    });
    document.querySelectorAll("button, a").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.width < 40 || r.height < 40) &&
          !el.classList.contains("swatch") && !el.classList.contains("x")) {
        issues.push("small target " + (el.className || el.tagName) + " " + Math.round(r.width) + "x" + Math.round(r.height));
      }
    });
    if (issues.length) console.warn("[melo visual guard]", issues.slice(0, 12));
  } catch (e) {}
}

/* ---------------- data access ---------------- */
function mailList() {
  let list = D.emails.slice();
  const route = S.route;
  if (route === "home") list = list.filter((e) => e.folder === "inbox");
  else if (route === "folder:starred") list = list.filter((e) => e.starred || S.star[e.id]);
  else if (route.startsWith("folder:")) list = list.filter((e) => e.folder === route.slice(7));
  else if (route === "inbox") list = list.filter((e) => e.folder === "inbox");
  if (S.acct !== "all") list = list.filter((e) => e.accountId === S.acct);
  else list = list.filter((e) => !S.hiddenAccts.includes(e.accountId));
  if (S.cat !== "all") list = list.filter((e) => e.category === S.cat);
  if (S.q.trim()) {
    const q = S.q.toLowerCase();
    list = list.filter((e) => (e.subject + " " + e.fromName + " " + e.preview).toLowerCase().includes(q));
  }
  return list;
}
function folderCount(fid) {
  return D.emails.filter((e) => {
    const ok = fid === "starred" ? (e.starred || S.star[e.id]) : e.folder === fid;
    return ok && e.unread && !S.hiddenAccts.includes(e.accountId);
  }).length;
}
function acctUnread(id) {
  return D.emails.filter((e) => e.accountId === id && e.folder === "inbox" && e.unread).length;
}
function watchEmails() {
  return (D.watchlist || []).map((id) => D.emails.find((e) => e.id === id)).filter(Boolean);
}

/* ================================================================
   CHROME, expandable sidebar + floating top bar
   ================================================================ */
function renderChrome() {
  applyTheme();
  document.documentElement.dataset.round = S.roundness;
  const app = $(".app");
  if (app) app.dataset.collapsed = S.sidebarExpanded ? "0" : "1";

  /* ---- sidebar ---- */
  const navItem = (route, ic, label, badge = 0) => `
    <button class="folder-item ${S.route === route ? "active" : ""}" data-act="nav:${route}" title="${esc(label)}">
      ${icon(ic, 17)}<span>${esc(label)}</span>
      ${badge ? `<span class="fcount mono">${badge}</span>` : ""}
    </button>`;

  const collapse = (id, title, ic, inner) => `
    <section class="collapse ${S.widgets[id] ? "open" : ""}">
      <button class="collapse-head" data-act="collapse:${id}" aria-expanded="${!!S.widgets[id]}">
        ${icon(ic, 16)}<span class="sb-txt">${esc(title)}</span>
        <span class="chev">${icon("chevron", 15)}</span>
      </button>
      <div class="collapse-body"><div><div class="collapse-inner">${inner}</div></div></div>
    </section>`;

  /* Radar derives from the data watchlist (no invented items) */
  const radarInner = watchEmails().map((e) => `
    <div class="radar-item"><span class="radar-dot" style="background:${catHue(e.category)}"></span>
      <div><div class="who">${esc(e.fromName)}</div><div class="what">${esc(D.watchNotes[e.id] || e.subject)}</div></div></div>`).join("");

  const showComposeSide = S.composePos === "sidebar" || S.composePos === "both";

  $("#sidebar").innerHTML = `
    <div class="sb-head">
      <div class="rail-logo squircle" aria-hidden="true">M</div>
      <div class="sb-brand"><b>Melo</b><span>all your mail, calm</span></div>
      <button class="sb-toggle" data-act="toggle-sidebar"
        aria-label="${S.sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}"
        title="${S.sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}">
        ${icon(S.sidebarExpanded ? "chevronL" : "chevronR", 17)}
      </button>
    </div>

    ${showComposeSide ? `
    <button class="sb-compose" data-act="compose" title="Compose (c)">
      ${icon("plus", 18)}<span class="btn-txt">Compose</span>
    </button>` : ""}

    <nav class="folder-list" aria-label="Mailboxes">
      ${navItem("home", "home", "Home")}
      ${navItem("inbox", "inbox", "Unified inbox", folderCount("inbox"))}
      ${navItem("folder:starred", "star", "Starred")}
      <div class="sb-label">Folders</div>
      ${D.folders.filter((f) => f.id !== "inbox" && f.id !== "starred").map((f) => navItem("folder:" + f.id, f.icon, f.name, folderCount(f.id))).join("")}
    </nav>

    <div class="sb-label">Widgets</div>
    ${collapse("cal", "Calendar", "calendar", miniCalendar())}
    ${collapse("radar", "Radar", "clock", radarInner)}

    <div class="sb-label">Accounts</div>
    <div class="sb-accts">
      <button class="sb-acct ${S.acct === "all" ? "on" : ""}" data-act="acct:all" title="All accounts">
        ${icon("layers", 15)}<span class="an">All accounts</span>
      </button>
      ${D.accounts.map((a) => `
        <button class="sb-acct ${S.acct === a.id ? "on" : ""}" data-act="acct:${a.id}" title="${esc(a.name)} (${esc(a.email)})">
          <span class="adot" style="background:${a.hue}"></span>
          <span class="an">${esc(a.name)}</span>
          ${acctUnread(a.id) ? `<span class="cnt">${acctUnread(a.id)}</span>` : ""}
        </button>`).join("")}
    </div>

    <div class="sb-bottom">
      <button class="sb-user" data-act="nav:settings" title="Settings">
        <div class="avatar" style="background:${acct("acc-personal").hue}">AP</div>
        <div class="sb-user-txt"><b>Alex</b><span>Personal, alex@gmail.com</span></div>
        ${icon("chevronR", 15)}
      </button>
      <button class="sb-acct" data-act="help" title="Help and keyboard shortcuts (?)">
        ${icon("help", 16)}<span class="an">Help</span>
      </button>
    </div>`;

  /* ---- top bar ---- */
  const pill = (id, name, hue) => {
    const on = S.cat === id;
    return `<button class="pill ${on ? "on" : ""}"
      style="${on ? `--pill-bg:${rgba(hue, isDark() ? 0.28 : 0.16)};--pill-bd:${hue};--pill-fg:${tagColor(hue)}` : ""}"
      data-act="cat:${id}" aria-pressed="${on}">
      <span class="pdot" style="background:${hue}"></span>${esc(name)}</button>`;
  };
  const titles = { home: "Today", inbox: "Unified inbox" };
  const title = S.route.startsWith("folder:")
    ? (D.folders.find((f) => "folder:" + f.id === S.route) || { name: "Mail" }).name
    : (titles[S.route] || "Melo");
  const showComposeTop = S.composePos === "topbar" || S.composePos === "both";

  $("#topbar").innerHTML = `
    <div class="tb-title"><span class="crumb">Melo /</span> ${esc(title)}</div>
    <div class="pills" role="tablist" aria-label="Category filters">
      <button class="pill ${S.cat === "all" ? "on" : ""}" data-act="cat:all" aria-pressed="${S.cat === "all"}">All mail</button>
      ${D.categories.map((c) => pill(c.id, c.name, catHue(c.id))).join("")}
    </div>
    <div class="tb-actions">
      <div class="tb-search-wrap">
        ${icon("search", 16)}
        <label class="sr-only" for="tb-search">Search mail</label>
        <input id="tb-search" placeholder="Search mail  ( / )" value="${esc(S.q)}" data-role="search" />
      </div>
      ${S.aiOn ? "" : ""}
      <button class="ai-switch ${S.aiOn ? "on" : ""}" data-act="ai" aria-pressed="${S.aiOn}" title="Toggle Melo AI">
        ${icon("sparkle", 15)} AI <span class="switch ${S.aiOn ? "on" : ""}" aria-hidden="true"></span>
      </button>
      <button class="icon-btn" data-act="bell" aria-label="Notifications" title="Notifications">
        ${icon("bell")}<span class="badge"></span>
      </button>
      ${showComposeTop ? `
        <button class="btn btn-primary btn-nested" data-act="compose" title="Compose (c)">
          <span>Compose</span>
          <span class="nested-ic">${icon("plus", 15)}</span>
        </button>` : ""}
    </div>`;
}

/* mini calendar with month paging (fix 4: buttons really work) */
function miniCalendar() {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth() + (S.calOffset || 0), 1);
  const y = base.getFullYear(), m = base.getMonth();
  const first = base.getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const marks = (S.calOffset || 0) === 0 ? { 15: 1, 16: 1, 20: 1 } : {};
  const monthName = base.toLocaleString("en-US", { month: "short", year: "numeric" });
  let cells = "";
  for (let i = 0; i < first; i++) cells += `<div class="d dim"></div>`;
  for (let d = 1; d <= days; d++) {
    const isToday = (S.calOffset || 0) === 0 && d === now.getDate();
    const cls = ["d", isToday ? "today" : "", marks[d] ? "mark" : ""].join(" ");
    cells += `<div class="${cls}">${d}</div>`;
  }
  return `
    <div class="mini-cal">
      <div class="mini-cal-head">
        <button data-act="cal-prev" aria-label="Previous month">‹</button>
        <span class="mono" style="font-size:12px">${monthName}</span>
        <button data-act="cal-next" aria-label="Next month">›</button>
      </div>
      <div class="mini-cal-grid">
        ${["S", "M", "T", "W", "T", "F", "S"].map((d) => `<div class="dow">${d}</div>`).join("")}
        ${cells}
      </div>
    </div>`;
}

/* ================================================================
   VIEWS
   ================================================================ */
function renderView() {
  const v = $("#view");
  if (S.loading) { v.innerHTML = skeletonView(); return; }
  if (S.route === "home") v.innerHTML = homeView();
  else v.innerHTML = listView();
  if (S.composePos === "floating") {
    v.insertAdjacentHTML("beforeend",
      `<button class="fab" data-act="compose" aria-label="Compose" title="Compose (c)">${icon("edit", 24)}</button>`);
  }
  const ov = document.getElementById("settings-overlay");
  if (ov && ov.classList.contains("open")) renderSettings();
}

function skeletonView() {
  return `<div class="view-inner" aria-busy="true" aria-label="Loading mail">
    <div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div>
  </div>`;
}

/* ---------- home: brief + dashboard (stats derived from data, fix 2) ---------- */
function homeView() {
  const list = mailList();
  const needs = D.emails.filter((e) => e.folder === "inbox" &&
    (e.flagged || (e.category === "urgent" && e.unread)) && !S.hiddenAccts.includes(e.accountId)).slice(0, 3);
  const hour = new Date().getHours();
  const greetWord = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  /* honest numbers: every stat derives from the sample inbox */
  const sortedToday = D.emails.filter((e) => e.folder !== "inbox" && !S.hiddenAccts.includes(e.accountId)).length;
  const slipping = watchEmails().length;
  const stats = [
    { num: String(needs.length).padStart(2, "0"), lbl: "Items need you right now", hue: catHue("urgent"), ic: "alert" },
    { num: String(sortedToday).padStart(2, "0"), lbl: "Mail sorted out of your way", hue: catHue("work"), ic: "inbox" },
    { num: String(slipping).padStart(2, "0"), lbl: "Follow-ups at risk of slipping", hue: catHue("money"), ic: "clock" }
  ];
  const statCards = stats.map((s) => `
    <div class="card stat">
      <div><div class="num">${s.num}</div><div class="lbl">${s.lbl}</div></div>
      <div class="tile squircle" style="background:${tileBg(s.hue)}">${icon(s.ic, 22)}</div>
    </div>`).join("");

  /* activity bars: sample week, honestly labelled (fix 2) */
  const bars = D.weekStats.map((w) => `
    <div class="bar-col">
      <div class="bar ${w.v === 100 ? "hot" : ""}" style="height:${w.v}%">
        <span class="bar-pct">${w.v}%</span>
      </div>
      <div class="bar-d mono">${w.d}</div>
    </div>`).join("");

  /* donut: mail by topic, derived from the live inbox */
  const inbox = D.emails.filter((e) => e.folder === "inbox");
  const total = Math.max(1, inbox.length);
  let accPct = 0;
  const segs = [];
  const legend = [];
  for (const c of D.categories) {
    const n = inbox.filter((e) => e.category === c.id).length;
    if (!n) continue;
    const pct = (n / total) * 100;
    segs.push(`${catHue(c.id)} ${accPct.toFixed(1)}% ${(accPct + pct).toFixed(1)}%`);
    accPct += pct;
    legend.push(`<div class="li"><span class="adot" style="background:${catHue(c.id)}"></span>${esc(c.name)} <b>${Math.round(pct)}%</b></div>`);
  }
  const donut = `<div class="donut" style="background:conic-gradient(${segs.join(",")})"></div>`;

  /* needs-you cards */
  const needCards = needs.map((e) => {
    const c = cat(e.category), hue = catHue(e.category), a = acct(e.accountId);
    return `
    <article class="card need-card" style="--nc:${hue};--nc-soft:${rgba(hue, isDark() ? 0.22 : 0.12)}">
      <span class="need-tag" style="color:${tagColor(hue)}">${icon("alert", 13)} ${esc(c.name)}</span>
      <h3>${esc(e.subject)}</h3>
      <p>${esc(e.preview)}</p>
      <div><span class="acc-chip"><span class="adot" style="background:${a.hue}"></span>${esc(a.name)}</span></div>
      <div class="need-acts">
        <button class="btn btn-primary btn-sm btn-nested" data-act="reply:${e.id}">Reply<span class="nested-ic">${icon("send", 13)}</span></button>
        <button class="btn btn-soft btn-sm" data-act="done:${e.id}">Done</button>
        <button class="btn btn-ghost btn-sm" data-act="later:${e.id}">Later</button>
      </div>
    </article>`;
  }).join("");

  /* nudges: auto-drafts + watchlist follow-ups */
  const nudgeRows = `
    <div class="card nudge">
      <div class="tile" style="background:${tileBg(catHue("work"))}">${icon("edit", 19)}</div>
      <div class="txt"><b>Melo prepared 2 replies while you were away</b>
        <span>Auto-drafts are waiting in Drafts. Nothing was ever sent automatically.</span></div>
      <div class="acts">
        <button class="btn btn-primary btn-sm" data-act="review-drafts">Review drafts</button>
        <button class="btn btn-ghost btn-sm" data-act="dismiss-nudge">Later</button>
      </div>
    </div>
    <div class="card nudge">
      <div class="tile" style="background:${tileBg(catHue("personal"))}">${icon("clock", 19)}</div>
      <div class="txt"><b>Kettle &amp; Co has been waiting since Dec 10</b>
        <span>Quick follow-ups keep freelance work alive. A one-liner is enough.</span></div>
      <div class="acts">
        <button class="btn btn-soft btn-sm" data-act="open:m15">Needs reply</button>
        <button class="btn btn-ghost btn-sm" data-act="later:m15">Snoozed</button>
      </div>
    </div>`;

  const syncErr = S.syncIssue ? `
    <div class="err-card" role="alert">
      ${icon("alert")}
      <div class="msg"><b>Sync paused for School</b><span>The uni.edu server stopped responding at 08:04. Your mail is safe, and we will keep trying.</span></div>
      <button class="btn btn-ghost btn-sm" data-act="retry-sync">${icon("refresh", 15)} Retry</button>
    </div>` : (S.syncing ? `<div class="skel" style="height:56px"></div>` : "");

  return `<div class="view-inner">
    ${syncErr}
    <div class="greet">
      <h1>${greetWord}, Alex!</h1>
      <p>${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}. Your three inboxes, sorted and tinted.</p>
    </div>

    <div class="stats">${statCards}</div>

    <div class="charts">
      <div class="card card-pad">
        <div class="sec-head" style="margin-bottom:0"><h2>Your activity</h2><span class="hint">mail handled this week</span>
          <div class="spacer"></div>
          <span class="acc-chip">Sample week</span>
        </div>
        <div class="bar-chart">${bars}</div>
      </div>
      <div class="card card-pad">
        <div class="sec-head" style="margin-bottom:0"><h2>Mail by topic</h2><span class="hint">live counts</span></div>
        <div class="donut-wrap">${donut}<div class="legend">${legend.join("")}</div></div>
      </div>
    </div>

    <div class="sec-head"><h2>Needs you</h2>
      <span class="hint">${needs.length ? "One decision each, then you are clear." : "Nothing urgent right now."}</span></div>
    <div class="needs">${needCards || `<div class="empty"><div class="big">${icon("check", 26)}</div><h3>All clear right now</h3><p>New urgent mail will appear here first.</p></div>`}</div>

    <div class="sec-head"><h2>Follow-ups &amp; nudges</h2><span class="hint">quiet reminders, never nagging</span></div>
    ${nudgeRows}

    <div class="sec-head"><h2>Latest mail</h2><span class="hint">tinted by category, account on every row</span>
      <div class="spacer"></div>
      <button class="btn btn-ghost btn-sm" data-act="nav:inbox">Open unified inbox</button>
    </div>
    ${rowsHTML(list.slice(0, 6))}
  </div>`;
}

/* ---------- inbox / folders ---------- */
function listView() {
  const list = mailList();
  const name = S.route === "inbox" ? "Unified inbox"
    : (D.folders.find((f) => "folder:" + f.id === S.route) || { name: "Mail" }).name;
  return `<div class="view-inner">
    <div class="sec-head">
      <h2>${esc(name)}</h2>
      <span class="hint">${list.length} message${list.length === 1 ? "" : "s"}${S.acct !== "all" ? " in " + esc(acct(S.acct).name) : ", all accounts"}</span>
      <div class="spacer"></div>
      ${inboxModeSeg()}
    </div>
    ${rowsHTML(list)}
  </div>`;
}

function inboxModeSeg() {
  const seg = (v, lbl, title) =>
    `<button class="${S.inboxMode === v ? "on" : ""}" data-act="set-mode:${v}" title="${title}" aria-pressed="${S.inboxMode === v}">${lbl}</button>`;
  return `<div class="seg" role="group" aria-label="Inbox layout">
    ${seg("unified", "Unified", "One stream across all accounts, identity chips on every row")}
    ${seg("both", "Unified + separate", "The merged stream first, then a section per account")}
    ${seg("accounts", "Separate only", "A section per account, like Outlook")}
  </div>`;
}

function rowsHTML(list) {
  if (!list.length) {
    return `<div class="empty">
      <div class="big">${icon("inbox", 26)}</div>
      <h3>Nothing here</h3>
      <p>${S.q ? "No mail matches your search." : "This view is empty, and that is a good sign."}</p>
      <button class="btn btn-soft" data-act="${S.q ? "clear-search" : "compose"}">${S.q ? "Clear search" : "Write a new email"}</button>
    </div>`;
  }
  if (S.inboxMode === "unified") {
    return `<ul class="mlist">${list.map(rowHTML).join("")}</ul>`;
  }
  const groups = [];
  if (S.inboxMode === "both") {
    groups.push({ name: "All accounts", email: "everything in one stream", hue: "#8A93A6", initials: "All", list });
  }
  D.accounts.forEach((a) => {
    const sub = list.filter((e) => e.accountId === a.id);
    if (sub.length) groups.push({ name: a.name, email: a.email, hue: a.hue, initials: a.initials, list: sub });
  });
  return groups.map((g) => `
    <div class="group-head">
      <span class="avatar" style="width:26px;height:26px;font-size:10px;background:${g.hue}">${esc(g.initials)}</span>
      <b>${esc(g.name)}</b><span class="hint">${esc(g.email)} · ${g.list.length} message${g.list.length === 1 ? "" : "s"}</span>
    </div>
    <ul class="mlist">${g.list.map(rowHTML).join("")}</ul>`).join("");
}

function rowHTML(e) {
  const hue = catHue(e.category), a = acct(e.accountId);
  const starred = e.starred || S.star[e.id];
  return `
  <li>
    <div class="mrow ${e.unread ? "unread" : ""}" data-act="open:${e.id}" data-id="${e.id}" tabindex="0" role="button"
      style="--wash:${rgba(hue, washA(e.category))}" aria-label="${esc(e.subject)} from ${esc(e.fromName)}">
      <span class="dot" style="background:${hue}"></span>
      <div class="mrow-l">
        <div class="mrow-tags">
          <span class="tag" style="color:${tagColor(hue)}">${esc(cat(e.category).name)}</span>
          <span class="acc-chip" title="${esc(a.email)}"><span class="adot" style="background:${a.hue}"></span>${esc(a.name)}</span>
          <span class="who-line">${esc(e.fromName)}</span>
        </div>
        <div class="mrow-sub">${esc(e.subject)}</div>
        <div class="mrow-prev">${esc(e.preview)}</div>
      </div>
      <div class="mrow-r">
        <span class="time mono">${esc(e.day)}, ${esc(e.time)}</span>
        <button class="star-btn ${starred ? "on" : ""}" data-act="star:${e.id}"
          aria-label="${starred ? "Unstar" : "Star"} this email">${icon("star", 16)}</button>
      </div>
    </div>
  </li>`;
}

/* ---------- settings ---------- */
/* ---------- settings: full-screen overlay with sections ---------- */
let settingsTab = "accounts";

const SET_SECTIONS = [
  ["accounts", "Accounts", "user"],
  ["appearance", "Appearance", "sun"],
  ["inbox", "Inbox & notifications", "inbox"],
  ["privacy", "Privacy", "shield"],
  ["ai", "AI & composer", "sparkle"],
  ["updates", "Updates", "refresh"],
  ["about", "About", "help"],
];

function openSettings(tab) {
  if (tab) settingsTab = tab;
  let root = document.getElementById("settings-overlay");
  if (!root) {
    root = document.createElement("div");
    root.id = "settings-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Settings");
    document.body.appendChild(root);
  }
  root.classList.add("open");
  renderSettings(true);
  const c = root.querySelector(".set-close");
  if (c) c.focus();
}

function closeSettings() {
  const root = document.getElementById("settings-overlay");
  if (root) root.classList.remove("open");
}

function renderSettings(force) {
  const root = document.getElementById("settings-overlay");
  if (!root || !root.classList.contains("open")) return;
  const ae = document.activeElement;
  if (!force && ae && root.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return;
  root.innerHTML = `
    <aside class="set-rail">
      <div class="set-rail-head">
        <h1>Settings</h1>
        <button class="icon-btn set-close" data-act="close-settings" aria-label="Close settings" title="Close (Esc)">${icon("x", 18)}</button>
      </div>
      <nav class="set-nav" aria-label="Settings sections">
        ${SET_SECTIONS.map(([id, label, ic]) => `
          <button class="set-nav-item ${settingsTab === id ? "on" : ""}" data-act="set-tab:${id}"
            aria-current="${settingsTab === id ? "page" : "false"}">${icon(ic, 17)}<span>${label}</span></button>`).join("")}
      </nav>
    </aside>
    <div class="set-pane"><div class="set-pane-inner">${settingsPane(settingsTab)}</div></div>`;
}

function settingsPane(tab) {
  const presets = ["#E5484D", "#E8963C", "#F2C94C", "#2FA36B", "#0EA5B7", "#2E86E0", "#7A5AF8", "#EB6FB0", "#8A93A6"];
  const seg = (role, cur, opts) => `
    <div class="seg" role="group">
      ${opts.map(([v, lbl]) => `<button class="${cur === v ? "on" : ""}" data-act="${role}:${v}">${lbl}</button>`).join("")}
    </div>`;

  const colorRules = D.categories.map((c) => {
    const hue = catHue(c.id);
    return `
    <div class="set-row">
      <span style="width:14px;height:14px;border-radius:50%;background:${hue};display:inline-block"></span>
      <div class="lbl"><b>${esc(c.name)}</b><span>Row wash + dot + filters</span></div>
      <div class="swatches" role="group" aria-label="${esc(c.name)} hue presets">
        ${presets.map((p) => `<button class="swatch ${p.toLowerCase() === hue.toLowerCase() ? "on" : ""}"
          style="background:${p}" data-act="swatch:${c.id}:${p}" aria-label="Set ${esc(c.name)} to ${p}"></button>`).join("")}
        <input type="color" value="${hue}" data-role="huepick:${c.id}" aria-label="Custom ${esc(c.name)} hue" />
      </div>
    </div>`;
  }).join("");

  const aiBlock = S.aiOn ? `
    <div class="set-row">
      <div class="lbl"><b>Local model</b><span>Runs on your device. Mail content never leaves it.</span></div>
      ${S.modelState === "ready"
        ? `<span class="acc-chip" style="color:var(--success)"><span class="adot" style="background:var(--success)"></span>Model ready</span>`
        : S.modelState === "downloading"
          ? `<div style="width:190px"><div class="progress"><i style="width:${S.modelProgress}%"></i></div>
             <div class="mono" style="color:var(--text-secondary);margin-top:5px">${S.modelProgress}% (about 1.2 GB)</div></div>`
          : `<button class="btn btn-primary btn-sm" data-act="dl-model">Download local model</button>
             <button class="btn btn-ghost btn-sm" data-act="try-webllm">Try WebLLM</button>`}
    </div>
    <div class="set-row">
      <div class="lbl"><b>Wispr Flow connector</b><span>Push-to-talk dictation, snippets and personal dictionary, synced with the composer.</span></div>
      ${S.wispr === "connected"
        ? `<span class="acc-chip" style="color:var(--success)"><span class="adot" style="background:var(--success)"></span>Connected</span>`
        : `<button class="btn btn-soft btn-sm" data-act="connect-wispr">Connect Wispr Flow</button>`}
    </div>
    <div class="set-row">
      <div class="lbl"><b>Demo classifier</b><span>${esc(Agent.statusLabel().text)}. Rules on-device, zero network.</span></div>
    </div>`
    : `<div class="set-row"><div class="lbl"><b>AI is off</b><span>Turn it on above to draft, sort and nudge. Everything stays button-triggered.</span></div></div>`;

  const acctRows = `
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>Your accounts</h2><span class="hint">identity chips on every row</span></div>
      ${D.accounts.map((a) => `
        <div class="set-row">
          <span class="avatar" style="width:34px;height:34px;font-size:12px;background:${a.hue}">${esc(a.initials)}</span>
          <div class="lbl"><b>${esc(a.name)}</b><span>${esc(a.email)}</span></div>
          <button class="btn btn-ghost btn-sm" data-act="toggle-acct:${a.id}">
            ${S.hiddenAccts.includes(a.id) ? "Hidden, show" : "Visible, hide"}
          </button>
        </div>`).join("")}
    </section>`;

  if (tab === "accounts") {
    return `${window.MELO && window.MELO.available ? window.MELO.settingsSection() : `
      <section class="card card-pad">
        <div class="sec-head" style="margin-bottom:6px"><h2>Sign-in</h2></div>
        <div class="set-row"><div class="lbl"><b>Desktop build required</b>
          <span>Account sign-in and live mail run in the desktop app. The browser preview uses sample data.</span></div></div>
      </section>`}${acctRows}`;
  }

  if (tab === "appearance") {
    return `
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>Look &amp; feel</h2><span class="hint">make Melo fit your hands</span></div>
      <div class="set-row">
        <div class="lbl"><b>Theme</b><span>Daylight (light), a soft dark mode, or follow your system.</span></div>
        ${seg("set-theme", S.theme, [["light", "Light"], ["dark", "Dark"], ["system", "System"]])}
      </div>
      <div class="set-row">
        <div class="lbl"><b>Sidebar</b><span>Expanded with labels, or collapsed to icons.</span></div>
        ${seg("sidebar-mode", S.sidebarExpanded ? "expanded" : "collapsed", [["expanded", "Expanded"], ["collapsed", "Collapsed"]])}
      </div>
      <div class="set-row">
        <div class="lbl"><b>Compose button</b><span>Where the big Compose action lives.</span></div>
        ${seg("compose-pos", S.composePos, [["both", "Bar + sidebar"], ["topbar", "Top bar"], ["sidebar", "Sidebar"], ["floating", "Floating"]])}
      </div>
      <div class="set-row">
        <div class="lbl"><b>Roundness</b><span>Squircles everywhere; this dials the curve up or down.</span></div>
        ${seg("round", S.roundness, [["standard", "Standard"], ["squircle", "Squircle"], ["max", "Max round"]])}
      </div>
      <div class="set-row">
        <div class="lbl"><b>Colour wash intensity</b><span>How strongly category tints colour the rows.</span></div>
        <input type="range" min="0.4" max="1.6" step="0.1" value="${S.washIntensity}" data-role="wash" aria-label="Colour wash intensity" />
      </div>
    </section>
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>Colour rules</h2><span class="hint">every category hue is yours to pick</span></div>
      ${colorRules}
    </section>`;
  }

  if (tab === "inbox") {
    return `
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>Inbox layout</h2><span class="hint">how accounts stack up</span></div>
      <div class="set-row">
        <div class="lbl"><b>Layout</b><span>One unified stream, a section per account, or both stacked together.</span></div>
        ${seg("set-mode", S.inboxMode, [["unified", "Unified"], ["both", "Unified + separate"], ["accounts", "Separate only"]])}
      </div>
      <div class="set-row">
        <div class="lbl"><b>What each mode does</b>
          <span>Unified merges every account into one stream with identity chips on each row. Separate only groups the list into a section per account, the way Outlook does. Unified + separate shows both: the merged stream first, then the per-account sections.</span></div>
      </div>
    </section>
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>Notifications</h2></div>
      ${[["quiet", "Quiet by default", "Only urgent mail notifies."],
         ["nudges", "Follow-up nudges", "A quiet line on the dashboard when someone waits."],
         ["sound", "Sound", "A soft chime for urgent mail."]].map(([k, t, d]) => `
        <div class="set-row">
          <div class="lbl"><b>${t}</b><span>${d}</span></div>
          <button class="btn ${S.notif[k] ? "btn-soft" : "btn-ghost"} btn-sm" data-act="notif:${k}"
            aria-pressed="${!!S.notif[k]}"><span class="switch ${S.notif[k] ? "on" : ""}" aria-hidden="true"></span>
            ${S.notif[k] ? "On" : "Off"}</button>
        </div>`).join("")}
    </section>`;
  }

  if (tab === "privacy") {
    return `
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>Privacy &amp; data</h2><span class="hint">local-first, nothing automatic</span></div>
      <div class="set-row"><div class="lbl"><b>Where your data lives</b>
        <span>Mail is fetched straight from your provider to this device. Credentials, OAuth tokens and AI keys are stored locally. Nothing leaves this machine unless you press a button.</span></div></div>
      <div class="set-row"><div class="lbl"><b>AI stays button-triggered</b>
        <span>No inline nagging, no auto-drafts, and nothing is ever sent automatically. Local model first; a cloud key is only used if you add one yourself.</span></div></div>
      <div class="set-row"><div class="lbl"><b>Sandbox disclosure</b>
        <span>Desktop builds show real mail only. The browser preview and the test suite use sample data. The local agent (WebLLM, Ollama or demo rules) is real.</span></div></div>
      <div class="set-row"><div class="lbl"><b>Start over</b>
        <span>Clears local settings and state on this device. Your accounts stay connected on the provider side.</span></div>
        <button class="btn btn-ghost btn-sm" data-act="reset-local">Clear local settings</button>
      </div>
    </section>`;
  }

  if (tab === "ai") {
    return `
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>AI &amp; smart composer</h2><span class="hint">your assistant, on your terms</span></div>
      <div class="set-row">
        <div class="lbl"><b>Melo AI</b><span>Master switch. Also in the top bar.</span></div>
        <button class="btn ${S.aiOn ? "btn-soft" : "btn-ghost"} btn-sm" data-act="ai">
          <span class="switch ${S.aiOn ? "on" : ""}" aria-hidden="true"></span> ${S.aiOn ? "On" : "Off"}
        </button>
      </div>
      ${aiBlock}
    </section>
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>Dictionary &amp; snippets</h2><span class="hint">names and phrases Melo should never correct</span></div>
      <div class="set-row">
        <div class="lbl"><b>Personal dictionary</b><span>${esc(D.dictionary.slice(0, 5).join(", "))}…</span></div>
        <div class="input-row" style="width:290px">
          <input class="input" id="dict-input" placeholder="Add a word or name" aria-label="Add dictionary word" />
          <button class="btn btn-soft btn-sm" data-act="add-dict">Add</button>
        </div>
      </div>
      <div class="set-row">
        <div class="lbl"><b>Snippets</b><span>Type a trigger like <span class="kbd">;;sig</span> in a draft to expand it.</span></div>
        <div class="chips" style="max-width:320px">
          ${Object.keys(D.snippets).map((k) => `<span class="chip">${esc(k)}</span>`).join("")}
        </div>
      </div>
    </section>`;
  }

  if (tab === "updates") {
    return `${window.MELO && window.MELO.available ? window.MELO.updateSection() : `
      <section class="card card-pad">
        <div class="sec-head" style="margin-bottom:6px"><h2>Updates</h2></div>
        <div class="set-row"><div class="lbl"><b>In-app updates</b>
          <span>The desktop build checks quietly at launch and updates in place — every release, including community contributions, ships straight to your app. Nothing installs without your click.</span></div></div>
      </section>`}`;
  }

  // about
  return `
    <section class="card card-pad">
      <div class="sec-head" style="margin-bottom:6px"><h2>About Melo</h2><span class="hint">human-first email</span></div>
      <div class="set-row"><div class="lbl"><b>Version</b><span>${esc(String((window.MELO && window.MELO.version) || "—"))}</span></div></div>
      <div class="set-row"><div class="lbl"><b>Contributors</b>
        <span>Koushik and Aswath are building Melo alongside the core team. Every update merged to the repo ships to all installs as an in-app update.</span></div></div>
      <div class="set-row"><div class="lbl"><b>Source</b>
        <span><a href="https://github.com/Crepify/Melo-Email-Manager" target="_blank" rel="noreferrer">github.com/Crepify/Melo-Email-Manager</a></span></div></div>
      <div class="set-row"><div class="lbl"><b>Action log</b>
        <span>${S.log.slice(0, 4).map((l) => esc(l.t + "  " + l.what)).join("<br>")}</span></div></div>
      <div class="set-row"><div class="lbl"><b>Setup</b><span>Replay the first-run tour any time.</span></div>
        <button class="btn btn-ghost btn-sm" data-act="replay-onb">Replay setup</button>
      </div>
    </section>`;
}

document.addEventListener("keydown", (e) => {
  const ov = document.getElementById("settings-overlay");
  if (ov && ov.classList.contains("open") && e.key === "Escape") {
    closeSettings();
    e.stopPropagation();
    e.preventDefault();
  }
}, true);

/* ================================================================
   COMPOSER, templates + smart fields, schedule, drive, corrections
   ================================================================ */
let composeState = null;

function openCompose(prefill = {}) {
  composeState = {
    from: prefill.from || D.accounts[0].id,
    to: prefill.to || "",
    subject: prefill.subject || "",
    body: prefill.body || "",
    chips: [], undoBody: null, fields: {}
  };
  renderCompose();
}
function renderCompose() {
  const cs = composeState;
  $("#modal-root").innerHTML = `
  <div class="overlay" data-act="close-modal-bg">
    <div class="modal" role="dialog" aria-label="New message">
      <div class="modal-head">
        <h2>New message</h2>
        <button class="icon-btn" data-act="close-modal" aria-label="Close">${icon("x")}</button>
      </div>
      <div class="modal-body">
        <div class="input-row">
          <div class="field" style="width:170px">
            <label for="c-from">From</label>
            <select class="select" id="c-from" data-role="c-from">
              ${D.accounts.map((a) => `<option value="${a.id}" ${a.id === cs.from ? "selected" : ""}>${esc(a.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field" style="flex:1">
            <label for="c-to">To</label>
            <input class="input" id="c-to" data-role="c-to" value="${esc(cs.to)}" placeholder="name@example.com" />
          </div>
        </div>
        <div class="field">
          <label for="c-subj">Subject</label>
          <input class="input" id="c-subj" data-role="c-subj" value="${esc(cs.subject)}" placeholder="What is this about?" />
        </div>
        <div class="field">
          <label for="c-body">Message</label>
          <div class="pos-rel" style="position:relative">
            <textarea class="textarea" id="c-body" data-role="c-body"
              placeholder="Write freely. Try ;;sig for snippets, {{name}} smart fields, or @googledrive/ to attach a file.">${esc(cs.body)}</textarea>
            <div id="c-drive-pop"></div>
          </div>
        </div>
        <div id="c-fields"></div>
        <div class="ctoolbar" aria-label="Composer tools">
          <button class="ctool" data-act="tpl-open">${icon("layers", 14)} Templates</button>
          ${S.aiOn ? `
          <span style="display:inline-flex;gap:6px;align-items:center">
            <input class="input" id="c-gen" style="width:225px;padding:8px 12px"
              placeholder='Say it in a few words, like "say yes, but Thursday"' aria-label="Describe the draft you want" />
            <button class="ctool" data-act="gen-draft" style="border-color:var(--accent)">${icon("edit", 14)} Draft it</button>
          </span>
          <button class="ctool" data-act="tone:shorter">Shorter</button>
          <button class="ctool" data-act="tone:warmer">Warmer</button>
          <button class="ctool" data-act="tone:formal">Formal</button>` : ""}
          <button class="ctool mic" data-act="mic" aria-label="Dictate">${icon("mic", 14)} Dictate</button>
          <button class="ctool" data-act="snips">${icon("file", 14)} Snippets</button>
          <button class="ctool" data-act="drive-pick-open">${icon("drive", 14)} Drive</button>
        </div>
        <div class="chips" id="c-chips">${cs.chips.map((c, i) => `
          <span class="chip file">${icon("file", 13)} ${esc(c.name)}
            <button class="x" data-act="chip-rm:${i}" aria-label="Remove ${esc(c.name)}">${icon("x", 10)}</button></span>`).join("")}
        </div>
        <div style="color:var(--text-secondary);font-size:11.5px">
          Smart corrections run as you type and always offer Undo. Nothing is sent automatically, ever.
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-act="save-draft">Save draft</button>
        <button class="btn btn-soft" data-act="schedule-open">${icon("clock", 15)} Schedule</button>
        <div class="spacer"></div>
        <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
        <button class="btn btn-primary btn-nested" data-act="send-mail">Send<span class="nested-ic">${icon("send", 14)}</span></button>
      </div>
    </div>
  </div>`;
  wireCompose();
  renderFieldBar();
}

function wireCompose() {
  const body = $("#c-body");
  if (!body) return;
  body.addEventListener("input", () => {
    correctionsScan(body);
    snippetScan(body);
    composeState.body = body.value;
    renderFieldBar();
    const before = body.value.slice(0, body.selectionStart);
    const m = before.match(/@googledrive\/([^\s@]*)$/i);
    renderDrivePop(m ? m[1] : null);
  });
  ["c-to", "c-subj"].forEach((id) => {
    const el = $("#" + id);
    if (el) el.addEventListener("input", () => {
      composeState.to = $("#c-to").value;
      composeState.subject = $("#c-subj").value;
    });
  });
  const from = $("#c-from");
  if (from) from.addEventListener("change", () => { composeState.from = from.value; });
}

/* templates with smart fields */
function insertTemplate(tpl) {
  const prev = composeState.body;
  composeState.body = tpl.text;
  composeState.fields = {};
  if (!composeState.subject) composeState.subject = tpl.name;
  renderCompose();
  toast(`Template "${tpl.name}" loaded. Fill the smart fields.`, () => {
    composeState.body = prev; renderCompose(); toast("Template removed");
  });
  logAction(`Template used: ${tpl.name}`);
}
function renderFieldBar() {
  const bar = $("#c-fields");
  if (!bar) return;
  const tokens = [...new Set((composeState.body.match(/\{\{(\w+)\}\}/g) || []).map((t) => t.slice(2, -2)))];
  if (!tokens.length) { bar.innerHTML = ""; return; }
  const vals = composeState.fields || {};
  bar.innerHTML = `
    <div class="card card-pad" style="padding:12px 14px">
      <div style="font-size:11px;font-weight:700;color:var(--text-secondary);margin-bottom:8px">Smart fields</div>
      <div class="input-row" style="flex-wrap:wrap">
        ${tokens.map((t) => `
          <div class="field" style="flex:1;min-width:140px">
            <label for="sf-${t}">${esc(t)}</label>
            <input class="input" id="sf-${t}" data-role="sf:${t}" placeholder="${esc(t)}" value="${esc(vals[t] || "")}" />
          </div>`).join("")}
      </div>
    </div>`;
}

/* schedule send with free-slot suggestions */
function openSchedule() {
  $("#modal-root").insertAdjacentHTML("beforeend", `
  <div class="overlay" id="sched-overlay" data-act="close-sched-bg" style="z-index:90">
    <div class="modal" style="width:min(430px,100%)" role="dialog" aria-label="Schedule send">
      <div class="modal-head"><h2>Schedule send</h2>
        <button class="icon-btn" data-act="close-sched" aria-label="Close">${icon("x")}</button></div>
      <div class="modal-body">
        <p style="color:var(--text-secondary);font-size:13px">Free slots from your calendar. Sending is still yours; Melo only holds the message.</p>
        ${D.freeSlots.map((slot) => `
          <button class="big-choice" data-act="slot:${encodeURIComponent(slot)}">
            <div class="ic">${icon("clock", 19)}</div>
            <div style="flex:1"><b>${esc(slot)}</b><span>No conflicts found</span></div>
            ${icon("chevronR", 16)}
          </button>`).join("")}
      </div>
    </div>
  </div>`);
}

function sendMail(scheduled) {
  const cs = composeState;
  if (!cs.to.trim()) { toast("Add a recipient first"); return; }
  if (window.MELO && window.MELO.live && !scheduled) { window.MELO.send(cs); }
  const body = cs.body.replace(/\{\{(\w+)\}\}/g, (m, w) => ((cs.fields && cs.fields[w]) || ""));
  const a = acct(cs.from);
  D.emails.unshift({
    id: "sent-" + Date.now(), accountId: cs.from,
    folder: scheduled ? "scheduled" : "sent",
    category: "work", fromName: "You", fromEmail: a.email,
    subject: cs.subject || "(no subject)", preview: body.slice(0, 90),
    body, time: "now", day: "Today", unread: false, starred: false, flagged: false,
    attachments: cs.chips.map((c) => c.name)
  });
  logAction(scheduled ? `Mail scheduled from ${a.name}` : `Mail sent from ${a.name}`);
  toast(scheduled ? `Scheduled, held until ${scheduled}` : `Sent from ${a.name}`);
  composeState = null;
  closeModalAnimated();
  renderChrome(); renderView();
}

/* drive autocomplete */
function renderDrivePop(query) {
  const pop = $("#c-drive-pop");
  if (!pop) return;
  if (query == null) { pop.innerHTML = ""; return; }
  const q = query.toLowerCase();
  const hits = D.drive.filter((f) => f.path.toLowerCase().includes(q)).slice(0, 6);
  if (!hits.length) {
    pop.innerHTML = `<div class="pop" style="left:0;top:calc(100% + 6px);width:100%">
      <div class="pop-item"><span class="pp"><b>No Drive match for "${esc(query)}"</b><span>Try @googledrive/work/ or a file name</span></span></div></div>`;
    return;
  }
  pop.innerHTML = `<div class="pop" style="left:0;top:calc(100% + 6px);width:100%" role="listbox">
    ${hits.map((f, i) => `
      <button class="pop-item ${i === 0 ? "cur" : ""}" data-act="drive-insert:${encodeURIComponent(f.path)}" role="option">
        ${icon("file", 16)}
        <span class="pp"><b>${esc(f.path.split("/").pop())}</b><span>${esc(f.path)}, ${esc(f.size)}</span></span>
      </button>`).join("")}
  </div>`;
}
function insertDriveFile(path) {
  const f = D.drive.find((x) => x.path === path);
  if (!f) return;
  const body = $("#c-body");
  if (body) {
    body.value = body.value.replace(/@googledrive\/[^\s@]*$/i, `@googledrive/${f.path} `);
    composeState.body = body.value;
  }
  composeState.chips.push({ name: f.path.split("/").pop(), path: f.path });
  renderCompose();
  toast(`Attached ${f.path.split("/").pop()} from Drive`);
  logAction(`Drive file attached: ${f.path}`);
}

/* smart corrections with undo */
function correctionsScan(body) {
  const pos = body.selectionStart;
  const before = body.value.slice(0, pos);
  const m = before.match(/([A-Za-z']+)$/);
  if (!m) return;
  const w = m[1];
  const fix = D.corrections[w.toLowerCase()];
  if (!fix || w.toLowerCase() === fix.toLowerCase()) return;
  const prev = body.value;
  body.value = before.slice(0, before.length - w.length) + fix + body.value.slice(pos);
  body.selectionStart = body.selectionEnd = pos - w.length + fix.length;
  composeState.body = body.value;
  toast(`Fixed "${w}" to "${fix}"`, () => {
    body.value = prev; composeState.body = prev; toast("Correction undone");
  });
}
function snippetScan(body) {
  for (const key of Object.keys(D.snippets)) {
    const idx = body.value.indexOf(key);
    if (idx === -1) continue;
    const prev = body.value;
    body.value = body.value.replace(key, D.snippets[key]);
    composeState.body = body.value;
    toast(`Snippet ${key} expanded`, () => {
      body.value = prev; composeState.body = prev; toast("Snippet undone");
    });
    break;
  }
}

/* AI draft from a few words, button-triggered only */
function genDraft() {
  const input = $("#c-gen");
  const say = (input && input.value.trim()) || "reply politely";
  const s = say.toLowerCase();
  let draft;
  if (/yes|thursday|confirm|ok/.test(s)) {
    draft = "Hi there,\n\nYes, Thursday works for me. I will bring the updated numbers and we can lock the timeline then.\n\nBest,\nAlex";
  } else if (/decline|no|sorry|can't|cannot/.test(s)) {
    draft = "Hi there,\n\nThank you for thinking of me. I will have to pass this time as my plate is full through January. I hope it goes well!\n\nBest,\nAlex";
  } else if (/deck|file|send|share|attach/.test(s)) {
    draft = "Hi there,\n\nOf course, sharing the file now. Happy to walk through it together if that helps.\n\nBest,\nAlex";
  } else if (/friday|monday|week|time|reschedule/.test(s)) {
    draft = "Hi there,\n\nCould we move this to Friday? My week is tight, and Friday would let me give this the attention it deserves.\n\nBest,\nAlex";
  } else {
    draft = `Hi there,\n\nThanks for your note. Regarding "${say}", that works for me. I will follow up with details shortly.\n\nBest,\nAlex`;
  }
  const body = $("#c-body");
  if (body) {
    composeState.undoBody = body.value;
    body.value = draft; composeState.body = draft;
    renderFieldBar();
  }
  toast("Drafted from your words. Review before sending.", () => {
    const b = $("#c-body");
    if (b && composeState.undoBody != null) {
      b.value = composeState.undoBody; composeState.body = b.value;
      renderFieldBar(); toast("Draft reverted");
    }
  });
  logAction("AI draft generated from a few words");
}

function applyTone(tone) {
  const body = $("#c-body");
  if (!body || !body.value.trim()) { toast("Write something first, then choose a tone"); return; }
  const prev = body.value;
  let out = prev;
  if (tone === "shorter") {
    const lines = prev.split("\n").filter((l) => l.trim());
    out = lines.slice(0, 3).join("\n") + "\n\nHappy to elaborate if useful.\n\nBest,\nAlex";
  } else if (tone === "warmer") {
    out = "Hope you are doing well! \n\n" + prev.replace(/^Hi( there)?,?\s*/i, "Hi there,\n\n") + "\n\nWarmly,\nAlex";
  } else if (tone === "formal") {
    out = prev
      .replace(/^Hi( there)?,?\s*/i, "Dear Sir or Madam,\n\n")
      .replace(/Best,\s*\n?Alex/gi, "Kind regards,\nAlex")
      .replace(/\bcan't\b/gi, "cannot").replace(/\bwon't\b/gi, "will not").replace(/\bI'll\b/g, "I will");
  }
  body.value = out; composeState.body = out;
  toast(`Rewritten, ${tone}`, () => { body.value = prev; composeState.body = prev; toast("Rewrite undone"); });
  logAction(`Tone rewrite: ${tone}`);
}

/* voice */
let recog = null;
function toggleMic(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    toast("Voice typing needs Chrome or Edge, or connect Wispr Flow in Settings");
    return;
  }
  if (recog) { recog.stop(); return; }
  recog = new SR();
  recog.lang = "en-US";
  recog.interimResults = true;
  const body = $("#c-body");
  const base = body ? body.value : "";
  recog.onresult = (ev) => {
    let txt = "";
    for (const r of ev.results) txt += r[0].transcript;
    if (body) { body.value = (base ? base + " " : "") + txt.trim(); composeState.body = body.value; }
  };
  recog.onend = () => {
    recog = null;
    const b = $(".ctool.mic"); if (b) b.classList.remove("live");
    toast("Dictation finished");
  };
  try {
    recog.start();
    btn.classList.add("live");
    toast("Listening. Speak naturally.");
  } catch (e) { recog = null; }
}

/* ================================================================
   READER, NOTIFICATIONS, HELP, ONBOARDING
   ================================================================ */
function openReader(id) {
  const e = D.emails.find((x) => x.id === id);
  if (!e) return;
  e.unread = false;
  const a = acct(e.accountId), hue = catHue(e.category);
  $("#modal-root").innerHTML = `
  <div class="overlay" data-act="close-modal-bg">
    <div class="modal" role="dialog" aria-label="Message detail">
      <div class="modal-head">
        <h2>${esc(e.subject)}</h2>
        <button class="icon-btn" data-act="close-modal" aria-label="Close">${icon("x")}</button>
      </div>
      <div class="modal-body">
        <div class="reader-meta">
          <div class="avatar" style="background:${a.hue}">${esc(e.fromName.slice(0, 1).toUpperCase())}</div>
          <div style="flex:1">
            <b>${esc(e.fromName)}</b> <span style="color:var(--text-secondary)">&lt;${esc(e.fromEmail)}&gt;</span>
            <div style="margin-top:3px;display:flex;gap:7px">
              <span class="acc-chip"><span class="adot" style="background:${a.hue}"></span>${esc(a.name)}</span>
              <span class="acc-chip"><span class="adot" style="background:${hue}"></span>${esc(cat(e.category).name)}</span>
            </div>
          </div>
          <div class="mono" style="color:var(--text-secondary)">${esc(e.day)}, ${esc(e.time)}</div>
        </div>
        <div class="reader-body">${esc(e.body)}</div>
        ${e.attachments && e.attachments.length ? `
          <div class="chips">${e.attachments.map((f) => `<span class="chip file">${icon("file", 13)} ${esc(f)}</span>`).join("")}</div>` : ""}
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-act="star:${e.id}">${icon("star", 15)} Star</button>
        <button class="btn btn-ghost" data-act="archive:${e.id}">${icon("file", 15)} Archive</button>
        <div class="spacer"></div>
        <button class="btn btn-primary btn-nested" data-act="reply:${e.id}">Reply<span class="nested-ic">${icon("send", 13)}</span></button>
      </div>
    </div>
  </div>`;
  renderChrome(); renderView();
}

function openBell() {
  $("#modal-root").innerHTML = `
  <div class="overlay" data-act="close-modal-bg" style="place-items:start end;padding:70px 22px">
    <div class="modal" style="width:min(380px,100%)" role="dialog" aria-label="Notifications">
      <div class="modal-head"><h2>Notifications</h2>
        <button class="icon-btn" data-act="close-modal" aria-label="Close">${icon("x")}</button></div>
      <div class="modal-body">
        <div class="err-card" style="background:var(--accent-soft);border-color:var(--accent)">
          ${icon("alert")}<div class="msg"><b style="color:var(--accent-ink)">2 items need you before 5 PM</b>
          <span>Propel sign-off and the CS401 proposal.</span></div>
        </div>
        <div class="err-card" style="background:var(--warn-soft);border-color:var(--warn)">
          ${icon("clock")}<div class="msg"><b style="color:var(--warn)">Follow-up nudge</b>
          <span>Kettle &amp; Co has been waiting since Dec 10.</span></div>
        </div>
        <div class="set-row"><div class="lbl"><b>Quiet hours are on</b><span>Only urgent mail notifies before 9 AM.</span></div></div>
      </div>
    </div>
  </div>`;
}

function openHelp() {
  const row = (k, d) => `<div class="kbd-row"><div class="k">${k.split("+").map((x) => `<span class="kbd">${x}</span>`).join("")}</div><div class="d">${d}</div></div>`;
  $("#modal-root").innerHTML = `
  <div class="overlay" data-act="close-modal-bg">
    <div class="modal" role="dialog" aria-label="Keyboard shortcuts">
      <div class="modal-head"><h2>Keyboard &amp; help</h2>
        <button class="icon-btn" data-act="close-modal" aria-label="Close">${icon("x")}</button></div>
      <div class="modal-body">
        ${row("c", "Compose a new message")}
        ${row("j / k", "Move down / up the list")}
        ${row("e", "Archive the selected conversation")}
        ${row("u", "Toggle read / unread")}
        ${row("s", "Star the selected conversation")}
        ${row("/", "Focus search")}
        ${row("h", "Go home")}
        ${row("i", "Go to unified inbox")}
        ${row("Escape", "Close any dialog")}
      </div>
    </div>
  </div>`;
}

/* onboarding */
let onbStep = 0;
function openOnboarding() { onbStep = 0; renderOnboarding(); }
function renderOnboarding() {
  const steps = ["welcome", "accounts", "ai", "colors"];
  const step = steps[onbStep];
  const dots = steps.map((_, i) => `<i class="${i <= onbStep ? "on" : ""}"></i>`).join("");
  let body = "", foot = "";
  if (step === "welcome") {
    body = `
      <h2 style="font-size:22px;letter-spacing:-0.015em">Good morning. This is Melo.</h2>
      <p style="color:var(--text-secondary)">One calm place for every inbox. The morning brief shows what needs you, the tints show what kind of mail it is, and the AI stays out of your way until you ask.</p>`;
  } else if (step === "accounts") {
    body = `
      <h2 style="font-size:19px">Your accounts, side by side</h2>
      <p style="color:var(--text-secondary);font-size:13px">Every message keeps its account colour, so school mail never blurs into client mail.</p>
      ${D.accounts.map((a) => `
        <div class="big-choice on">
          <div class="ic" style="background:${rgba(a.hue, 0.16)};color:${a.hue}">${icon("mail")}</div>
          <div><b>${esc(a.name)}</b><span>${esc(a.email)}, ${esc(a.provider)}</span></div>
        </div>`).join("")}`;
  } else if (step === "ai") {
    body = `
      <h2 style="font-size:19px">Add Melo AI? (optional)</h2>
      <p style="color:var(--text-secondary);font-size:13px">Drafting, sorting and nudges, always on a button, never inline. The model runs on your device.</p>
      <div class="big-choice ${S.aiOn ? "on" : ""}" data-act="ai">
        <div class="ic">${icon("sparkle")}</div>
        <div style="flex:1"><b>Turn Melo AI on</b><span>Off is fine, everything else still works.</span></div>
        <div class="switch ${S.aiOn ? "on" : ""}" aria-hidden="true"></div>
      </div>
      <div class="big-choice">
        <div class="ic">${icon("drive")}</div>
        <div style="flex:1"><b>Download the local model</b>
          <span>${S.modelState === "ready" ? "Ready, runs on-device." : "About 1.2 GB. You can also use demo mode."}</span>
          ${S.modelState === "downloading" ? `<div class="progress" style="margin-top:8px"><i style="width:${S.modelProgress}%"></i></div>` : ""}
        </div>
        ${S.modelState === "none" ? `<button class="btn btn-primary btn-sm" data-act="dl-model">Download</button>` : ""}
      </div>`;
  } else {
    body = `
      <h2 style="font-size:19px">Make the tints yours</h2>
      <p style="color:var(--text-secondary);font-size:13px">Category colours are how your eye sorts mail before reading a word. Change them any time in Settings, under Colour rules.</p>
      <div class="chips">
        ${D.categories.map((c) => `<span class="chip" style="background:${rgba(catHue(c.id), 0.18)};color:${tagColor(catHue(c.id))}">
          <span class="adot" style="width:9px;height:9px;border-radius:50%;background:${catHue(c.id)}"></span>${esc(c.name)}</span>`).join("")}
      </div>`;
  }
  foot = `
    <button class="btn btn-ghost" data-act="onb-skip">Skip setup</button>
    <div class="spacer"></div>
    ${onbStep > 0 ? `<button class="btn btn-ghost" data-act="onb-back">Back</button>` : ""}
    <button class="btn btn-primary" data-act="${onbStep === steps.length - 1 ? "onb-finish" : "onb-next"}">
      ${onbStep === steps.length - 1 ? "Open my inbox" : "Continue"}</button>`;

  $("#onb-root").innerHTML = `
    <div class="overlay" style="z-index:100">
      <div class="modal onb" role="dialog" aria-label="Setup">
        <div class="onb-steps">${dots}</div>
        <div class="modal-body">${body}</div>
        <div class="modal-foot">${foot}</div>
      </div>
    </div>`;
}

/* ================================================================
   EVENTS
   ================================================================ */
function setRoute(r) {
  S.route = r;
  S.loading = true;
  save(); renderChrome(); renderView();
  setTimeout(() => { S.loading = false; renderView(); }, 380);
}

document.addEventListener("click", (ev) => {
  const t = ev.target.closest("[data-act]");
  if (!t) return;
  const act = t.dataset.act;
  window.__meloLastTrigger = t;
  setTimeout(anchorModal, 0);

  if (act === "nav:settings") { openSettings(); return; }
  if (act.startsWith("nav:")) { setRoute(act.slice(4)); return; }
  if (act.startsWith("acct:")) {
    S.acct = act.slice(5);
    if (S.route === "settings") S.route = "inbox";
    save(); renderChrome(); renderView();
    return;
  }
  if (act.startsWith("cat:")) { S.cat = act.slice(4); save(); renderChrome(); renderView(); return; }
  if (act === "clear-search") { S.q = ""; save(); renderChrome(); renderView(); return; }
  if (act === "toggle-sidebar") {
    S.sidebarExpanded = !S.sidebarExpanded;
    save();
    const appRoot = document.getElementById("app") || document.querySelector(".app");
    if (appRoot) appRoot.dataset.collapsed = S.sidebarExpanded ? "0" : "1";
    const t = document.querySelector(".sb-toggle");
    if (t) {
      t.innerHTML = icon(S.sidebarExpanded ? "chevronL" : "chevronR", 17);
      const label = S.sidebarExpanded ? "Collapse sidebar" : "Expand sidebar";
      t.setAttribute("aria-label", label);
      t.title = label;
    }
    return;
  }
  if (act === "cal-prev") { S.calOffset = (S.calOffset || 0) - 1; save(); renderChrome(); return; }
  if (act === "cal-next") { S.calOffset = (S.calOffset || 0) + 1; save(); renderChrome(); return; }

  /* rows */
  if (act.startsWith("open:")) { openReader(act.slice(5)); return; }
  if (act.startsWith("star:")) {
    const id = act.slice(5);
    S.star[id] = !S.star[id];
    save(); renderView();
    toast(S.star[id] ? "Starred" : "Unstarred");
    return;
  }
  if (act.startsWith("reply:")) {
    const e = D.emails.find((x) => x.id === act.slice(6));
    if (e) openCompose({
      from: e.accountId, to: e.fromEmail, subject: "Re: " + e.subject,
      body: `Hi ${e.fromName.split(" ")[0]},\n\n`
    });
    return;
  }
  if (act.startsWith("done:")) {
    const e = D.emails.find((x) => x.id === act.slice(5));
    if (e) { e.folder = "archive"; e.flagged = false; logAction(`Marked done: ${e.subject}`); }
    renderChrome(); renderView();
    toast("Done, archived");
    return;
  }
  if (act.startsWith("later:")) {
    const e = D.emails.find((x) => x.id === act.slice(6));
    if (e) { e.folder = "snoozed"; logAction(`Snoozed: ${e.subject}`); }
    renderChrome(); renderView();
    toast("Snoozed until tomorrow morning");
    return;
  }
  if (act.startsWith("archive:")) {
    const e = D.emails.find((x) => x.id === act.slice(8));
    if (e) e.folder = "archive";
    closeModalAnimated();
    renderChrome(); renderView();
    toast("Archived");
    return;
  }
  if (act === "review-drafts") { setRoute("folder:drafts"); return; }
  if (act === "dismiss-nudge") { toast("Nudge hidden. It stays in Radar."); return; }

  /* chrome */
  if (act === "compose") { openCompose(); return; }
  if (act.startsWith("set-mode:")) { S.inboxMode = act.slice(9); save(); renderView(); return; }
  if (act === "close-settings") { closeSettings(); return; }
  if (act.startsWith("set-tab:")) { settingsTab = act.slice(8); renderSettings(true); return; }
  if (act === "reset-local") {
    if (confirm("Clear all local Melo settings and state on this device? Your accounts stay connected on the provider side.")) {
      try { localStorage.removeItem("melo_state_v3"); localStorage.removeItem("melo_auth_seen"); } catch (err) {}
      location.reload();
    }
    return;
  }
  if (act.startsWith("set-theme:")) { S.theme = act.slice(10); save(); renderChrome(); renderView(); return; }
  if (act === "ai") { S.aiOn = !S.aiOn; save(); renderChrome(); renderView(); toast(S.aiOn ? "Melo AI on, buttons only, never inline" : "Melo AI off"); return; }
  if (act === "bell") { openBell(); return; }
  if (act === "help") { openHelp(); return; }
  if (act === "close-modal" || act === "close-modal-bg") {
    if (act === "close-modal-bg" && ev.target !== t) return;
    closeModalAnimated();
    return;
  }
  if (act === "close-sched") {
    dismissOverlay("#sched-overlay");
    return;
  }
  if (act === "close-sched-bg") {
    if (ev.target === t) { dismissOverlay("#sched-overlay"); }
    return;
  }
  if (act.startsWith("collapse:")) {
    const k = act.slice(9);
    S.widgets[k] = !S.widgets[k];
    save(); renderChrome();
    return;
  }
  if (act === "retry-sync") {
    S.syncing = true; S.syncIssue = false;
    renderView();
    setTimeout(() => {
      S.syncing = false; renderView();
      toast("School account synced");
      logAction("Sync restored for School");
      save();
    }, 900);
    return;
  }

  /* composer */
  if (act === "send-mail") { sendMail(null); return; }
  if (act === "save-draft") {
    logAction("Draft saved");
    closeModalAnimated(); composeState = null;
    toast("Draft saved");
    return;
  }
  if (act === "schedule-open") { openSchedule(); return; }
  if (act.startsWith("slot:")) {
    const slot = decodeURIComponent(act.slice(5));
    sendMail(slot);
    return;
  }
  if (act === "close-tpl") {
    dismissOverlay("#tpl-overlay");
    return;
  }
  if (act === "close-tpl-bg") {
    if (ev.target === t) { dismissOverlay("#tpl-overlay"); }
    return;
  }
  if (act === "tpl-open") {
    $("#modal-root").insertAdjacentHTML("beforeend", `
    <div class="overlay" id="tpl-overlay" data-act="close-tpl-bg" style="z-index:90">
      <div class="modal" style="width:min(430px,100%)" role="dialog" aria-label="Templates">
        <div class="modal-head"><h2>Templates</h2>
          <button class="icon-btn" data-act="close-tpl" aria-label="Close">${icon("x")}</button></div>
        <div class="modal-body">
          ${D.templates.map((tp) => `
            <button class="big-choice" data-act="tpl-use:${tp.id}">
              <div class="ic">${icon("layers", 19)}</div>
              <div style="flex:1"><b>${esc(tp.name)}</b><span>${esc(tp.text.slice(0, 64))}…</span></div>
              ${icon("chevronR", 16)}
            </button>`).join("")}
        </div>
      </div>
    </div>`);
    return;
  }
  if (act.startsWith("tpl-use:")) {
    const tp = D.templates.find((x) => x.id === act.slice(8));
    dismissOverlay("#tpl-overlay");
    if (tp) insertTemplate(tp);
    return;
  }
  if (act === "gen-draft") { genDraft(); return; }
  if (act.startsWith("tone:")) { applyTone(act.slice(5)); return; }
  if (act === "mic") { toggleMic(t); return; }
  if (act === "snips") {
    toast(`Snippets: ${Object.keys(D.snippets).join("  ")}. Type one in the message.`);
    return;
  }
  if (act === "drive-pick-open") {
    renderDrivePop("");
    toast("Type @googledrive/ in the message to search your Drive");
    return;
  }
  if (act.startsWith("drive-insert:")) { insertDriveFile(decodeURIComponent(act.slice(13))); return; }
  if (act.startsWith("chip-rm:")) {
    composeState.chips.splice(parseInt(act.slice(8), 10), 1);
    renderCompose();
    return;
  }

  /* settings */
  if (act.startsWith("swatch:")) {
    const [, catId, hue] = act.split(":");
    S.catHues[catId] = hue;
    save(); renderChrome(); renderView();
    return;
  }
  if (act.startsWith("sidebar-mode:")) {
    S.sidebarExpanded = act.slice(13) === "expanded";
    save(); renderChrome(); renderView();
    return;
  }
  if (act.startsWith("compose-pos:")) {
    S.composePos = act.slice(12);
    save(); renderChrome(); renderView();
    toast(`Compose button: ${act.slice(12)}`);
    return;
  }
  if (act.startsWith("round:")) {
    S.roundness = act.slice(6);
    save(); renderChrome(); renderView();
    return;
  }
  if (act.startsWith("toggle-acct:")) {
    const id = act.slice(12);
    const i = S.hiddenAccts.indexOf(id);
    if (i >= 0) S.hiddenAccts.splice(i, 1); else S.hiddenAccts.push(id);
    save(); renderChrome(); renderView();
    return;
  }
  if (act === "add-acct") {
    // TODO: real OAuth connect flow for additional accounts
    toast("Adding accounts is coming soon in this prototype");
    return;
  }
  if (act === "dl-model") {
    if (S.modelState !== "none") return;
    S.modelState = "downloading"; S.modelProgress = 0;
    renderView();
    const iv = setInterval(() => {
      S.modelProgress = Math.min(100, S.modelProgress + 9 + Math.round(Math.random() * 7));
      renderView();
      if (S.modelProgress >= 100) {
        clearInterval(iv);
        S.modelState = "ready"; save(); renderView();
        toast("Local model ready. It runs on your device.");
        logAction("Local model downloaded");
      }
    }, 260);
    return;
  }
  if (act === "try-webllm") {
    toast("Asking the browser for WebLLM…");
    Agent.initWebLLM((p) => {
      const pct = Math.round((p.progress || 0) * 100);
      if (pct % 25 === 0) toast(`WebLLM loading, ${pct}%`);
    }).then((res) => {
      if (res.ok) { S.modelState = "ready"; toast("WebLLM ready, on-device"); }
      else toast("WebLLM needs internet and WebGPU. Demo rules kept you covered.");
      save(); renderView();
    });
    return;
  }
  if (act === "connect-wispr") {
    S.wispr = "connected"; save(); renderView();
    toast("Wispr Flow connected. Snippets and dictionary are synced.");
    logAction("Wispr Flow connector enabled");
    return;
  }
  if (act === "add-dict") {
    const inp = $("#dict-input");
    if (inp && inp.value.trim()) {
      D.dictionary.push(inp.value.trim());
      inp.value = "";
      toast("Added to your dictionary");
      renderView();
    }
    return;
  }
  if (act.startsWith("notif:")) {
    const k = act.slice(6);
    S.notif[k] = !S.notif[k];
    save(); renderView();
    return;
  }
  if (act === "replay-onb") { openOnboarding(); return; }

  /* onboarding */
  if (act === "onb-next") { onbStep = Math.min(3, onbStep + 1); renderOnboarding(); return; }
  if (act === "onb-back") { onbStep = Math.max(0, onbStep - 1); renderOnboarding(); return; }
  if (act === "onb-skip" || act === "onb-finish") {
    S.onboarded = true; save();
    $("#onb-root").innerHTML = "";
    if (act === "onb-finish") toast("You are all set. Welcome to Melo.");
    return;
  }
});

/* inputs */
document.addEventListener("input", (ev) => {
  const role = ev.target.dataset && ev.target.dataset.role;
  if (!role) return;
  if (role === "search") { S.q = ev.target.value; save(); renderView(); return; }
  if (role === "wash") { S.washIntensity = parseFloat(ev.target.value); save(); renderView(); return; }
  if (role.startsWith("huepick:")) {
    S.catHues[role.slice(8)] = ev.target.value;
    save(); renderChrome(); renderView();
    return;
  }
  if (role.startsWith("sf:")) {
    const token = role.slice(3);
    composeState.fields = composeState.fields || {};
    composeState.fields[token] = ev.target.value;
    return;
  }
  if (role === "c-to") composeState.to = ev.target.value;
  if (role === "c-subj") composeState.subject = ev.target.value;
  if (role === "c-body") composeState.body = ev.target.value;
});

/* keyboard-first */
document.addEventListener("keydown", (ev) => {
  const tag = (ev.target.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea" || tag === "select";
  if (ev.key === "Escape") {
    if ($("#onb-root").innerHTML) return;
    if ($("#sched-overlay")) { dismissOverlay("#sched-overlay"); return; }
    if ($("#tpl-overlay")) { dismissOverlay("#tpl-overlay"); return; }
    closeModalAnimated();
    return;
  }
  if (typing || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const k = ev.key.toLowerCase();
  if (k === "c") { ev.preventDefault(); openCompose(); return; }
  if (k === "/") { ev.preventDefault(); const s = $("#tb-search"); if (s) s.focus(); return; }
  if (k === "?") { ev.preventDefault(); openHelp(); return; }
  if (k === "h") { setRoute("home"); return; }
  if (k === "i") { setRoute("inbox"); return; }
  if (k === "j" || k === "k") {
    const rows = $$(".mrow");
    if (!rows.length) return;
    let idx = rows.findIndex((r) => r.classList.contains("sel"));
    idx = k === "j" ? Math.min(rows.length - 1, idx + 1) : Math.max(0, idx - 1);
    rows.forEach((r) => r.classList.remove("sel"));
    rows[idx].classList.add("sel");
    rows[idx].focus();
    rows[idx].scrollIntoView({ block: "nearest" });
    return;
  }
  const sel = $(".mrow.sel");
  if (sel && sel.dataset.id) {
    if (k === "e") {
      const e = D.emails.find((x) => x.id === sel.dataset.id);
      if (e) e.folder = "archive";
      renderChrome(); renderView(); toast("Archived");
      return;
    }
    if (k === "u") {
      const e = D.emails.find((x) => x.id === sel.dataset.id);
      if (e) e.unread = !e.unread;
      renderChrome(); renderView();
      return;
    }
    if (k === "s") {
      const id = sel.dataset.id;
      S.star[id] = !S.star[id]; save(); renderView();
      toast(S.star[id] ? "Starred" : "Unstarred");
      return;
    }
    if (k === "enter") { openReader(sel.dataset.id); return; }
  }
});

/* Enter opens the highlighted Drive suggestion */
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter") return;
  const body = ev.target.id === "c-body" ? ev.target : null;
  if (!body) return;
  const pop = $("#c-drive-pop .pop-item.cur");
  if (pop) { ev.preventDefault(); pop.click(); }
});

/* ================================================================
   BOOT
   ================================================================ */
function render() {
  renderChrome();
  renderView();
  visualGuard();
}
render();
if (!S.onboarded) openOnboarding();
else toast("Welcome back. Things need you today.");
