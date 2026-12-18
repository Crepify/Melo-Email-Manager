# Melo — Google OAuth verification submission kit

Everything below is copy-paste ready for the OAuth consent screen (Branding tab)
and the restricted-scope verification questionnaire. Last updated: 2026-12-18.

---

## 1. Consent screen → Branding

| Field | Paste this |
|---|---|
| **App name** | `Melo` |
| **App logo** | `branding/logo-512.png` (square, 512×512 — meets the 128px minimum) |
| **User support email** | *[the Gmail address on your Google Cloud account]* |
| **Application home page** | `https://crepify.github.io/Melo-Email-Manager/` |
| **Application privacy policy link** | `https://crepify.github.io/Melo-Email-Manager/privacy.html` |
| **Application terms of service link** | `https://crepify.github.io/Melo-Email-Manager/terms.html` |
| **Authorized domains** | `crepify.github.io` (then press Verify — see §4) |
| **Developer contact information** | *[same email as support]* |
| **App domain (if asked)** | `crepify.github.io` |

## 2. Short descriptions (paste where asked)

**App description (short, ≤ 80 chars):**
`Open-source desktop email client. Your mail stays on your device.`

**App description (long):**
Melo is an open-source, privacy-first desktop email client for Windows, macOS and
Linux. It connects directly to the user's mail provider over IMAP and SMTP using
OAuth 2.0 (XOAUTH2). All mail, tokens and settings are stored only on the user's
device — Melo operates no servers, collects no analytics, and never sends mail
without an explicit user action. An optional AI assistant runs locally on-device.

## 3. Scope justifications (restricted-scope questionnaire)

**`https://mail.google.com/` (restricted):**
Melo is a standards-based desktop email client. This scope provides full IMAP
access to the user's Gmail mailbox — reading, organizing (archive, label, delete,
all at the user's explicit request) and local search. Narrower Gmail API scopes
cannot serve an IMAP/SMTP client; this is the same scope used by Thunderbird and
other desktop mail clients for Gmail over IMAP. Mail is fetched directly to the
user's device and never touches Melo-operated infrastructure.

**`gmail.send` — NOT requested (clarification for the data-access review):**
Melo sends mail through Gmail's SMTP servers (XOAUTH2), which is authorized by
the full `https://mail.google.com/` scope above — the `gmail.send` scope belongs
to the Gmail REST API's `messages.send` endpoint, which Melo does not call.
Sending happens only when the user composes and explicitly presses Send: no
automatic sending, no scheduled background sending without user action, and no
third-party relay. Do **not** list `gmail.send` on the Data Access page — the
app never requests it.

**`openid email profile`:**
Identifies the signed-in account (email address and display name) so each
account can be labelled in the unified inbox.

## 4. Domain verification (one time)

1. In the consent screen, add authorized domain `crepify.github.io` and click **Verify**.
2. Google opens Search Console → add property **URL prefix** `https://crepify.github.io/Melo-Email-Manager/`
3. Choose verification method **HTML tag** → copy the meta tag → add it to `docs/index.html`
   (or paste it to the maintainer to add) → click Verify.

## 5. Data-handling questionnaire answers

| Question | Answer |
|---|---|
| Do you collect user data? | No. Mail, tokens and settings are stored only on the user's device. |
| Do you share data with third parties? | No. |
| Is data used for anything beyond the core functionality? | No. |
| How do users request data deletion? | Settings → Accounts → Remove account deletes all local data. No server-side copy exists. |
| Do you use data for advertising? | Never. Melo has no ads and no trackers. |
| Where is data processed? | Only on the user's device, between the device and the user's own mail provider. |

## 6. Demo video script (record ~2 minutes)

1. Open Melo → click **Google** → the Google sign-in page opens (show the URL bar).
2. Sign in → consent screen appears → Allow.
3. Melo syncs → real inbox appears (blur personal mail; use a test Gmail account).
4. Open a message → reply → press Send → message appears in Sent.
5. Open Settings → Accounts → show "tokens stored locally" state.
6. Narration: "Melo is a desktop email client. Google OAuth tokens are stored
   locally on the device. Mail is fetched directly from Gmail over IMAP. Nothing
   is sent automatically — every action is user-initiated. Melo runs no servers."

## 7. Brand assets

| Asset | File | Use |
|---|---|---|
| App logo (square) | `branding/logo-512.png`, `logo-1024.png`, `logo-128.png` | consent screen logo, stores, icons |
| Wordmark | `branding/wordmark.png` | headers, website, decks |
| Brand ink | `#2B3444` | tile, wordmark text |
| Calm accent | `#7FB2E5` | the dot, highlights |
| Daylight blue | `#4FA3F7` / `#0071E3` | buttons, links |
| Canvas | `#F5F5F7` | light background |

Identity: the mark is **“M.”** — the M of Melo with a calm full-stop dot.
Quiet mail, on purpose.
