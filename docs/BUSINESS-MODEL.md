# Melo — Business Model Plan (retainer)

_Status: discussion draft, 2026-12-19. Nothing here is built or wired yet —
user asked for the plan first, integration later, after a discussion._

## Stance (non-negotiables that shape the model)

- Zero capital up front — no paid ads, no bought lists, no inventory.
- Privacy is the product: no telemetry, no data sale, no ads, ever. The
  revenue model must never require watching users.
- "Nothing sent automatically" applies to money too: no silent charges, no
  auto-upgrades — a retainer is an explicit, visible agreement.
- Distribution is GitHub Releases + the contributor site — no app-store 30%.

## The model: a flat retainer (service contract), not ads, not per-seat SaaS

People pay a recurring **retainer** to use Melo and keep it working. In
exchange they get the app, every update, and real human support — the same
shape as a maintenance contract a studio sells to a client, applied to a
desktop product.

### Proposed tiers (numbers are placeholders for discussion)

| Tier | Who | Price (draft) | What's included |
|---|---|---|---|
| **Free** | Everyone, forever | ₹0 | Full local app, 1–2 accounts, Google sign-in, community support, all privacy features. Never gutted — the free tier IS the pitch. |
| **Pro retainer** | Individual power users | ₹299/mo or ₹2,999/yr (~$4/mo) | Unlimited accounts, AI router + cloud BYOK, custom labels/priorities, templates, snooze/send-later, priority email support, one-click migration help. |
| **Team retainer** | Small teams / colleges / studios | ₹1,999/mo per org (up to 10 seats), +₹199/seat after | Everything in Pro, shared presets (Koushik preset system), onboarding call, invoiced billing, named support contact, feature requests fast-tracked. |
| **Student** | Verified students | ₹99/mo | Pro features — college-email verification only. |

Why a retainer instead of one-time: a desktop mail client is never "done"
(Google/Microsoft change APIs, models change, bugs happen). A retainer
honestly funds the upkeep, and buyers get support + updates as the deliverable.

## Unlock mechanism (privacy-compatible licensing)

- App stays fully functional to run; Pro features unlock with a **license
  key** entered in Settings (user-initiated — never a silent phone-home).
- Validation = offline signature check against an embedded public key
  (Ed25519): key file ships in the app, revocation list ships with updates.
- No accounts infrastructure required at launch: keys are delivered by email
  after payment (manual at first — zero capital).
- Anti-abuse is best-effort by design: local-first apps get shared keys; the
  plan accepts some leakage in exchange for never surveilling anyone. Forum
  trust > DRM.

## Collection rails (India-first, zero capital)

1. **Razorpay** — UPI auto-pay mandates for monthly retainer, cards for
   annual. ~2% per transaction, no upfront cost, invoices built in.
2. **Stripe** (later) — international cards when the Google-verified public
   launch happens.
3. **Manual for teams** — bank transfer + GST invoice for colleges/studios
   (retainer = invoice, exactly how services firms bill).
4. Paddle/Lemon Squeezy as merchant-of-record alternative if tax handling
   becomes painful (they handle GST/VAT — worth revisiting at scale).

## Launch sequence (maps to the roadmap)

1. **Now (pre-verification):** free only, pilot ≤100 users, collect the
   "would you pay for X" answers — pricing is validated in interviews, not
   guessed.
2. **On Google verification:** announce Pro — payment page + key delivery
   (manual email first, 10 min/day of work).
3. **On first 10 paying teams:** add Razorpay auto-pay + preset sharing.
4. **Contributors (Koushik, Aswath):** revenue-share discussion — suggested
   split for preset/site work: 70/15/15 (founder/contributor A/contributor B)
   on retainer revenue they directly cause (their presets sell teams).

## Risks & answers

- **"Why pay when Thunderbird is free?"** — calm UX + plug-and-play sign-in +
  local AI + a human who answers. The retainer sells time and calm, not code.
- **Piracy** — accepted; free tier already gives the app away legitimately.
- **Google verification & commercial use** — disclose the paid tier in the
  Data Access form; it's allowed, hiding it is not.
- **Churn** — annual plans + migration help (export is a feature, anti-lock-in
  is the brand: leaving is easy, so people stay).
- **Nothing automatic** — cancel = key stops renewing, app keeps working until
  the paid period ends, then drops to Free. No bricking, no data hostage.

## Open questions for the discussion

1. Are the placeholder prices right for India? (₹299 vs ₹199 vs ₹499)
2. Free-tier account limit: 2 or unlimited-with-Pro-features-gated?
3. Who answers support in month 1 — founder only, or shared rota?
4. Revenue split with Koushik/Aswath — fixed %, per-feature bounty, or salaried
   later?
5. GST registration now or at first invoice over ₹20L threshold?
6. Do we sell the Team tier to colleges first (he knows that market) or wait
   for the public launch?
