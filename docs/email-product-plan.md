# Email AI Manager — Product & Go-to-Market Plan

**Working doc v0.1 · 13 Dec 2026 · Everything agreed so far in one place**

---

## 1. One-liner & vision

> **"Nothing important ever slips through your inbox."**
> A standalone email app that consolidates all your addresses (Gmail, Outlook, and more) into one place, with toggleable AI features that surface what's important and time-sensitive — and a permissioned agent layer that other AI chatbots and IDEs can connect to.

The product is not "another email client with AI." It is a **deadline-and-opportunity radar** sitting on top of all your inboxes. The client UI is the vehicle; the intelligence layer is the product.

---

## 2. Target user & jobs-to-be-done

**Primary segment (chosen deliberately):**

| Persona | Context | Core JTBD |
|---|---|---|
| **Freelancers** | Life runs through email: clients, invoices, contracts, deadlines | "Tell me the moment something needs my attention — a client reply, a payment, a deadline" |
| **Students** | Applications, scholarships, deadlines, announcements across school + personal addresses | "Don't let me miss an opportunity or a deadline buried in email" |
| **Casual power-reliers** | Multiple addresses, important/timely things arrive by email | "One place for all my mail, that highlights what actually matters" |

**Explicitly NOT the target:** enterprise / IT buyers. No SOC2-driven sales motion, no admin consoles, no MDM in v1.

**Honest monetization caveat (carry this through every decision):**
this segment has the *lowest willingness to pay* in the market. Students don't pay; casual users don't pay; freelancers pay only for clear, felt ROI. Implications baked into this plan: free client forever, cheap AI tier ($4–8/mo), PLG/viral growth, and one unmissable "aha" moment in onboarding.

**Primary job-to-be-done, in one sentence:**
*"I have several inboxes and things slip through — surface what's important and time-sensitive, and let me act on it fast."*

---

## 3. Problem statement

1. **Fragmentation:** freelancers & students juggle 2–4 addresses (personal, school/work, side projects). Unified inbox exists free (Apple Mail, Spark, Outlook) but treats all mail equally.
2. **Slipping through:** the costly failures aren't volume — they're the *one* email missed (the client offer, the scholarship deadline, the invoice approval, the "are you available Friday?").
3. **AI is either absent or shoveled in:** Gemini/Copilot summarize threads but don't watch for *your* important things; prosumer tools do it for $30–40/mo and are Gmail-centric or keyboard-first-nerd-centric.
4. **No connective layer:** users increasingly want their AI assistant (Claude, Cursor, etc.) to help with email, but there's no safe, toggleable, auditable way to grant access.

---

## 4. Why this market is brutal — and what we learned

### The graveyard (base rates)
- **Mailbox** (shut 2015), **Inbox by Gmail** (shut 2019), **Newton, Hop, Polymail, Alto** — all dead.
- **Notion Mail** — built by the Skiff team (acquired Feb 2024), GA April 2025, **shut down 22 Sep 2026** (~17 months). Reasons: (a) >50% of users managed email *without opening the inbox* → the UI had no retention while agents did the work; (b) thin Gmail wrapper with no moat; (c) discarded Skiff's privacy DNA; (d) free Gemini summaries commoditized the core AI claim.
- **Superhuman** — the "success case": 3 years building before beta (2014→2017), 22%→58% PMF over years, 10 years to $36.5M ARR / 70k paying users, acquired by Grammarly 2025.

### Why Superhuman took so long (what "stable" costs)
Email is a systems problem disguised as a UI problem. Superhuman had to build a local index of the entire mailbox, hybrid local+server search ("a year or two to figure out"), power-aware pre-caching, optimistic UI, offline, a Go backend for rate-limited fetching — *plus* HTML-email rendering, threading, attachments, label/folder semantics, multi-device sync conflicts. The #1 user complaint about third-party clients is flaky sync and bugs — and users bounce back to Gmail at the first glitch. There is zero tolerance for instability, and the hard parts are exactly the unglamorous ones.

### The forces working against us
1. Defaults (Gmail/Outlook) are free, preinstalled, "good enough," and now have bundled AI.
2. Platform risk: Google restricted-scope verification (~6 weeks) + annual CASA security assessment if mail touches a server; Microsoft Graph has its own review. Google can change rules at will.
3. AI features are copyable in months; the platform copies land on a billion devices for free.
4. Habit: changing email clients is a behavior change, not a download.

