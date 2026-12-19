/* Melo boot + interaction smoke test (jsdom) for the calm three-pane UI. Run: node smoke.mjs */
import { JSDOM } from "jsdom";
import fs from "fs";

const BASE = "/home/user/melo-prototype/";
const html = fs.readFileSync(BASE + "index.html", "utf8")
  .replace('<script src="data.js"></script>', "")
  .replace('<script type="module" src="app.js"></script>', "");

const dom = new JSDOM(html, { url: "http://localhost:4173/", runScripts: "outside-only", pretendToBeVisual: true });
const { window } = dom;
window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));

const errors = [];
window.addEventListener("error", (e) => errors.push("window.onerror: " + (e.error && e.error.stack || e.message)));

const run = (file, transform = (s) => s) => {
  try { window.eval(transform(fs.readFileSync(BASE + file, "utf8"))); }
  catch (e) { errors.push(file + " THREW: " + (e && e.stack || e)); }
};
run("data.js");
run("agent.js", (s) => s.replace("export const Agent", "const Agent") + "\nwindow.__Agent = Agent;");
run("app.js", (s) => s.replace('import { Agent } from "./agent.js";', "const Agent = window.__Agent;"));

const q = (sel) => window.document.querySelector(sel);
const qa = (sel) => Array.from(window.document.querySelectorAll(sel));
const check = (name, cond) => { console.log((cond ? "PASS" : "FAIL") + "  " + name); if (!cond) errors.push("assert failed: " + name); };
const clickAct = (act) => {
  const el = qa("[data-act]").find((x) => x.dataset.act === act);
  if (!el) { console.log("FAIL  control missing: " + act); errors.push("missing control: " + act); return; }
  try { el.click(); } catch (e) { errors.push("click " + act + " threw: " + (e && e.stack || e)); }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* --- boot --- */
check("data loaded (MELO_DATA)", !!window.MELO_DATA && window.MELO_DATA.emails.length > 10);
check("shell renders (rail + list + read)", !!q(".rail") && !!q("#list-pane") && !!q("#read-pane"));
check("rail navigation present", qa(".rail .nav-btn").length >= 3);
check("list renders message rows", qa(".msg-row").length > 3);
check("category filter bar", qa(".filter-tab").length >= 3);
check("inbox mode toggle present", !!q('[data-act="set-mode:unified"]') && !!q('[data-act="set-mode:accounts"]'));

/* --- inbox modes --- */
clickAct("set-mode:accounts");
check("by-account groups render", qa(".group-title").length >= 1 && !q(".group-title").textContent.includes("All accounts"));
clickAct("set-mode:both");
check("both mode adds All accounts group", qa(".group-title").some((g) => g.textContent.includes("All accounts")));
clickAct("set-mode:unified");
check("unified mode has no groups", qa(".group").length === 0);

/* --- reading + triage --- */
const firstId = window.MELO_DATA.emails[0].id;
clickAct("open:" + firstId);
check("reader pane fills", (q("#read-pane").innerHTML || "").length > 200 && !!(q(".read-content") || q(".reader-frame")));
clickAct("star:" + firstId);
check("star toggles on", qa(".star-btn.on").length >= 1);
clickAct("archive:" + firstId);
check("archive removes row from list", !qa(".msg-row").some((r) => r.dataset.id === String(firstId)));

/* --- composer --- */
clickAct("compose");
check("composer sheet opens", (q("#modal-root").innerHTML || "").includes("sheet"));
clickAct("close-modal");
await wait(320);
check("composer closes", (q("#modal-root").innerHTML || "") === "");

/* --- settings --- */
clickAct("nav:settings");
check("settings view renders", !!q(".settings-wrap") && (q("#read-pane").innerHTML || "").includes("Appearance"));
check("theme control inside settings", !!q('[data-act="set-theme:system"]') && !!q('[data-act="set-theme:dark"]'));
check("no theme toggle in rail", !q('.rail [data-act="theme"]'));
clickAct("set-theme:dark");
check("dark theme applied", window.document.documentElement.dataset.theme === "dark");
check("writing/dictionary section", (q("#read-pane").innerHTML || "").includes("Personal dictionary"));

/* --- add-account surface contract (desktop renders backend settingsSection) --- */
const backendSrc = fs.readFileSync(BASE + "backend.js", "utf8");
check("backend offers Google + Microsoft connect", backendSrc.includes('data-melo-act="connect-google"') && backendSrc.includes('data-melo-act="connect-microsoft"'));
check("connect buttons are never disabled", !/connect-google"\s*\$\{[^}]*disabled/.test(backendSrc) && !/connect-microsoft"\s*\$\{[^}]*disabled/.test(backendSrc));
check("byo panel removed; microsoft setup is guided", !backendSrc.includes("use your own OAuth client") && !backendSrc.includes("melo-gid") && !backendSrc.includes("melo-gsec") && backendSrc.includes("melo-ms-setup") && backendSrc.includes("ms-setup-save") && backendSrc.includes("App registrations") && backendSrc.includes("we walk you through"));
const mainSrc = fs.readFileSync(BASE + "src-tauri/src/main.rs", "utf8");
check("google sign-in is plug and play (built-in client)", mainSrc.includes("BUILTIN_GOOGLE_CLIENT_ID") && mainSrc.includes("fn effective_client") && backendSrc.includes("built-in client automatically"));
check("built-in client used at auth AND refresh", (mainSrc.match(/effective_client\(/g) || []).length >= 2);
check("backend passes login_hint to oauth_begin", backendSrc.includes("login_hint: val(\"melo-hint-email\")"));
check("backend offers IMAP app-password add", backendSrc.includes('data-melo-act="add-password"'));
check("no first-run Google sign-in pop-up", !backendSrc.includes("melo_auth_seen") && !fs.readFileSync(BASE + "app.js", "utf8").includes("melo_auth_seen"));
check("update install is click-only", backendSrc.includes('data-melo-act="install-update"'));

/* --- v0.5.3 fix contracts (source-level) --- */
check("single connect branch (dead duplicate removed)", (backendSrc.match(/act === "connect-google" \|\| act === "connect-microsoft"\) \{/g) || []).length === 1);
check("update status node lives in Updates section", backendSrc.includes('<div id="melo-update-status"') && backendSrc.includes("updateStatus(") && backendSrc.indexOf('<div id="melo-update-status"') > backendSrc.indexOf('group-title">Updates'));
check("kbd chips stay inline inside set-lbl", fs.readFileSync(BASE + "styles.css", "utf8").includes(".set-lbl .kbd"));
check("version ships from tauri.conf via core_status", mainSrc.includes('include_str!("../tauri.conf.json")') && backendSrc.includes("this.state.version"));

/* --- backend behavior pass (mocked invoke, isolated dom) --- */
const bdom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true });
const bw = bdom.window;
const bcalls = [];
const bstate = { accounts: [], google_ready: true, microsoft_ready: false, version: "9.9.9", ai_provider: "ollama", ollama_model: "llama3.2:3b", has_cloud_key: false };
bw.__TAURI__ = {
  core: { invoke: async (cmd, args) => {
    bcalls.push({ cmd, args });
    if (cmd === "core_status" || cmd === "oauth_wait") return { ...bstate };
    if (cmd === "update_check") return { version: "9.9.9", current: "0.5.2" };
    if (cmd === "oauth_begin") return { url: "https://example.test/auth" };
    return { ...bstate };
  } },
  opener: { openUrl: async () => {} },
};
bw.render = () => {};
try {
  bw.eval(fs.readFileSync(BASE + "backend.js", "utf8"));
  await wait(40);
  bw.document.body.innerHTML = bw.MELO.settingsSection();
  check("version label renders from core_status", (bw.document.body.innerHTML || "").includes("Melo v9.9.9"));
  bw.document.querySelector('[data-melo-act="connect-google"]').click();
  await wait(60);
  check("connect-google actually starts OAuth (dead-branch regression)", bcalls.some((c) => c.cmd === "oauth_begin" && c.args && c.args.provider === "google"));
  bw.document.querySelector('[data-melo-act="check-update"]').click();
  await wait(60);
  const us = (bw.document.getElementById("melo-update-status") || {}).textContent || "";
  const gs = (bw.document.getElementById("melo-status") || {}).textContent || "";
  check("update status renders in Updates row, not global status", us.includes("Update available: v9.9.9") && !gs.includes("Update available"));
  const sel = bw.document.getElementById("melo-ai-provider");
  sel.value = "openai";
  sel.dispatchEvent(new bw.Event("change", { bubbles: true }));
  check("AI hint follows backend to Cloud", bw.document.getElementById("melo-ai-hint").textContent === "Cloud");
  sel.value = "ollama";
  sel.dispatchEvent(new bw.Event("change", { bubbles: true }));
  check("AI hint follows backend back to Ollama model", bw.document.getElementById("melo-ai-hint").textContent.includes("llama3"));
} catch (e) {
  errors.push("backend behavior pass THREW: " + (e && e.stack || e));
  console.log("FAIL  backend behavior pass threw");
}

