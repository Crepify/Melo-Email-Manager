/* backend.js — bridge to the real backend (melo-core via Tauri invoke).
   Desktop (invoke available): REAL mail only — no dummy data, ever.
   Browser preview (no invoke): sample data stays for design previews. */
(function () {
  const invoke =
    (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) || null;

  const FOLDER_MAP = {
    inbox: "INBOX",
    sent: "Sent",
    drafts: "Drafts",
    archive: "Archive",
    junk: "Junk",
    deleted: "Trash",
    snoozed: "Snoozed",
  };

  const CATEGORY_RULES = [
    ["urgent", /\b(urgent|asap|action required|final reminder|deadline|immediately)\b/i],
    ["money", /\b(invoice|payment|receipt|refund|billing|salary|payroll|transaction|debit|debited|credited|upi|bank|atm|withdraw|imps|neft|rtgs)\b/i],
    ["work", /\b(meeting|standup|review|sprint|deploy|report|proposal|interview|agenda)\b/i],
    ["school", /\b(assignment|exam|course|lecture|homework|semester|syllabus|professor)\b/i],
    ["news", /\b(newsletter|digest|weekly update|unsubscribe)\b/i],
  ];

  function escHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function guessCategory(r, folder) {
    if (folder === "junk") return "news";
    // Explicit bracket tags win first: subject "[urgent]" → urgent. Every
    // class can opt into the same rule (custom labels are honoured app-side).
    const tag = /\[([a-z]{3,20})\]/i.exec(r.subject || "");
    if (tag) {
      const id = tag[1].toLowerCase();
      const cats = (window.MELO_DATA && window.MELO_DATA.categories) || [];
      if (cats.some((c) => c.id === id)) return id;
    }
    const hay = `${r.subject || ""} ${r.fromAddr || ""} ${r.preview || ""}`;
    for (const [id, re] of CATEGORY_RULES) if (re.test(hay)) return id;
    return "personal";
  }

  const HUES = ["#5b8af5", "#7b6ef6", "#2f9e6e", "#c2683a", "#b04a6e", "#3a8fa8"];
  function hueFor(email) {
    let h = 0;
    for (const c of String(email)) h = (h * 31 + c.charCodeAt(0)) % 997;
    return HUES[h % HUES.length];
  }
  function initialsFor(a) {
    const base = (a.display_name || a.email || "?").trim();
    const parts = base.split(/[\s@._-]+/).filter(Boolean);
    return ((parts[0] || "?")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }
  function fmtWhen(dateStr, dateTs) {
    const d = dateTs ? new Date(dateTs * 1000) : new Date(dateStr);
    if (isNaN(d)) return { time: "", day: "" };
    const now = new Date();
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((today - day) / 86400000);
    const label =
      diff === 0 ? "Today" : diff === 1 ? "Yesterday" :
      diff < 7 ? d.toLocaleDateString("en-US", { weekday: "long" }) :
      d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return { time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), day: label };
  }
  function stripHtml(html) {
    return String(html || "")
      .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  // Tracking protection (P0): strip 1×1 / hidden pixel trackers from HTML
  // mail. Real images (logos, banners) stay visible — nothing else changes.
  function stripTrackers(html) {
    if (!html) return html;
    return String(html).replace(/<img\b[^>]*>/gi, (tag) => {
      const m = tag.match(/(?:width|height)\s*=\s*["']?(\d{1,3})["']?/i);
      const tiny = m && Number(m[1]) <= 2;
      const hidden = /display\s*:\s*none|visibility\s*:\s*hidden/i.test(tag);
      const pixelish = /\/px\/|\/pixel|open\.tracking|open\.list-manage|open\.mlstat|doubleclick|track\./i.test(tag);
      return tiny || hidden || pixelish ? "" : tag;
    });
  }
  function toAppMsg(r, account, folder) {
    const body = r.bodyText && r.bodyText.trim() ? r.bodyText : stripHtml(r.bodyHtml);
    const dateTs = Number(r.dateTs || 0) || Math.floor(Date.parse(r.date || "") / 1000) || 0;
    const when = fmtWhen(r.date, dateTs);
    const flags = String(r.flags || "");
    const seen = typeof r.seen === "boolean" ? r.seen : flags.split(",").includes("seen");
    const starred = typeof r.starred === "boolean" ? r.starred : flags.split(",").includes("flagged");
    const attachments = Array.isArray(r.attachments)
      ? r.attachments.map((a) => (typeof a === "string" ? a : a.filename || "attachment"))
      : [];
    return {
      id: "live-" + r.id,
      accountId: account.id,
      folder,
      category: guessCategory(r, folder),
      fromName: r.fromName || r.fromAddr || "(unknown)",
      fromEmail: r.fromAddr || "",
      subject: r.subject || "(no subject)",
      preview: r.preview || body.slice(0, 140),
      body: body || r.preview || "(empty message)",
      bodyHtml: stripTrackers(r.bodyHtml || ""),
      listUnsub: String(r.listUnsub || "").trim(),
      time: when.time,
      day: when.day,
      dateRaw: r.date || "",
      dateTs,
      unread: !seen,
      starred,
      flagged: starred,
      attachments,
      _live: { accountId: account.id, folder: FOLDER_MAP[folder], uid: r.uid, id: r.id },
    };
  }
  function computeWeek(msgs) {
    const days = [];
    const now = new Date();
    const counts = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      days.push(d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 2));
      counts.push(0);
    }
    for (const m of msgs) {
      const t = m.dateTs ? m.dateTs * 1000 : Date.parse(m.dateRaw || "");
      if (!t || isNaN(t)) continue;
      const d = new Date(t);
      for (let i = 0; i < 7; i++) {
        const bucket = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
        if (d.getFullYear() === bucket.getFullYear() && d.getMonth() === bucket.getMonth() && d.getDate() === bucket.getDate()) {
          counts[i] += 1;
          break;
        }
      }
    }
    const max = Math.max(1, ...counts);
    return days.map((d, i) => ({ d, v: Math.round((counts[i] / max) * 100) }));
  }

  const MELO = {
    available: !!invoke,
    live: false,
    state: null,
    error: "",
    syncError: "",
    syncing: false,
    busy: false,
    pendingUpdate: null,
    version: "",
    _msgById: null,

    async probe() {
      if (!invoke) return;
      try {
        this.state = await invoke("core_status");
        this.error = "";
        if (this.state && this.state.version) this.version = this.state.version;
        if (!this.version && window.__TAURI__ && window.__TAURI__.app && window.__TAURI__.app.getVersion) {
          try { this.version = await window.__TAURI__.app.getVersion(); } catch (e) {}
        }
      } catch (e) {
        this.error = String(e);
      }
    },

    /* ---------- live mail engine ---------- */
    async goLive() {
      const D = window.MELO_DATA;
      if (!D) return;
      const accounts = (this.state && this.state.accounts) || [];
      // Desktop = real mail only. Zero accounts = honest empty states, never dummy mail.
      const mappedAccounts = accounts.map((a) => ({
        id: a.id,
        name: a.display_name || a.email.split("@")[0],
        email: a.email,
        provider: a.provider || "imap",
        hue: hueFor(a.email),
        initials: initialsFor(a),
      }));
      D.accounts = mappedAccounts.length
        ? mappedAccounts
        : [{ id: "none", name: "No account yet", email: "Connect one in Settings", provider: "None", hue: "#8a93a6", initials: "–" }];
      await this.loadAll();
      this.live = true;
      this.rerender();

      if (!accounts.length) return;
      this.syncing = true;
      this.syncError = "";
      this.rerender();
      try {
        for (const a of accounts) {
          await invoke("sync_account", { account_id: a.id });
        }
        await this.loadAll();
      } catch (e) {
        this.syncError = String(e) + (/imap|xoauth|permission|authentication/i.test(String(e)) && accounts.some((a) => a.provider === "google")
          ? " — Gmail: IMAP must be enabled (Gmail → Settings → See all settings → Forwarding and POP/IMAP → Enable IMAP), then press r to retry."
          : "");
      } finally {
        this.syncing = false;
        this.rerender();
      }
    },

    async retrySync() {
      if (!invoke || this.syncing) return;
      const accounts = (this.state && this.state.accounts) || [];
      if (!accounts.length) return;
      this.syncing = true;
      this.syncError = "";
      this.rerender();
      try {
        for (const a of accounts) {
          await invoke("sync_account", { account_id: a.id });
        }
        await this.loadAll();
        if (typeof toast === "function") toast("Mail synced");
      } catch (e) {
        this.syncError = String(e) + (/imap|xoauth|permission|authentication/i.test(String(e)) && accounts.some((a) => a.provider === "google")
          ? " — Gmail: IMAP must be enabled (Gmail → Settings → See all settings → Forwarding and POP/IMAP → Enable IMAP)."
          : "");
        if (typeof toast === "function") toast("Sync failed: " + String(e));
      } finally {
        this.syncing = false;
        this.rerender();
      }
    },

    async loadAll() {
      const D = window.MELO_DATA;
      const accounts = (this.state && this.state.accounts) || [];
      let all = [];
      for (const a of accounts) {
        for (const folder of Object.keys(FOLDER_MAP)) {
          try {
            const rows = await invoke("list_messages", {
              account_id: a.id,
              folder: FOLDER_MAP[folder],
              limit: 200,
              offset: 0,
              q: "",
            });
            const mapped = rows.map((r) => toAppMsg(r, a, folder));
            all = all.concat(mapped);
          } catch (e) { /* folder may not exist on server yet */ }
        }
      }
      all.sort((x, y) => (y.dateTs - x.dateTs) || ((y._live.id || 0) - (x._live.id || 0)));
      D.emails = all;
      D.weekStats = computeWeek(all);
      D.watchlist = [];
      D.watchNotes = {};
      D.freeSlots = ["Today, 5:00 PM", "Tomorrow, 9:00 AM", "Tomorrow, 2:30 PM", "Friday, 11:30 AM"];
      this._msgById = new Map(all.map((m) => [m.id, m]));
    },

    rerender() {
      if (typeof window.render === "function") window.render();
      else {
        if (typeof renderChrome === "function") renderChrome();
        if (typeof renderView === "function") renderView();
      }
    },

    async markSeen(e, seen = true) {
      if (!e || !e._live) return;
      e.unread = !seen;
      try {
        await invoke("mark_seen", {
          account_id: e._live.accountId,
          folder: e._live.folder,
          uid: e._live.uid,
          seen,
        });
      } catch (err) { /* keep UI state; retries on sync */ }
      this.rerender();
    },

    async markStarred(e, starred) {
      if (!e || !e._live) return;
      e.starred = starred;
      e.flagged = starred;
      try {
        await invoke("mark_starred", {
          account_id: e._live.accountId,
          folder: e._live.folder,
          uid: e._live.uid,
          starred,
        });
      } catch (err) {
        if (typeof toast === "function") toast("Star sync failed: " + String(err));
      }
      this.rerender();
    },

    async moveMessage(e, appFolder) {
      if (!e || !e._live) return;
      const toFolder = FOLDER_MAP[appFolder];
      if (!toFolder) return;
      const prevFolder = e.folder;
      const prevRemote = e._live.folder;
      e.folder = appFolder;
      e._live.folder = toFolder;
      this.rerender();
      try {
        await invoke("move_message", {
          account_id: e._live.accountId,
          from_folder: prevRemote,
          uid: e._live.uid,
          to_folder: toFolder,
        });
      } catch (err) {
        e.folder = prevFolder;
        e._live.folder = prevRemote;
        this.rerender();
        if (typeof toast === "function") toast("Move failed: " + String(err));
      }
    },

    async saveDraft(cs) {
      if (!cs) return;
      const accountId = Number(cs.from);
      if (!accountId || isNaN(accountId)) return;
      const body = cs.body.replace(/\{\{(\w+)\}\}/g, (m, w) => ((cs.fields && cs.fields[w]) || ""));
      try {
        await invoke("save_draft", {
          account_id: accountId,
          to: cs.to || "",
          cc: cs.cc || "",
          subject: cs.subject || "(no subject)",
          body_text: body,
        });
        await this.loadAll();
        this.rerender();
      } catch (err) {
        if (typeof toast === "function") toast("Draft save failed: " + String(err));
      }
    },

    async completeAI(system, prompt, feature) {
      if (!invoke) return null;
      return await invoke("ai_complete", { system: system || "", prompt, feature: feature || null });
    },

    /* fire-and-forget real send; sendMail() keeps its optimistic UI */
    async send(cs) {
      const accountId = Number(cs.from);
      if (!accountId || isNaN(accountId)) {
        if (typeof toast === "function") toast("Connect an email account in Settings first");
        return;
      }
      const body = cs.body.replace(/\{\{(\w+)\}\}/g, (m, w) => ((cs.fields && cs.fields[w]) || ""));
      try {
        await invoke("send_email", {
          account_id: accountId,
          to: cs.to,
          cc: cs.cc || "",
          subject: cs.subject || "(no subject)",
          body_text: body,
          body_html: "",
        });
        if (typeof toast === "function") toast("Sent via SMTP");
        try {
          await invoke("sync_account", { account_id: accountId });
          await this.loadAll();
          this.rerender();
        } catch (e) {}
      } catch (err) {
        if (typeof toast === "function") toast("Send failed: " + String(err), null);
      }
    },

    /* ---------- settings panel + updates ---------- */
    el(id) {
      return document.getElementById(id);
    },

    status(msg, isError) {
      const s = this.el("melo-status");
      if (s) {
        s.textContent = msg || "";
        s.style.color = isError ? "var(--danger)" : "var(--text-secondary)";
      }
    },
    updateStatus(msg, isError) {
      const s = this.el("melo-update-status");
      if (s) {
        s.textContent = msg || "";
        s.style.color = isError ? "var(--danger)" : "var(--text-secondary)";
      }
    },

    async openUrl(url) {
      try {
        if (window.__TAURI__ && window.__TAURI__.opener && window.__TAURI__.opener.openUrl) {
          await window.__TAURI__.opener.openUrl(url);
          return true;
        }
      } catch (e) { /* fall through */ }
      try {
        if (window.open(url, "_blank")) return true;
      } catch (e) { /* fall through */ }
      return false;
    },

    settingsSection() {
      if (!this.available) return "";
      const s = this.state || {};
      const accounts = s.accounts || [];
      const acc = (k, d) => (s[k] === undefined || s[k] === null ? d : s[k]);
      const rows = accounts.length
        ? accounts
            .map(
              (a) => `
        <div class="set-row">
          <div class="set-lbl">
            <b>${escHtml(a.email)}</b>
            <span>${escHtml(a.provider)} · connected</span>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-quiet" data-melo-act="sync" data-id="${a.id}">Sync</button>
            <button class="btn btn-ghost" data-melo-act="remove" data-id="${a.id}">Remove</button>
          </div>
        </div>`
            )
            .join("")
        : `<div class="set-row"><div class="set-lbl"><b>No accounts connected</b><span>Connect Gmail, Outlook, or an IMAP account below.</span></div></div>`;

      return `
      <section>
        <div class="group-title">Accounts</div>
        <div class="group">
          ${rows}
          <div class="set-row connect-row">
            <div class="set-lbl">
              <b>Connect via browser</b>
              <span>OAuth keeps tokens locally on this device. Add your email so your provider opens its own sign-in page directly — work or school accounts route straight to your organization.</span>
            </div>
            <div class="connect-controls">
              <input class="input" id="melo-hint-email" placeholder="you@example.com (optional)" aria-label="Your email for sign-in" style="width:210px">
              <button class="btn btn-primary" data-melo-act="connect-google">Google</button>
              <button class="btn btn-primary" data-melo-act="connect-microsoft">Microsoft</button>
            </div>
            <div class="connect-note">Google works out of the box — sign-in uses Melo's built-in client automatically. Microsoft needs a one-time free registration (click it and we walk you through).</div>
            <div class="disclosure-body" id="melo-ms-setup" style="display:none">
              <div class="set-lbl" style="margin:2px 0 12px">
                <b>One-time Microsoft setup (free, about 3 minutes)</b>
                <span>Microsoft requires every app to be registered, so you create one once — it stays yours. Google needs none of this.</span>
              </div>
              <div class="set-lbl" style="margin:2px 0 12px">
                <span>
                  <b>Tip:</b> Sign in to the portal with any personal Microsoft account (e.g. @outlook.com) &mdash; it is only used once to register the app, so it can be a different account than the one you will sign in to Melo with. Work and school accounts can still sign in later.<br>
                  <b>1.</b> Open <a href="https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" target="_blank" rel="noreferrer">portal.azure.com &rarr; App registrations</a> &rarr; <b>New registration</b>.<br>
                  <b>2.</b> Name it <b>Melo</b>; pick &ldquo;Accounts in any organizational directory and personal Microsoft accounts&rdquo;. <b>Redirect URI</b> &rarr; platform <b>Mobile and desktop applications</b> &rarr; <code>http://127.0.0.1:18923/oauth</code> &rarr; <b>Register</b>.<br>
                  <b>3.</b> Copy the <b>Application (client) ID</b> from the Overview page and paste it below. No secret needed.
                </span>
              </div>
              <label class="field-lbl">Microsoft Client ID
                <input class="input" id="melo-mid" placeholder="00000000-0000-0000-0000-000000000000">
              </label>
              <div>
                <button class="btn btn-primary" data-melo-act="ms-setup-save">Save &amp; continue to sign-in</button>
              </div>
            </div>
          </div>
          </div>


          <details class="disclosure">
            <summary>Custom IMAP &amp; SMTP <span style="color:var(--text-tertiary);font-size:12px">App password</span></summary>
            <div class="disclosure-body">
              <label class="field-lbl">Email <input class="input" id="melo-pw-email" placeholder="you@example.com"></label>
              <label class="field-lbl">App password <input class="input" id="melo-pw-pass" type="password" placeholder="16 characters"></label>
              <label class="field-lbl">IMAP host <input class="input" id="melo-pw-imap" placeholder="imap.example.com"></label>
              <label class="field-lbl">SMTP host <input class="input" id="melo-pw-smtp" placeholder="smtp.example.com"></label>
              <div>
                <button class="btn btn-quiet" data-melo-act="add-password">Add IMAP account</button>
              </div>
            </div>
          </details>
        <div id="melo-status" style="margin-top:8px;padding-left:4px;font-size:12.5px;color:var(--text-secondary)"></div>
      </section>

      <section>
        <div class="group-title">AI provider</div>
        <div class="group">
          <div class="set-row">
            <div class="set-lbl"><b>Backend</b><span>Local via Ollama, or your own cloud API key.</span></div>
            <select class="select" id="melo-ai-provider" style="width:220px">
              <option value="ollama" ${acc("ai_provider", "ollama") === "ollama" ? "selected" : ""}>Ollama (local)</option>
              <option value="openai" ${acc("ai_provider") === "openai" ? "selected" : ""}>OpenAI compatible</option>
              <option value="anthropic" ${acc("ai_provider") === "anthropic" ? "selected" : ""}>Anthropic</option>
            </select>
          </div>
          <div class="set-row">
            <div class="set-lbl"><b>One-click local setup</b><span id="melo-ai-setup-note">Checking for Ollama…</span></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-quiet" data-melo-act="ai-install" id="melo-ai-install-btn">Install Ollama</button>
              <button class="btn btn-quiet" data-melo-act="ai-pull" id="melo-ai-pull-btn">Pull model</button>
              <button class="btn btn-ghost" data-melo-act="test-ai" id="melo-ai-test-btn">Test connection</button>
            </div>
          </div>
          <details class="disclosure">
            <summary>Model &amp; credentials <span id="melo-ai-hint" style="color:var(--text-tertiary);font-size:12px">${escHtml(acc("ai_provider", "ollama") === "ollama" ? acc("ollama_model", "llama3.2:3b") : (acc("cloud_model", "") || "Cloud"))}</span></summary>
            <div class="disclosure-body">
              <label class="field-lbl">Ollama URL <input class="input" id="melo-ai-ollama" value="${escHtml(acc("ollama_url", "http://127.0.0.1:11434"))}"></label>
              <label class="field-lbl">Ollama model <input class="input" id="melo-ai-omodel" value="${escHtml(acc("ollama_model", "llama3.2:3b"))}"></label>
              <label class="field-lbl">Cloud base URL <input class="input" id="melo-ai-cbase" placeholder="https://api.openai.com/v1" value="${escHtml(acc("cloud_base_url", ""))}"></label>
              <label class="field-lbl">Cloud model <input class="input" id="melo-ai-cmodel" placeholder="gpt-4o-mini / claude-sonnet-4-5" value="${escHtml(acc("cloud_model", ""))}"></label>
              <label class="field-lbl">Cloud API key <input class="input" id="melo-ai-ckey" type="password" placeholder="${acc("has_cloud_key") ? "••• saved (leave blank to keep)" : "sk-…"}"></label>
              <label class="field-lbl">Router — reply drafts (model) <input class="input" id="melo-ai-rdraft" placeholder="blank = main model" value="${escHtml(acc("route_draft", ""))}"></label>
              <label class="field-lbl">Router — summaries (model) <input class="input" id="melo-ai-rsummary" placeholder="blank = main model" value="${escHtml(acc("route_summary", ""))}"></label>
              <label class="field-lbl">Router — tone rewrites (model) <input class="input" id="melo-ai-rtone" placeholder="blank = main model" value="${escHtml(acc("route_tone", ""))}"></label>
              <div style="display:flex;gap:8px">
                <button class="btn btn-quiet" data-melo-act="save-ai">Save AI settings</button>
                <button class="btn btn-ghost" data-melo-act="test-ai">Test connection</button>
              </div>
            </div>
          </details>
        </div>
      </section>

      <section>
        <div class="group-title">Updates</div>
        <div class="group">
          <div class="set-row">
            <div class="set-lbl"><b>Melo v${escHtml(this.version || "…")}</b><span>Checks quietly at launch; never installs without your click.</span></div>
            <div style="display:flex;gap:8px">
              <button class="btn btn-quiet" data-melo-act="check-update">Check</button>
              <button class="btn btn-primary" id="melo-install-btn" data-melo-act="install-update" style="display:none">Install &amp; restart</button>
            </div>
          </div>
          <div id="melo-update-status" style="padding:0 16px 12px;font-size:12.5px;color:var(--text-secondary)"></div>
        </div>
      </section>`;
    },

    async silentUpdateCheck() {
      if (!this.available) return;
      try {
        const up = await invoke("update_check");
        if (up && up.version) {
          this.pendingUpdate = up;
          this.showUpdatePill(up.version);
        }
      } catch (e) { /* offline — stay quiet */ }
    },

    showUpdatePill(version) {
      if (document.getElementById("melo-update-pill")) return;
      const pill = document.createElement("button");
      pill.id = "melo-update-pill";
      pill.textContent = `Update ready: v${version} — Install`;
      pill.style.cssText =
        "position:fixed;right:18px;bottom:18px;z-index:9999;padding:10px 16px;border-radius:999px;border:1px solid var(--accent);background:var(--bg-surface);color:var(--text-primary);font:600 13px/1 var(--font-sans);cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.18)";
      pill.addEventListener("click", async () => {
        pill.textContent = "Downloading…";
        try { await invoke("update_install"); } catch (e) { pill.textContent = String(e); }
      });
      document.body.appendChild(pill);
    },

    async handleAct(el) {
      if (this.busy) { this.status("One moment — Melo is still busy with the previous action…"); return; }
      const act = el.getAttribute("data-melo-act");
      const val = (id) => (this.el(id) ? this.el(id).value.trim() : "");
      this.busy = true;
      el.disabled = true;
      try {
if (act === "ms-setup-save") {
          this.status("Saving…");
          const mid = val("melo-mid");
          if (!mid) {
            this.status("Paste the Application (client) ID first — it is on the Overview page of your app registration.");
          } else {
            this.state = await invoke("save_signin_config", {
              google_client_id: "__KEEP__",
              google_client_secret: "__KEEP__",
              microsoft_client_id: mid,
            });
            this.status("Waiting for Microsoft sign-in in your browser…");
            const begin = await invoke("oauth_begin", { provider: "microsoft", login_hint: val("melo-hint-email") });
            if (!(await this.openUrl(begin.url))) this.status("No browser opened — copy this link into your browser to sign in: " + begin.url, true);
            this.state = await invoke("oauth_wait", { provider: "microsoft" });
            this.status("Connected Microsoft. Syncing…");
            await this.goLive();
            this.refresh();
          }
        } else if (act === "connect-google" || act === "connect-microsoft") {
          const provider = act === "connect-google" ? "google" : "microsoft";
          const ready = provider === "google" ? true : !!(this.state && this.state.microsoft_ready);
          const label = provider === "google" ? "Google" : "Microsoft";
if (!ready) {
            const box = this.el("melo-ms-setup");
            if (box) box.style.display = "block";
            const field = this.el("melo-mid");
            if (field) { field.focus(); if (field.scrollIntoView) field.scrollIntoView({ block: "center" }); }
            this.status("Almost there: Microsoft needs a one-time free app registration (about 3 minutes — steps are right below). Paste the client ID and press Save & continue.");
          } else {
            this.status(`Waiting for ${label} sign-in in your browser…`);
            const begin = await invoke("oauth_begin", { provider, login_hint: val("melo-hint-email") });
            if (!(await this.openUrl(begin.url))) this.status("No browser opened — copy this link into your browser to sign in: " + begin.url, true);
            this.state = await invoke("oauth_wait", { provider });
            this.status(`Connected ${label}. Syncing…`);
            await this.goLive();
            this.refresh();
          }
        } else if (act === "add-password") {
          this.state = await invoke("add_password_account", {
            email: val("melo-pw-email"),
            password: val("melo-pw-pass"),
            imap_host: val("melo-pw-imap"),
            imap_port: 993,
            smtp_host: val("melo-pw-smtp"),
            smtp_port: 587,
          });
          this.status("Account added.");
          await this.goLive();
          this.refresh();
        } else if (act === "remove") {
          this.state = await invoke("remove_account", { id: Number(el.getAttribute("data-id")) });
          this.status("Account removed.");
          await this.goLive();
          this.refresh();
        } else if (act === "sync") {
          this.status("Syncing mail…");
          this.state = await invoke("sync_account", { account_id: Number(el.getAttribute("data-id")) });
          await this.loadAll();
          this.rerender();
          const synced = (this.state.synced || []).map((s) => `${s.folder}: ${s.new} new`).join(", ");
          this.status(synced ? `Sync done — ${synced}` : "Sync done.");
          this.refresh();
        } else if (act === "save-ai") {
          this.state = await invoke("save_ai_config", {
            ai_provider: val("melo-ai-provider"),
            ollama_url: val("melo-ai-ollama"),
            ollama_model: val("melo-ai-omodel"),
            cloud_base_url: val("melo-ai-cbase"),
            cloud_model: val("melo-ai-cmodel"),
            cloud_api_key: val("melo-ai-ckey"),
            route_draft: val("melo-ai-rdraft"),
            route_summary: val("melo-ai-rsummary"),
            route_tone: val("melo-ai-rtone"),
          });
          this.status("AI settings saved.");
        } else if (act === "test-ai") {
          this.status("Testing…");
          const st = await invoke("ai_status");
          if (st.provider === "ollama" || !st.provider) {
            if (!st.ollama_alive) {
              this.status("Ollama isn't running — click Install Ollama above.", true);
            } else if (!(st.ollama_models || []).includes(st.ollama_model)) {
              this.status(`Model ${st.ollama_model} isn't pulled yet — click Pull model above.`, true);
            } else {
              this.status(`Asking ${st.ollama_model} to answer…`);
              try {
                const t0 = Date.now();
                const resp = await fetch((val("melo-ai-ollama") || "http://127.0.0.1:11434") + "/api/generate", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ model: st.ollama_model, prompt: "Reply with exactly: MELLO-OK", stream: false, options: { temperature: 0, num_predict: 8 } }),
                });
                const j = await resp.json();
                const ms = Date.now() - t0;
                const ok = String(j.response || "").includes("MELLO-OK");
                this.status(ok
                  ? `AI responding ✓ — ${st.ollama_model} replied in ${ms}ms.`
                  : `Model replied unexpectedly: "${String(j.response || "").slice(0, 60)}"`, !ok);
              } catch (err) {
                this.status("AI test failed: " + String(err), true);
              }
            }
          } else {
            this.status(st.has_cloud_key ? `Cloud ready — model ${st.cloud_model}.` : "No cloud API key saved yet.", !st.has_cloud_key);
          }
        } else if (act === "ai-install") {
          this.status("Starting the Ollama installer…");
          try {
            const r = await invoke("ai_setup_install");
            this.status(r && r.method === "winget"
              ? "Winget is installing Ollama — Melo will detect it here shortly."
              : "A terminal window opened — enter your password there if asked. Melo detects Ollama as soon as it's ready.");
            this.aiSetupPoll("install");
          } catch (err) {
            this.status(String(err), true);
            if (String(err).includes("ollama.com")) await this.openUrl("https://ollama.com/download");
          }
        } else if (act === "ai-pull") {
          this.state = await invoke("save_ai_config", {
            ai_provider: val("melo-ai-provider"),
            ollama_url: val("melo-ai-ollama"),
            ollama_model: val("melo-ai-omodel"),
            cloud_base_url: val("melo-ai-cbase"),
            cloud_model: val("melo-ai-cmodel"),
            cloud_api_key: val("melo-ai-ckey"),
          });
          const model = val("melo-ai-omodel") || "llama3.2:3b";
          this.status(`Pulling ${model} — first download can take a few minutes…`);
          try {
            await invoke("ai_setup_pull", { model });
            this.aiSetupPoll("pull");
          } catch (err) {
            this.status(String(err), true);
          }
        } else if (act === "check-update") {
          this.updateStatus("Checking for updates…");
          let up = null;
          try {
            up = await invoke("update_check");
          } catch (err) {
            this.updateStatus("Could not reach the update server: " + String(err), true);
            up = null;
          }
          if (up && up.version) {
            this.pendingUpdate = up;
            const btn = this.el("melo-install-btn");
            if (btn) btn.style.display = "";
            this.updateStatus(`Update available: v${up.version} (you have v${up.current}).`);
          } else if (up === null) {
            if (!this.el("melo-update-status").textContent.includes("Could not reach")) {
              this.updateStatus("You are on the latest version.");
            }
          }
        } else if (act === "install-update") {
          this.updateStatus("Downloading update… Melo restarts when it is ready.");
          try {
            await invoke("update_install");
          } catch (err) {
            this.updateStatus(String(err), true);
          }
        }
      } catch (e) {
        this.status(String(e), true);
      }
      this.busy = false;
      el.disabled = false;
    },

    async aiSetupPeek() {
      if (!this.available || this._aiPeeking) return;
      this._aiPeeking = true;
      try {
        const st = await invoke("ai_setup_status");
        const note = this.el("melo-ai-setup-note");
        if (note) {
          note.textContent = st.pull_running
            ? `Pulling ${st.configured_model}…`
            : st.ollama_alive
              ? `Ollama running ✓ — models: ${(st.ollama_models || []).join(", ") || "none yet"}`
              : st.ollama_bin
                ? "Ollama installed, daemon not running yet."
                : "Not installed yet — one click installs it.";
        }
        const pullBtn = this.el("melo-ai-pull-btn");
        if (pullBtn) pullBtn.disabled = !!st.pull_running || (!st.ollama_bin && !st.ollama_alive);
        // Buttons retire when their job is done: Install hides once Ollama is
        // present, Pull hides once the configured model is already there.
        const installBtn = this.el("melo-ai-install-btn");
        if (installBtn) installBtn.style.display = (st.ollama_bin || st.ollama_alive) ? "none" : "";
        if (pullBtn) {
          const have = (st.ollama_models || []).map(String);
          const want = String(st.configured_model || "");
          pullBtn.style.display = (st.ollama_alive && want && have.includes(want)) ? "none" : "";
        }
      } catch (e) { /* settings show the error */ }
      this._aiPeeking = false;
    },
    async aiSetupPoll(mode) {
      const rounds = mode === "pull" ? 600 : 90;
      for (let i = 0; i < rounds; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        let st = null;
        try { st = await invoke("ai_setup_status"); } catch (e) { continue; }
        const note = this.el("melo-ai-setup-note");
        if (st.pull_running) {
          const last = String(st.pull_tail || "").split("\n").filter(Boolean).slice(-1)[0] || "";
          if (note) note.textContent = (`Pulling ${st.configured_model}… ${last}`).slice(0, 160);
          continue;
        }
        if (mode === "pull" && st.pull_done) {
          this.status(st.pull_ok
            ? `Pulled ${st.configured_model} ✓ — hit Test connection to prove it works.`
            : "Pull failed: " + String(st.pull_tail || "").slice(-300), !st.pull_ok);
          await this.aiSetupPeek();
          return;
        }
        if (mode === "install" && st.ollama_alive) {
          this.status("Ollama installed ✓ — now click Pull model.");
          await this.aiSetupPeek();
          return;
        }
        if (mode === "install" && i === rounds - 1) {
          this.status("Ollama not detected yet — finish the terminal installer, then click Install Ollama again to re-check.", true);
          await this.aiSetupPeek();
          return;
        }
      }
    },
    refresh() {
      if (window.render) window.render();
      else this.rerender();
    },
  };

  window.MELO = MELO;

  if (invoke) {
    document.addEventListener("click", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("[data-melo-act]") : null;
      if (el) {
        e.preventDefault();
        MELO.handleAct(el);
      }
    });
    document.addEventListener("change", (e) => {
      if (e.target && e.target.id === "melo-ai-provider") {
        const hint = MELO.el("melo-ai-hint");
        if (!hint) return;
        const o = MELO.el("melo-ai-omodel");
        const c = MELO.el("melo-ai-cmodel");
        hint.textContent = e.target.value === "ollama"
          ? ((o && o.value.trim()) || "llama3.2:3b")
          : ((c && c.value.trim()) || "Cloud");
      }
    });
    // Boot: real mail only. Zero accounts = honest empty states (no dummy data).
    (async () => {
      await MELO.probe();
      try {
        await MELO.goLive();
      } catch (e) { /* settings show the error */ }
      MELO.silentUpdateCheck();
    })();
  }
})();
