# The Product — All Features in Plain English

**Working doc v0.1 · 13 Dec 2026 · Companion to `email-product-plan.md`**

---

## The product in one plain sentence

**It's an email app — like Gmail or Outlook — but you can connect ALL your email addresses to it, and it has a built-in assistant that watches for the stuff that actually matters, with every AI ability controlled by a simple on/off switch.**

### What it is NOT

- ❌ **Not a new email service.** You keep your Gmail, your Outlook, your school address. We don't replace your addresses — we just put them all in one nicer app.
- ❌ **Not enterprise software.** No IT department, no admin dashboard. It's for *you*.
- ❌ **Not an AI that takes over.** Nothing gets sent without you. AI suggests and highlights; you click.

---

## What it feels like to use (meet Maya)

Maya is a freelancer with three addresses: `maya@gmail.com` (life), `hello@mayadesigns.com` (clients, on Outlook), and `maya.student@uni.edu` (old school address). Today she juggles two apps and things slip.

She installs the app, connects all three in ~2 minutes, and then:

1. **One inbox for everything.** All three addresses, one stream. She replies from whichever address the email came to.
2. **The app marks what matters.** A bright flag on the 3–5 things that are important or time-sensitive — each one says *why* ("deadline in 2 days," "this person is waiting on you").
3. **Deadlines become visible.** Anything with a date collects into a little radar so she doesn't have to remember it.
4. **Sensitive stuff gets its own folder.** Contracts, bank stuff, HR mail — auto-sorted on her phone, so even we can't read it.
5. **Slack nudge for urgent things.** "Client wants the quote today 👀" while she's heads-down.
6. **It can pre-write replies.** She reviews, edits, sends. The AI never sends on its own.

**The magic moment:** right after signup, the app says *"here are the 5 important emails from your inboxes this month — and 2 you missed."*

---

## The three faces of the product

| Face | Plain meaning | The promise |
|---|---|---|
| 📥 **The inbox** | One app for all your email addresses | "Everything's here. Nothing's confusing." |
| 🧠 **The AI brain + guardrails** | Smart features that point at what matters — each one an on/off switch | "It helps. You decide how much." |
| 🔌 **The plug-in layer** | Your other AI tools (Claude, ChatGPT, Cursor) can safely help with your email through this app | "Your AI assistant gets email superpowers — without the keys to your whole inbox." |

---

# The features

## A. The inbox (table stakes — must be flawless)

### 1. Unified inbox — all addresses, one stream
**What it does:** Connect Gmail, Outlook, and more. Every email from every address shows up in one list. No switching apps.
**Example:** Maya sees client mail, personal mail, and school mail in one place — and can filter to "just clients" with one tap.
**You control it:** Choose which accounts are connected and which show up in the unified view.
**When:** v1 (Gmail first, Outlook second).

### 2. Reply from the right address
**What it does:** When you reply, it automatically sends from the address the email arrived at. Nobody sees your personal address by accident.
**Example:** A client writes to `hello@mayadesigns.com` → Maya's reply goes out from `hello@mayadesigns.com`, not Gmail.
**When:** v1.

### 3. Search across everything
**What it does:** One search box that finds mail in *all* your connected accounts.
**Example:** "Where's the contract from that Lagos client?" — found, even though it's in the Outlook account.
**When:** v1.

### 4. Smart notifications (only buzz when it matters)
**What it does:** Instead of buzzing for every newsletter, the phone only lights up for things flagged as important. The rest waits quietly for when you open the app.
**Example:** Client email → buzz. Marketing blast → silent, waiting in the inbox.
**You control it:** Set your own "what buzzes me" rules.
**When:** v1.

### 5. Undo everything
**What it does:** Every action — archiving, labeling, AI moves — has an undo. Nothing the app (or its AI) does is permanent or scary.
**Example:** Auto-label put a mail in the wrong place? One tap: undo, and tell the AI it was wrong so it learns.
**When:** v1.

---

## B. The AI brain (the smart features)

### 6. ⭐ Important-work identifier (the hero feature)
**What it does:** Scans incoming mail and flags the few things that are genuinely important or time-sensitive — and always explains **why** it flagged them.
**Example:** ⭐ *"Waiting on you: Priya asked if you can send the quote — she needs it today."*
**You control it:** On/off switch. Plus a "teach it" button: "not important" / "always important from this person."
**When:** v1.

### 7. Deadline & opportunity radar
**What it does:** Pulls every date, deadline, money event, and "opportunity" out of your emails into one timeline: "Invoice due Friday," "Scholarship closes March 1," "Interview Thursday 3pm."
**Example:** Maya opens the radar tab and sees her week: 2 deadlines, 1 invoice due, 1 call scheduled.
**You control it:** On/off. Pick which kinds of things it tracks (deadlines only? money too?).
**When:** v1.

### 8. Smart labels / auto-triage
**What it does:** Automatically sorts mail into labels like Clients, Money, Waiting, Newsletters — learned from how you sort, and editable as plain-English rules ("receipts → Money").
**Example:** Every invoice lands under Money without Maya touching it.
**You control it:** On/off per label. Edit any rule in plain words. Everything is undoable.
**When:** v1.