/* --- v0.5.4 UI batch contracts --- */
const stylesCss = fs.readFileSync(BASE + "styles.css", "utf8");
const appSrc = fs.readFileSync(BASE + "app.js", "utf8");
check("Microsoft walkthrough says which account to register with", backendSrc.includes("any personal Microsoft account") && backendSrc.includes("different account than the one you will sign in to Melo with"));
check("sidebar collapse animates (grid transition)", stylesCss.includes("transition: grid-template-columns 300ms"));
check("collapsed rail fades labels (no display:none on nav labels)", stylesCss.includes('.shell[data-collapsed="1"] .brand-mark { display: none; }') && stylesCss.includes("opacity: 0; max-width: 0"));
check("brand mark matches app icon (ink tile)", stylesCss.includes("background: #2d3540"));
check("app icon ships with alpha channel", fs.readFileSync(BASE + "images/app-icon.png")[25] === 6);
check("bundler icons ship with alpha channel", fs.readFileSync(BASE + "src-tauri/icons/icon.png")[25] === 6);
check("settings Go Back control exists", appSrc.includes('data-act="settings-back"'));

/* --- desktop path: settings wrap containment (stray-div regression) --- */
try {
  const ddom = new JSDOM(html, { url: "http://localhost:4173/", runScripts: "outside-only", pretendToBeVisual: true });
  const dw = ddom.window;
  dw.matchMedia = dw.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  dw.render = () => {};
  dw.__TAURI__ = {
    core: { invoke: async (cmd) => {
      if (cmd === "core_status") return { accounts: [], google_ready: true, microsoft_ready: false, version: "9.9.9", ai_provider: "ollama", ollama_model: "llama3.2:3b", has_cloud_key: false };
      if (cmd === "update_check") return { version: "", current: "9.9.9" };
      return {};
    } },
    opener: { openUrl: async () => {} },
  };
  const drun = (file, transform = (x) => x) => { dw.eval(transform(fs.readFileSync(BASE + file, "utf8"))); };
  drun("data.js");
  drun("agent.js", (x) => x.replace("export const Agent", "const Agent") + "\nwindow.__Agent = Agent;");
  drun("backend.js");
  drun("app.js", (x) => x.replace('import { Agent } from "./agent.js";', "const Agent = window.__Agent;"));
  await wait(80);
  const dclick = (act) => { const el = Array.from(dw.document.querySelectorAll("[data-act]")).find((x) => x.dataset.act === act); if (el) el.click(); return !!el; };
  check("desktop: rail offers settings", dclick("nav:settings"));
  await wait(60);
  const rp = dw.document.getElementById("read-pane");
  const wrapEl = rp && rp.firstElementChild;
  check("desktop settings: single settings-wrap child", !!wrapEl && rp.children.length === 1 && wrapEl.classList.contains("settings-wrap"));
  const dtitles = wrapEl ? Array.from(wrapEl.querySelectorAll(".group-title")).map((e) => e.textContent.trim()) : [];
  check("desktop settings: all sections inside wrap", ["Accounts", "AI provider", "Updates"].every((t) => dtitles.includes(t)) && dtitles.some((t) => t.startsWith("Writing")) && wrapEl.innerHTML.includes("Personal dictionary"));
  check("desktop settings: status line inside wrap", !!wrapEl.querySelector("#melo-status"));
  const secHTML = dw.MELO.settingsSection();
  const opens = (secHTML.match(/<div\b/g) || []).length;
  const closes = (secHTML.match(/<\/div>/g) || []).length;
  check("settingsSection div balance (" + opens + "/" + closes + ")", opens === closes && opens > 10);
  const backBtn = wrapEl.querySelector('[data-act="settings-back"]');
  check("settings Go Back button renders", !!backBtn);
  if (backBtn) { backBtn.click(); await wait(60); }
  check("Go Back exits settings", !dw.document.getElementById("read-pane").innerHTML.includes("settings-wrap"));
} catch (e) {
  errors.push("desktop settings pass THREW: " + (e && e.stack || e));
  console.log("FAIL  desktop settings pass threw");
}

