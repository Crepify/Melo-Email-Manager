# Decision records (ADR-lite)

Short entries: decision, date, why, what got rejected. One line of reason per
decision is a hard rule (anti-slop R-31).

## D1 · Target: individuals, not enterprise
Freelancers, students, casual users. Every IA choice (dashboard-first, three
accounts, quiet nudges) serves one person with several inboxes.

## D2 · Dashboard-first IA
Landing = morning brief ("Needs you", activity, radar) + unified inbox. Rejected:
v1 Outlook-style folder tree as landing (rejected by owner, 2026-12).

## D3 · Visual identity: Daylight
v2 cream/serif/terracotta rejected. v3 "Foundry" dark-blue rejected. v3.5
Daylight Round accepted. Owner's preferred final look = the dark Daylight UI;
standing rule: refine, never rebuild; delete no features or UI from it.

## D4 · Work Sans stays (owner override, R-37)
The typography skill permits a typeface change; the owner chose to keep Work
Sans. Mechanics were fixed instead: role-named scale, unitless leading,
em tracking, measure cap, 16px inputs.

## D5 · Pills + dark default stay (owner override, R-37)
Anti-slop R-11 flags "pill everything"; the owner kept pill language and the
dark default as product identity. Recorded, not silently re-flagged.

## D6 · AI is local and button-triggered
WebLLM (in-browser) → Ollama (local server) → demo rules. No cloud AI. Nothing
inline, nothing auto-sent. Sandbox disclosures in README and Settings state
exactly what is simulated (OAuth sync, mobile push, Drive index).

## D7 · Contrast is measured, not eyeballed
Every coloured text pair passes WCAG AA in both themes; the numbers live in
anti-slop/audit-001 and are enforced by tests/contrast.test.mjs. Signature
call: light-blue buttons keep their fill but use deep-ink labels (white-on-sky
was 2.65:1).

## D8 · Sample data must be honest
Dashboard numbers derive from the sample inbox; the weekly bar chart is labelled
"Sample week". No invented statistics (anti-slop R-17).

## D9 · Monolith at prototype scale (tension, recorded)
app.js is one file (~1,400 lines) with zero runtime dependencies and no build
step (karpathy lens: the file is the complete algorithm). mattpocock's "deep
modules" applies at product scale; refactor seams when that day comes: render
chrome / views / composer / agent. data.js stays pure data.

## D10 · Git: SHA-256 repository
The GitHub remote is a SHA-256 repo; local git must be `--object-format=sha256`
or pushes fail with a hash-algorithm error. (2026-12-13.)

## D11 · Test strategy, with a known gap
jsdom smoke (boot + interactions + data contract) + contrast test + QA checklist
+ runtime visual guard. Known gap: jsdom has no layout engine — the sidebar
collision bug shipped past 24/24 smoke and was caught by a user screenshot.
Mitigations: runtime guard (overflow + tap-target warnings), QA checklist
visual points, and mockup sign-off before visual builds.

## D12 · Review workflow
Audit findings are presented with severities; the owner picks the fix scope
(ask_user). Never fix un-approved findings. Mockup sign-off before major visual
work.

## D13 · A3 materials pass (2026-12-13)
Frosted translucent topbar/sidebar with content scrolling under (apple-design
§12) approved via generated mockup sign-off (images/materials-mockup.jpg,
option 1 of 2). Layout, colours and all features unchanged.