### 9. Auto-draft replies (you always send)
**What it does:** For mail that needs an answer, the AI pre-writes a reply in your voice. You review, edit, hit send. **The AI never sends on its own — ever.**
**Example:** 6pm: Maya's "Waiting" list has 3 drafted replies. She tweaks one word in each, sends, done in 3 minutes.
**You control it:** On/off. Choose which types of mail get drafts (clients yes, newsletters no).
**When:** v1.

### 10. Catch-up digest — "here's what you missed"
**What it does:** A daily/weekly recap: the important things that arrived, what's still waiting on you, and — the magic trick — what slipped through.
**Example:** *"This week: 4 things mattered. You handled 3. ⚠️ This one from Tuesday might have slipped: a client asking about a project."*
**You control it:** How often you get it (daily / weekly / never).
**When:** v1. **(This screen is also our growth engine — see the plan doc.)**

### 11. 🔒 Sensitive-work folder
**What it does:** Contracts, bank/finance mail, HR and health stuff automatically land in a locked folder. The sorting happens **on your device** — the message content never leaves your phone for this.
**Example:** A job offer letter arrives → straight to the locked folder with a fingerprint unlock.
**You control it:** On/off. Choose what counts as "sensitive." Lock method (face/fingerprint/PIN).
**When:** v1 — with the on-device promise as a headline, not a footnote.

### 12. 🔑 Auto-OTP (login codes) — opt-in only
**What it does:** Recognizes "your verification code is 481-922" emails and copies the code to your clipboard so you can paste it instantly.
**Why it's special handling:** Auto-reading auth codes *looks* like something malware does — so this ships only if: **strictly opt-in** (off by default), processed **on-device only**, code goes **only** to clipboard, never stored, never synced. Otherwise we skip it entirely.
**When:** Deferred past v1 unless interviews show it's a make-or-break demand.

---

## C. The guardrails (trust — this is the differentiator)

### 13. AI toggles — one switch per ability
**What it does:** A settings screen where every AI feature is a plain switch with plain boundaries. The AI has no abilities you didn't switch on.
**Example settings screen:**
```
Highlight important mail ............. ✅ ON
Auto-label my mail ................... ✅ ON
Draft replies (I always send) ........ ✅ ON
Touch the Sensitive folder ........... ⛔ OFF  (never, by default)
Send anything without me ............. ⛔ NEVER (not available)
```
**When:** v1 — no feature ships without its switch.

### 14. Action log + undo
**What it does:** A simple history: "the AI did these 5 things today." Every one is undoable, and wrong calls can be corrected so it learns.
**Example:** *"Labeled 'Invoice #22' as Money — undo." "Drafted a reply to Sam — view."*
**When:** v1.

### 15. Privacy promises (plain-language, in writing)
- Your mail is **never used to train AI models**.
- Sensitive-folder sorting happens **on your device**.
- You can export or delete everything, anytime.

---

## D. The connections (plug-in layer + Slack)

### 16. Slack alerts for urgent mail
**What it does:** Connect Slack; when something urgent lands in email, get a ping in Slack with a link back to it. Built for people who live in Slack during work hours.
**Example:** 💬 *"Urgent: client wants the quote today → open in app."*
**You control it:** Which Slack channel/DM, and what counts as "urgent enough to ping."
**When:** v1 (alerts only — we are not building a Slack client).

### 17. 🔌 Plug-in layer — let your other AI tools help with email
**What it does:** Your AI assistants — Claude, ChatGPT, Cursor, whatever comes next — can *connect to this app* and help with your email, **through the toggles above**. (Techies call this connection "MCP" — think of it as a universal plug.)
**Example:** In Claude or Cursor, Maya types: *"What's waiting on client replies this week? Draft follow-ups for the cold ones."* The AI asks **our app**, which obeys **Maya's switches** ("draft only, never send," "sensitive folder is off-limits"), and logs every action with an undo button.
**Why it matters:** Today, giving an AI tool access to your inbox means handing over *everything*, with no rules. We're the safe middleman: your assistant gets email superpowers; it does **not** get the keys to your whole inbox.
**You control it:** Which tools may connect at all, and exactly what each may do (see only subjects? draft but not read sensitive? etc.).
**When:** v1.5 (after the core app is loved and stable).

### 18. (Maybe later) Calendar awareness
**What it does:** Read your calendar so the radar knows what "Thursday 3pm" means and warns about double-bookings from email.
**Status:** Open question — it's another permission to ask for. Only if the radar needs it.

---

## What we will NOT build (say it out loud)

| Not building | Why |
|---|---|
| Auto-sending email | Trust. The human always sends. |
| A new email address/service | We sit on top of your existing addresses. |
| Enterprise/IT features | Different product, different customer. |
| A desktop app year one | Mobile + web first. Desktop is a v2 promise. |
| Calendar, tasks, notes, chat | Link out. Stay focused. |
| Anything creepy with OTP or sensitive mail | On-device, opt-in, or not at all. |

---

## The whole product on one page

> **📥 One inbox** for all your addresses → **⭐ flags what matters** and **📅 pulls the deadlines out** → **🗂️ sorts the rest** (and **🔒 locks the sensitive stuff on your phone**) → **✉️ pre-writes replies you send** → **📱/💬 nudges you only when it's urgent** → **🔌 lets your own AI tools help — under your rules, with a log and undo.**

Free to use. ~$5/month for the full brain. You're the boss of every switch.