/* --- v0.5.5 sign-in fixes (opener capability, registered redirect, federated email) --- */
const oauthRs = fs.readFileSync(BASE + "melo-core/src/oauth.rs", "utf8");
const capsJson = fs.readFileSync(BASE + "src-tauri/capabilities/default.json", "utf8");
check("sign-in can open the system browser (opener capability granted)", capsJson.includes('"opener:default"') && capsJson.includes('"core:default"') && capsJson.includes('"main"'));
check("sign-in redirect matches registered URI (127.0.0.1:18923/oauth)", (oauthRs.match(/127\.0\.0\.1:\{port\}\/oauth/g) || []).length === 2 && oauthRs.includes('starts_with("/oauth")') && mainSrc.includes('TcpListener::bind(("127.0.0.1", 18923))'));
check("federated college accounts get an email claim fallback", oauthRs.includes("preferred_username") && oauthRs.contains ? true : oauthRs.includes("upn"));
check("no-browser case shows a copyable sign-in link", backendSrc.includes("No browser opened — copy this link"));
check("busy clicks are never silent", backendSrc.includes("still busy with the previous action"));

/* --- v0.6.0 one-click local AI setup --- */
check("AI setup commands registered", mainSrc.includes("ai_setup_status,") && mainSrc.includes("ai_setup_install,") && mainSrc.includes("ai_setup_pull,"));
check("AI installer uses official script (unix terminal) + winget (windows)", mainSrc.includes("ollama.com/install.sh") && mainSrc.includes("winget") && mainSrc.includes("xdg-terminal-exec"));
check("settings offers Install Ollama + Pull model buttons", backendSrc.includes('data-melo-act="ai-install"') && backendSrc.includes('data-melo-act="ai-pull"') && backendSrc.includes("melo-ai-setup-note"));
check("Test connection actually generates (MELLO-OK probe)", backendSrc.includes("/api/generate") && backendSrc.includes("MELLO-OK"));
check("setup status peek/poll wired (backend + settingsView kick)", backendSrc.includes("aiSetupPeek") && backendSrc.includes("aiSetupPoll") && appSrc.includes("aiSetupPeek"));
check("sync failures hint at Gmail IMAP setting", backendSrc.includes("Enable IMAP"));