### Why we do it anyway
- The **wedge nobody owns**: "nothing important slips" for freelancers/students — a *felt, costly* pain, not a productivity aesthetic.
- The **agent-access layer (MCP)** is genuinely new and is our hedge when labels/summaries get commoditized.
- The market is huge and the incumbents optimize for enterprise/prosumer, not "my life runs on timely email."
- Superhuman proved a *niche* will pay; our bet is that a cheaper, warmer, mobile-first, multi-inbox product widens the paying niche downward.

---

## 5. Product

### Positioning
> **The inbox that catches what matters.**
> All your email addresses in one place. AI that watches for what's important and time-sensitive. You decide exactly what AI can and can't do — and so can your favorite AI assistant.

### Feature plan

| Feature | v1 | Notes |
|---|---|---|
| Unified inbox (multi-account) | ✅ | Gmail ×N accounts day one; Outlook second; generic IMAP later |
| **Important-work identifier** | ✅ | The hero feature. Priority score + "why this is important" explanation |
| **Deadline & opportunity radar** | ✅ | Dates, deadlines, asks, money events surfaced as a timeline/reminders |
| Smart labels / auto-triage | ✅ | User-editable rules + learned labels; never silently wrong (undo log) |
| **Sensitive-work folder** | ✅ | Auto-routing of sensitive mail (contracts, finance, HR). **On-device classification** → "we literally can't read it" is the marketing claim |
| AI feature toggles | ✅ | Every AI capability is an explicit per-feature switch with a scope ("read subjects only", "draft but never send") |
| Slack connection | ✅ (light) | Notify a Slack channel/DM for high-importance items; v1 = notifications + link-back, not a Slack client |
| Auto-OTP | ⚠️ opt-in only | Extracting auth codes reads as credential harvesting to security reviewers/press. If shipped: strictly opt-in, on-device, clipboard-only, never synced. Default recommendation: **defer past v1** |
| Auto-draft replies | ✅ (human sends) | "Auto-draft, human sends" — never auto-send in v1 |
| **Agent layer (MCP server)** | v1.5 | Permissioned tools for external AI (search, draft, label, reminders) with per-tool toggles + audit log. This is the moat against commoditization |
| Calendar, tasks, notes | ❌ | Do not build. Link out |

### Explicitly cut from v1
- Auto-send of any kind.
- Enterprise features (SSO, admin policy, MDM).
- On-prem Exchange / exotic IMAP quirks (Gmail + Outlook covers the segment).
- Desktop Electron app (web + one mobile platform first).
- Anything requiring `https://mail.google.com/` full scope.

### The onboarding "aha" (design target)
Within 3 minutes of connecting an account, the app must show: *"Here are the 5 things in your inbox that actually mattered this month — and 2 you missed."* This moment is the product.

---

## 6. Differentiation & moat

1. **Segment ownership:** built for freelancers/students, not executives with assistants. Tone, defaults, features ("missed opportunity digest", scholarship/client deadline radar).
2. **Multi-inbox first-class:** Gmail + Outlook + more, treated as one stream — where Gemini is Gmail-only and Copilot is Outlook-only, and Shortwave is Gmail-only.
3. **Trust architecture as a feature:** per-feature AI toggles, scoped permissions, on-device sensitive classification, full action audit log + undo. Nobody sells email AI on *restraint* today.
4. **Agent-connect layer:** the toggleable AI features are themselves exposed as permissioned tools to external AI chatbots/IDEs (MCP). Superhuman sells this at $40/seat enterprise-style; we can own it at the individual level.
5. **Price:** $4–8/mo vs. $30–40 prosumer tools, with a genuinely usable free tier.

Moat honesty: *features are not a moat.* The moat must compound from (a) labeled preference data per user, (b) habit/switching cost once trust is established, (c) the agent layer becoming where people's AI workflows live.

---

## 7. Trust & privacy architecture (non-negotiable)

- **Sensitive folder + OTP processing: on-device.** Server never sees these bodies. This is both security reality and marketing.
- **Least-privilege OAuth:** request the narrowest scopes; use incremental authorization (restricted scopes requested only when the feature is enabled).
- **No model training on user mail.** Ever. Written into the privacy policy plainly.
- **Every agent/AI action is logged, scoped, and undoable.** "Draft but never send" enforced in our code (note: `gmail.compose` scope *also* permits send — enforce the limit app-side).
- **Data minimization story:** if we can delete mail bodies after classification and keep only signals, do it.

---

## 8. Technical plan

