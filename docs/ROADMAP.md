# Melo Roadmap & Execution Plan

_Status: v0.5.4 batch, 2026-12-18. Ordered tracks with explicit gates.
Standing rules: zero capital, plug-and-play sign-in, nothing sent automatically,
talk before major new changes, never delete features, in-app updates for
contributors' repo changes, smoke must be ALL CLEAN before every push._

## Track 0 — v0.5.4 UI batch (shipped with this plan)

- Settings width bug: stray `</div>` removed — every settings section (AI
  provider, Updates, Writing) renders inside the centered `.settings-wrap`
  again; status line no longer escapes to the far left.
- `← Go back` button in the Settings header (returns to the route you came
  from, defaults to Inbox).
- Animated sidebar: rail width, label fades, and button sizing now transition
  (300ms, respects `prefers-reduced-motion`).
- In-app brand mark now matches the app icon (ink `#2d3540` tile, white M).
- All bundler icons regenerated with transparent corners (the "white corners"
  in the taskbar); `icon.ico`, `icon.icns`, hicolor PNGs, Windows logos.
- `packaging/linux/` ships `Melo.desktop` + icon + instructions so AppImage
  users get the correct taskbar icon (fixes the wrong "yellow W" fallback).
- Microsoft walkthrough hint: register the Entra app with any personal
  Microsoft account; sign-in account can differ (work/school still works).
- Smoke grown to **51 checks** incl. a full desktop-path settings render.

## Track 1 — Google verification (in flight, ~6 weeks, parallel)

1. **2026-12-19**: click "I have fixed the issues → Proceed" in Cloud console
   (branding flow).
2. Wait for branding verification (≈2–3 days). Publishing the site later
   triggers one small re-verify (~2–3 days) — see Track 6.
3. Then submit Data Access: scope = `https://mail.google.com/` only, paste the
   ready-made justification, upload the demo video (script:
   `docs/GOOGLE-VERIFICATION.md`; record with a test Google account, expect
   and show the unverified screen). Drop `gmail.send` from the console if it
   is still listed — Melo never calls the Gmail API.
4. Keep app status **In production**; respond to reviewer emails the same day
   (review time scales with responsiveness).
5. **Pilot the whole time**: unverified + click-through works today for up to
   100 new users total — run the pilot below that cap, collect feedback, never
   gate releases on verification.
6. On approval: unverified warning disappears, 100-user cap lifts → public
   launch.

## Track 2 — Microsoft / work-school email (works today)

- **Now**: guided Entra registration (portal.azure.com, any personal
  @outlook.com — Melo sign-in can be different), client ID paste, PKCE, no
  secret. Accounts in any organizational directory + personal Microsoft
  accounts → college work/school accounts can sign in. App-password IMAP
  already covers any other provider (Gmail app passwords too).
- **Do next (no code)**: end-to-end test with one personal @outlook.com and
  one work/school account (Edge or Chrome).
- **Later, optional**: bake in one Crepify Entra app (Path C) so Microsoft
  becomes plug-and-play like Google — needs a free Azure tenant (card for
  verification, $0 charge).

## Track 3 — M3: AI router

- Spec (proposed, confirm before build): per-feature model routing — reply
  draft → cheap/fast model; tone rewrite → main model; long-thread summary →
  long-context model; automatic failover on provider errors; per-feature
  override in Settings; cost/usage meter. Button-triggered only stays
  non-negotiable ("nothing sent automatically").
- Size: Rust core router + settings UI + docs. Gate: Google verification not
  required — start once Track 1 submissions are in flight.

## Track 4 — M4

- Scope TBD with user first (standing rule: talk before major changes).
  Blocked on M3 landing.

## Track 5 — Koushik presets

- **Waiting on user go-ahead** (queued question). When approved: presets
  schema (Rust + Settings UI), import/export, ship as in-app update.

## Track 6 — Contributor website (Koushik + Ashwat)

- Distribution-only site (Morphe/T3 style), links to GitHub Releases. No
  product code on `main` (docs/Pages only).
- **OAuth impact when it launches**: redirect URI stays
  `http://127.0.0.1:18923/oauth` (localhost — unaffected). Google console
  allows multiple authorized domains: add + verify the new domain (Search
  Console, already verified for crepify.github.io) alongside the existing
  one; update the single home-page URL → one branding re-verify (~2–3 days).
  Do it as one console edit; sign-in works throughout.

## Track 7 — UI polish queue

- Closed in v0.5.4: settings width, back navigation, sidebar motion, logo
  match, icon corners, taskbar icon, walkthrough hint.
- Reopen with new screenshots as they come.

## Gates (every ship)

- `node tests/smoke.mjs` → ALL CLEAN (51 checks).
- `node --check` on edited JS; rustc parse gate if Rust touched.
- CI "Desktop builds" green before tagging; signed `latest.json` verified
  after tag.

---

## Forum-researched feature plan (2026-12-19, user green-lit)

Sources: r/Thunderbird, r/privacy, r/degoogle, r/email, r/FuckMicrosoft,
Hacker News (Minimail Show HN thread), Microsoft Q&A/feedback portal,
Google Workspace support, 2026 client roundups (Canary/Kanmail/Point).

**Filter (non-negotiable):** every feature must be local-first, button/consent
triggered, zero telemetry — "nothing sent automatically, ever". Features that
ARE surveillance (open/read receipts, remote-pixel firing, server-side mail
mirrors) are permanently excluded — that is the opposite of what Melo stands
for and the opposite of what privacy forums ask for.

### P0 — launch polish (next build batch)
1. **Undo send** (3–10s window) — top ask on Microsoft Q&A ("delay seconds, not minutes") and every Gmail thread.
2. **Snooze** — bring an email back later (top ask across r/Thunderbird + Gmail help requests).
3. **Send later** — local scheduler, honestly labeled (sends while Melo is open).
4. **One-click unsubscribe** — List-Unsubscribe + mailto; HN's most-wanted ("best feature by far").
5. **Tracking protection** — remote images blocked by default + per-sender allow (privacy forums' #1; matches "nothing loads unless you allow").
6. **Templates** (canned responses) — requested in every client comparison.
7. **Quick categories** — Personal / Updates / Newsletters grouping (Spark Smart Inbox ask) with calm, local heuristics.
8. **Block sender / report spam** quick actions.

### P1 — M3 AI router (button-triggered, local-first)
9. Per-feature model routing (draft → cheap, summary → long-context), failover, cost meter.
10. Thread summaries + draft replies + tone rewrite — local Ollama first (one-click setup shipped in v0.6.0), cloud opt-in.
11. Natural-language local search over the on-device index.

### P2 — M4 (spec review with user before build)
12. Calendar via CalDAV (local-first; no cloud sync of events).
13. OpenPGP (local keyring) — privacy-forums staple, Thunderbird parity.
14. Client-side rules/filters (sorting stays on device).
15. Export/backup to mbox (anti-lock-in — top switcher concern).
16. Reminders/follow-ups ("ask if no reply by…").

### Parallel tracks
- **Microsoft Path C:** bake ONE Crepify Entra client ID (user supplies the single registration; paste-your-own stays as override) → Microsoft sign-in becomes plug-and-play for all users, zero Azure for them.
- **Google verification:** 19th click → branding → data access with justification + video (unchanged).
- **Contributor website:** console edit on launch day (unchanged).

### Explicitly never
Open/read receipts, remote-pixel loading, automatic sending, telemetry, mail
mirrored to any Melo server.