/* --- v0.6.1 IMAP XOAUTH2 fix (double base64 → "Invalid SASL argument") --- */
const mailRs = fs.readFileSync(BASE + "melo-core/src/mail.rs", "utf8");
check("IMAP XOAUTH2 passes the RAW blob (imap crate base64-encodes process() output itself)",
  mailRs.includes("xoauth2_raw(email, access_token)") && !mailRs.includes("let x = xoauth2_string(email, access_token)"));
check("xoauth2_raw builds the unencoded user/auth/terminator string",
  mailRs.includes("fn xoauth2_raw(email: &str, access_token: &str) -> String")
  && mailRs.includes('format!("user={email}\\x01auth=Bearer {access_token}\\x01\\x01")'));

/* --- v0.7.0 batch: freeze fix, filters, light mail, labels, P0/P1 --- */
const dbRs = fs.readFileSync(BASE + "melo-core/src/db.rs", "utf8");
const dataSrc = fs.readFileSync(BASE + "data.js", "utf8");
check("send + sync run off the main thread (async spawn_blocking — no app freeze)",
  mainSrc.includes("async fn send_email") && mainSrc.includes("spawn_blocking")
  && mainSrc.includes("async fn sync_account") && mainSrc.includes("send_email_blocking"));
check("account filter compares ids as strings (numeric account ids broke per-account view)",
  appSrc.includes('String(e.accountId) === String(S.acct)') && appSrc.includes("String(e.accountId) === String(id)"));
