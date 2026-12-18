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
  };

  const CATEGORY_RULES = [
    ["urgent", /\b(urgent|asap|action required|final reminder|deadline|immediately)\b/i],
    ["money", /\b(invoice|payment|receipt|refund|billing|salary|payroll|transaction)\b/i],
    ["work", /\b(meeting|standup|review|sprint|deploy|report|proposal|interview|agenda)\b/i],
    ["school", /\b(assignment|exam|course|lecture|homework|semester|syllabus|professor)\b/i],
    ["news", /\b(newsletter|digest|weekly update|unsubscribe|digest)\b/i],
  ];

  function guessCategory(r, folder) {
    if (folder === "junk") return "news";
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
  function fmtWhen(dateStr) {
    const d = new Date(dateStr);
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
    return String(html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
  function toAppMsg(r, account, folder) {
    const body = r.bodyText && r.bodyText.trim() ? r.bodyText : stripHtml(r.bodyHtml);
    const when = fmtWhen(r.date);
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
      time: when.time,
      day: when.day,
      dateRaw: r.date || "",
      unread: !String(r.flags || "").includes("seen"),
      starred: false,
      flagged: false,
      attachments: [],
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
      const t = Date.parse(m.dateRaw || "");
      if (isNaN(t)) continue;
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
    busy: false,
    pendingUpdate: null,
    version: "",
    _msgById: null,

    async probe() {
      if (!invoke) return;
      try {
        this.state = await invoke("core_status");
        this.error = "";
        if (window.__TAURI__ && window.__TAURI__.app && window.__TAURI__.app.getVersion) {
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
        hue: hueFor(a.email),
        initials: initialsFor(a),
      }));
      D.accounts = mappedAccounts.length
        ? mappedAccounts
        : [{ id: "none", name: "No account yet", email: "Connect one in Settings", hue: "#8a93a6", initials: "–" }];
      await this.loadAll();
      this.live = true;
      this.rerender();
      // background sync (refreshes cache, then re-renders once more)
      try {
        for (const a of accounts) await invoke("sync_account", { account_id: a.id });
        await this.loadAll();
        this.rerender();
      } catch (e) { /* cache still shown; error surfaced in Settings */ }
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
      all.sort((x, y) => (y._live.id || 0) - (x._live.id || 0));
      D.emails = all;
      D.weekStats = computeWeek(all);
      D.watchlist = [];
      D.watchNotes = [];
      D.freeSlots = [];
      this._msgById = new Map(all.map((m) => [m.id, m]));
    },

    rerender() {
      if (typeof renderChrome === "function") renderChrome();
      if (typeof renderView === "function") renderView();
    },

    async markSeen(e) {
      if (!e || !e._live) return;
      e.unread = false;
      try {
        await invoke("mark_seen", {
          account_id: e._live.accountId,
          folder: e._live.folder,
          uid: e._live.uid,
          seen: true,
        });
      } catch (err) { /* keep UI state; server flag retries on next sync */ }
      this.rerender();
    },

    /* fire-and-forget real send; sendMail() keeps its optimistic UI */
    async send(cs) {
      const accountId = Number(cs.from);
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

    /* ---------- settings panel + updates (unchanged surface) ---------- */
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

    async openUrl(url) {
      try {
        if (window.__TAURI__ && window.__TAURI__.opener && window.__TAURI__.opener.openUrl) {
          await window.__TAURI__.opener.openUrl(url);
          return;
        }
      } catch (e) { /* fall through */ }
      window.open(url, "_blank");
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
        <div class="melo-acc-row">
          <div>
            <div class="melo-acc-mail">${a.email}</div>
            <div class="melo-acc-meta">${a.provider} · connected</div>
          </div>
          <div class="melo-acc-actions">
            <button class="pill" data-melo-act="sync" data-id="${a.id}">Sync now</button>
            <button class="pill" data-melo-act="remove" data-id="${a.id}">Remove</button>
          </div>
        </div>`
            )
            .join("")
        : `<div class="melo-acc-meta">No real accounts connected. Add one below — the inbox fills with your real mail.</div>`;

      return `
      <div class="card" style="grid-column:1/-1">
        <h2>Accounts & sign-in</h2>
        <p style="color:var(--text-secondary);font-size:13px">
          Connect Gmail or Outlook with OAuth (sign-in happens in your browser; tokens stay on this device).
          Or use an app password over IMAP (Advanced).
        </p>
        <button class="btn btn-primary" data-melo-act="auth-open" style="margin:6px 0 2px">Add an account</button>
        <div class="melo-acc-list">${rows}</div>
        <div id="melo-status" class="melo-acc-meta"></div>

        <h3 style="margin:18px 0 8px;font-size:13px">Sign-in setup (one-time)</h3>
        <div class="melo-form">
          <label>Google Client ID
            <input class="input" id="melo-gid" placeholder="xxxx.apps.googleusercontent.com" value="${acc("google_ready") ? "••• saved" : ""}">
          </label>
          <label>Google Client secret
            <input class="input" id="melo-gsec" type="password" placeholder="GOCSPX-…" value="${acc("google_ready") ? "••• saved" : ""}">
          </label>
          <label>Microsoft Client ID
            <input class="input" id="melo-mid" placeholder="00000000-…-…" value="${acc("microsoft_ready") ? "••• saved" : ""}">
          </label>
          <button class="pill" data-melo-act="save-signin">Save sign-in setup</button>
        </div>

        <div class="melo-acc-actions" style="margin-top:12px">
          <button class="btn btn-primary" data-melo-act="connect-google" ${acc("google_ready") ? "" : "disabled"}>Connect Google</button>
          <button class="btn btn-primary" data-melo-act="connect-microsoft" ${acc("microsoft_ready") ? "" : "disabled"}>Connect Microsoft</button>
        </div>

        <h3 style="margin:18px 0 8px;font-size:13px">Advanced — IMAP app password</h3>
        <div class="melo-form">
          <label>Email <input class="input" id="melo-pw-email" placeholder="you@example.com"></label>
          <label>App password <input class="input" id="melo-pw-pass" type="password" placeholder="16 characters"></label>
          <label>IMAP host <input class="input" id="melo-pw-imap" placeholder="imap.example.com"></label>
          <label>SMTP host <input class="input" id="melo-pw-smtp" placeholder="smtp.example.com"></label>
          <button class="pill" data-melo-act="add-password">Add account</button>
        </div>

        <h3 style="margin:18px 0 8px;font-size:13px">AI</h3>
        <div class="melo-form">
          <label>Provider
            <select class="select" id="melo-ai-provider">
              <option value="ollama" ${acc("ai_provider") === "ollama" ? "selected" : ""}>Ollama (local, private)</option>
              <option value="openai" ${acc("ai_provider") === "openai" ? "selected" : ""}>Cloud — OpenAI compatible</option>
              <option value="anthropic" ${acc("ai_provider") === "anthropic" ? "selected" : ""}>Cloud — Anthropic</option>
            </select>
          </label>
          <label>Ollama URL <input class="input" id="melo-ai-ollama" value="${acc("ollama_url", "http://127.0.0.1:11434")}"></label>
          <label>Ollama model <input class="input" id="melo-ai-omodel" value="${acc("ollama_model", "llama3.2:3b")}"></label>
          <label>Cloud base URL <input class="input" id="melo-ai-cbase" placeholder="https://api.openai.com/v1"></label>
          <label>Cloud model <input class="input" id="melo-ai-cmodel" placeholder="gpt-4o-mini / claude-sonnet-4-5"></label>
          <label>Cloud API key <input class="input" id="melo-ai-ckey" type="password" placeholder="sk-…"></label>
          <button class="pill" data-melo-act="save-ai">Save AI settings</button>
          <button class="pill" data-melo-act="test-ai">Test connection</button>
        </div>
        <p class="melo-acc-meta">Install Ollama: <code>curl -fsSL https://ollama.com/install.sh | sh</code> then <code>ollama pull llama3.2:3b</code></p>
      </div>`;
    },
    updateSection() {
      return `
      <div class="card" style="grid-column:1/-1">
        <h2>Updates</h2>
        <div id="melo-status" class="melo-acc-meta"></div>
        <div class="melo-form">
          <div class="melo-acc-meta">Version ${this.version || "…"}</div>
          <div class="melo-acc-actions">
            <button class="pill" data-melo-act="check-update">Check for updates</button>
            <button class="pill" id="melo-install-btn" data-melo-act="install-update" style="display:none">Download &amp; restart</button>
          </div>
          <div class="melo-acc-meta">Melo checks quietly at launch and never installs without your click.</div>
        </div>
      </div>`;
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
      if (this.busy) return;
      const act = el.getAttribute("data-melo-act");
      const val = (id) => (this.el(id) ? this.el(id).value.trim() : "");
      this.busy = true;
      el.disabled = true;
      try {
        if (act === "save-signin") {
          this.status("Saving…");
          this.state = await invoke("save_signin_config", {
            google_client_id: val("melo-gid").startsWith("•••") ? (this.state.google_client_id || "") : val("melo-gid"),
            google_client_secret: val("melo-gsec").startsWith("•••") ? (this.state.google_client_secret || "") : val("melo-gsec"),
            microsoft_client_id: val("melo-mid").startsWith("•••") ? (this.state.microsoft_client_id || "") : val("melo-mid"),
          });
          this.status("Sign-in setup saved.");
          this.refresh();
        } else if (act === "connect-google" || act === "connect-microsoft") {
          const provider = act === "connect-google" ? "google" : "microsoft";
          await this.oauthFlow(provider, "");
        } else if (act === "auth-google") {
          await this.oauthFlow("google", (this.el("auth-email") || {}).value || "");
        } else if (act === "auth-microsoft") {
          await this.oauthFlow("microsoft", (this.el("auth-email") || {}).value || "");
        } else if (act === "auth-work") {
          const extra = this.el("auth-work-extra");
          if (extra) extra.style.display = extra.style.display === "none" ? "block" : "none";
        } else if (act === "auth-work-sso") {
          const hint = (this.el("auth-email") || {}).value || "";
          if (!hint.includes("@")) { this.status("Enter your work or school email first.", true); }
          else await this.oauthFlow("microsoft", hint);
        } else if (act === "auth-work-imap") {
          const extra = this.el("auth-imap-extra");
          if (extra) extra.style.display = extra.style.display === "none" ? "block" : "none";
        } else if (act === "auth-imap-add") {
          this.state = await invoke("add_password_account", {
            email: (this.el("auth-email") || {}).value || "",
            password: (this.el("auth-imap-pass") || {}).value || "",
            imap_host: (this.el("auth-imap-host") || {}).value || "",
            imap_port: Number((this.el("auth-imap-port") || {}).value || 993),
            smtp_host: (this.el("auth-smtp-host") || {}).value || "",
            smtp_port: Number((this.el("auth-smtp-port") || {}).value || 587),
          });
          this.status("Account added.");
          this.closeAuth();
          await this.goLive();
          this.refresh();
        } else if (act === "auth-close") {
          this.closeAuth();
        } else if (act === "auth-close-bg") {
          if (el === e.target) this.closeAuth();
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
          });
          this.status("AI settings saved.");
        } else if (act === "test-ai") {
          this.status("Testing…");
          const st = await invoke("ai_status");
          if (st.provider === "ollama") {
            this.status(
              st.ollama_alive
                ? `Ollama is running — model ${st.ollama_model}.`
                : "Ollama is not reachable. Install it, then run: ollama pull " + st.ollama_model,
              !st.ollama_alive
            );
          } else {
            this.status(st.has_cloud_key ? `Cloud ready — model ${st.cloud_model}.` : "No cloud API key saved yet.", !st.has_cloud_key);
          }
        } else if (act === "check-update") {
          this.status("Checking for updates…");
          let up = null;
          try {
            up = await invoke("update_check");
          } catch (err) {
            this.status("Could not reach the update server. If the repo is private, make it public (Settings on github.com) or use the app-download page.", true);
            up = null;
          }
          if (up && up.version) {
            this.pendingUpdate = up;
            const btn = this.el("melo-install-btn");
            if (btn) btn.style.display = "";
            this.status(`Update available: v${up.version} (you have v${up.current}).`);
          } else {
            if (up && up.current) this.version = up.current;
            this.status("You are on the latest version.");
          }
        } else if (act === "install-update") {
          this.status("Downloading update… Melo restarts when it is ready.");
          await invoke("update_install");
        }
        else if (false) { /* chain terminator guard */ }
      } catch (e) {
        this.status(String(e), true);
      }
      this.busy = false;
      el.disabled = false;
    },

    refresh() {
      if (window.render) window.render();
      else this.rerender();
    },
  };

  /* ---- sign-in chooser (Spark/Outlook pattern: email-first + provider buttons) ---- */
  const SVG_GOOGLE = '<svg width="19" height="19" viewBox="0 0 24 24"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.6z"/><path fill="#34A853" d="M12 24c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.6-2-6.5-4.8H1.7v3A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.5 14.6a7.2 7.2 0 0 1 0-4.6v-3H1.7a12 12 0 0 0 0 10.6l3.8-3z"/><path fill="#EA4335" d="M12 4.8c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.7 6l3.8 3c.9-2.8 3.5-4.2 6.5-4.2z"/></svg>';
  const SVG_MS = '<svg width="19" height="19" viewBox="0 0 24 24"><rect x="2" y="2" width="9" height="9" fill="#f25022"/><rect x="13" y="2" width="9" height="9" fill="#7fba00"/><rect x="2" y="13" width="9" height="9" fill="#00a4ef"/><rect x="13" y="13" width="9" height="9" fill="#ffb900"/></svg>';
  const SVG_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M6 18L18 6"/></svg>';
  const SVG_CHEV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6l6 6-6 6"/></svg>';

  MELO.closeAuth = function () {
    const ov = document.getElementById("auth-overlay");
    if (ov) ov.remove();
    const st = this.el("melo-status");
    if (st) st.textContent = "";
  };

  MELO.oauthFlow = async function (provider, hint) {
    this.status(`Waiting for ${provider} sign-in in your browser…`);
    try {
      const begin = await invoke("oauth_begin", { provider, login_hint: (hint || "").trim() });
      await this.openUrl(begin.url);
      this.state = await invoke("oauth_wait", { provider });
      this.status(`Connected ${provider}. Syncing…`);
      this.closeAuth();
      await this.goLive();
      this.refresh();
    } catch (err) {
      this.status(String(err), true);
    }
  };

  MELO.openAuth = function () {
    if (document.getElementById("auth-overlay")) return;
    const root = document.getElementById("modal-root");
    if (!root) return;
    root.insertAdjacentHTML("beforeend", `
    <div class="overlay" id="auth-overlay" data-melo-act="auth-close-bg" style="z-index:95">
      <div class="modal" style="width:min(450px,100%)" role="dialog" aria-label="Connect your mail">
        <div class="modal-head"><h2>Connect your mail</h2>
          <button class="icon-btn" data-melo-act="auth-close" aria-label="Close">${SVG_X}</button></div>
        <div class="modal-body">
          <div class="field">
            <label for="auth-email">Your email (optional — routes you to the right sign-in)</label>
            <input class="input" id="auth-email" type="email" placeholder="name@example.com" autocomplete="email">
          </div>
          <button class="big-choice" data-melo-act="auth-google">
            <div class="ic" style="background:rgba(66,133,244,.14);color:#4285F4">${SVG_GOOGLE}</div>
            <div style="flex:1"><b>Continue with Google</b><span>Gmail and Google Workspace (school) accounts</span></div>
            ${SVG_CHEV}
          </button>
          <button class="big-choice" data-melo-act="auth-microsoft">
            <div class="ic" style="background:rgba(0,164,239,.14);color:#00a4ef">${SVG_MS}</div>
            <div style="flex:1"><b>Continue with Microsoft</b><span>Outlook, Hotmail, and Microsoft 365</span></div>
            ${SVG_CHEV}
          </button>
          <button class="big-choice" data-melo-act="auth-work">
            <div class="ic" style="background:rgba(127,110,246,.14);color:#7b6ef6">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </div>
            <div style="flex:1"><b>Add work or school account</b><span>Opens your organization's own sign-in portal (SSO)</span></div>
            ${SVG_CHEV}
          </button>
          <div id="auth-work-extra" style="display:none;margin-top:10px">
            <p class="melo-acc-meta">Enter your email above and continue — if your organization runs its own portal (ADFS, Okta, Google SSO…), Melo routes you there automatically. Schools on Google should use “Continue with Google” with the school address.</p>
            <div class="melo-acc-actions" style="margin-top:8px">
              <button class="btn btn-primary" data-melo-act="auth-work-sso">Continue to my organization’s sign-in</button>
              <button class="pill" data-melo-act="auth-work-imap">Use IMAP settings instead</button>
            </div>
            <div id="auth-imap-extra" style="display:none;margin-top:10px">
              <div class="melo-form">
                <label>App password / mailbox password <input class="input" id="auth-imap-pass" type="password"></label>
                <label>IMAP host <input class="input" id="auth-imap-host" placeholder="mail.university.edu"></label>
                <label>IMAP port <input class="input" id="auth-imap-port" value="993"></label>
                <label>SMTP host <input class="input" id="auth-smtp-host" placeholder="smtp.university.edu"></label>
                <label>SMTP port <input class="input" id="auth-smtp-port" value="587"></label>
                <button class="pill" data-melo-act="auth-imap-add">Add account</button>
              </div>
            </div>
          </div>
          <div id="melo-status" class="melo-acc-meta"></div>
        </div>
      </div>
    </div>`);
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
    // mark real mail read the moment a row opens (server flag synced in background)
    document.addEventListener("click", (e) => {
      const el = e.target && e.target.closest ? e.target.closest('[data-act^="open:"]') : null;
      if (el && MELO.live && MELO._msgById) {
        const msg = MELO._msgById.get(el.getAttribute("data-act").slice(5));
        if (msg && msg.unread) MELO.markSeen(msg);
      }
    }, true);
    // Boot: real mail only. Zero accounts = honest empty states (no dummy data).
    (async () => {
      await MELO.probe();
      try {
        await MELO.goLive();
      } catch (e) { /* settings show the error */ }
      if ((!MELO.state || !(MELO.state.accounts || []).length) && !localStorage.getItem("melo_auth_seen")) {
        localStorage.setItem("melo_auth_seen", "1");
        MELO.openAuth();
      }
      MELO.silentUpdateCheck();
    })();
  }
})();
