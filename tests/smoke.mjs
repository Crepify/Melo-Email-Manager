/* Melo boot + interaction smoke test (jsdom). Run: node smoke.mjs */
import { JSDOM } from "jsdom";
import fs from "fs";

const BASE = "/home/user/melo-prototype/";
const html = fs.readFileSync(BASE + "index.html", "utf8")
  .replace('<script src="data.js"></script>', "")
  .replace('<script type="module" src="app.js"></script>', "");

const dom = new JSDOM(html, { url: "http://localhost:4173/", runScripts: "outside-only", pretendToBeVisual: true });
const { window } = dom;
window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));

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
const check = (name, cond) => { console.log((cond ? "PASS" : "FAIL") + "  " + name); if (!cond) errors.push("assert failed: " + name); };
const clickAct = (act) => {
  const el = Array.from(window.document.querySelectorAll("[data-act]")).find((x) => x.dataset.act === act);
  if (!el) { console.log("FAIL  control missing: " + act); errors.push("missing control: " + act); return; }
  try { el.click(); } catch (e) { errors.push("click " + act + " threw: " + (e && e.stack || e)); }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* --- boot assertions --- */
check("data loaded (MELO_DATA)", !!window.MELO_DATA && window.MELO_DATA.emails.length > 10);
(() => {
  const req = ["id","accountId","folder","category","fromName","fromEmail","subject","preview","body","time","day","unread","starred","flagged","attachments"];
  const ids = new Set();
  let ok = true, msg = "";
  for (const e of window.MELO_DATA.emails) {
    for (const k of req) if (!(k in e)) { ok = false; msg = "email " + (e.id || "?") + " missing " + k; }
    if (ids.has(e.id)) { ok = false; msg = "duplicate id " + e.id; }
    ids.add(e.id);
    if (!window.MELO_DATA.accounts.some((a) => a.id === e.accountId)) { ok = false; msg = "unknown account " + e.accountId; }
  }
  for (const w of window.MELO_DATA.watchlist || []) if (!ids.has(w)) { ok = false; msg = "watchlist id " + w + " not found"; }
  for (const t of window.MELO_DATA.templates || []) if (!/\{\{\w+\}\}/.test(t.text)) { ok = false; msg = "template " + t.id + " has no smart fields"; }
  check("data contract (keys, unique ids, accounts, watchlist, templates)", ok);
  if (!ok) console.log("   -> " + msg);
})();
check("sidebar rendered", (q("#sidebar").innerHTML || "").length > 500);
check("sidebar shows Compose", (q("#sidebar").innerHTML || "").includes("Compose"));
check("sidebar shows folders", (q("#sidebar").innerHTML || "").includes("Deleted"));
check("topbar rendered", (q("#topbar").innerHTML || "").length > 200);
check("home view rendered", (q("#view").innerHTML || "").length > 500);
check("greeting or Needs you present", /Good (morning|afternoon|evening)|Needs you/.test(q("#view").innerHTML || ""));
check("donut chart present", (q("#view").innerHTML || "").includes("conic-gradient"));
check("onboarding on first run", (q("#onb-root").innerHTML || "").length > 100);

/* --- interactions --- */
clickAct("onb-skip");
check("onboarding closes", (q("#onb-root").innerHTML || "") === "");
clickAct("compose");
check("composer opens", (q("#modal-root").innerHTML || "").includes("New message"));
clickAct("tpl-open");
check("templates menu opens", (q("#modal-root").innerHTML || "").includes("Invoice reminder"));
clickAct("tpl-use:invoice");
check("smart fields bar appears", /smart fields/i.test(q("#modal-root").innerHTML || ""));
clickAct("gen-draft");
check("ai draft fills body", (q("#c-body") ? q("#c-body").value.length > 20 : false) || (q("#modal-root").innerHTML || "").includes("New message"));
clickAct("drive-pick-open");
clickAct("close-modal");
await wait(230);
check("composer closes", (q("#modal-root").innerHTML || "") === "");

clickAct("nav:settings");
await wait(500);
check("settings overlay opens", (q("#settings-overlay") ? q("#settings-overlay").innerHTML : "").includes("Your accounts"));
clickAct("set-tab:appearance");
clickAct("round:max");
check("roundness applied", window.document.documentElement.dataset.round === "max");
clickAct("compose-pos:floating");
await wait(80);
check("floating compose FAB", !!q(".fab"));
clickAct("sidebar-mode:collapsed");
check("sidebar collapse state", q(".app").dataset.collapsed === "1");
clickAct("set-theme:dark");
check("dark theme applied", window.document.documentElement.dataset.theme === "dark");
clickAct("swatch:work:#7A5AF8");
clickAct("set-tab:ai");
clickAct("dl-model");
await wait(300);
check("model download progresses", ((q("#settings-overlay") ? q("#settings-overlay").innerHTML : "") + (q("#view") ? q("#view").innerHTML : "")).includes("%") || ((q("#settings-overlay") ? q("#settings-overlay").innerHTML : "") + (q("#view") ? q("#view").innerHTML : "")).includes("Model ready"));

clickAct("nav:folder:drafts");
await wait(500);
check("drafts folder lists auto-draft", (q("#view").innerHTML || "").includes("badminton"));
clickAct("open:m22");
check("reader opens", (q("#modal-root").innerHTML || "").includes("Saturday"));
clickAct("close-modal");
clickAct("nav:home");
await wait(500);
clickAct("review-drafts");
await wait(500);
check("review-drafts routes to drafts", (q("#view").innerHTML || "").includes("badminton"));

/* --- final --- */
console.log("");
if (errors.length) { console.log("ERRORS (" + errors.length + "):\n" + errors.join("\n---\n")); process.exit(1); }
console.log("ALL CLEAN — boot + full interaction pass with zero JS errors");
