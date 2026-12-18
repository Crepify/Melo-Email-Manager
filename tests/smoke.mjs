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

/* --- final --- */
console.log("");
if (errors.length) {
  for (const e of errors) console.log("assert failed: " + e.replace(/\n/g, " | "));
  console.log("SMOKE FAILED — " + errors.length + " issue(s)");
  process.exit(1);
}
console.log("ALL CLEAN — boot + full interaction pass with zero JS errors");
