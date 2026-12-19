/* ============================================================
   Melo — Quiet Paper & Frosted Glass
   Three-pane calm mail client: Rail · Stream · Reading Canvas
   ============================================================ */
import { Agent } from "./agent.js";

const D = window.MELO_DATA;
const LS_KEY = "melo_state_v4";
const isLiveDesktop = () => !!(window.MELO && window.MELO.available);

/* ---------------- state ---------------- */
const prefersDarkMq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
const resolveTheme = (mode) => (mode === "system" ? (prefersDarkMq && prefersDarkMq.matches ? "dark" : "light") : mode);

const DEFAULTS = {
  themeMode: "system",       // system | light | dark
  theme: resolveTheme("system"),
  reduceTransparency: false,
  route: "today",            // today | inbox | folder:<id> | settings
  acct: "all",
  cat: "all",                // all | unread | starred | <categoryId>
  q: "",
  selectedId: null,
  sidebarCollapsed: false,
  mobilePane: "list",        // list | read
  aiOn: true,
  aiBarOpen: false,
  read: {},
  star: {},
  inboxMode: "unified",       // unified | both | accounts
  hiddenAccts: [],
};

let S;
try {
  S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(LS_KEY) || "{}"));
} catch (e) {
  S = Object.assign({}, DEFAULTS);
}
if (!S.themeMode) S.themeMode = S.theme === "dark" || S.theme === "light" ? S.theme : "system";
S.theme = resolveTheme(S.themeMode);
const save = () => {
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {}
};
if (prefersDarkMq && prefersDarkMq.addEventListener) {
  prefersDarkMq.addEventListener("change", () => {
    if (S.themeMode === "system") {
      S.theme = resolveTheme("system");
      render();
    }
  });
}

/* ---------------- helpers ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const cat = (id) => D.categories.find((c) => c.id === id) || (S.labels || []).find((l) => l.id === id) || D.categories[0];
function isAiReady() {
  return !!(isLiveDesktop() && window.MELO && window.MELO.live && S.aiOn
    && window.MELO.state && window.MELO.state.ai_provider);
}
/* Effective category: explicit bracket tags ([urgent], [money], [mylabel] …)
   are checked first in priority order (highest wins), then the local keyword
   guess from sync. Priority = position in catOrder (user-reorderable). */
