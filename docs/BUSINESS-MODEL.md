# Melo — Business Model v2 (retainer that survives the "local is free" hole)

_Status: research-backed rewrite, 2026-12-19. v1 failed one test: it never
answered why a user pays when the local model is free. This version does.
No code until the user signs off._

## 0. The autopsy — why email apps die, and what that forbids

| Dead app | Cause of death | Melo's structural immunity |
|---|---|---|
| Mailbox (2016) | Free, no revenue, needed servers for 60M msgs/day → absorbed then killed | **Core runs on the user's machine. Zero servers, zero marginal cost per user.** |
| Newton (2018/2020/2024) | "$50/yr couldn't cover heavy servers that cost more than the app earned" | Same — nothing to run. Cancel a Melo retainer and the app **keeps working** (never a login screen). |
| Sparrow (2013) | One-time fee + acquired → abandoned | Indie, no acquisition target economics; updates ship in-app. |
| Superhuman-era subscriptions | Kanmail's 2026 case: renting a client that renders mail already on your device is a poor fit unless it funds **real servers or real R&D** | Retainer must fund exactly those two things — sync servers and human time — nothing else. |
| Google-dependent clients | Platform tax: annual security assessments, quota/rule changes | **IMAP-first**: works on Gmail, Outlook, any provider; no Gmail-API dependency for mail. |

**The rule this autopsy gives us:** we may only charge for (1) genuine
server-side features the local app cannot replicate, and (2) human service.
We may never charge for the core app or for privacy.

## 1. The core answer: local model is NOT the escape hatch — it's the hook

The v1 hole: "free local AI = users never pay." Resolved by never selling AI:

- **Local model (Ollama): free forever, unlimited.** It is the brand — the
  thing forums ask for. Paywalling it would be the betrayal; Spark paywalls
  AI, we won't.
- **Cloud key (OpenAI/Anthropic): user's own key, billed by them.** Melo
  earns ₹0 on it and says so openly ("we never see your key or your mail").
