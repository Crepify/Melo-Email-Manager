# Design research — what people actually hate about Gmail & Outlook

**Sources: Reddit (r/GMail, r/businessemail), Microsoft Q&A + Tech Community, Windows forums, MakeUseOf, calm-design reviews (Flick "Calm Inbox Report", Tempo, Sunflower, Mailbird). Collected Dec 2026.**

## The complaints (and whether they're universal or personal)

| # | Complaint | Where | Universal or personal? | Melo's counter-move |
|---|---|---|---|---|
| 1 | **Ads disguised as unread emails** — Outlook injects ad "messages" into the list; users report scam ads, "malware behavior", hover no longer shows real URLs (phishing risk) | Microsoft Q&A, Tech Community, MakeUseOf | **Universal.** Nobody defends this. | Never any ads, ever. Hovering links shows the true URL. Written into the trust card. |
| 2 | **Misfiling** — Promotions/Social tabs dump coupons into Primary (Gmail's sorter broke outright Jan 2026); important mail buried under noise | PhoneArena, r/GMail | **Universal.** | Categories in the top bar (human-eye real estate), editable rules, quiet flags with reasons. No auto-magic without a visible rule. |
| 3 | **Cumulative clutter** — "even if you do everything right, the inbox gets noisy"; newsletters that sold your address cascade forever; mass-unsubscribe is a multi-step maze | r/GMail, r/businessemail | **Universal.** | One-tap unsubscribe on newsletters, "clear all unread from this folder" as a single obvious control. |
| 4 | **Sluggishness** — new Outlook "click something and wait, unsure if it registered"; web-app-in-a-shell performance tax | MakeUseOf, WindowsForum, windowsnews (73% would switch back if they could) | **Universal.** | Lightweight as a KPI. This UI is built for a native wrapper (Tauri), not a browser tab. Local-first sync cache. |
| 5 | **Nagging & forced migrations** — "try the new Outlook" popups, auto-reinstall, feature banners, telemetry feel | MakeUseOf | **Universal.** | Zero popups, zero nudges, zero "what's new" modals. Change log lives in settings if you want it. |
| 6 | **Notification fatigue / the debt counter** — red unread badges that "grow while you sleep"; variable-reward checking loops; anxiety by default | Flick Calm Inbox Report, Tristan Harris framing | **Universal.** | No red debt counters. "3 need you" is a brief, not a bill. Batched quiet notifications. The dashboard **ends** — finite list with a real bottom. |
| 7 | **Bulk actions hidden behind menus** — "delete all unread" buried; filters powerful but invisible | Substack UX teardown, r/GMail | **Universal (friction).** | One decision per card (Done / Open / Later). Bulk controls visible where the pile is. |
| 8 | **Auth friction** — Outlook re-prompting passwords/2FA constantly, sync failures, notifications dropped for 3rd-party accounts | MakeUseOf, WindowsForum | **Universal.** | Least-privilege OAuth once; sync health shown quietly in settings, never as a popup. |
| 9 | **Folders vs labels confusion**, conversation-view direction, keyboard layouts, plain-text vs rich | r/GMail rant thread | **Personal.** Taste, not principle. | Customizable: the pieces move. Don't hard-code one philosophy. |
| 10 | **AI distrust** — "their AI reads all your mail to target ads" | Reddit (multiple) | **Universal-ish.** Distrust of *how* AI is used, not AI itself. | Local-first AI. The honest claim: mail content never used for training, sensitive processing on-device. |

## What the well-loved minimal clients do (the positive patterns)

- **Tempo**: batched delivery (morning/afternoon), only pings for *human* mail, one card → one decision (quick reply / archive / snooze / to-do), focus mode = one email + one compose box, buttons fade while typing.
- **Sunflower** (Dec 2026, TechCrunch): Home tab first — not an inbox — showing only what's relevant; "calm, not inbox zero"; no stored mail on servers.
- **Mailbird/BlueMail "People Mode"**: one toggle hides everything that isn't from a real human.
- **Flick's calm-inbox principles**: finite lists with a real bottom; counters that can reach zero; no streaks; one decision per item; quiet by default; *measures your exit, not your time*.
- **Newton's lesson** (RIP): even removing the Sent folder once made people happier. Ruthless subtraction works — until the business model fails (see graveyard doc: don't charge for commodity email).

## How this improves the Melo vision (v2 design locks)

1. **The morning screen is the product.** Home = mini dashboard: greeting, max 3 critical cards (one decision each), today's calendar, one quiet "slipped" line. It **ends**. Then you leave — or click through to the inbox.
2. **Critical things live in the top bar.** Categories (Clients / Money / School / Newsletters / Spam) as top tabs — where the eye goes first. Not buried in a left rail.
3. **Left rail: 5 items, collapsible.** Home, Inbox, Waiting, Sent, Archive. Account selector + calendar + settings + assist at the **bottom-left**. Compose at the **top-right**.
4. **No debt mechanics.** No red unread counts (gray dots only), no streaks, no infinite scroll illusions — lists say "that's everything."
5. **Zero ads, zero popups, zero nagging — stated in the product**, not just practiced. (The single loudest universal complaint is the easiest one to beat.)
6. **Widgets are yours.** Every dashboard card moves, hides, returns — including calendar and critical list.
7. **Human tone.** "Good morning, Maya. 3 things need you." — never "AI has processed 47 items."
8. **Standalone app, not a browser system.** Native window chrome (this UI is designed to be wrapped in Tauri/Electron-for-desktop → native menu bar, real notifications, offline cache). The web preview is a delivery vehicle for this sandbox; the product is an app.