### Form factor
- **Standalone app** (the chosen play).
- **Mobile-first:** one mobile platform (pick where the segment is — Android is strong for students internationally; iOS strong for freelancers in the US) **+ web app**. No Electron year one. Second mobile platform after retention is proven.

### Sync & provider access
- **Phase 1: Gmail via Gmail API** (covers most of the segment; multi-account = multiple Gmail connections). Start **Google restricted-scope verification NOW** — it takes ~6 weeks, plus CASA security assessment (annual, budget real money) once mail touches a server. Timeline is set by this, not by our code.
- **Phase 2: Microsoft Graph (Outlook / Microsoft 365)** — similar review overhead; plan for it in parallel.
- **Phase 3: generic IMAP** — only if the segment demands it.
- Design for the known hard parts from day one: thread integrity, HTML rendering, attachments, push/poll strategy (Gmail pubsub), rate limits, multi-device consistency, offline read. Every "minor bug" here is a churn event.

### AI layer
- Per-feature toggle registry (feature → scope → on-device/server → enabled). A feature cannot ship without a toggle entry.
- Classification/ranking: start with server-side LLM + embeddings for triage/ranking; keep sensitive classification on-device (small model / on-device LLM where feasible).
- Bring-your-own-model-key option later (segment is cost-sensitive; also a trust lever).

### Agent layer (v1.5)
- MCP server exposing: `search_mail`, `read_thread`, `create_draft`, `apply_label`, `create_reminder`, `get_digest` — each gated by user toggles and scopes (e.g., "subjects only").
- Per-thread audit log + undo for every agent action. Approve-first mode default; autopilot only inside user-defined rules.

### Infra sketch (cheap and boring on purpose)
- Auth/sync backend: e.g. Supabase (Postgres, RLS, auth) — connected and available in our stack.
- Web app hosting: e.g. Vercel.
- Queue for sync workers; object storage for attachments; secrets in a managed vault.
- No microservices. One backend, one mobile app, one web app until retention proves itself.

---

## 9. Pricing & business model

| Tier | Price | Contents |
|---|---|---|
| **Free** | $0 | Unified inbox (2 accounts), basic triage, limited AI quota ("catch-up digest" trial) |
| **Plus (AI)** | **$4–8/mo** (~$40–60/yr) | Unlimited accounts, Important-work identifier, deadline radar, smart labels, sensitive folder, Slack alerts, full AI quota |
| **Pro / Agents** | $10–12/mo | Agent layer (MCP), BYO model key, advanced automations |

- Annual discount to make students sticky; occasional student pricing if funnel demands.
- No seat-based enterprise pricing in v1. Consumer-style billing.
- Revenue proxy to beat: Superhuman's proof that ~70k people pay $30/mo for email; our bet is 10× the people at 1/5 the price.

## 10. Go-to-market (PLG)