- **Therefore the paywall is never AI.** AI is the hook that gets people in
  (like Spark's free inbox); revenue comes from things local software
  provably cannot do.

### Free vs Retainer (what actually differs)

| Capability | Free | Retainer (₹299/mo, ₹2,499/yr) |
|---|---|---|
| Full app: unified inbox, labels, snooze, send-later, undo, templates, block, search | ✅ | ✅ |
| Local AI: drafts, tone, summaries, router — unlimited | ✅ | ✅ |
| Cloud BYOK (own OpenAI/Anthropic key) | ✅ | ✅ |
| Mail accounts | **2** (eM Client's exact line) | **Unlimited** |
| **Melo Sync** — E2E-encrypted labels/priorities/templates/signatures/blocklist across devices (server we can't read) | — | ✅ |
| **Team workspace** — shared labels/templates/presets, E2E (colleges, studios) | — | ✅ |
| **Human support** — reply within 48h, done-for-you migration, setup call | community (GitHub) | ✅ priority |
| Early-access builds + Founding badge (local, no telemetry) | — | ✅ |
| Cancel | — | App keeps working on Free forever; no bricking, no data hostage |

Why these four: research pattern across the 2026 market — individuals pay
for **AI** (we gave that away locally instead), teams pay for **shared
state** (Missive $14–36/user, no free tier — proven), everyone pays for
**server-side convenience they can't self-host** (SaneBox $3.49+ works
inside any client), and India buys **service + personal touch** (WhatsApp-
style support reported2–3× trial-to-paid conversion).

### Incentive — why a user opens their UPI

1. **Third account is the wall** — power users hit2 accounts immediately
   (free tier's honest limit; eM Client proved this line works).
2. **Sync is the moat** — labels/rules/templates that follow you across
   laptop + college PC, encrypted so even we can't read them. Local-only
   users literally cannot get this locally.
3. **A human answers** — 48h reply, migration done for you. India pays for
   this; it's also the retainer's honest cost (our time).
4. **Reciprocity** — the free tier is genuinely complete; the pitch is
   "₹299 keeps Melo alive for everyone" (Thunderbird/VLC donation logic —
   works at hundreds of users, not millions).
5. **Status** — Founding member badge in Settings, name in credits (opt-in).
6. **Risk reversal** — 30-day refund; cancel = app continues on Free.
7. **Teams/colleges pay with the org's money** — ₹999/mo for 20 seats
   (Indian SMEs demonstrably buy ₹999/20-user bundles), not the student's
   pocket money.

## 2. Pricing (researched anchors, India-first, INR only)

- Individual tools in India actually sell at **₹199–299/mo** (Canva ₹199,
  Todoist ₹264, Photoroom ₹299) — **₹299/mo Pro** sits in the proven band;
  Indian buyers are3–5× more price-sensitive than US, so no $ pricing.
- **Founding offer (launch): ₹199/mo for life-of-plan or ₹1,999/yr** for
  the first 50 — pre-sell validation (micro-SaaS playbook: if nobody pays,
  the price is wrong before the features are built).
- **Founder lifetime: ₹999 one-time, first 100 people** — optional lever
  that recovers capital on day one and answers subscription-fatigue
  (eM Client/Kanmail sell perpetual for the same reason).
- Annual = 2 months free (20% off — standard India expectation).
- Team: **₹999/mo up to 20 seats**, +₹99/seat — the college-club product.

## 3. Capital: the ₹250 question — answered with real numbers

| Item | Cost |
|---|---|
| GitHub + CI + releases | ₹0 (free tiers cover our build minutes) |
| Domain melo.earth | already owned |
| Razorpay account setup / AMC / refunds | **₹0 / ₹0 / ₹0** (published rate card) |
| Razorpay one-time KYC processing fee | **₹199 + 18% GST = ₹234.81** ← the only mandatory cash outlay |
| Support inbox (forwarded to Gmail) | ₹0 |
| Ads, stock, office, licenses | ₹0 — none exist in this model |

**Yes — ₹250 is enough.** It covers the Razorpay KYC fee (₹234.81) with
₹15 to spare. Nothing else requires money to launch. (After90 days Razorpay
takes 2% + 18% GST per transaction; new merchants activated after2026-07-01
get a **90-day 0% platform fee** up to ₹5L GMV — we qualify, so early sales
land almost gross. UPI MDR is0% by law; NPCI's new0.4% on UPI >₹2,000 from
2026-10-15 is capped at ₹300 and irrelevant at our ticket sizes.)

**Return on ₹250:** one founding member at **₹299 repays ₹250 (first user
= capital recovered, ROI ≈ +26% even at2%+GST)**. Three payers in month one
= ₹870–900 ≈ **3.5× the capital**. This is not a business that needs a
bank; it needs one payment.

## 4. First-month goal (proof, not salary)

1. Razorpay account live — KYC ≤ **₹234.81** (inside the ₹250 cap).
2. **support@melo.earth published** (forwarded inbox — yes, we give users a
   support email; it's a trust converter and the tier's core promise).
3. License-key delivery working end-to-end (paste key → offline signature
   check → Pro unlocks; user-initiated, zero phone-home).
4. **≥1 real paying founding member.** One stranger paying beats100
   projected. Target band: **₹299–1,999** month-one revenue.
5. Five price-validation interviews ("would you pay ₹299 for sync + support
   after2 months of free use?") — price is a hypothesis until someone pays.
6. Payment link + support address visible in-app and on the site.

## 5. Microsoft (Outlook) — what's actually possible in2026

Research verdict (multiple sources, Sept-2024 change onward):

- **App passwords are DEAD for mail.** Microsoft killed Basic Auth for all
  personal outlook.com/hotmail/live/msn addresses on **2024-09-16** — IMAP,
  POP and SMTP reject both normal *and* app passwords. OAuth2 is the only
  sign-in method Microsoft accepts now. (Our password path for Outlook.com
  is therefore unusable — Gmail/college-IMAP app passwords still work,
  Outlook.com's don't.)
- **So the only real path to Microsoft login = an Entra app registration
  (OAuth), exactly the Path C plan.** In order of effort:
  1. **M365 Developer Program retry** — the "missing first/last name" error
     is a known stale-cache bug: re-save the name at
     account.microsoft.com/profile, join from incognito, wait a few hours–48h
     (multiple confirmed self-resolutions). Success → free dev tenant →
     register Melo there. **₹0, no card.**
  2. **Azure for Students with your COLLEGE email** — the personal
     outlook.com address is ineligible (institution email required), but your
     college account is exactly what the offer wants. ₹0, $100 credit, tenant
     included. (GitHub Student Pack's Azure benefit code = alternate route.)
  3. **Anyone else with a working signup** (teammate) registers the app —3
     minutes, free, no subscription needed for app registration itself.
  4. Last resort: free Azure account with card ($0 charged) — declined for
     now; keep as fallback.
- **Until one lands:** Microsoft users get an honest in-app path —
  *forward their outlook.com mail to a Gmail/IMAP account Melo already reads*
  (Settings → Mail → Forwarding in Outlook; replies land in the forwarded
  account — documented limitation), plus the guided registration walkthrough
  for those who want native OAuth today.
- **Support email:** yes — `support@melo.earth`, published in Settings →
  About and on every update note. Cost ₹0 (forwarding). The paid tier's48h
  promise is measured against this inbox.

## 6. Open questions for the discussion

1. ₹299 vs ₹199 Pro price — and do we run the Founding ₹199-for-life offer?
2. Founder lifetime ₹999 — yes/no (recovers capital day one, adds support
   load forever)?
3. Free tier at exactly2 accounts — agree, or3?
4. Team tier aimed at colleges first (your network) before public launch?
5. Priority: build **Melo Sync** first (retainer's core) or support+keys
   first (Phase0, ₹0, sells today)?
6. Revenue split with Koushik/Aswath — %, bounty, or later?
7. GST: register only after crossing ₹20L annual turnover — confirm no
   earlier need (advisory, not legal advice).

---

## v3 — decisions locked + Christmas pass + legal research (2026-12-19, evening)

### User decisions (binding)
- Free cap = **2 accounts** (valid: college users hold exactly 1 personal + 1
  normal → free is complete for them; paid targets = freelancers, power
  workers, B2B whose work runs on email).
- Monthly ₹299 / student ₹99 was proposed; build order = **MeloSync and
  keys/support in parallel**; revenue split with Koushik = **equal, all
  money** (put it in one page of writing; each handles own income tax — no
  company needed).
- Christmas week: **one-week lifetime pass**, price flexible around
  ₹600–750.

### Pricing recommendation (researched)
- **Launch monthly = ₹199** (the ₹-twin of his $1.99 instinct; Canva ₹199 /
  Todoist ₹264 / Photoroom ₹299 proven band; under-₹200 line converts).
  **₹299 becomes list price once MeloSync ships** — first 100 founding
  members lock ₹199 forever. Student ₹99. Annual ₹1,999 (≈2 months free).
  International later at **$1.99** via Stripe — never dollar-price Indians
  (INR-only is the India conversion rule).
- **Christmas Lifetime: ₹749** (charm pricing; floor ₹600 — below that
  signals junk + attracts deal-hunters). Window **Dec 24–31, first 50 seats,
  visible counter, never repeated at that price.**
  - Research norms: LTD = 3–5× annual, never below the annual plan, hard
    seat cap (50–200), time-limited; LTD buyers are **not** subscription
    buyers (limited cannibalization) but cheap LTDs attract the worst
    support-to-revenue users → the ₹600 floor and 50-seat cap exist for
    that reason.
  - Includes: all Pro features **as they arrive** (MeloSync with 3-device
    fair-use cap, unlimited accounts, rules, reminders, support, badge,
    early access) except Team. Sync on free-tier infra covers ≤a few hundred
    users at ₹0 — grandfathered forever if that ever changes (never delete).
  - Honest line in the offer: "MeloSync ships Q1 — this pass covers it
    forever." Lifetime pre-sells the build we're already starting.
  - **Will people buy in one week?** Deadline+cap urgency is proven; the
    binding constraint is traffic, not price. Required: pilot email blast,
    site banner with countdown, Reddit/HN posts. Expect small n (single
    digits without push;10+ with it) — this is proof + capital, the
    retainer is the business.

### Pro feature stack (answers "sync + 2-cap alone is not smart")
1. MeloSync (E2E, 3 devices) · 2. Unlimited accounts (free = 2) ·
3. **Smart Rules** — client-side filter engine (SaneBox sells sorting;
   ours stays on-device) · 4. **Follow-up reminders** ("no reply by…") ·
5. Priority support (48h) + done-for-you migration · 6. Founding badge +
   early-access builds. Team workspace stays a separate tier.

### Legal/tax research (India, "no extra licenses")
- **GST:** services threshold = **₹20 lakh/yr aggregate turnover**
  (s.22 CGST; PAN-wide, all-India; ₹10L in4 NE states). "Exceeds" ₹20L
  triggers registration (30 days to apply). **Exports count toward the
  turnover** (s.2(6)) — foreign sales are included, though zero-rated.
  Below threshold: **no GST registration, no returns, no fees.** Why ₹20L:
  statutory small-services exemption to keep compliance off micro
  businesses (Feb-2026 Parliament answer: no change recommended).
- **Licenses to sell Melo online as an individual: effectively none.**
  PAN (have) · **Udyam = free, optional** · Shop & Establishment = not
  applicable (no physical shop/staff) · **IEC = not needed for service
  exports** unless claiming Foreign Trade Policy benefits (₹500, optional) ·
  LUT = only if/when GST-registered · no company/LLP needed.
- **Razorpay:** Individual/Unregistered route = **personal PAN + savings
  account** (CKYC/Aadhaar auto-fetch; "I don't have GST" option official;
  video KYC only if CKYC fails; possible ₹199+GST KYC processing fee —
  budgeted in the ₹250 cap; GSTIN NOT required to onboard).
- **Tax:** profit = normal income-tax slabs (below taxable income = ₹0
  tax); optional CA consult at ITR-filing time (~₹500–1,000) is advice,
  not a license. Foreign-currency receipts (later, Stripe) need bank
  purpose-code paperwork — domestic Razorpay avoids all of it for now.