check("mail canvas is always light (emails render as designed, theme only dresses chrome)",
  appSrc.includes("background:#ffffff") && !appSrc.includes('background:${dark ? "#1b1c20"'));
check("undo-send holds the mail5s with a visible spinner + Undo",
  appSrc.includes("sendHold") && appSrc.includes("Send cancelled") && appSrc.includes('"Sending in 5s…"'));
check("block sender + one-click unsubscribe (List-Unsubscribe) actions",
  appSrc.includes('data-act="block:') && appSrc.includes('data-act="unsub:')
  && mailRs.includes("list-unsubscribe") && dbRs.includes("list_unsub"));
check("labels config: add/remove, priority up/down, sidebar folders",
  appSrc.includes("label-add") && appSrc.includes("label-pri:") && appSrc.includes("label-folder:"));
check("bracket tags classify ([urgent] etc. + per-label words, priority-ordered effCat)",
  appSrc.includes("function effCat") && appSrc.includes("function catOrder")
  && backendSrc.includes("\\[([a-z]{3,20})\\]"));
check("money rule catches bank/UPI debits (HDFC alerts → Money, below Urgent)",
  backendSrc.includes("debited|credited|upi") && dataSrc.indexOf('"money"') < dataSrc.indexOf('"work"'));
check("tracking pixels stripped while real images stay",
  backendSrc.includes("function stripTrackers"));
check("Ollama setup: visible Test connection + buttons retire when done",
  backendSrc.includes('melo-ai-test-btn') && backendSrc.includes("installBtn.style.display")
  && backendSrc.includes("pullBtn.style.display"));
check("AI router: per-feature model routes saved + honored (draft/summary/tone)",
  mainSrc.includes("route_draft") && mainSrc.includes("Some(\"draft\")")
  && backendSrc.includes("melo-ai-rdraft") && appSrc.includes('"summary"'));
check("scheduled sends fire while Melo is open (local scheduler, honest label)",
  appSrc.includes("function firePendingSends") && appSrc.includes("function queueScheduled"));
check("multi-term local search (every term must match, zero servers)",
  appSrc.includes("terms.every"));
check("urgent rows carry the translucent wash class",
  appSrc.includes("cat-${effCat(e)}") && fs.readFileSync(BASE + "styles.css", "utf8").includes(".msg-row.cat-urgent"));
check("AI draft + tone rewrite routed through the router features",
  appSrc.includes('completeAI(sys, prompt, "draft")') && appSrc.includes('completeAI(sys, prev, "tone")'));

/* --- final --- */
console.log("");
if (errors.length) {
  for (const e of errors) console.log("assert failed: " + e.replace(/\n/g, " | "));
  console.log("SMOKE FAILED — " + errors.length + " issue(s)");
  process.exit(1);
}
console.log("ALL CLEAN — boot + full interaction pass with zero JS errors");
process.exit(0); // module-level schedulers (send-later tick) keep the loop alive
