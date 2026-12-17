# Feature map → verification

Rule: every UI change updates this map in the same commit (pstack
/create-verification-skill discipline). If a check name changes here, the
assertion must change with it — the "SMART FIELDS" stale-assertion incident is
exactly what this map prevents.

| Feature | Verified by |
|---|---|
| Data layer boots (`MELO_DATA`) | smoke: "data loaded" |
| Data contract (10+ keys per mail, unique ids, watchlist resolves, template tokens) | smoke: "data contract" |
| Sidebar (expanded/collapsed, folders, accounts, Compose) | smoke: "sidebar rendered/shows Compose/shows folders", "sidebar collapse state"; QA checklist §6 |
| Collapsed-sidebar no-overflow at 84px / ≤1120px / ≤768px | QA checklist §6-7 (visual); runtime visual guard (console) |
| Top bar (pills, search, AI switch, theme, bell, Compose) | smoke: "topbar rendered", "dark theme applied", "floating compose FAB"; QA §3 |
| Home brief (greeting, Needs you, donut) | smoke: "home view rendered", "greeting or Needs you present", "donut chart present" |
| Honest stats + sample-week label | QA §2 (visual: "Sample week" chip present); audit 001 finding 2 |
| Onboarding (4 steps, skip, finish) | smoke: "onboarding on first run", "onboarding closes" |
| Composer open/close (animated exit ~190ms) | smoke: "composer opens", "composer closes" (with wait); QA §4 |
| Templates → smart fields bar | smoke: "templates menu opens", "smart fields bar appears" |
| AI draft button (never inline) | smoke: "ai draft fills body" |
| Tone rewrites + corrections + snippets (all with Undo) | QA §4 (manual: undo works for each) |
| Drive mentions + file chips | smoke: drive pick opens; QA §4 |
| Schedule send (free slots) | QA §4 |
| Auto-draft in Drafts | smoke: "drafts folder lists auto-draft", "review-drafts routes to drafts" |
| Reader modal | smoke: "reader opens" |
| Settings (roundness, sidebar mode, compose position, theme) | smoke: "settings view renders", "roundness applied"; QA §5 |
| Model download progress | smoke: "model download progresses" |
| Colour engine (per-category hue + wash intensity) | contrast test (token pairs); QA §5 (swatches change rows live) |
| WCAG AA colour pairs (both themes) | tests/contrast.test.mjs |
| Tap targets ≥44px (icon + star) | runtime visual guard (console warnings); QA §7 |
| Keyboard (c, j/k, e, u, s, /, h, i, ?, Esc) | smoke: Esc path via close checks; QA §8 |
| Loading / empty / error states | QA §9 (search gibberish → empty; retry-sync → error card) |
| Reduced motion / transparency / contrast queries | QA §7 (OS settings) |
| Exit animations (modal/pop ~150-190ms) | smoke close checks (with waits); QA §4 |
| Frosted chrome (topbar/sidebar materials, content scrolls under) | QA §3/§6 visual; prefers-reduced-transparency falls back to solid |
