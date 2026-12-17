# Glossary — shared language for Melo

One meaning per term. Agents, docs and code should all use these names.

| Term | Meaning |
|---|---|
| **Melo** | The product: a human-first email client for individuals (freelancers, students, casual users). Not enterprise. |
| **Daylight** | The v3.5 design language: rounded cards (squircles), pill controls, floating chrome, category washes. Dark Daylight is the owner's preferred default look. |
| **Squircle** | Superellipse-rounded shape (`|x|^4.5+|y|^4.5=1` clip path, `#squircle`). The app's signature radius. |
| **Wash** | Translucent category tint on a message row (`rgba(hue, a)`), intensity configurable in Settings. |
| **Category hue** | The colour of a category (Urgent/Work/Money/School/Personal/News). User-configurable per category in Settings → Colour rules. |
| **Account chip** | Per-message identity badge: account colour dot + name. Multi-account side-by-side is core product. |
| **Needs you** | Dashboard section: max 3 items, one decision each. |
| **Watchlist / Radar** | The follow-ups at risk of slipping (`data.js: watchlist` + `watchNotes`); drives the Radar widget and the "slipping" stat. |
| **Auto-draft** | A reply Melo prepared automatically. Lives in Drafts. Never sent automatically (m22 is the sample). |
| **Smart fields** | `{{name}}`, `{{date}}`, `{{amount}}`, `{{summary}}`, `{{next}}` tokens in templates, with an inline fill bar in the composer. |
| **Snippet** | Text shortcut typed into a draft (`;;sig`, `;;cal`, `;;addr`, `;;thanks`). |
| **Free slots** | Suggested send times derived from the calendar (`data.js: freeSlots`). Scheduling holds the mail; it never auto-sends. |
| **Nudge** | Quiet follow-up reminder card on the dashboard. Never a modal, never nagging. |
| **Tell-trim** | Removing AI-slop tells from copy: em dashes, middle-dot meta, all-caps micro-labels, sparkle overuse. |
| **Owner override (R-37)** | A named-pattern default deliberately kept or changed because the owner directed it (Work Sans, pill language, dark default). Recorded, never silently reverted. |
| **Delivery Gate** | Evidence-backed PASS/FAIL report written before/with every deliverable (anti-slop convention). |
| **Wash intensity** | Settings slider multiplying all wash alpha (0.4–1.6). |
| **Demo mode** | Agent fallback: rule-based classification on-device, zero network. Honest about being a demo. |
| **Sandbox disclosure** | The prototype-honesty block (sample data, simulated OAuth/push, fake Drive index) in README + Settings. |
