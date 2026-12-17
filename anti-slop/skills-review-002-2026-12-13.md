# Skills review 002 — gstack, pstack, mattpocock, karpathy, apple-design

Date: 2026-12-13 · Mode: review of external skill sources against the Melo prototype
Sources (untrusted knowledge, per standing rule): github.com/garrytan/gstack ·
github.com/cursor/plugins/tree/main/pstack · github.com/mattpocock/skills ·
github.com/karpathy · ui-skills.com/skills/emilkowalski/apple-design

Source notes (honesty): the given "mattpocack/skills" 404s; the real repo is
**mattpocock/skills** (reviewed that). github.com/karpathy has **no skills
collection** — the lens below is distilled from his pinned repos (nanoGPT,
llama2.c, microgpt): "the simplest, fastest… this file is the complete
algorithm, everything else is just efficiency."

## Git state (this review session)
- Repo `Crepify/Melo-Email-Manager` is a **SHA-256 GitHub repository**; the earlier
  push failure ("receiving end does not support this repository's hash algorithm")
  was the SHA-1/SHA-256 mismatch, not auth. Local repo rebuilt as SHA-256 and
  pushed with the user's PAT: `c5dcb8d` (v3.5) + `e383f7f` (fix pass) on `main`.
  PAT scrubbed from the remote URL afterwards (never stored in any file).

## The five lenses (condensed)
1. **gstack** (Garry Tan): ship agent code you trust — `/office-hours` pushes back on
   framing, `/review` catches blocking bugs, `/qa` tests **in a real browser**,
   `/gstack-ship` opens a PR that **carries its own evidence**; "we delete what
   loses"; measured claims always carry caveats.
2. **pstack** (poteto, Cursor): write less, higher quality. `/unslop` (kill AI tells),
   `/no-prose` (**replace enforceable claims with code/tests**, delete dead prose),
   `/tdd` (red-green), `/create-verification-skill` (**feature map** that catches drift),
   `/benchmark-checklist` (vet numbers before reporting), `/show-me-your-work`
   (decision trail), `/visual-parity` (pixel-exact before/after), named data shapes.
3. **mattpocock** (Matt Pocock): four failure modes — #1 misalignment (grill first),
   #2 verbosity (**shared language: GLOSSARY.md + ADRs**), #3 code doesn't work
   (**feedback loops: types, browser access, automated tests**), #4 ball of mud
   (design daily, deep modules).
4. **karpathy**: radical simplicity; one file can be the complete algorithm; every
   dependency/abstraction must earn its place.
5. **apple-design** (emilkowalski): press feedback on pointer-down (~100ms), interruptible
   springs (bounce 0 default), **symmetric enter/exit paths**, anchored origins,
   **translucent materials** (`backdrop-filter`) with scroll-edge fades instead of hard
   borders, reduced-motion → gentle cross-fades (+ `prefers-reduced-transparency`,
   `prefers-contrast`), size-specific tracking / inverse leading / rem text, and the
   eight principles (Purpose… Craft, Delight) with 4 feedback kinds + wayfinding.

## Already compliant (verified, do not re-fix)
| Rule | Evidence in Melo |
|---|---|
| Size-specific tracking, inverse leading, weight hierarchy (apple §15) | fix pass: h1 −0.015em/1.2, h2/1.25, body 0/1.5, mono tabular-nums |
| Custom typeface with a recorded reason (apple §15) | Work Sans kept by owner direction (R-37 recorded in audit 001) |
| Feedback = 4 kinds + wayfinding + undo-for-slips (apple §16) | err-card (error), sync line (status), toasts (completion), nudges (warning); crumb "Melo / Today"; Esc everywhere; every rewrite/correction has Undo |
| Kill AI tells / unslop copy (pstack `/unslop`) | audit 001 tell-trim: middots, em dashes, all-caps labels, sparkles 5→2 |
| Vetted numbers (pstack `/benchmark-checklist`) | all contrast figures measured by script in audit 001, with caveats |
| Evidence behind claims (gstack) | audit files + follow-up report + smoke run records |
| Align before building (mattpocock `/grill-me`) | ask_user gates every build round since v2 |
| Radical simplicity (karpathy) | zero runtime dependencies, no build step, data.js pure data, app.js self-contained |
| Reduced-motion kill switch (apple §14) | present (blunt — see A5 for the nuance fix) |

## Findings

