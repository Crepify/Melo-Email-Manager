# Melo — prototype v3 "Daylight"

A working prototype of **Melo**, the human-first email client: one calm place for every
inbox, colour-coded at a glance, with a quiet local agent in the background.

## What's new in v3 (Daylight)

**v3.5 "Daylight Round"** — Knowly-style round UI: expanded/collapsible sidebar, floating
pill top bar, big Compose (position configurable: bar / sidebar / floating / both),
bento stat cards, weekly activity bars + mail-by-topic donut, squircle geometry
(superellipse clip-path + exaggerated radii, Standard/Squircle/Max dial), double-bezel
cards, spring motion. Forum features added: **templates with smart fields**,
**schedule send from calendar free slots**, **auto-drafts waiting in Drafts (never
auto-sent)**, follow-up nudges. Everything above is controlled in **Settings →
Layout & interface**.

- **Light "Daylight" theme + soft dark mode** — curved cards, pill buttons, translucent
  category washes, micro-interactions on every control (all motion respects
  `prefers-reduced-motion`).
- **Multi-account identity** — Personal (Gmail), School (Outlook) and Freelance inboxes
  side by side. Every row, card and avatar carries its account colour + label, so school
  mail never blurs into client mail. Unified "All accounts" view or per-account filter.
- **Category colour engine** — Urgent (warm red), Work (blue), Money (green), School
  (cyan), Personal (amber), News (neutral). Every hue is user-configurable in
  Settings → Colour rules, plus a wash-intensity slider.
- **Smart composer** — draft from a few words ("say yes, but Thursday"), tone rewrites
  (Shorter / Warmer / Formal), push-to-talk dictation (Web Speech + Wispr Flow connector),
  snippets (`;;sig`, `;;cal`, …), smart corrections with visible Undo, and
  `@googledrive/(folder/)(file)` mentions with autocomplete and file chips.
  **All AI is button-triggered — never inline nagging.**
- **Morning brief home** — "Needs you" (max 3, one decision each), today's calendar
  strip, radar for things about to slip.
- **Standard folder set** — Inbox, Starred, Snoozed, Scheduled, Sent, Drafts, Archive,
  Junk, Deleted (Outlook parity checklist).
- **Setup flow** — optional AI toggle + local-model download step, replayable from
  Settings.
- **Keyboard-first** — `c` compose, `j/k` move, `e` archive, `s` star, `/` search,
  `?` help. Full focus rings, aria labels, loading/empty/error states everywhere.

## Run it

```bash
cd melo-prototype
python3 -m http.server 4173
# open http://localhost:4173
```

## Files

| File | Role |
|---|---|
| `index.html` | shell + theme bootstrap |
| `data.js` | pure data: accounts, categories, mail, Drive index, dictionary |
| `styles.css` | the Daylight design system (tokens, components, states) |
| `app.js` | views, composer, settings, keyboard — behavior only |
| `agent.js` | local agent: WebLLM → Ollama → demo rules (unchanged) |

## Setup — local agent (optional, three rungs)

1. **Demo mode (default):** instant, offline, rule-based. Works everywhere.
2. **In-browser model (WebLLM):** Settings → AI → "Try WebLLM". Needs internet on first
   load + a WebGPU browser (Chrome/Edge). The model then runs on-device.
3. **Ollama (recommended for quality):**
   ```bash
   curl -fsSL https://ollama.com/install.sh | sh
   ollama pull qwen2.5:1.5b      # small + fast; try qwen2.5:7b if you have the RAM
   ollama serve                   # usually automatic after install
   ```
   In a real build, Settings → Local agent would list your models and connect.

## Sandbox disclosures (prototype honesty)

- Sample data only; accounts, OAuth sync and mobile push are **simulated**.
- Voice dictation uses the browser's Web Speech API where available; the Wispr Flow
  connector is a working UI concept (snippets + dictionary sync story).
- `@googledrive/` mentions resolve against a **fake Drive index**; a production build
  would use the Google Drive API.
- The demo classifier is real code (`agent.js`), fully local. Nothing is sent anywhere.
