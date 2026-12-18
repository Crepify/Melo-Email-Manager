/* backend.js — bridge to the real backend (melo-core via Tauri invoke).
   Demo mode until an account is connected; every action is a user button. */
(function () {
  const invoke =
    (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) || null;

  const MELO = {
    available: !!invoke,
    state: null,
    error: "",
    busy: false,
    pendingUpdate: null,
    version: "",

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

    el(id) {
      return document.getElementById(id);
    },

    status(msg, isError) {
      const s = this.el("melo-status");
      if (s) {
        s.textContent = msg || "";
        s.style.color = isError ? "var(--critical, #e5484d)" : "var(--text-secondary, #9aa3b2)";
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
            <div class="melo-acc-meta">${a.provider} · ${a.display_name || "connected"}</div>
          </div>
          <div class="melo-acc-actions">
            <button class="pill" data-melo-act="sync" data-id="${a.id}">Sync now</button>
            <button class="pill" data-melo-act="remove" data-id="${a.id}">Remove</button>
          </div>
        </div>`
            )
            .join("")
        : `<div class="melo-acc-meta">No real accounts yet — the app is running on demo data.</div>`;

      return `
      <div class="card" style="grid-column:1/-1">
        <h2>Accounts & sign-in</h2>
        <p style="color:var(--text-secondary);font-size:13px">
          Connect Gmail or Outlook with OAuth (sign-in happens in your browser; tokens stay on this device).
          Or use an app password over IMAP (Advanced).
        </p>
        <div class="melo-acc-list">${rows}</div>
        <div id="melo-status" class="melo-acc-meta"></div>

        <h3 style="margin:18px 0 8px;font-size:13px">Updates</h3>
        <div class="melo-form">
          <div class="melo-acc-meta">Version ${this.version || "…"}</div>
          <div class="melo-acc-actions">
            <button class="pill" data-melo-act="check-update">Check for updates</button>
            <button class="pill" id="melo-install-btn" data-melo-act="install-update" style="display:none">Download &amp; restart</button>
          </div>
          <div class="melo-acc-meta">Melo checks quietly at launch and never installs without your click.</div>
        </div>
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
          <button class="btn-primary" data-melo-act="connect-google" ${acc("google_ready") ? "" : "disabled"}>Connect Google</button>
          <button class="btn-primary" data-melo-act="connect-microsoft" ${acc("microsoft_ready") ? "" : "disabled"}>Connect Microsoft</button>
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

    refresh() {
      if (window.render) window.render();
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
          this.status(`Waiting for ${provider} sign-in in your browser…`);
          const begin = await invoke("oauth_begin", { provider });
          await this.openUrl(begin.url);
          this.state = await invoke("oauth_wait", { provider });
          this.status(`Connected ${provider}. Syncing…`);
          this.refresh();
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
          this.refresh();
        } else if (act === "remove") {
          this.state = await invoke("remove_account", { id: Number(el.getAttribute("data-id")) });
          this.status("Account removed.");
          this.refresh();
        } else if (act === "sync") {
          this.status("Syncing mail…");
          this.state = await invoke("sync_account", { account_id: Number(el.getAttribute("data-id")) });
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
            this.status("You are on the latest version.");
          }
        } else if (act === "install-update") {
          this.status("Downloading update… Melo restarts when it is ready.");
          await invoke("update_install");
        }
      } catch (e) {
        this.status(String(e), true);
      }
      this.busy = false;
      el.disabled = false;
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
    MELO.probe();
    MELO.silentUpdateCheck();
  }
})();
