<p align="center"><img src="branding/wordmark.png" alt="Melo — quiet mail" width="360"></p>

# Melo: prototype v3.6 "Daylight Round"

A working prototype of **Melo**, the human-first email client: one calm place for every
inbox, colour-coded at a glance, with a quiet local agent in the background.

## Contributors

Melo is built by a small team: the core maintainer, with **Koushik** and **Aswath**
building alongside — shipping features, fixes and polish directly into this repo.

## Updates

Every build of Melo updates itself **in-app**, and that includes the team's work:
whenever anything is merged to `main`, the pipeline cuts a signed release and every
installed app picks it up on its next check (top-bar pill → Download & restart, or
Settings → Updates). Nothing ever installs without your click — there is no silent
update, and no update channel you have to hunt down.

## What's in this build

- **Light "Daylight" theme + soft dark mode**: curved cards, pill buttons, translucent
  category washes, micro-interactions on every control (motion respects
  `prefers-reduced-motion`).
- **Multi-account identity**: Personal (Gmail), School (Outlook) and Freelance inboxes
  side by side. Every row, card and avatar carries its account colour and label, so
  school mail never blurs into client mail. Unified "All accounts" view or per-account
  filter.
- **Category colour engine**: Urgent (warm red), Work (blue), Money (green), School
  (cyan), Personal (amber), News (neutral). Every hue is user-configurable in
  Settings → Colour rules, plus a wash-intensity slider. Text-on-wash colours are
  measured to WCAG AA in both themes.
- **Smart composer**: draft from a few words ("say yes, but Thursday"), tone rewrites
  (Shorter / Warmer / Formal), push-to-talk dictation (Web Speech + Wispr Flow
  connector), snippets (`;;sig`, `;;cal`, ...), smart corrections with visible Undo, and
  `@googledrive/(folder/)(file)` mentions with autocomplete and file chips.
  All AI is button-triggered, never inline nagging.
- **Templates with smart fields** (`{{name}}`, `{{date}}`, `{{amount}}`), **schedule
  send** from calendar free slots, **auto-drafts waiting in Drafts** (never sent
  automatically), follow-up nudges.
- **Morning brief home**: "Needs you" (max 3, one decision each), sample-week activity
  chart (clearly labelled as sample data), mail-by-topic donut, radar for things about
  to slip.
- **Expandable sidebar** with collapsible Calendar + Radar widgets, standard folder set
  (Inbox, Starred, Snoozed, Scheduled, Sent, Drafts, Archive, Junk, Deleted), and a
  configurable Compose position (top bar / sidebar / floating / both).
- **Keyboard-first**: `c` compose, `j/k` move, `e` archive, `s` star, `/` search,
  `?` help. Focus rings, aria labels, loading/empty/error states everywhere.

Everything above is controlled in **Settings → Layout & interface**.

## Run it

```bash
cd melo-prototype
python3 -m http.server 4173
# open http://localhost:4173
```

## Files

| File | Role |
|---|---|
| `index.html` | shell + theme bootstrap + squircle clip path |
| `data.js` | pure data: accounts, categories, mail, Drive index, dictionary |
| `styles.css` | Daylight design tokens and base components |
| `styles-round.css` | round layer: sidebar, top bar, squircles, charts, states |
| `app.js` | views, composer, settings, keyboard: behavior only |
| `agent.js` | local agent: WebLLM → Ollama → demo rules |
| `tests/smoke.mjs` | recorded click-through (jsdom), 24 checks |
| `anti-slop/` | audit 001 findings + follow-up report |

## Setup: local agent (optional, three rungs)

1. **Demo mode (default):** instant, offline, rule-based. Works everywhere.
2. **In-browser model (WebLLM):** Settings → AI → "Try WebLLM". Needs internet on first
   load and a WebGPU browser (Chrome/Edge). The model then runs on-device.
3. **Ollama (recommended for quality):**
   ```bash
   curl -fsSL https://ollama.com/install.sh | sh
   ollama pull qwen2.5:1.5b
   ollama serve
   ```

## Sandbox disclosures (prototype honesty)

- Sample data only; accounts, OAuth sync and mobile push are **simulated**. Dashboard
  numbers derive from the sample inbox; the weekly chart is labelled sample data.
- Voice dictation uses the browser's Web Speech API where available; the Wispr Flow
  connector is a working UI concept (snippets + dictionary sync story).
- `@googledrive/` mentions resolve against a **fake Drive index**; a production build
  would use the Google Drive API.
- The demo classifier is real code (`agent.js`), fully local. Nothing is sent anywhere.


## Desktop app (Linux, Windows, macOS)

Every push to `main` builds standalone desktop binaries via GitHub Actions.
Download them from **Actions → Desktop builds → latest run → Artifacts**:

| Artifact | What you get |
|---|---|
| `melo-linux-x64` | `Melo_0.1.0_amd64.AppImage` (chmod +x, then double-click) and `melo_0.1.0_amd64.deb` (`sudo dpkg -i`) |
| `melo-windows-x64` | `Melo_0.1.0_x64-setup.exe` installer (SmartScreen: More info → Run anyway — binaries are unsigned) |
| `melo-macos-arm64` / `melo-macos-x64` | `Melo_0.1.0_*.dmg` (drag to Applications; first launch: right-click → Open — unsigned) |

Or build locally with Node + Rust installed:

```bash
npm install
# Linux also needs: sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential \
#   libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev
npx tauri build --bundles appimage,deb   # linux
npx tauri build --bundles nsis           # windows
npx tauri build --bundles dmg            # macOS
```

Artifacts expire after 90 days.