function catOrder() {
  const base = (S.catOrder && S.catOrder.length) ? S.catOrder.slice() : D.categories.map((c) => c.id);
  for (const l of (S.labels || [])) if (!base.includes(l.id)) base.push(l.id);
  return base;
}
function effCat(e) {
  const subj = String(e.subject || "");
  for (const id of catOrder()) {
    const lbl = (S.labels || []).find((l) => l.id === id);
    const word = lbl ? (lbl.bracket || lbl.id) : id;
    if (word && new RegExp("\\[" + String(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\]", "i").test(subj)) return id;
  }
  return e.category;
}
function labelCount(id) {
  return visibleEmails().filter((e) => e.folder === "inbox" && effCat(e) === id).length;
}
const acct = (id) => D.accounts.find((a) => a.id === id) || D.accounts[0] || { id: "none", name: "Mail", email: "", hue: "#6E6E73", initials: "M" };
const isDark = () => S.theme === "dark";
const isStarred = (e) => !!(e && (e.starred || S.star[e.id]));

/* crisp 1.5px stroke icons */
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
  today: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  inbox: '<path d="M4 5h16v10h-4.5l-2 3h-3l-2-3H4z"/><path d="M4 15l2-7h12l2 7"/>',
  star: '<path d="M12 3.5l2.6 5.2 5.7.8-4.1 4 .9 5.7-5.1-2.7-5.1 2.7.9-5.7-4.1-4 5.7-.8z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v4l2.8 1.8"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  send: '<path d="M20 4L10 14"/><path d="M20 4l-6.5 16-3.5-6-6-3.5z"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2 2 0 0 0-4-4L4 16z"/>',
  archive: '<rect x="3.5" y="5" width="17" height="4" rx="1"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
  trash: '<path d="M5 7h14l-1 12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M3.5 7h17"/>',
  alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v4.5M12 16h.01"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevronL: '<path d="M14.5 6l-6 6 6 6"/>',
  chevronR: '<path d="M9.5 6l6 6-6 6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .8-1 1.7M12 16.5h.01"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M4 12a8 8 0 0 1 14.5-4.7L20 12M4 17v-5h5"/><path d="M20 12a8 8 0 0 1-14.5 4.7L4 12"/>',
  sparkle: '<path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6z"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6.2 6.2l11.6 11.6"/>',
  tag: '<path d="M3.5 12.5V4h8.5l8 8-8.5 8.5z"/><circle cx="8" cy="8" r="1.3"/>',
  reply: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v4.5"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
  mailOpen: '<path d="M4 10l8-5 8 5v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 10l8 5 8-5"/>',
  file: '<path d="M7 4h7l4 4v12H7z"/><path d="M14 4v4h4"/>',
  layers: '<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 16l8 4 8-4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  drive: '<path d="M9 4h6l6 10-3 5H6l-3-5z"/><path d="M9 4L3 14h6l6-10z"/>',
};
function icon(name, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ---------------- toasts & anchored sheets ---------------- */
function toast(msg, undoFn) {
  const root = $("#toasts");
  if (!root) return;
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<span>${esc(msg)}</span>`;
  if (undoFn) {
    const b = document.createElement("button");
    b.className = "undo";
    b.textContent = "Undo";
    b.onclick = () => { undoFn(); t.remove(); };
    t.appendChild(b);
  }
  root.appendChild(t);
  setTimeout(() => {
    t.classList.add("out");
    setTimeout(() => t.remove(), 180);
  }, undoFn ? 5800 : 2800);
}

function closeModalAnimated() {
  const root = $("#modal-root");
  if (!root || !root.firstChild) return;
  root.querySelectorAll(".overlay").forEach((o) => o.classList.add("out"));
  setTimeout(() => { root.innerHTML = ""; }, 185);
}

function anchorModal() {
  const trig = window.__meloLastTrigger;
  let ox = "50%", oy = "50%";
  if (trig && trig.getBoundingClientRect) {
    const r = trig.getBoundingClientRect();
    if (r.width) {
      ox = Math.max(4, Math.min(96, ((r.left + r.width / 2) / window.innerWidth) * 100)).toFixed(1) + "%";
      oy = Math.max(4, Math.min(96, ((r.top + r.height / 2) / window.innerHeight) * 100)).toFixed(1) + "%";
    }
  }
  $$("#modal-root .sheet").forEach((m) => { m.style.transformOrigin = `${ox} ${oy}`; });
}

/* ---------------- data queries ---------------- */
function visibleEmails() {
  const blocked = S.blocked || [];
  return D.emails.filter((e) =>
    !S.hiddenAccts.includes(e.accountId)
    && !blocked.includes(String(e.fromEmail || "").toLowerCase())
  );
}

function mailList() {
  let list = visibleEmails();
  if (S.route === "today") {
    list = list.filter((e) => e.folder === "inbox" && (e.unread || isStarred(e) || effCat(e) === "urgent"));
  } else if (S.route === "inbox") {
    list = list.filter((e) => e.folder === "inbox");
  } else if (S.route.startsWith("folder:starred")) {
    list = list.filter((e) => isStarred(e));
  } else if (S.route.startsWith("folder:")) {
    list = list.filter((e) => e.folder === S.route.slice(7));
  } else if (S.route.startsWith("label:")) {
    const lid = S.route.slice(6);
    list = list.filter((e) => e.folder === "inbox" && effCat(e) === lid);
  }

  if (S.acct !== "all") list = list.filter((e) => String(e.accountId) === String(S.acct));

  if (S.cat === "unread") list = list.filter((e) => e.unread);
  else if (S.cat === "starred") list = list.filter((e) => isStarred(e));
  else if (S.cat !== "all") list = list.filter((e) => effCat(e) === S.cat);

  if (S.q.trim()) {
    // Local multi-term search (P1 v1): every term must match somewhere —
    // "hdfc refund" finds the refund mail from HDFC with zero servers.
    const terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    list = list.filter((e) => {
      const hay = `${e.subject} ${e.fromName} ${e.fromEmail} ${e.preview}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  return list;
}

function unreadCount(route) {
  const list = visibleEmails();
  if (route === "today") {
    return list.filter((e) => e.folder === "inbox" && (e.unread || isStarred(e) || effCat(e) === "urgent")).length;
  }
  if (route.startsWith("label:")) return list.filter((e) => e.folder === "inbox" && effCat(e) === route.slice(6)).length;
  if (route === "inbox") return list.filter((e) => e.folder === "inbox" && e.unread).length;
  if (route === "starred") return list.filter((e) => isStarred(e) && e.unread).length;
  if (route === "drafts") return list.filter((e) => e.folder === "drafts").length;
  return list.filter((e) => e.folder === route && e.unread).length;
}

function acctUnread(id) {
  return D.emails.filter((e) => String(e.accountId) === String(id) && e.folder === "inbox" && e.unread).length;
}

function routeTitle() {
  if (S.route === "today") return "Today";
  if (S.route === "inbox") return "Inbox";
  if (S.route === "settings") return "Settings";
  if (S.route.startsWith("label:")) {
    const c = cat(S.route.slice(6));
    return c ? c.name : "Label";
  }
  if (S.route.startsWith("folder:")) {
    const fid = S.route.slice(7);
    const f = D.folders.find((x) => x.id === fid);
    return f ? f.name : "Mail";
  }
  return "Mail";
}

/* ================================================================
   RENDER: SHELL, RAIL, STREAM, READING PANE
   ================================================================ */
function renderRail() {
  const navBtn = (route, ic, label, badge = 0) => `
    <button class="nav-btn ${S.route === route ? "active" : ""}" data-act="nav:${route}" title="${esc(label)}">
      ${icon(ic, 16)}<span class="nav-txt">${esc(label)}</span>
      ${badge ? `<span class="nav-count">${badge}</span>` : ""}
    </button>`;

  const secondaryFolders = D.folders.filter((f) => f.id !== "inbox" && f.id !== "starred");
  const realAccts = D.accounts.filter((a) => a.id !== "none");

  $("#sidebar").innerHTML = `
    <div class="rail-head">
      <div class="brand-mark" aria-hidden="true">M</div>
      <span class="brand-name">Melo</span>
      <button class="rail-toggle" data-act="toggle-sidebar"
        aria-label="${S.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}"
        title="${S.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}">
        ${icon(S.sidebarCollapsed ? "chevronR" : "chevronL", 16)}
      </button>
    </div>

    <button class="compose-btn" data-act="compose" title="New message (c)">
      ${icon("plus", 16)}<span class="nav-txt">New message</span>
    </button>

    <nav class="nav-list" aria-label="Mailboxes">
      ${navBtn("today", "today", "Today", unreadCount("today"))}
      ${navBtn("inbox", "inbox", "Inbox", unreadCount("inbox"))}
      ${navBtn("folder:starred", "star", "Starred", unreadCount("starred"))}
    </nav>

    <div class="rail-section">Folders</div>
    <nav class="nav-list" aria-label="Folders">
      ${secondaryFolders.map((f) => navBtn("folder:" + f.id, f.icon === "alert" ? "alert" : f.icon, f.name, f.id === "drafts" ? unreadCount("drafts") : 0)).join("")}
      ${(S.labelFolders || []).map((id) => { const c = cat(id); return c ? navBtn("label:" + id, "tag", c.name, labelCount(id)) : ""; }).join("")}
    </nav>

    ${realAccts.length ? `
      <div class="rail-section">Accounts</div>
      <div class="nav-list">
        <button class="nav-btn ${S.acct === "all" ? "active" : ""}" data-act="acct:all" title="All accounts">
          ${icon("layers", 15)}<span class="nav-txt">All accounts</span>
        </button>
        ${realAccts.map((a) => `
          <button class="nav-btn ${String(S.acct) === String(a.id) ? "active" : ""}" data-act="acct:${a.id}" title="${esc(a.email)}">
            <span class="acct-dot" style="background:${a.hue}"></span>
            <span class="nav-txt">${esc(a.name)}</span>
            ${acctUnread(a.id) ? `<span class="nav-count">${acctUnread(a.id)}</span>` : ""}
          </button>`).join("")}
      </div>` : ""}

    <div class="rail-foot">
      <button class="nav-btn ${S.route === "settings" ? "active" : ""}" data-act="nav:settings" title="Settings">
        ${icon("settings", 16)}<span class="nav-txt">Settings</span>
      </button>
      <div class="rail-foot-row">
        <button class="icon-btn" data-act="help" aria-label="Keyboard shortcuts" title="Shortcuts (?)">
          ${icon("help", 16)}
        </button>
      </div>
    </div>`;
}

function groupWrap(list, rowFn) {
  if (S.inboxMode === "unified" || !D.accounts.filter((a) => a.id !== "none").length) {
    return list.map(rowFn).join("");
  }
  const groups = [];
  if (S.inboxMode === "both") groups.push({ id: "all", name: "All accounts", list });
  D.accounts.filter((a) => a.id !== "none").forEach((a) => {
    const sub = list.filter((e) => e.accountId === a.id);
    if (sub.length) groups.push({ id: a.id, name: a.name, list: sub });
  });
  return groups.map((g) => `
    <div class="group">
      <div class="group-title">${esc(g.name)} <span style="color:var(--text-tertiary);font-weight:400">· ${g.list.length}</span></div>
      ${g.list.map(rowFn).join("")}
    </div>`).join("");
}

function renderListPane() {
  const list = mailList();
  const title = routeTitle();
  const syncing = isLiveDesktop() && window.MELO.syncing;
  const syncErr = isLiveDesktop() ? window.MELO.syncError : "";
  const showAcct = S.acct === "all" && D.accounts.filter((a) => a.id !== "none").length > 1;

  const filterChip = (id, label, dotHue) => `
    <button class="filter-tab ${S.cat === id ? "on" : ""}" data-act="cat:${id}" aria-pressed="${S.cat === id}">
      ${dotHue ? `<span class="filter-dot" style="background:${dotHue}"></span>` : ""}${esc(label)}
    </button>`;

  $("#list-pane").innerHTML = `
    <div class="stream-head">
      <div class="stream-title-row">
        <h1>${esc(title)}</h1>
        <span class="stream-meta">${list.length ? `${list.length} ${list.length === 1 ? "message" : "messages"}` : ""}</span>
        ${isLiveDesktop() ? `
          <button class="icon-btn ${syncing ? "spin" : ""}" data-act="retry-sync"
            aria-label="Sync mail" title="${syncing ? "Syncing…" : "Sync mail"}">
            ${icon("refresh", 15)}
          </button>` : ""}
      </div>

      <div class="search-box">
        ${icon("search", 14)}
        <label class="sr-only" for="tb-search">Search mail</label>
        <input id="tb-search" placeholder="Search mail  (/)" value="${esc(S.q)}" data-role="search" />
        ${S.q ? `<button class="icon-btn" style="width:22px;height:22px" data-act="clear-search" aria-label="Clear search">${icon("x", 13)}</button>` : ""}
      </div>

      <div class="filter-bar" role="tablist" aria-label="Filter messages">
        ${filterChip("all", "All")}
        ${filterChip("unread", "Unread")}
        ${catOrder().slice(0, 3).map((id) => { const c = cat(id); return c ? filterChip(c.id, c.name, c.hue) : ""; }).join("")}
      </div>
      <div style="display:flex;justify-content:flex-end;padding:8px 2px 0">
        <div class="seg" role="group" aria-label="Inbox layout">
          <button class="${S.inboxMode === "unified" ? "on" : ""}" data-act="set-mode:unified" aria-pressed="${S.inboxMode === "unified"}" title="One stream across all accounts">Unified</button>
          <button class="${S.inboxMode === "both" ? "on" : ""}" data-act="set-mode:both" aria-pressed="${S.inboxMode === "both"}" title="Merged stream plus a section per account">Both</button>
          <button class="${S.inboxMode === "accounts" ? "on" : ""}" data-act="set-mode:accounts" aria-pressed="${S.inboxMode === "accounts"}" title="A section per account, like Outlook">By account</button>
        </div>
      </div>
    </div>

    ${syncErr ? `
      <div class="sync-banner" role="alert">
        ${icon("alert", 15)}
        <span>${esc(syncErr)}</span>
        <button class="btn btn-quiet" style="height:26px;padding:0 10px;font-size:12px" data-act="retry-sync">Retry</button>
      </div>` : ""}

    <div class="stream-scroll" id="stream-scroll">
      ${syncing && !list.length
        ? `<div class="skel"></div><div class="skel"></div><div class="skel"></div>`
        : list.length
          ? groupWrap(list, (e) => {
              const sel = S.selectedId === e.id;
              const starred = isStarred(e);
              const a = acct(e.accountId);
              return `
              <div class="msg-row ${e.unread ? "unread" : ""} ${sel ? "selected" : ""} cat-${effCat(e)}"
                data-act="open:${e.id}" data-id="${e.id}" tabindex="0" role="button"
                aria-label="${esc(e.subject)} from ${esc(e.fromName)}">
                <div class="msg-unread-slot">
                  ${e.unread ? `<span class="msg-unread-dot" aria-label="Unread"></span>` : ""}
                </div>
                <div class="msg-body-col">
                  <div class="msg-top">
                    <span class="msg-sender">${esc(e.fromName)}</span>
                    <span class="msg-time">${esc(e.day === "Today" ? e.time : e.day)}</span>
                  </div>
                  <div class="msg-subj">${esc(e.subject)}</div>
                  <div class="msg-prev">${esc(e.preview)}</div>
                  <div class="msg-foot">
                    ${showAcct && a.id !== "none" ? `<span class="msg-acct"><span class="acct-dot" style="width:6px;height:6px;background:${a.hue}"></span>${esc(a.name)}</span>` : ""}
                    <div class="msg-hover-acts">
                      <button class="star-btn ${starred ? "on" : ""}" data-act="star:${e.id}"
                        aria-label="${starred ? "Unstar" : "Star"}" title="Star (s)">${icon("star", 13)}</button>
                      <button class="star-btn" data-act="archive:${e.id}"
                        aria-label="Archive" title="Archive (e)">${icon("archive", 13)}</button>
                    </div>
                  </div>
                </div>
              </div>`;
            })
          : `<div class="stream-empty">
              <p>${S.q ? "No matching messages." : S.route === "today" ? "Nothing urgent today." : "No messages here."}</p>
              ${S.q ? `<button class="btn btn-quiet" style="margin-top:10px" data-act="clear-search">Clear search</button>` : ""}
            </div>`}
    </div>`;
}

function renderReadPane() {
  const pane = $("#read-pane");
  if (S.route === "settings") {
    pane.innerHTML = settingsView();
    return;
  }

  const list = mailList();
  const e = D.emails.find((x) => x.id === S.selectedId) || null;

  if (!e) {
    const realAccts = D.accounts.filter((a) => a.id !== "none");
    const hour = new Date().getHours();
    const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    const unreadInInbox = visibleEmails().filter((m) => m.folder === "inbox" && m.unread).length;
    const nextUnread = list.find((m) => m.unread) || list[0];

    let title = `${greet}.`;
    let subtitle = "";
    let primaryBtn = "";

    if (isLiveDesktop() && !realAccts.length) {
      title = "Welcome to Melo.";
      subtitle = "Connect Gmail, Outlook, or an IMAP account in Settings to bring your mail into one quiet space.";
      primaryBtn = `<button class="btn btn-primary" data-act="nav:settings">Connect an account</button>`;
    } else if (nextUnread) {
      subtitle = unreadInInbox
        ? `${unreadInInbox} unread ${unreadInInbox === 1 ? "message" : "messages"} waiting. Select one to read, or use j / k to move.`
        : "Your inbox is caught up. Select any message to read, or start a new note.";
      primaryBtn = `<button class="btn btn-primary" data-act="open:${nextUnread.id}">${unreadInInbox ? "Open next unread" : "Open latest message"}</button>`;
    } else {
      subtitle = "Everything here is handled.";
      primaryBtn = `<button class="btn btn-quiet" data-act="compose">New message</button>`;
    }

    pane.innerHTML = `
      <div class="calm-center">
        <div class="calm-icon">${icon("mail", 22)}</div>
        <h2>${esc(title)}</h2>
        <p>${esc(subtitle)}</p>
        <div class="calm-actions">
          ${primaryBtn}
          ${nextUnread ? `<button class="btn btn-quiet" data-act="compose">New message</button>` : ""}
        </div>
      </div>`;
    return;
  }

  const a = acct(e.accountId);
  const starred = isStarred(e);
  const hasHtml = !!(e.bodyHtml && e.bodyHtml.trim());

  pane.innerHTML = `
    <div class="read-toolbar">
      <button class="icon-btn mobile-back" data-act="mobile-back" aria-label="Back to list">${icon("chevronL", 18)}</button>
      <button class="btn btn-quiet" data-act="reply:${e.id}" title="Reply (r)">
        ${icon("reply", 15)} Reply
      </button>
      <button class="icon-btn" data-act="archive:${e.id}" aria-label="Archive" title="Archive (e)">
        ${icon("archive", 16)}
      </button>
      <button class="icon-btn ${starred ? "on" : ""}" data-act="star:${e.id}"
        style="${starred ? "color:var(--warn)" : ""}"
        aria-label="${starred ? "Unstar" : "Star"}" title="Star (s)">
        ${icon("star", 16)}
      </button>
      <button class="icon-btn" data-act="toggle-unread:${e.id}"
        aria-label="${e.unread ? "Mark read" : "Mark unread"}" title="Toggle unread (u)">
        ${icon(e.unread ? "mailOpen" : "mail", 16)}
      </button>
      <button class="icon-btn" data-act="later:${e.id}" aria-label="Snooze" title="Snooze">
        ${icon("clock", 16)}
      </button>
      ${e.listUnsub ? `<button class="icon-btn" data-act="unsub:${e.id}" aria-label="Unsubscribe" title="Unsubscribe (List-Unsubscribe)">${icon("mail", 16)}</button>` : ""}
      <button class="icon-btn" data-act="block:${e.id}" aria-label="Block sender" title="Block sender">
        ${icon("ban", 16)}
      </button>
      ${isAiReady() ? `<button class="icon-btn" data-act="summ:${e.id}" aria-label="Summarize" title="Summarize with AI">${icon("sparkle", 16)}</button>` : ""}
      <button class="icon-btn" data-act="trash:${e.id}" aria-label="Move to Trash" title="Delete">
        ${icon("trash", 16)}
      </button>
      <div class="spacer"></div>
      <span class="num-tab" style="font-size:12px;color:var(--text-tertiary)">${esc(cat(effCat(e)).name)}</span>
    </div>

    <article class="read-article">
      <h1 class="read-subject">${esc(e.subject)}</h1>
      <div class="read-meta">
        <div class="avatar">${esc((e.fromName || "?").slice(0, 1).toUpperCase())}</div>
        <div class="read-from">
          <div><b>${esc(e.fromName)}</b><span class="addr">&lt;${esc(e.fromEmail)}&gt;</span></div>
          <div class="read-submeta">
            ${a.id !== "none" ? `<span>via ${esc(a.name)}</span>` : ""}
          </div>
        </div>
        <div class="read-date">${esc(e.day)}${e.time ? `, ${esc(e.time)}` : ""}</div>
      </div>

      ${hasHtml
        ? `<iframe id="reader-html-frame" class="reader-frame" sandbox="" referrerpolicy="no-referrer" title="Message content"></iframe>`
        : `<div class="read-content">${esc(e.body)}</div>`}

      ${e.attachments && e.attachments.length ? `
        <div class="attach-strip">
          ${e.attachments.map((f) => `<span class="chip">${icon("file", 13)} ${esc(f)}</span>`).join("")}
        </div>` : ""}

      <div class="quick-reply">
        <button class="quick-reply-trigger" data-act="reply:${e.id}">
          ${icon("reply", 15)}
          <span>Reply to ${esc(e.fromName.split(" ")[0])}…</span>
        </button>
      </div>
    </article>`;

  if (hasHtml) {
    const frame = $("#reader-html-frame");
    if (frame) {
      // Mail always renders on a white canvas — emails are designed for light
      // backgrounds; the app theme only dresses Melo's own chrome.
      const safeCss = `<style>html,body{margin:0;padding:16px 18px;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;font-size:14.5px;line-height:1.65;color:#1d1d1f;background:#ffffff;overflow-wrap:anywhere;}a{color:#0066cc;}img{max-width:100%;height:auto;}</style>`;
      frame.srcdoc = `<!doctype html><meta charset="utf-8">${safeCss}${e.bodyHtml}`;
    }
  }
}

/* ================================================================
   SETTINGS (macOS inset grouped list)
   ================================================================ */
function settingsView() {
  const realAccts = D.accounts.filter((a) => a.id !== "none");
  return `
  <div class="settings-wrap">
    <div class="settings-header">
      <button class="btn btn-quiet settings-back" data-act="settings-back" aria-label="Go back">&larr; Go back</button>
      <h1>Settings</h1>
      <p>Keep only what makes reading and replying quieter.</p>
    </div>

    <section>
      <div class="group-title">Appearance</div>
      <div class="group">
        <div class="set-row">
          <div class="set-lbl"><b>Theme</b><span>Follow system appearance, or choose light or dark.</span></div>
          <div class="seg" role="group" aria-label="Theme">
            <button class="${S.themeMode === "system" ? "on" : ""}" data-act="set-theme:system">System</button>
            <button class="${S.themeMode === "light" ? "on" : ""}" data-act="set-theme:light">Light</button>
            <button class="${S.themeMode === "dark" ? "on" : ""}" data-act="set-theme:dark">Dark</button>
          </div>
        </div>
        <div class="set-row">
          <div class="set-lbl"><b>Sidebar</b><span>Full labels or compact icons.</span></div>
          <div class="seg" role="group" aria-label="Sidebar width">
            <button class="${!S.sidebarCollapsed ? "on" : ""}" data-act="sidebar-mode:expanded">Expanded</button>
            <button class="${S.sidebarCollapsed ? "on" : ""}" data-act="sidebar-mode:collapsed">Compact</button>
          </div>
        </div>
        <div class="set-row">
          <div class="set-lbl"><b>Reduce transparency</b><span>Use solid surfaces instead of translucent blur.</span></div>
          <button class="btn ${S.reduceTransparency ? "btn-primary" : "btn-quiet"}" data-act="toggle-transparency" aria-pressed="${!!S.reduceTransparency}">
            ${S.reduceTransparency ? "On" : "Off"}
          </button>
        </div>
      </div>
    </section>

    <section>
      <div class="group-title">Labels &amp; classes</div>
      <div class="group">
        <div class="set-row" style="flex-direction:column;align-items:stretch;gap:6px">
          <div class="set-lbl"><b>Priority order</b><span>↑ raises a class, ↓ lowers it — highest wins when several match. Bracket tags like <span class="kbd">[urgent]</span> in a subject always win. <b>Folder</b> shows a class in the left sidebar.</span></div>
        </div>
        ${catOrder().map((id, i) => {
          const c = cat(id);
          if (!c) return "";
          const custom = (S.labels || []).find((l) => l.id === id);
          const word = custom ? (custom.bracket || id) : id;
          return `<div class="set-row">
            <span class="filter-dot" style="background:${c.hue}"></span>
            <div class="set-lbl" style="flex:1"><b>${esc(c.name)}</b><span>${custom ? "custom" : "built-in"} · tag <span class="kbd">[${esc(word)}]</span></span></div>
            <button class="btn btn-quiet" data-act="label-pri:${id}:-1" aria-label="Raise ${esc(c.name)} priority">↑</button>
            <span style="width:26px;text-align:center;font-size:12px;color:var(--text-tertiary)">${i + 1}</span>
            <button class="btn btn-quiet" data-act="label-pri:${id}:1" aria-label="Lower ${esc(c.name)} priority">↓</button>
            <button class="btn ${(S.labelFolders || []).includes(id) ? "btn-primary" : "btn-quiet"}" data-act="label-folder:${id}">Folder</button>
            ${custom ? `<button class="btn btn-quiet" data-act="label-del:${id}">Remove</button>` : ""}
          </div>`;
        }).join("")}
        <div class="set-row">
          <div class="set-lbl"><b>New label</b><span>Name + bracket word (e.g. pay → <span class="kbd">[pay]</span>) + colour.</span></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <input class="input" id="melo-label-name" placeholder="Name" style="width:110px">
            <input class="input" id="melo-label-bracket" placeholder="tag" style="width:70px">
            <select class="select" id="melo-label-hue" style="width:120px">
              <option value="#5b8af5">Blue</option>
              <option value="#7b6ef6">Violet</option>
              <option value="#2f9e6e">Green</option>
              <option value="#c2683a">Orange</option>
              <option value="#b04a6e">Rose</option>
              <option value="#3a8fa8">Teal</option>
            </select>
            <button class="btn btn-primary" data-act="label-add">Add</button>
          </div>
        </div>
      </div>
    </section>

    ${isLiveDesktop() && window.MELO ? window.MELO.settingsSection() : `
      <section>
        <div class="group-title">Accounts (preview)</div>
        <div class="group">
          ${realAccts.map((a) => `
            <div class="set-row">
              <span class="acct-dot" style="background:${a.hue}"></span>
              <div class="set-lbl"><b>${esc(a.name)}</b><span>${esc(a.email)}</span></div>
              <button class="btn btn-quiet" data-act="toggle-acct:${a.id}">
                ${S.hiddenAccts.includes(a.id) ? "Hidden" : "Visible"}
              </button>
            </div>`).join("")}
        </div>
      </section>`}

    <section>
      <div class="group-title">Writing &amp; snippets</div>
      <div class="group">
        <div class="set-row">
          <div class="set-lbl"><b>Composer AI tools</b><span>Button-triggered drafts and tone rewrites. Never inline.</span></div>
          <button class="btn ${S.aiOn ? "btn-primary" : "btn-quiet"}" data-act="ai" aria-pressed="${S.aiOn}">
            ${S.aiOn ? "Enabled" : "Off"}
          </button>
        </div>
        <div class="set-row">
          <div class="set-lbl"><b>Snippets</b><span>Type <span class="kbd">;;sig</span>, <span class="kbd">;;cal</span>, <span class="kbd">;;addr</span>, or <span class="kbd">;;thanks</span> in any draft.</span></div>
        </div>
        <div class="set-row">
          <div class="set-lbl"><b>Personal dictionary</b><span>${esc(D.dictionary.slice(0, 6).join(", "))}</span></div>
          <div style="display:flex;gap:8px;width:240px">
            <input class="input" id="dict-input" placeholder="Add word" aria-label="Add dictionary word" />
            <button class="btn btn-quiet" data-act="add-dict">Add</button>
          </div>
        </div>
      </div>
    </section>
  </div>`;
  if (window.MELO && window.MELO.available) queueMicrotask(() => { try { window.MELO.aiSetupPeek(); } catch (e) {} });
}

/* ================================================================
   COMPOSER SHEET
   ================================================================ */
let composeState = null;

function openCompose(prefill = {}) {
  const realAccts = D.accounts.filter((a) => a.id !== "none");
  const defaultFrom = prefill.from || (realAccts[0] ? realAccts[0].id : D.accounts[0].id);
  composeState = {
    from: defaultFrom,
    to: prefill.to || "",
    cc: prefill.cc || "",
    subject: prefill.subject || "",
    body: prefill.body || "",
    chips: [],
    undoBody: null,
    fields: {},
  };
  renderCompose();
}

function renderCompose() {
  const cs = composeState;
  if (!cs) return;
  $("#modal-root").innerHTML = `
  <div class="overlay" data-act="close-modal-bg">
    <div class="sheet" role="dialog" aria-label="New message">
      <div class="sheet-head">
        <h2>${cs.subject ? esc(cs.subject) : "New message"}</h2>
        <button class="icon-btn" data-act="close-modal" aria-label="Close">${icon("x", 16)}</button>
      </div>
      <div class="sheet-body" style="position:relative">
        <div class="compose-line">
          <label for="c-from">From</label>
          <select id="c-from" data-role="c-from">
            ${D.accounts.map((a) => `<option value="${a.id}" ${a.id == cs.from ? "selected" : ""}>${esc(a.name)}${a.email && a.id !== "none" ? ` (${esc(a.email)})` : ""}</option>`).join("")}
          </select>
        </div>
        <div class="compose-line">
          <label for="c-to">To</label>
          <input id="c-to" data-role="c-to" value="${esc(cs.to)}" placeholder="recipient@example.com" />
        </div>
        <div class="compose-line">
          <label for="c-subj">Subject</label>
          <input id="c-subj" data-role="c-subj" value="${esc(cs.subject)}" placeholder="Subject" />
        </div>

        <textarea class="compose-editor" id="c-body" data-role="c-body"
          placeholder="Write calmly. Try ;;sig for snippets or @googledrive/ to reference a file.">${esc(cs.body)}</textarea>
        <div id="c-drive-pop"></div>
        <div id="c-fields"></div>

        ${cs.chips.length ? `
          <div style="padding:0 18px 12px;display:flex;gap:8px;flex-wrap:wrap">
            ${cs.chips.map((c, i) => `
              <span class="chip">${icon("file", 13)} ${esc(c.name)}
                <button class="x" data-act="chip-rm:${i}" aria-label="Remove ${esc(c.name)}">${icon("x", 11)}</button>
              </span>`).join("")}
          </div>` : ""}

        ${S.aiOn && S.aiBarOpen ? `
          <div class="compose-ai-bar">
            <input id="c-gen" placeholder='Describe a reply, e.g. "say yes, Thursday works"' aria-label="Prompt for AI draft" />
            <button class="btn btn-quiet" style="height:30px" data-act="gen-draft">${icon("sparkle", 13)} Draft</button>
            <button class="btn btn-ghost" style="height:30px" data-act="tone:shorter">Shorter</button>
            <button class="btn btn-ghost" style="height:30px" data-act="tone:warmer">Warmer</button>
            <button class="btn btn-ghost" style="height:30px" data-act="tone:formal">Formal</button>
          </div>` : ""}
      </div>

      <div class="sheet-foot">
        <button class="btn btn-ghost" data-act="save-draft">Save draft</button>
        <button class="btn btn-ghost" data-act="tpl-open">Templates</button>
        ${S.aiOn ? `<button class="btn ${S.aiBarOpen ? "btn-quiet" : "btn-ghost"}" data-act="toggle-ai-bar">${icon("sparkle", 14)} Assist</button>` : ""}
        <button class="btn btn-ghost" data-act="schedule-open">${icon("clock", 14)} Schedule</button>
        <div class="spacer"></div>
        <button class="btn btn-primary" data-act="send-mail">${icon("send", 14)} Send</button>
      </div>
    </div>
  </div>`;
  wireCompose();
  renderFieldBar();
  anchorModal();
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

function renderFieldBar() {
  const bar = $("#c-fields");
  if (!bar || !composeState) return;
  const tokens = [...new Set((composeState.body.match(/\{\{(\w+)\}\}/g) || []).map((t) => t.slice(2, -2)))];
  if (!tokens.length) { bar.innerHTML = ""; return; }
  const vals = composeState.fields || {};
  bar.innerHTML = `
    <div style="padding:10px 18px;border-top:1px solid var(--hairline);display:flex;gap:10px;flex-wrap:wrap">
      ${tokens.map((t) => `
        <label class="field-lbl" style="flex:1;min-width:130px">${esc(t)}
          <input class="input" data-role="sf:${t}" placeholder="${esc(t)}" value="${esc(vals[t] || "")}" />
        </label>`).join("")}
    </div>`;
}

function insertTemplate(tpl) {
  const prev = composeState.body;
  composeState.body = tpl.text;
  composeState.fields = {};
  if (!composeState.subject) composeState.subject = tpl.name;
  renderCompose();
  toast(`Template "${tpl.name}" inserted`, () => {
    composeState.body = prev;
    renderCompose();
  });
}

function renderDrivePop(query) {
  const pop = $("#c-drive-pop");
  if (!pop) return;
  if (query == null) { pop.innerHTML = ""; return; }
  const q = query.toLowerCase();
  const hits = D.drive.filter((f) => f.path.toLowerCase().includes(q)).slice(0, 6);
  if (!hits.length) {
    pop.innerHTML = `<div class="pop"><div class="pop-item">No matching Drive files</div></div>`;
    return;
  }
  pop.innerHTML = `<div class="pop" role="listbox">
    ${hits.map((f, i) => `
      <button class="pop-item ${i === 0 ? "cur" : ""}" data-act="drive-insert:${encodeURIComponent(f.path)}" role="option">
        ${icon("file", 14)}
        <b>${esc(f.path.split("/").pop())}</b>
        <span>${esc(f.size)}</span>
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
}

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
  toast(`Corrected "${w}" to "${fix}"`, () => {
    body.value = prev;
    composeState.body = prev;
  });
}

function snippetScan(body) {
  for (const key of Object.keys(D.snippets)) {
    if (!body.value.includes(key)) continue;
    const prev = body.value;
    body.value = body.value.replace(key, D.snippets[key]);
    composeState.body = body.value;
    toast(`Expanded ${key}`, () => {
      body.value = prev;
      composeState.body = prev;
    });
    break;
  }
}

function applyDraftResult(draft, prevVal) {
  const body = $("#c-body");
  if (body) {
    composeState.undoBody = prevVal;
    body.value = draft;
    composeState.body = draft;
    renderFieldBar();
  }
  toast("Draft ready — review before sending", () => {
    const b = $("#c-body");
    if (b && composeState && composeState.undoBody != null) {
      b.value = composeState.undoBody;
      composeState.body = b.value;
      renderFieldBar();
    }
  });
}

function genDraft(btn) {
  const input = $("#c-gen");
  const say = (input && input.value.trim()) || "reply politely";
  const body = $("#c-body");
  const prevVal = body ? body.value : "";

  if (isLiveDesktop() && window.MELO.state && window.MELO.state.ai_provider) {
    const sys = "You are Melo, a concise, calm email writing assistant. Write ONLY the email body (no subject line, no commentary).";
    const ctx = composeState.subject ? `Subject: ${composeState.subject}\n` : "";
    const toCtx = composeState.to ? `To: ${composeState.to}\n` : "";
    const prompt = `${toCtx}${ctx}Existing draft:\n${prevVal || "(empty)"}\n\nInstruction: ${say}`;
    if (btn) { btn.disabled = true; btn.dataset.orig = btn.innerHTML; btn.textContent = "Drafting…"; }
    window.MELO.completeAI(sys, prompt, "draft")
      .then((out) => {
        if (out && out.trim()) applyDraftResult(out.trim(), prevVal);
        else toast("AI returned an empty draft");
      })
      .catch((err) => toast("AI draft failed: " + String(err)))
      .finally(() => {
        if (btn) { btn.disabled = false; if (btn.dataset.orig) btn.innerHTML = btn.dataset.orig; }
      });
    return;
  }

  const s = say.toLowerCase();
  let draft;
  if (/yes|thursday|confirm|ok/.test(s)) {
    draft = "Hi,\n\nYes, Thursday works for me. Let's lock that in.\n\nBest";
  } else if (/decline|no|sorry|can't|cannot/.test(s)) {
    draft = "Hi,\n\nThank you for reaching out. I will have to pass this time, but I appreciate you thinking of me.\n\nBest";
  } else {
    draft = `Hi,\n\nThanks for your note. Regarding "${say}", that works for me.\n\nBest`;
  }
  applyDraftResult(draft, prevVal);
}

function applyTone(tone, btn) {
  const body = $("#c-body");
  if (!body || !body.value.trim()) { toast("Write a message first"); return; }
  const prev = body.value;

  if (isLiveDesktop() && window.MELO.state && window.MELO.state.ai_provider) {
    const sys = `Rewrite this email draft to be ${tone}. Return ONLY the rewritten email body.`;
    if (btn) { btn.disabled = true; btn.dataset.orig = btn.textContent; btn.textContent = "Rewriting…"; }
    window.MELO.completeAI(sys, prev, "tone")
      .then((out) => {
        if (!out || !out.trim()) { toast("AI returned an empty rewrite"); return; }
        const b = $("#c-body");
        if (b && composeState) {
          b.value = out.trim();
          composeState.body = b.value;
          toast(`Rewritten (${tone})`, () => {
            const b2 = $("#c-body");
            if (b2 && composeState) { b2.value = prev; composeState.body = prev; }
          });
        }
      })
      .catch((err) => toast("AI rewrite failed: " + String(err)))
      .finally(() => {
        if (btn) { btn.disabled = false; if (btn.dataset.orig) btn.textContent = btn.dataset.orig; }
      });
    return;
  }

  let out = prev;
  if (tone === "shorter") out = prev.split("\n").filter((l) => l.trim()).slice(0, 3).join("\n");
  else if (tone === "warmer") out = "Hope you are doing well.\n\n" + prev;
  else if (tone === "formal") out = prev.replace(/\bcan't\b/gi, "cannot").replace(/\bwon't\b/gi, "will not");
  body.value = out;
  composeState.body = out;
  toast(`Rewritten (${tone})`, () => { body.value = prev; composeState.body = prev; });
}

let sendHold = null; // { timer, cs } — the5-second Undo-send window (P0)
function setSendBusy(on, label) {
  const btn = document.querySelector('[data-act="send-mail"]');
  if (!btn) return;
  btn.disabled = !!on;
  btn.innerHTML = on
    ? `<span class="spin" aria-hidden="true"></span> ${esc(label || "Sending…")}`
    : `${icon("send", 14)} Send`;
}
function sentRow(cs, rowId, body, a) {
  return {
    id: rowId,
    accountId: cs.from,
    folder: "sent",
    category: "work",
    fromName: "You",
    fromEmail: a.email,
    subject: cs.subject || "(no subject)",
    preview: body.slice(0, 120),
    body,
    time: "now",
    day: "Today",
    unread: false,
    starred: false,
    flagged: false,
    attachments: cs.chips.map((c) => c.name),
  };
}
async function doSend(cs, rowId, body, a) {
  sendHold = null;
  setSendBusy(true, "Sending…");
  D.emails.unshift(sentRow(cs, rowId, body, a));
  render();
  try {
    await window.MELO.send(cs); // SMTP runs off the main thread (Rust side)
  } finally {
    setSendBusy(false);
    composeState = null;
    closeModalAnimated();
    render();
  }
}
function sendMail(scheduled) {
  const cs = composeState;
  if (!cs || !cs.to.trim()) { toast("Add a recipient first"); return; }
  const body = cs.body.replace(/\{\{(\w+)\}\}/g, (m, w) => ((cs.fields && cs.fields[w]) || ""));
  const a = acct(cs.from);
  const rowId = "sent-" + Date.now();

  if (scheduled) {
    D.emails.unshift({ ...sentRow(cs, rowId, body, a), folder: "scheduled" });
    composeState = null;
    closeModalAnimated();
    render();
    queueScheduled(cs, scheduled, rowId);
    toast(`Scheduled for ${scheduled} — sends while Melo is open`);
    return;
  }

  const live = window.MELO && window.MELO.live;
  if (!live) {
    D.emails.unshift(sentRow(cs, rowId, body, a));
    composeState = null;
    closeModalAnimated();
    render();
    toast("Sent");
    return;
  }

  // Undo send (P0): hold5 seconds with a visible spinner, then send.
  // Nothing leaves the machine during the hold — click Undo to cancel.
  setSendBusy(true, "Sending in 5s…");
  toast("Sending in 5 seconds — Undo", () => {
    if (!sendHold) return;
    clearTimeout(sendHold.timer);
    sendHold = null;
    setSendBusy(false);
    toast("Send cancelled");
  });
  sendHold = { cs };
  sendHold.timer = setTimeout(() => {
    if (!sendHold) return;
    const { cs: held } = sendHold;
    doSend(held, rowId, body, a);
  }, 5000);
}

/* Send later (P0): local scheduler — honest label, fires while Melo is open. */
function queueScheduled(cs, slot, rowId) {
  const at = parseSlot(slot);
  if (!at) return; // unparseable slot stays in Scheduled; send manually
  S.pendingSends = (S.pendingSends || []).filter((p) => p.rowId !== rowId);
  S.pendingSends.push({ at, rowId, cs: { ...cs } });
  save();
}
function parseSlot(slot) {
  const now = new Date();
  const s = String(slot || "").trim();
  const m = /^(Today|Tomorrow),\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(s);
  let base = null;
  if (m) {
    base = new Date(now);
    if (m[1].toLowerCase() === "tomorrow") base.setDate(base.getDate() + 1);
    let h = Number(m[2]) % 12;
    if (/pm/i.test(m[4])) h += 12;
    base.setHours(h, Number(m[3]), 0, 0);
  } else {
    const wd = /^([A-Za-z]+),\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/.exec(s);
    if (wd) {
      const names = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
      const idx = names.findIndex((n) => n.startsWith(wd[1].toLowerCase().slice(0, 3)));
      if (idx >= 0) {
        base = new Date(now);
        let add = (idx - base.getDay() + 7) % 7;
        if (add === 0) add = 7;
        base.setDate(base.getDate() + add);
        let h = Number(wd[2]) % 12;
        if (/pm/i.test(wd[4])) h += 12;
        base.setHours(h, Number(wd[3]), 0, 0);
      }
    }
  }
  return base && base.getTime() > now.getTime() ? base.getTime() : null;
}
function firePendingSends() {
  if (!S.pendingSends || !S.pendingSends.length) return;
  const now = Date.now();
  const due = S.pendingSends.filter((p) => p.at <= now);
  if (!due.length) return;
  S.pendingSends = S.pendingSends.filter((p) => p.at > now);
  save();
  for (const p of due) {
    const row = D.emails.find((x) => x.id === p.rowId);
    if (row) row.folder = "sent";
    if (window.MELO && window.MELO.live) window.MELO.send(p.cs);
    else toast(`Scheduled mail sent: ${p.cs.subject || "(no subject)"}`);
  }
  render();
}
setInterval(firePendingSends, 30000);
firePendingSends(); // catch up on launch

function openSubSheet(id, title, bodyHtml) {
  $("#modal-root").insertAdjacentHTML("beforeend", `
    <div class="overlay" id="${id}" data-act="close-sub:${id}" style="z-index:80">
      <div class="sheet" style="width:min(400px,100%)" role="dialog" aria-label="${esc(title)}">
        <div class="sheet-head">
          <h2>${esc(title)}</h2>
          <button class="icon-btn" data-act="close-sub-btn:${id}" aria-label="Close">${icon("x", 16)}</button>
        </div>
        <div class="sheet-pad">${bodyHtml}</div>
      </div>
    </div>`);
}

function openHelp() {
  const row = (k, d) => `<div class="kbd-row"><span>${d}</span><span class="kbd">${k}</span></div>`;
  $("#modal-root").innerHTML = `
  <div class="overlay" data-act="close-modal-bg">
    <div class="sheet" style="width:min(420px,100%)" role="dialog" aria-label="Keyboard shortcuts">
      <div class="sheet-head">
        <h2>Keyboard shortcuts</h2>
        <button class="icon-btn" data-act="close-modal" aria-label="Close">${icon("x", 16)}</button>
      </div>
      <div class="sheet-pad" style="gap:0">
        ${row("c / Ctrl+N", "New message")}
        ${row("j / k", "Next / previous message")}
        ${row("r", "Reply to selected")}
        ${row("e", "Archive selected")}
        ${row("u", "Toggle read / unread")}
        ${row("s", "Star / unstar")}
        ${row("/", "Search mail")}
        ${row("h / i", "Go to Today / Inbox")}
        ${row("Ctrl+,", "Settings")}
        ${row("Ctrl+R", "Sync mail")}
        ${row("Esc", "Close dialog or deselect")}
      </div>
    </div>
  </div>`;
  anchorModal();
}

/* ================================================================
   INTERACTIONS & KEYBOARD
   ================================================================ */
function selectMessage(id) {
  const e = D.emails.find((x) => x.id === id);
  if (!e) return;
  S.selectedId = id;
  S.mobilePane = "read";
  if (e.unread) {
    if (e._live && window.MELO) window.MELO.markSeen(e, true);
    else e.unread = false;
  }
  save();
  render();
}

function archiveMessage(id) {
  const list = mailList();
  const idx = list.findIndex((x) => x.id === id);
  const e = D.emails.find((x) => x.id === id);
  if (!e) return;
  if (e._live && window.MELO) window.MELO.moveMessage(e, "archive");
  else e.folder = "archive";
  if (S.selectedId === id) {
    const next = list[idx + 1] || list[idx - 1] || null;
    S.selectedId = next ? next.id : null;
  }
  save();
  render();
  toast("Archived");
}

document.addEventListener("click", (ev) => {
  const t = ev.target.closest("[data-act]");
  if (!t) return;
  const act = t.dataset.act;
  window.__meloLastTrigger = t;

  if (act === "settings-back") {
    S.route = (S._backRoute && S._backRoute !== "settings") ? S._backRoute : "inbox";
    S.selectedId = null;
    S.mobilePane = "list";
    save();
    render();
    return;
  }
  if (act.startsWith("nav:")) {
    if (act === "nav:settings" && S.route !== "settings") S._backRoute = S.route;
    S.route = act.slice(4);
    S.selectedId = null;
    S.mobilePane = "list";
    save();
    render();
    return;
  }
  if (act.startsWith("acct:")) {
    S.acct = act.slice(5);
    if (S.route === "settings") S.route = "inbox";
    save();
    render();
    return;
  }
  if (act.startsWith("cat:")) { S.cat = act.slice(4); save(); render(); return; }
  if (act === "clear-search") { S.q = ""; save(); render(); return; }
  if (act === "toggle-sidebar") { S.sidebarCollapsed = !S.sidebarCollapsed; save(); render(); return; }
  if (act === "mobile-back") { S.mobilePane = "list"; render(); return; }

  if (act.startsWith("open:")) {
    // ignore clicks on inline star/archive hover buttons inside row
    if (ev.target.closest("[data-act^='star:']") || ev.target.closest("[data-act^='archive:']")) return;
    selectMessage(act.slice(5));
    return;
  }
  if (act.startsWith("star:")) {
    ev.stopPropagation();
    const id = act.slice(5);
    const e = D.emails.find((x) => x.id === id);
    if (e && e._live && window.MELO) {
      const next = !e.starred;
      window.MELO.markStarred(e, next);
      toast(next ? "Starred" : "Unstarred");
    } else {
      S.star[id] = !S.star[id];
      save();
      render();
      toast(S.star[id] ? "Starred" : "Unstarred");
    }
    return;
  }
  if (act.startsWith("toggle-unread:")) {
    const e = D.emails.find((x) => x.id === act.slice(14));
    if (e) {
      if (e._live && window.MELO) window.MELO.markSeen(e, e.unread);
      else e.unread = !e.unread;
      render();
    }
    return;
  }
  if (act.startsWith("archive:")) {
    ev.stopPropagation();
    archiveMessage(act.slice(8));
    return;
  }
  if (act.startsWith("later:")) {
    const e = D.emails.find((x) => x.id === act.slice(6));
    if (e) {
      if (e._live && window.MELO) window.MELO.moveMessage(e, "snoozed");
      else e.folder = "snoozed";
      if (S.selectedId === e.id) S.selectedId = null;
      render();
      toast("Snoozed");
    }
    return;
  }
  if (act.startsWith("block:")) {
    const e = D.emails.find((x) => x.id === act.slice(6));
    const addr = e && String(e.fromEmail || "").toLowerCase();
    if (addr) {
      S.blocked = S.blocked || [];
      if (!S.blocked.includes(addr)) S.blocked.push(addr);
      save();
      if (S.selectedId === e.id) S.selectedId = null;
      render();
      toast(`Blocked ${addr}`, () => {
        S.blocked = (S.blocked || []).filter((b) => b !== addr);
        save();
        render();
      });
    }
    return;
  }
  if (act.startsWith("unsub:")) {
    const e = D.emails.find((x) => x.id === act.slice(6));
    if (e && e.listUnsub) {
      openSubSheet("unsub-sub", "Unsubscribe", `
        <p style="margin:0 0 12px">Open the unsubscribe link from <b>${esc(e.fromName || e.fromEmail)}</b> in your browser?</p>
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" data-act="unsub-go:${e.id}">Open link</button>
          <button class="btn btn-ghost" data-act="close-sub:unsub-sub">Cancel</button>
        </div>`);
    }
    return;
  }
  if (act.startsWith("unsub-go:")) {
    const e = D.emails.find((x) => x.id === act.slice(9));
    const sub = $("#unsub-sub");
    if (sub) sub.remove();
    if (e && e.listUnsub && window.MELO && window.MELO.openUrl) {
      window.MELO.openUrl(String(e.listUnsub).replace(/^<|>$/g, ""));
      toast("Opened unsubscribe link");
    }
    return;
  }
  if (act.startsWith("summ:")) {
    const e = D.emails.find((x) => x.id === act.slice(5));
    if (!e) return;
    if (!isAiReady()) { toast("Turn on Composer AI in Settings first"); return; }
    openSubSheet("summ-sub", "Summary", `<p style="margin:0">Summarizing…</p>`);
    window.MELO.completeAI(
      "Summarize this email in 3 short bullets. Plain text only, no preamble.",
      (e.body || e.preview || "").slice(0, 6000),
      "summary"
    )
      .then((out) => {
        const el = $("#summ-sub .sheet-pad");
        if (el) {
          el.innerHTML = `<div style="white-space:pre-wrap;margin:0">${esc(out || "(no summary)")}</div>
            <div style="margin-top:12px"><button class="btn btn-quiet" data-act="close-sub:summ-sub">Close</button></div>`;
        }
      })
      .catch((err) => {
        const el = $("#summ-sub .sheet-pad");
        if (el) el.innerHTML = `<p style="margin:0">AI failed: ${esc(String(err))}</p>`;
      });
    return;
  }
  if (act.startsWith("label-pri:")) {
    const parts = act.split(":"); // label-pri:<id>:<delta>
    const id = parts[1];
    const order = catOrder();
    const i = order.indexOf(id);
    const j = i + Number(parts[2]);
    if (i >= 0 && j >= 0 && j < order.length) {
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
      S.catOrder = order;
      save();
      render();
    }
    return;
  }
  if (act.startsWith("label-folder:")) {
    const id = act.slice(13);
    S.labelFolders = S.labelFolders || [];
    S.labelFolders = S.labelFolders.includes(id)
      ? S.labelFolders.filter((x) => x !== id)
      : S.labelFolders.concat([id]);
    save();
    render();
    return;
  }
  if (act.startsWith("label-del:")) {
    const id = act.slice(10);
    S.labels = (S.labels || []).filter((l) => l.id !== id);
    if (S.catOrder) S.catOrder = S.catOrder.filter((x) => x !== id);
    S.labelFolders = (S.labelFolders || []).filter((x) => x !== id);
    save();
    render();
    toast("Label removed — mail stays where it was");
    return;
  }
  if (act === "label-add") {
    const nameEl = $("#melo-label-name");
    const brEl = $("#melo-label-bracket");
    const hueEl = $("#melo-label-hue");
    const name = ((nameEl && nameEl.value) || "").trim();
    if (!name) { toast("Name your label first"); return; }
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const id = "lbl-" + slug + "-" + String(Date.now()).slice(-4);
    const bracket = (((brEl && brEl.value) || name)).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    S.labels = S.labels || [];
    S.labels.push({ id, name, bracket, hue: (hueEl && hueEl.value) || "#5b8af5" });
    save();
    render();
    toast(`Label "${name}" added — tag subjects with [${bracket}]`);
    return;
  }
  if (act.startsWith("trash:")) {
    const e = D.emails.find((x) => x.id === act.slice(6));
    if (e) {
      if (e._live && window.MELO) window.MELO.moveMessage(e, "deleted");
      else e.folder = "deleted";
      if (S.selectedId === e.id) S.selectedId = null;
      render();
      toast("Moved to Trash");
    }
    return;
  }
  if (act.startsWith("reply:")) {
    const e = D.emails.find((x) => x.id === act.slice(6));
    if (e) openCompose({
      from: e.accountId,
      to: e.fromEmail,
      subject: e.subject.startsWith("Re:") ? e.subject : "Re: " + e.subject,
      body: `Hi ${e.fromName.split(" ")[0]},\n\n`,
    });
    return;
  }

  if (act === "compose") { openCompose(); return; }
  if (act === "theme") {
    S.themeMode = isDark() ? "light" : "dark";
    S.theme = S.themeMode;
    save(); render(); return;
  }
  if (act.startsWith("set-mode:")) { S.inboxMode = act.slice(9); save(); renderListPane(); return; }
  if (act.startsWith("set-theme:")) {
    S.themeMode = act.slice(10);
    S.theme = resolveTheme(S.themeMode);
    save(); render(); return;
  }
  if (act === "toggle-transparency") {
    S.reduceTransparency = !S.reduceTransparency;
    save(); render(); return;
  }
  if (act.startsWith("sidebar-mode:")) { S.sidebarCollapsed = act.slice(13) === "collapsed"; save(); render(); return; }
  if (act === "ai") { S.aiOn = !S.aiOn; save(); render(); return; }
  if (act === "toggle-ai-bar") { S.aiBarOpen = !S.aiBarOpen; save(); renderCompose(); return; }
  if (act === "help") { openHelp(); return; }
  if (act === "retry-sync" && isLiveDesktop()) { window.MELO.retrySync(); return; }

  if (act === "close-modal" || (act === "close-modal-bg" && ev.target === t)) { closeModalAnimated(); return; }
  if (act.startsWith("close-sub:") && ev.target === t) { const el = $("#" + act.slice(10)); if (el) el.remove(); return; }
  if (act.startsWith("close-sub-btn:")) { const el = $("#" + act.slice(14)); if (el) el.remove(); return; }

  if (act === "send-mail") { sendMail(null); return; }
  if (act === "save-draft") {
    if (isLiveDesktop() && window.MELO.live) window.MELO.saveDraft(composeState);
    composeState = null;
    closeModalAnimated();
    toast("Draft saved");
    return;
  }
  if (act === "schedule-open") {
    openSubSheet("sched-sub", "Schedule send", (D.freeSlots || []).map((slot) => `
      <button class="btn btn-quiet" style="justify-content:flex-start" data-act="slot:${encodeURIComponent(slot)}">
        ${icon("clock", 14)} ${esc(slot)}
      </button>`).join(""));
    return;
  }
  if (act.startsWith("slot:")) {
    const el = $("#sched-sub");
    if (el) el.remove();
    sendMail(decodeURIComponent(act.slice(5)));
    return;
  }
  if (act === "tpl-open") {
    openSubSheet("tpl-sub", "Templates", D.templates.map((tp) => `
      <button class="btn btn-quiet" style="justify-content:flex-start" data-act="tpl-use:${tp.id}">
        ${icon("layers", 14)} ${esc(tp.name)}
      </button>`).join(""));
    return;
  }
  if (act.startsWith("tpl-use:")) {
    const tp = D.templates.find((x) => x.id === act.slice(8));
    const el = $("#tpl-sub");
    if (el) el.remove();
    if (tp) insertTemplate(tp);
    return;
  }
  if (act === "gen-draft") { genDraft(t); return; }
  if (act.startsWith("tone:")) { applyTone(act.slice(5), t); return; }
  if (act.startsWith("drive-insert:")) { insertDriveFile(decodeURIComponent(act.slice(13))); return; }
  if (act.startsWith("chip-rm:")) {
    composeState.chips.splice(parseInt(act.slice(8), 10), 1);
    renderCompose();
    return;
  }
  if (act.startsWith("toggle-acct:")) {
    const id = act.slice(12);
    const i = S.hiddenAccts.indexOf(id);
    if (i >= 0) S.hiddenAccts.splice(i, 1); else S.hiddenAccts.push(id);
    save();
    render();
    return;
  }
  if (act === "add-dict") {
    const inp = $("#dict-input");
    if (inp && inp.value.trim()) {
      D.dictionary.push(inp.value.trim());
      inp.value = "";
      toast("Added to dictionary");
      render();
    }
    return;
  }
});

document.addEventListener("input", (ev) => {
  const role = ev.target.dataset && ev.target.dataset.role;
  if (!role) return;
  if (role === "search") {
    S.q = ev.target.value;
    save();
    renderListPane();
    const s = $("#tb-search");
    if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
    return;
  }
  if (role.startsWith("sf:") && composeState) {
    composeState.fields = composeState.fields || {};
    composeState.fields[role.slice(3)] = ev.target.value;
    return;
  }
  if (role === "c-to" && composeState) composeState.to = ev.target.value;
  if (role === "c-subj" && composeState) composeState.subject = ev.target.value;
  if (role === "c-body" && composeState) composeState.body = ev.target.value;
});

document.addEventListener("keydown", (ev) => {
  const tag = (ev.target.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea" || tag === "select";

  if (ev.key === "Escape") {
    if ($("#sched-sub")) { $("#sched-sub").remove(); return; }
    if ($("#tpl-sub")) { $("#tpl-sub").remove(); return; }
    if ($("#modal-root").firstChild) { closeModalAnimated(); return; }
    if (S.selectedId) { S.selectedId = null; S.mobilePane = "list"; save(); render(); }
    return;
  }
  if (ev.key === "Enter" && ev.target.id === "c-body") {
    const pop = $("#c-drive-pop .pop-item.cur");
    if (pop) { ev.preventDefault(); pop.click(); return; }
  }
  if (ev.metaKey || ev.ctrlKey) {
    const mk = ev.key.toLowerCase();
    if (ev.key === ",") { ev.preventDefault(); S.route = "settings"; S.selectedId = null; save(); render(); return; }
    if (mk === "n") { ev.preventDefault(); openCompose(); return; }
    if (mk === "r" && isLiveDesktop()) { ev.preventDefault(); window.MELO.retrySync(); return; }
    return;
  }
  if (typing || ev.altKey) return;

  const k = ev.key.toLowerCase();
  if (k === "c") { ev.preventDefault(); openCompose(); return; }
  if (k === "/") { ev.preventDefault(); const s = $("#tb-search"); if (s) s.focus(); return; }
  if (k === "?") { ev.preventDefault(); openHelp(); return; }
  if (k === "h") { S.route = "today"; S.selectedId = null; save(); render(); return; }
  if (k === "i") { S.route = "inbox"; S.selectedId = null; save(); render(); return; }

  if (k === "j" || k === "k") {
    const list = mailList();
    if (!list.length) return;
    const curIdx = list.findIndex((x) => x.id === S.selectedId);
    const nextIdx = k === "j"
      ? (curIdx < 0 ? 0 : Math.min(list.length - 1, curIdx + 1))
      : (curIdx < 0 ? 0 : Math.max(0, curIdx - 1));
    selectMessage(list[nextIdx].id);
    const row = $(`.msg-row[data-id="${list[nextIdx].id}"]`);
    if (row) row.scrollIntoView({ block: "nearest" });
    return;
  }

  if (S.selectedId) {
    const e = D.emails.find((x) => x.id === S.selectedId);
    if (!e) return;
    if (k === "e") { archiveMessage(e.id); return; }
    if (k === "u") {
      if (e._live && window.MELO) window.MELO.markSeen(e, e.unread);
      else e.unread = !e.unread;
      render();
      return;
    }
    if (k === "s") {
      if (e._live && window.MELO) window.MELO.markStarred(e, !e.starred);
      else { S.star[e.id] = !S.star[e.id]; save(); render(); }
      return;
    }
    if (k === "r") {
      ev.preventDefault();
      openCompose({
        from: e.accountId,
        to: e.fromEmail,
        subject: e.subject.startsWith("Re:") ? e.subject : "Re: " + e.subject,
        body: `Hi ${e.fromName.split(" ")[0]},\n\n`,
      });
      return;
    }
  }
});

/* ================================================================
   BOOT
   ================================================================ */
function render() {
  S.theme = resolveTheme(S.themeMode || "system");
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.dataset.reduceTransparency = S.reduceTransparency ? "1" : "0";
  const shell = $("#app-shell");
  if (shell) {
    shell.dataset.collapsed = S.sidebarCollapsed ? "1" : "0";
    shell.dataset.view = S.route === "settings" ? "settings" : "mail";
    shell.dataset.mobilePane = S.mobilePane || "list";
  }
  renderRail();
  if (S.route !== "settings") renderListPane();
  renderReadPane();
}

window.render = render;
render();
