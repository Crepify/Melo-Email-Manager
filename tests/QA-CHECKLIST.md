# QA checklist — things jsdom cannot see

Run through this in a real browser (Chrome, then Safari) before any release or
visual change. The smoke suite is layout-blind; this is where visual bugs like
the collapsed-sidebar collision get caught. Check both themes for §2-§7.

## §1 Boot
- [ ] Fresh load (cleared localStorage): onboarding shows; skip → dashboard.
- [ ] Second load: "Welcome back" toast; no onboarding.

## §2 Dashboard honesty
- [ ] Stats show derived numbers (not "25"/"12" style round fakes).
- [ ] Bar chart card carries the "Sample week" chip.
- [ ] Donut percentages match the visible inbox counts.

## §3 Top bar
- [ ] Pills wrap gracefully at ≤768px; no text clipped.
- [ ] Compose reads exactly "Compose"; not empty at top-right in any compose-position mode.

## §4 Composer
- [ ] Open → template → Smart fields bar appears (sentence case, not all-caps).
- [ ] Type `teh` → corrected to "the" + Undo toast works.
- [ ] Type `;;sig` → snippet expands + Undo works.
- [ ] Type `@googledrive/work` → dropdown; Enter inserts; chip appears with remove.
- [ ] Dictate button: graceful message where Speech API is missing.
- [ ] Close (X, Cancel, Esc): modal fades/scales out (~190ms), no flash.
- [ ] Schedule → pick slot → lands in Scheduled folder.

## §5 Settings live behavior
- [ ] Changing a category swatch retints rows immediately.
- [ ] Wash slider visibly changes row tint.
- [ ] Roundness dial changes card curvature (standard / squircle / max).
- [ ] Compose position: all four modes place the button where the label says.
- [ ] Sidebar mode toggle animates width smoothly.

## §6 The collision regression (audit 001, finding 1)
- [ ] Collapse sidebar → 84px rail: logo stacks above toggle, account NAMES
      hidden, dots centered, nothing overflows horizontally.
- [ ] Window ≤1120px: auto-collapsed rail behaves the same.
- [ ] Settings rows wrap; nothing spills past the card edge.
- [ ] DevTools console: no "[melo visual guard]" warnings on any view.

## §7 Ergonomics
- [ ] All icon buttons and the star button are ≥44px hit areas (try with touch emulation).
- [ ] OS reduced-motion on: entrances become gentle fades, nothing slides.
- [ ] OS increased-contrast on: card edges get stronger borders.
- [ ] Dark + light: timestamps/hints legible (they use --text-secondary now).

## §8 Keyboard
- [ ] c, j/k, e, u, s, /, h, i, ?, Esc — each does what Help says.
- [ ] Focus rings visible on every interactive element.

## §9 States
- [ ] Search gibberish → friendly empty state with "Clear search".
- [ ] Sync error card → Retry → resolves to toast.
- [ ] Model download → progress → ready state.