1. **The demo is the distribution:** "Here are the 5 important emails you missed this month" — shareable catch-up digest cards (privacy-safe: user-approved excerpts). Built-in referral.
2. **Launch moments** (Vohra's trick — ride cultural moments; he seeded Superhuman when Mailbox shut down): back-to-school, internship/scholarship deadline seasons, tax season for freelancers.
3. **Channels:** student ambassador program, freelancer communities (Indie Hackers, r/freelance, design/dev Twitter/X), Product Hunt, comparison SEO ("Spark alternative", "best email app for freelancers 2027").
4. **Waitlist + 1:1 onboarding for the first 200 users** (Superhuman's 30-min onboarding found 5–10 bugs per call — do a lightweight version).
5. Content: "what slipped through" stories, weekly missed-opportunity stats.

## 11. Roadmap

| Phase | Duration | Deliverables | Exit criteria |
|---|---|---|---|
| **0 — Discovery & compliance** | Weeks 1–8 | 75–100 interviews (freelancers/students), landing-page validation, **start Google OAuth restricted verification on day 1**, design partners recruited | Interview signal on "slipped-through" pain; verification underway; 25 design partners |
| **1 — MVP (Gmail, mobile + web)** | Months 2–5 | Unified multi-Gmail inbox, Important-work identifier, deadline radar, smart labels, on-device sensitive folder, toggle framework, onboarding aha | D30 retention ≥ 25%; 2+ accounts connected per user ≥ 40% |
| **2 — Multi-provider + Slack + AI depth** | Months 5–8 | Outlook/Graph support, Slack alerts, auto-drafts (human sends), missed-opportunity digest, referral loop | 10k activated users; free→paid ≥ 4% |
| **3 — Agent layer** | Months 8–12 | MCP server, per-tool toggles, audit log, BYO keys, Pro tier | Agent layer drives measurable retention/upgrade; API abuse = 0 trust incidents |

**Sequencing rationale:** the market's lesson (Notion Mail) is that the *UI* is the weakest asset and the *intelligence + trust* is the product — but the UI is how we acquire and habituate users. Ship the smallest stable client that can deliver the aha moment; everything else is layer.

## 12. Risks & mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Google/Microsoft verification delays or denial | Existential | Start week 1; narrowest scopes; use-case wording matches Google's approved "enhance the email experience for productivity" category; parallel Microsoft application |
| Gemini/Copilot copy the smart features for free | High | We win on multi-inbox + segment + trust + agent layer; ship features they can't (cross-provider, MCP, on-device privacy) |
| Sync instability churns users | High | Gmail-only until proven; obsess over sync tests; small beta with 1:1 onboarding |
| Segment won't pay | High | Validate willingness-to-pay in Phase 0 interviews with real price tests; hold $4–8 anchor; watch conversion weekly; be ready to add a freelancer-pro angle (client follow-up tracking) |
| OTP/sensitive features trigger security backlash | Medium | OTP deferred/opt-in/on-device; sensitive folder on-device only; proactive security page |
| Platform changes API rules | Medium | Least-privilege architecture; IMAP fallback path designed in (not built); stay small enough to keep flying under the radar |
| Big player (Notion-style) tries and dies again | Low (good for us) | Their failure validates the "agents over UI" thesis — we ship both |

## 13. Success metrics (v1)

- **D30 retention** ≥ 25% (email clients live or die here)
- **% users with 2+ accounts connected** ≥ 40% (the consolidation promise)
- **Aha moment rate** — % of new users who see the "important things you missed" screen in first session ≥ 70%
- **Weekly important-items-acted-on** per active user ≥ 3
- **Free→paid** ≥ 4%; **paid churn** < 5%/mo
- **Trust incidents** (misfired AI action, privacy complaint) = 0

## 14. Open questions (resolve in Phase 0)

1. Which mobile platform first for this segment — Android (students, intl) or iOS (freelancers, US)? Interview data decides.
2. Exact price point: $4.99 vs $7.99 vs $8.99 — test in interviews/landing page.
3. Slack in v1 or v1.5? (Team said "slack connection" early — but target users are individuals; confirm real demand.)
4. Does the "missed opportunity digest" need calendar read access to judge deadlines? (Scope implications.)
5. Naming: product needs a name that signals "catches what matters," not "email client."
6. Student plan: discount or free-for-.edu (growth play) vs. never free (revenue discipline)?

---

## Appendix — key market facts (Dec 2026)

- Notion Mail shut down 22 Sep 2026; Notion went "all in on agents" after >50% of users managed email without opening the inbox. (TechCrunch, 25 Jun 2026)
- Superhuman: founded 2014, beta 2017 (3 yrs build), PMF 22%→58%, acquired by Grammarly Jul 2025 (parent renamed Superhuman Oct 2025); ~$36.5M ARR / 70k paying users at acquisition; Mail MCP server on the $40/mo Business tier.
- Shortwave: Gmail-only; MCP integrations (HubSpot, Notion, Linear, GitHub, Zapier) on Business ($30/seat)+; Microsoft 365/Exchange unsupported.
- Spark: free unified inbox (Gmail/Outlook/iCloud/Exchange/IMAP); agent access via Spark CLI; $10–20/mo AI tiers.
- Gmail with Gemini: free thread summaries; conversational inbox AI behind Google AI plans. Copilot in Outlook bundled into Microsoft 365.
- Google OAuth: gmail.readonly/modify/compose = **restricted** scopes → ~6 weeks restricted-scope verification + annual CASA security assessment if data touches a server. Approved use cases explicitly include "applications that enhance the email experience for productivity purposes (including generative AI summaries)".
- Open-source comp: Inbox Zero (AGPL, Gmail+Outlook, self-hostable, $20–50/mo cloud tiers) — watch as both competitor and talent magnet.

*Sources: TechCrunch, Ars Technica, 9to5Mac, heise (Notion Mail shutdown coverage); Software Engineering Daily & Acquired podcast transcripts with Rahul Vohra; Google developer docs on restricted-scope verification & Workspace user data policy; vendor pricing/feature pages (Shortwave, Superhuman, Spark, Stork/AI Emaily roundups).*
