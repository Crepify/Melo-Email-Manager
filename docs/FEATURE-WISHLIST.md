# What email-client communities actually ask for

Sourced Dec 2026 from r/macapps, r/ios, r/MacOS and r/tutanota wish-list threads,
Gmail/Outlook parity checklists, and competitor teardowns (Mailbird, Spark, Comail,
Thunderbird, eM Client discussions). Ranked by how loudly people ask. Status column
tracks Melo's plan.

## Deal-breakers (S)

| # | Feature | Why they want it | Melo status |
|---|---------|------------------|-------------|
| 1 | **Unified inbox + per-account control** | "I'd like to view all my inboxes in a single place"; Outlook praised for multi-account, others slammed for siloing | **Shipped** — Unified / Unified + separate / Separate only toggle |
| 2 | **Snooze** | Mentioned in almost every thread; "tags, snooze, swipe, send later" is the recurring quartet | Planned (M4 deep features) |
| 3 | **Send later + Undo send** | Scheduled sends praised everywhere; undo = the safety net people demand before they trust a client | Scheduled-send UI exists (calendar free slots); real outbox + undo delay planned (M4) |
| 4 | **Tags/labels with colour** | #1 gap in Apple Mail/Spark mobile: "no tag system"; people leave clients over it | Planned — category engine is the base |
| 5 | **Rules & automation** | "I need more rules, automation"; filtered auto-replies, outgoing filters, multi-condition delete rules | Planned (M4) |
| 6 | **Privacy: no vendor relay** | Outlook slammed: "runs all your messages through their server"; Spark's server-relay + breaches cited as reasons to leave | **Core design** — mail fetched provider→device only |
| 7 | **Tracking-pixel / remote-image blocking** | Mailbird's Privacy Hub praised; Tuta users begging for auto-proxying remote images | Planned — high value, small build |
| 8 | **No ads, no forced AI** | Gmail app ads hated; Spark's AI push is a top turn-off ("at least it can be disabled"); Mailbird: "off until you turn it on" | **Core design** — AI button-triggered, opt-in |
| 9 | **Fast search that works offline** | Apple/Outlook search called "terrible"; offline search praised ("genuinely useful on a plane") | Local index planned with M4 |

## Strong asks (A)

| # | Feature | Notes | Melo status |
|---|---------|-------|-------------|
| 10 | Multi-select + bulk actions with Undo | checkboxes, range select, bulk toolbar; delete waits before committing | Planned |
| 11 | Keyboard shortcuts + `?` overlay + Cmd/Ctrl+K palette | Gmail-style keys expected as table stakes now | Partial (c, /, Esc, j/k planned for Focus mode) |
| 12 | Open-next-conversation after archive/delete/snooze | the "triage flow" — losing your place is the #1 workflow complaint | Planned |
| 13 | Threading done right | iOS Mail slammed for per-message unread counts | Needs pass |
| 14 | Pin to top / VIP senders | requested with "filter by flags" as the workaround | Planned |
| 15 | Mark-all-read / quick triage blocks | "glance and mark 3 at a time" praised as underrated | Planned |
| 16 | Per-send identity (aliases, custom From name) | Tuta users listed it; Gmail "send mail as" praised | On roadmap (M4 per-send identity) |
| 17 | Attachments done right | inline images mishandled complaints; save-all; preview | On roadmap (M4 attachments UI) |
| 18 | HTML rendering fidelity | "emails render incorrectly" is a recurring rage-point | Fidelity pass planned |
| 19 | Calendar integration | "plays nicely with calendar" praised; side panels popular | Calendar exists; CalDAV planned (M4) |
| 20 | One-click unsubscribe + block senders | common request in every "missing features" list | Planned |
| 21 | Signatures per identity, synced | core expectation for multi-identity users | Planned with #16 |
| 22 | Push notifications, quiet by default | push vs fetch is a real decision point; Spark's smart notifications praised | Exists (quiet default, nudges) |
| 23 | Storage/cache control | Spark's cache-bloat rants are legendary ("quarter of my storage") | Planned |
| 24 | Cross-platform parity | the top complaint about Spark/Apple ecosystems; feature mismatch between desktop/mobile | Desktop-first; parity rule in playbook |

## Nice to have (B)

| # | Feature | Notes |
|---|---------|-------|
| 25 | Command palette + natural-language actions | Comail's differentiator ("archive everything from LinkedIn") |
| 26 | Split/smart inbox tabs (custom categories) | Comail/Spark smart inbox |
| 27 | Message size display + search by size | old Gmail wishlist classic |
| 28 | Custom-domain / catch-all friendly | Fastmail praise: wildcard aliases |
| 29 | Conversations: expand-all (`;`) and reading-position memory | Comail detail people love |
| 30 | Offline send queue with clean crash recovery | "a send interrupted by a crash is never resent" |

## The pattern underneath

People do not ask for AI. They ask for **speed, control, privacy and their own
workflow** — snooze/send-later/tags/rules/shortcuts — and they want AI **optional and
invisible until pressed**. Melo's thesis matches the room; the S-table above is the
gap list to close.