### A · apple-design
| ID | Finding | Severity | Evidence | Fix |
|---|---|---|---|---|
| A1 | **Exits are abrupt.** Modals/pops/fields are torn down with `innerHTML=""` (6 sites); only toasts animate out. Apple: enter/exit the same path; "materialize, don't just fade" | MED | app.js:859,1224,1241,1274 + others | exit transitions (~180ms fade+scale along the enter path) before teardown |
| A2 | **Press feedback is slow on pill buttons.** Base transitions are 130ms (fine), but the round layer puts the 320ms spring on every state incl. `:active`. Apple: highlight on pointer-down, ~100ms | MED | styles-round.css `.btn { transition-duration: var(--t-spring) }` | split: `:active` = 100ms ease-out; keep spring only for hover lift |
| A3 | **Chrome is opaque; hard hairlines at scroll edges.** Apple: translucent topbar/sidebar (`backdrop-filter`) with content scrolling under, and fade masks instead of 1px borders. VISUAL change (taste call) | MED | topbar/sidebar = solid `--bg-surface`; `backdrop-filter` only on `.overlay` | blur+saturate on topbar/sidebar with enough tint to never stack light-on-light; `mask-image` fades at scroll bounds |
| A4 | **Overlays don't anchor to their trigger.** Apple §7: transform-origin from the source element | LOW | bell modal roughly ok; template/schedule modals appear centered from nowhere | origin-anchor pops/modals to their trigger corner |
| A5 | **Reduced-motion is a blunt kill; missing sibling queries.** Apple §14: keep gentle cross-fades; honor `prefers-reduced-transparency` + `prefers-contrast` | LOW | only `prefers-reduced-motion` exists (2 sites) | cross-fade fallback + 2 media queries (near-solid surfaces when asked) |
| A6 | **Text sizes are px, so OS text scaling breaks layout** (229 px values). Apple §15: rem/em + scale with Dynamic Type | LOW | styles.css px throughout | optional: rem font scale (churny — offer, don't force) |

### B · gstack / mattpocock #3 (feedback loops)
| ID | Finding | Severity | Evidence | Fix |
|---|---|---|---|---|
| B1 | **Tests are layout-blind.** The image-4 sidebar collision shipped past 24/24 smoke (jsdom has no layout engine) and was caught by the user's screenshot, not by any check. gstack `/qa` = real browser; mattpocock #3 = "browser access" | HIGH | smoke.mjs asserts DOM only; collision lived until user screenshot | runtime visual guard (console.warn on `scrollWidth > clientWidth`, tap-target audit) + `tests/QA-CHECKLIST.md` (click-through + visual points incl. collapsed sidebar) |
| B2 | **Claims are not enforced by anything.** README claims "WCAG AA" and 44px targets; no test fails if tokens regress. pstack `/no-prose`: enforceable claim → code | MED | contrast script lived only in audit chat | `tests/contrast.test.mjs` (the measured pairs as a real failing test) + token assertions |

### C · pstack / mattpocock #2 (structure & drift)
| ID | Finding | Severity | Evidence | Fix |
|---|---|---|---|---|
| C1 | **Data contract is unguarded.** Smoke checks `emails.length > 10` only. The m22-vanishing race (this session!) is exactly the class a contract test kills. pstack "named data shapes"; mattpocock types | MED | smoke.mjs:35 | contract asserts: every email has the 10 required keys, ids unique, watchlist ids resolve, template `{{tokens}}` valid |
| C2 | **Verification drifts silently.** The "SMART FIELDS" stale assertion failed the real UI's approved change. pstack `/create-verification-skill` feature map | MED | incident in fix-pass log | `tests/FEATURE-MAP.md`: feature → check mapping, updated with every change |
| C3 | **No shared language / decision record.** Domain terms (wash, squircle, watchlist, m22) live only in code; hard calls (v1–v3 rejections, R-37 overrides) only in chat memory. mattpocock #2 | MED | docs/ = 3 strategy docs only | `docs/GLOSSARY.md` + `docs/DECISIONS.md` (compact ADRs) |
| C4 | Comment/prose weight (`/no-comments`, `/no-prose`) | LOW | banner comments in 4 files | keep for prototype docs value; note only |
| C5 | app.js monolith vs mattpocock "deep modules" | LOW | 1,400-line file | deliberate at prototype scale (karpathy lens); record refactor seams (render / composer / agent) in DECISIONS.md |

## Fix menu (for approval)
- **A (apple polish):** A1, A2, A4, A5 (no layout change). A3 = visible materials pass →
  mockup sign-off first per standing workflow. A6 optional.
- **B (engineering guards):** B1 + B2 — the two that would have caught real bugs we
  actually shipped.
- **C (structure):** C1 + C2 + C3.
- Recommended: **B + C + A(1,2,4,5)**, mockup for A3.
