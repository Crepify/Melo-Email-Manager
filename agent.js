/* ============================================================
   Melo — local-first agent
   Three rungs, exactly as the product plan promises:
     1. WebLLM  — small open model running IN YOUR BROWSER (on-device)
     2. Ollama  — stronger open models running on YOUR machine
     3. Demo    — offline rule-based fallback (no model, no network)
   Nothing here sends mail content to any server of ours. Ever.
   ============================================================ */

const ESM_WEBLLM = "https://esm.run/@mlc-ai/web-llm";
const MODEL_CANDIDATES = [
  "Qwen2.5-0.5B-Instruct-q4f16_1-MLC-1k",
  "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
  "Llama-3.2-1B-Instruct-q4f16_1-MLC",
  "gemma-2-2b-it-q4f16_1-MLC",
];

export const Agent = {
  mode: "demo", // demo | webllm | ollama
  webllm: { status: "idle", engine: null, model: null, note: "" }, // idle|loading|ready|error
  ollama: { url: "http://localhost:11434", model: null, status: "unknown", models: [] },

  /* ---------------- WebLLM (on-device, in-browser) ---------------- */
  hasWebGPU() {
    return typeof navigator !== "undefined" && !!navigator.gpu;
  },

  async initWebLLM(onProgress) {
    this.webllm.status = "loading";
    this.webllm.note = "";
    try {
      const webllm = await import(ESM_WEBLLM);
      let engine = null, used = null, lastErr = null;
      for (const id of MODEL_CANDIDATES) {
        try {
          engine = await webllm.CreateMLCEngine(id, {
            initProgressCallback: (p) => onProgress && onProgress(p),
          });
          used = id;
          break;
        } catch (e) { lastErr = e; }
      }
      if (!engine) throw lastErr || new Error("no model available");
      this.webllm = { status: "ready", engine, model: used, note: "" };
      this.mode = "webllm";
      return { ok: true, model: used };
    } catch (e) {
      this.webllm = { status: "error", engine: null, model: null, note: String(e && e.message || e) };
      if (this.mode === "webllm") this.mode = "demo";
      return { ok: false, error: this.webllm.note };
    }
  },

  /* ---------------- Ollama (on the user's machine) ---------------- */
  async testOllama(url) {
    const u = (url || this.ollama.url).replace(/\/$/, "");
    try {
      const r = await fetch(u + "/api/tags", { method: "GET" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const data = await r.json();
      const models = (data.models || []).map((x) => x.name);
      this.ollama = { url: u, model: models[0] || null, status: "connected", models };
      return { ok: true, models };
    } catch (e) {
      this.ollama = { ...this.ollama, url: u, status: "error", models: [] };
      return { ok: false, error: String(e && e.message || e) };
    }
  },

  async useOllama(url, model) {
    const res = await this.testOllama(url);
    if (!res.ok) return res;
    if (model) this.ollama.model = model;
    this.mode = "ollama";
    return res;
  },

  /* ---------------- classification (the important one) ---------------- */
  /* Rule-based demo classifier: instant, offline, honest. The LLM
     path produces the same JSON shape with richer reasons.          */
  demoTriage(msg) {
    const s = ((msg.subject || "") + " " + (msg.snippet || "") + " " + (msg.body || []).join(" ")).toLowerCase();
    let category = "NEWSLETTER", priority = "low";
    if (msg.otp) return { category: "OTP", priority: "low", reason: "One-time login code — never stored, clipboard only." };
    if (msg.sensitive) return { category: "SENSITIVE", priority: "medium", reason: "Sensitive by content (finance/contract) — routed on-device." };
    if (/invoice|payment|payout|paid|₹|\$|budget|retainer|rate/.test(s)) {
      category = "MONEY"; priority = /due|overdue|reminder|sign/.test(s) ? "high" : "medium";
    } else if (/deadline|closes|due|sign by|by tuesday|by friday|needed today|last day/.test(s)) {
      category = "DEADLINE"; priority = "high";
    } else if (/scholarship|award|grant|new project|opportunity|can you take|available|job|award/.test(s)) {
      category = "OPPORTUNITY"; priority = /closes|deadline/.test(s) ? "high" : "medium";
    } else if (/quote|follow(ing)? up|are you around|waiting|reply|confirm|review|question/.test(s)) {
      category = "ACTION"; priority = /today|urgent|asap|quick/.test(s) ? "high" : "medium";
    } else if (/newsletter|issue|unsubscribe|sale|weekly|digest|links|update/.test(s)) {
      category = "NEWSLETTER"; priority = "low";
    } else {
      category = "ACTION"; priority = "low";
    }
    const reasonMap = {
      MONEY: "Money event — " + (priority === "high" ? "has a due date attached." : "tracked in your money label."),
      DEADLINE: "Deadline language detected in this message.",
      OPPORTUNITY: "Looks like an opportunity worth a reply.",
      ACTION: "Someone appears to be waiting on you.",
      NEWSLETTER: "Bulk mail — safe to batch-read later.",
      SENSITIVE: "Sensitive content — handled on-device.",
      OTP: "Login code — clipboard only.",
    };
    return { category, priority, reason: reasonMap[category] };
  },

  async triage(msg, onToken) {
    if (this.mode === "ollama" && this.ollama.model) {
      return this._triageLLM(msg, this._ollamaChat.bind(this), onToken);
    }
    if (this.mode === "webllm" && this.webllm.engine) {
      return this._triageLLM(msg, this._webllmChat.bind(this), onToken);
    }
    return this.demoTriage(msg);
  },

  async _triageLLM(msg, chat, onToken) {
    const body = ((msg.body || []).join(" ") || msg.snippet || "").slice(0, 700);
    const prompt =
      'Classify this email. Reply with ONLY compact JSON: {"category":"ACTION|MONEY|OPPORTUNITY|DEADLINE|NEWSLETTER|SENSITIVE|OTP","priority":"high|medium|low","reason":"<=12 words"}\n' +
      `From: ${msg.from && msg.from.name} <${msg.from && msg.from.email}>\nSubject: ${msg.subject}\nBody: ${body}`;
    try {
      const out = await chat(prompt, true);
      const jsonMatch = out.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : out);
      if (!parsed.category) throw new Error("bad json");
      return {
        category: String(parsed.category).toUpperCase(),
        priority: ["high", "medium", "low"].includes(parsed.priority) ? parsed.priority : "medium",
        reason: String(parsed.reason || "Classified by local model.").slice(0, 90),
      };
    } catch (e) {
      return this.demoTriage(msg); // graceful: never block the human
    }
  },

  /* ---------------- asking questions over the inbox ---------------- */
  async ask(question, msgs, onToken) {
    const digest = msgs.slice(0, 7).map((x) =>
      `- [${x.id}] ${x.from.name}: "${x.subject}" | labels:${(x.labels || []).join(",") || "none"} | ${x.why || x.snippet}`
    ).join("\n");
    const prompt =
      "You are a concise email assistant. Answer in <=60 words, referencing sender names. Use only this inbox snapshot:\n" +
      digest + "\n\nQuestion: " + question;
    if (this.mode === "ollama" && this.ollama.model) return this._ollamaChat(prompt, false, onToken);
    if (this.mode === "webllm" && this.webllm.engine) return this._webllmChat(prompt, false, onToken);
    return this.demoAnswer(question, msgs);
  },

  demoAnswer(q, msgs) {
    const s = q.toLowerCase();
    const find = (id) => msgs.find((x) => x.id === id);
    if (/reply|waiting|respond/.test(s)) {
      const waiting = msgs.filter((x) => x.why && /waiting|reply/.test(x.why.toLowerCase()) || /quote|are you around/.test((x.subject || "").toLowerCase()));
      if (!waiting.length) return "Nothing is currently waiting on a reply — nice.";
      return "Waiting on you: " + waiting.slice(0, 3).map((x) => `${x.from.name} — "${x.subject}"`).join("; ") + ".";
    }
    if (/today|urgent|important|need/.test(s)) {
      return "Today's must-dos: Priya needs the quote (budget sign-off Friday), Marcus's contract needs signing by Tuesday, and Invoice #22 ($4,800) is due Tuesday.";
    }
    if (/missed|slip|forgotten/.test(s)) {
      const m7 = find("m7");
      return m7 ? `One likely slip: ${m7.from.name} asked "${m7.subject}" on Dec 10 — a quick 6-hour job before their launch. Worth a reply today.` : "Nothing obviously slipped.";
    }
    if (/money|invoice|paid|owe|due/.test(s)) {
      return "Money snapshot: Invoice #22 ($4,800) is due Dec 15 from Northwind. Stripe paid you $2,150 yesterday, and Kettle & Co paid ₹36,000 on Dec 9.";
    }
    if (/scholarship|opportunity|apply/.test(s)) {
      return "One live opportunity: the Bright Futures scholarship ($12k) closes Jan 5 — your application still needs the portfolio PDF and one recommendation letter. Lena also asked about a January project.";
    }
    return "In demo mode I answer from the sample inbox. Tip: connect Ollama in Settings → Local agent for real model answers, or enable the in-browser model (WebLLM).";
  },

  /* ---------------- model plumbing ---------------- */
  async _ollamaChat(prompt, json, onToken) {
    const r = await fetch(this.ollama.url.replace(/\/$/, "") + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.ollama.model,
        messages: [{ role: "user", content: prompt }],
        stream: false,
        ...(json ? { format: "json" } : {}),
      }),
    });
    if (!r.ok) throw new Error("Ollama HTTP " + r.status);
    const data = await r.json();
    return (data.message && data.message.content) || "";
  },

  async _webllmChat(prompt, json) {
    const engine = this.webllm.engine;
    const out = await engine.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      max_tokens: json ? 90 : 220,
      temperature: 0.1,
    });
    return out.choices[0].message.content;
  },

  statusLabel() {
    if (this.mode === "webllm") return { cls: "ok", text: "On-device · WebLLM" };
    if (this.mode === "ollama") return { cls: "ok", text: "On-device · Ollama" };
    return { cls: "off", text: "Demo mode · no model" };
  },
};
