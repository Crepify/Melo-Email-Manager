# Melo real backend — architecture (binding plan)

Status: M1 (foundation + OAuth accounts) in progress. This document is the single source
of truth for the "prototype → fully functioning" phase. Owner decisions baked in:
**OAuth login (primary)**, **AI both (Ollama local + cloud key in Settings)**,
**real mail first** (milestone order).

## Layers

```
┌────────────────────────────────────────────────────────────┐
│ Melo UI (unchanged design language; demo data stays until   │
│ an account is connected, then loads from the core)          │
├────────────────────────────────────────────────────────────┤
│ src-tauri (thin glue: tauri commands, window, CSP)          │
├────────────────────────────────────────────────────────────┤
│ melo-core (pure Rust crate, cargo-checkable anywhere)       │
│   config.rs  app config + credentials file (0600)           │
│   db.rs      SQLite cache: accounts/folders/messages        │
│   oauth.rs   PKCE + loopback capture + token exchange       │
│   mail.rs    IMAP sync (XOAUTH2 or app password) + SMTP     │
│   ai.rs      Ollama / OpenAI-compatible / Anthropic router  │
└────────────────────────────────────────────────────────────┘
```

Deep-module rule: the UI only ever calls `invoke('cmd', json)`. All mail/OAuth/AI
complexity lives behind small `melo-core` functions with named data shapes.

## Crate / dependency policy (D17)

- No tokio. Blocking I/O on Tauri's command threads (fine for a personal client).
- TLS via rustls-family crates where possible (ureq, lettre rustls-tls).
- rusqlite `bundled` (no system sqlite). `mailparse` for RFC822 parsing.
- `getrandom`/`sha2`/`base64` for PKCE. `dirs` for platform paths.

## Data model (SQLite, ~/.config/melo/mail.db)

- `accounts(id, provider, email, display_name, auth_type)`  provider:
  google | microsoft | imap
- `folders(id, account_id, name, uid_validity, uid_next)`
- `messages(id, account_id, folder, uid, message_id, in_reply_to, refs,
  from_addr, from_name, to_addrs, cc_addrs, subject, date, flags,
  has_attachments, preview, body_text, body_html, size,
  UNIQUE(account_id, folder, uid))`
- Search v1 = LIKE over subject/from/preview (FTS5 upgrade planned M3; sample
  volumes make LIKE honest).

## OAuth (D14: primary login = OAuth; app password is the Advanced escape hatch)

Flow (per provider): `oauth_begin` → PKCE pair + state, loopback listener on
127.0.0.1:{random}, returns authorize URL → opener opens system browser → user
consents → redirect carries `code` → listener captures → `oauth_wait` returns the
code → token exchange → refresh/access tokens stored in credentials.json (0600)
→ IMAP XOAUTH2 + SMTP XOAUTH2 from there. Refresh happens transparently in
`mail::connect` when the access token is stale.

- Google scopes: `https://mail.google.com/ openid email profile`
  (full IMAP/SMTP over XOAUTH2). Token endpoints at accounts.google.com /
  oauth2.googleapis.com. Client type: **Desktop app** (PKCE; secret is embedded,
  not confidential).
- Microsoft scopes: `https://outlook.office.com/IMAP.AccessAsUser.All
  https://outlook.office.com/SMTP.Send offline_access openid email`.
  Tenant: `common`. Client type: **Mobile and desktop applications** +
  "Allow public client flows" = on. No secret.

### Owner setup checklist (one-time, ~30 min; IDs paste into Settings → Sign-in)

Google Cloud Console:
1. console.cloud.google.com → New project "Melo".
2. APIs & Services → Library → enable **Gmail API** (also used for profile).
3. OAuth consent screen → External → test users = your Gmail address(s).
4. Credentials → Create credentials → OAuth client ID → Application type
   **Desktop app** → copy **Client ID** (and client secret).
5. Paste both into Melo → Settings → Sign-in → Google.

Microsoft Entra (entra.microsoft.com):
1. App registrations → New registration → name "Melo" → Supported account types:
   **Accounts in any organizational directory and personal Microsoft accounts**.
2. Authentication → Add a platform → **Mobile and desktop applications** →
   check `http://localhost` redirect (loopback is allowed for public clients).
3. Advanced settings → **Allow public client flows** → Yes.
4. Copy **Application (client) ID** → Melo → Settings → Sign-in → Microsoft.

## Sync strategy (M2)

- `sync_account`: connect → LIST folders (subscribe set: inbox + standard) →
  for each folder: UID SEARCH (uid_next..*) → FETCH RFC822 for new messages
  (capped at 200 per run) → parse (mailparse) → upsert → update uid_next.
- First run: newest 100 in INBOX + full headers for standard folders.
- Read state / stars: UID STORE +FLAGS \Seen / \Starred, mirrored to DB.
- Send: lettre SmtpTransport (smtp.gmail.com:587 / smtp.office365.com:587,
  STARTTLS) with XOAUTH2 or password; Sent copy appended via IMAP APPEND.

## AI router (M3, decided: both)

- Settings → AI → provider picker: **Ollama local** (http://127.0.0.1:11434,
  model e.g. `llama3.2:3b`; install one-liner documented in README) or
  **Cloud** (OpenAI-compatible base URL + key, or Anthropic key) — keys go to
  credentials.json (0600).
- One `ai::complete(provider_cfg, messages) -> String` interface; every existing
  AI surface (Draft it, tone, Shorter, summarize, agent) routes through it.
- Nothing is sent automatically; every generation is button-triggered (existing
  product rule, unchanged).

## Security model (D18)

- credentials.json = 0600, tokens + optional API keys only. OS keyring upgrade
  planned after v1 (Secret Service is not present on every distro).
- CSP unchanged; network egress only to mail servers, OAuth endpoints, and the
  configured AI endpoint.
- "Nothing sent automatically, ever" remains a hard rule, now enforced at the
  SMTP layer: `send_email` exists only as an explicit user action.

## Milestones & acceptance

- **M1 — foundation + accounts (this push):** melo-core compiles; Settings →
  Sign-in shows Google/Microsoft connect with your client IDs; OAuth round-trip
  stores tokens; accounts list from core. App still runs on demo data.
- **M2 — real mail first:** connect account → inbox/folders populate from IMAP;
  open/read threads; mark read/star; search; send via SMTP; Sent folder append;
  demo mode remains when no account.
- **M3 — real AI:** Ollama + cloud picker; all composer/agent features work on
  real models; model download guidance for Ollama.
- **M4 — deep features:** snooze/schedule-send persistence, attachments UI,
  calendar (CalDAV), Drive mentions, multi-account per-send identity chips.

## Owner decisions (D14–D18)

- D14 OAuth primary login; app-password path kept as Advanced (same engine).
- D15 AI = both Ollama + cloud, picker in Settings.
- D16 Milestone order: mail first, AI second.
- D17 No tokio; blocking I/O on command threads; rustls-family deps.
- D18 Credentials file 0600 for v1; OS keyring later.
