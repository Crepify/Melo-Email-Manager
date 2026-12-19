/* ============================================================
   Melo v3.6 sample data (pure data, no behavior)
   Copy cleaned per audit 001 (no em dashes; quiet separators).
   ============================================================ */

window.MELO_DATA = {
  /* ---- accounts: the multi-account identity system ---- */
  accounts: [
    { id: "acc-personal", name: "Personal", email: "alex@gmail.com", provider: "Gmail", hue: "#2E86E0", initials: "AP" },
    { id: "acc-school",   name: "School",   email: "alex.m@uni.edu", provider: "Outlook", hue: "#7A5AF8", initials: "AS" },
    { id: "acc-free",     name: "Freelance", email: "hello@alexmakes.co", provider: "Custom", hue: "#E8963C", initials: "AF" }
  ],

  /* ---- categories: hues configurable in Settings -> Colour rules ---- */
  categories: [
    { id: "urgent",   name: "Urgent",   hue: "#E5484D" },
    { id: "money",    name: "Money",    hue: "#2FA36B" },
    { id: "work",     name: "Work",     hue: "#2E86E0" },
    { id: "school",   name: "School",   hue: "#0EA5B7" },
    { id: "personal", name: "Personal", hue: "#E8963C" },
    { id: "news",     name: "News",     hue: "#8A93A6" }
  ],

  /* ---- standard folder set (Outlook parity checklist) ---- */
  folders: [
    { id: "inbox",     name: "Inbox",     icon: "inbox" },
    { id: "starred",   name: "Starred",   icon: "star" },
    { id: "snoozed",   name: "Snoozed",   icon: "clock" },
    { id: "scheduled", name: "Scheduled", icon: "calendar" },
    { id: "sent",      name: "Sent",      icon: "send" },
    { id: "drafts",    name: "Drafts",    icon: "edit" },
    { id: "archive",   name: "Archive",   icon: "archive" },
    { id: "junk",      name: "Junk",      icon: "alert" },
    { id: "deleted",   name: "Deleted",   icon: "trash" }
  ],

  /* ---- mail: every message carries an account + category ---- */
  emails: [
    { id: "m1", accountId: "acc-free", folder: "inbox", category: "urgent",
      fromName: "Propel Studio", fromEmail: "maya@propel.studio", subject: "Propel logo deck — sign-off today",
      preview: "One last look before we lock the files for print…",
      body: "Hi Alex,\n\nOne last look before we lock the files for print. The deck is attached. If the wordmark on slide 4 works for you, we ship today.\n\nMaya",
      time: "9:37 AM", day: "Today", unread: true, starred: true, flagged: true, attachments: ["propel-logo-deck.pdf"] },
    { id: "m2", accountId: "acc-school", folder: "inbox", category: "urgent",
      fromName: "Prof. Rao", fromEmail: "rao@uni.edu", subject: "CS401 project proposal: last call",
      preview: "Proposals close at midnight. No extensions this term…",
      body: "Dear all,\n\nProposals close at midnight. No extensions this term. Submit via the portal with your repo link.\n\nProf. Rao",
      time: "3:58 PM", day: "Today", unread: true, starred: false, flagged: true, attachments: [] },
    { id: "m3", accountId: "acc-free", folder: "inbox", category: "money",
      fromName: "Maya Chen", fromEmail: "maya@northwind.co", subject: "Invoice #22 ($4,800) due Friday",
      preview: "Friendly reminder. The retainer invoice is due Dec 15…",
      body: "Hi Alex,\n\nFriendly reminder. The retainer invoice ($4,800) is due Friday, Dec 15. The approval came through this morning.\n\nMaya",
      time: "7:00 PM", day: "Today", unread: true, starred: false, flagged: true, attachments: ["invoice-22.pdf"] },
    { id: "m4", accountId: "acc-free", folder: "inbox", category: "work",
      fromName: "Lena Ortiz", fromEmail: "lena@kettleandco.com", subject: "Landing page review notes",
      preview: "Loved the direction. Two small notes on the hero copy…",
      body: "Hi Alex,\n\nLoved the direction. Two small notes on the hero copy, mostly tone. Second draft attached.\n\nLena",
      time: "1:30 PM", day: "Today", unread: false, starred: false, flagged: false, attachments: ["kettle-copy-v2.docx"] },
    { id: "m5", accountId: "acc-school", folder: "inbox", category: "school",
      fromName: "CS401 Group 4", fromEmail: "group4@uni.edu", subject: "Meeting notes + repo link",
      preview: "Notes from today's sync. I pushed the starter tests…",
      body: "Hey!\n\nNotes from today's sync. I pushed the starter tests and the proposal outline to the repo.\n\nSam",
      time: "11:05 AM", day: "Today", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m6", accountId: "acc-personal", folder: "inbox", category: "money",
      fromName: "HDFC Bank", fromEmail: "alerts@hdfcbank.net", subject: "Rent auto-pay scheduled Dec 15",
      preview: "Your standing instruction of ₹36,000 will run on Dec 15…",
      body: "Dear customer,\n\nYour standing instruction of ₹36,000 to Sunrise Rentals will run on Dec 15.\n\nHDFC",
      time: "9:30 AM", day: "Today", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m7", accountId: "acc-school", folder: "inbox", category: "school",
      fromName: "University Library", fromEmail: "library@uni.edu", subject: "2 items due in 3 days",
      preview: "Your borrowed items return on Dec 16. Renew online…",
      body: "Hello Alex,\n\nYour borrowed items return on Dec 16. Renew online before then to avoid a late fee.\n\nLibrary",
      time: "8:12 AM", day: "Today", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m8", accountId: "acc-personal", folder: "inbox", category: "personal",
      fromName: "Priya", fromEmail: "priya@gmail.com", subject: "Flights for Pongal, book now?",
      preview: "Prices go up tonight. Window seat, yes? …",
      body: "Bhai. Prices go up tonight. Window seat, yes? Say yes and I'll book both of us.\n\nPriya",
      time: "10:00 PM", day: "Today", unread: true, starred: false, flagged: false, attachments: [] },
    { id: "m9", accountId: "acc-personal", folder: "inbox", category: "news",
      fromName: "Dense Discovery", fromEmail: "hello@densediscovery.com", subject: "Issue 312: quiet tools",
      preview: "A weekly newsletter with a focus on helping you navigate…",
      body: "A weekly newsletter with a focus on helping you navigate a noisy digital world. This issue: quiet tools, slow software.",
      time: "7:45 AM", day: "Today", unread: true, starred: false, flagged: false, attachments: [] },
    { id: "m10", accountId: "acc-free", folder: "inbox", category: "work",
      fromName: "Marcus Webb", fromEmail: "marcus@northwind.co", subject: "Contract ready for signature",
      preview: "MSA is countersigned on our side. DocuSign link inside…",
      body: "Hi Alex,\n\nMSA is countersigned on our side. DocuSign link inside. Should take two minutes.\n\nMarcus",
      time: "6:20 PM", day: "Yesterday", unread: false, starred: true, flagged: true, attachments: ["northwind-msa.pdf"] },
    { id: "m11", accountId: "acc-free", folder: "inbox", category: "money",
      fromName: "Stripe", fromEmail: "notifications@stripe.com", subject: "Payout of $2,150 sent",
      preview: "Your payout is on the way to your bank account…",
      body: "Your payout of $2,150 is on the way to your bank account (arrives Dec 13).\n\nStripe",
      time: "4:02 PM", day: "Yesterday", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m12", accountId: "acc-school", folder: "inbox", category: "school",
      fromName: "Bright Futures Fund", fromEmail: "grants@brightfutures.org", subject: "Scholarship application closes Jan 5",
      preview: "Your draft application still needs the portfolio PDF…",
      body: "Dear Alex,\n\nYour draft application still needs the portfolio PDF and one recommendation letter before Jan 5.\n\nBright Futures",
      time: "2:15 PM", day: "Yesterday", unread: false, starred: true, flagged: false, attachments: [] },
    { id: "m13", accountId: "acc-personal", folder: "inbox", category: "personal",
      fromName: "Dev", fromEmail: "dev@gmail.com", subject: "Saturday badminton?",
      preview: "Court's booked at 8. Same place. In? …",
      body: "Court's booked at 8. Same place. In?\n\nDev",
      time: "12:30 PM", day: "Yesterday", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m14", accountId: "acc-personal", folder: "inbox", category: "news",
      fromName: "The Browser", fromEmail: "editor@thebrowser.com", subject: "Five reads for a slow morning",
      preview: "Today: the case for smaller software, and a very good…",
      body: "Today: the case for smaller software, a very good essay on attention, and three shorter things.",
      time: "7:00 AM", day: "Yesterday", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m15", accountId: "acc-free", folder: "inbox", category: "work",
      fromName: "Kettle & Co", fromEmail: "lena@kettleandco.com", subject: "Website copy — second draft attached",
      preview: "Following up with the revised copy for the about page…",
      body: "Hi Alex,\n\nFollowing up with the revised copy for the about page. See attached.\n\nLena",
      time: "11:40 AM", day: "Dec 10", unread: true, starred: false, flagged: false, attachments: ["about-copy-v2.docx"] },
    { id: "m16", accountId: "acc-free", folder: "sent", category: "work",
      fromName: "Maya Chen", fromEmail: "maya@propel.studio", subject: "Re: Kickoff notes",
      preview: "Sending over the notes from today. Timeline looks good…",
      body: "Hi Maya,\n\nSending over the notes from today. Timeline looks good on my side.\n\nBest,\nAlex",
      time: "5:12 PM", day: "Dec 10", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m17", accountId: "acc-personal", folder: "drafts", category: "personal",
      fromName: "Priya", fromEmail: "priya@gmail.com", subject: "Re: Flights for Pongal",
      preview: "Yes, window seat. Let me check dates tonight…",
      body: "Yes, window seat. Let me check dates tonight and confirm.",
      time: "10:12 PM", day: "Today", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m18", accountId: "acc-personal", folder: "junk", category: "news",
      fromName: "Prize Center", fromEmail: "win@prizes.example", subject: "You are a WINNER!!!",
      preview: "Claim your reward now, click here urgently…",
      body: "Claim your reward now, click here urgently.",
      time: "3:03 AM", day: "Today", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m19", accountId: "acc-school", folder: "archive", category: "school",
      fromName: "Registrar", fromEmail: "registrar@uni.edu", subject: "Semester registration confirmed",
      preview: "Your registration for Spring term is confirmed…",
      body: "Your registration for the Spring term is confirmed. Schedule attached.",
      time: "9:00 AM", day: "Dec 8", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m20", accountId: "acc-free", folder: "snoozed", category: "work",
      fromName: "Lena Ortiz", fromEmail: "lena@kettleandco.com", subject: "Following up: Q1 retainer",
      preview: "Snoozed until Monday. About the Q1 retainer…",
      body: "Hi Alex,\n\nAbout the Q1 retainer. Are you free to talk this week?\n\nLena",
      time: "9:00 AM", day: "Dec 9", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m22", accountId: "acc-personal", folder: "drafts", category: "personal",
      fromName: "Dev", fromEmail: "dev@gmail.com", subject: "Re: Saturday badminton?",
      preview: "Auto-draft prepared by Melo. Review before sending…",
      body: "In! Court at 8 works. See you Saturday.\n\n(This draft was prepared automatically and never sent.)",
      time: "11:02 PM", day: "Today", unread: false, starred: false, flagged: false, attachments: [] },
    { id: "m21", accountId: "acc-free", folder: "scheduled", category: "work",
      fromName: "You", fromEmail: "hello@alexmakes.co", subject: "Monday follow-up to Kettle & Co",
      preview: "Scheduled to send Monday, 9:00 AM…",
      body: "Hi Lena,\n\nFollowing up on the Q1 retainer. Happy to talk this week.\n\nBest,\nAlex",
      time: "9:00 AM", day: "Mon", unread: false, starred: false, flagged: false, attachments: [] }
  ],

  /* ---- weekly activity chart: SAMPLE WEEK (demo shape, labeled in UI) ---- */
  weekStats: [
    { d: "Mon", v: 55 }, { d: "Tue", v: 40 }, { d: "Wed", v: 55 },
    { d: "Thu", v: 100 }, { d: "Fri", v: 70 }, { d: "Sat", v: 45 }, { d: "Sun", v: 65 }
  ],

  /* ---- items at risk of slipping (drives Radar + dashboard stat) ---- */
  watchlist: ["m15", "m12", "m10"],
  watchNotes: {
    m15: "Waiting since Dec 10. A quick reply keeps it alive.",
    m12: "Scholarship closes Jan 5. Needs the portfolio PDF.",
    m10: "Contract unsigned for 2 days."
  },

  /* ---- composer templates with smart fields ---- */
  templates: [
    { id: "followup", name: "Meeting follow-up",
      text: "Hi {{name}},\n\nThanks for the time today. Quick recap: {{summary}}.\nNext step: {{next}} by {{date}}.\n\nBest,\nAlex" },
    { id: "invoice", name: "Invoice reminder",
      text: "Hi {{name}},\n\nA gentle reminder that invoice {{amount}} is due on {{date}}. Happy to help if anything is unclear.\n\nBest,\nAlex" },
    { id: "decline", name: "Kind decline",
      text: "Hi {{name}},\n\nThank you for thinking of me. I cannot take this on right now, but I hope it goes beautifully.\n\nBest,\nAlex" }
  ],

  /* ---- suggested send slots (calendar free-slot idea) ---- */
  freeSlots: ["Today, 5:00 PM", "Tomorrow, 9:00 AM", "Tomorrow, 2:30 PM", "Friday, 11:30 AM"],

  /* ---- today's calendar strip ---- */
  events: [
    { time: "11:00", title: "Melo design review", kind: "work" },
    { time: "13:30", title: "CS401 project sync", kind: "school" },
    { time: "16:00", title: "Send Propel logo files", kind: "urgent" },
    { time: "19:00", title: "Badminton with Dev", kind: "personal" }
  ],

  /* ---- fake Google Drive index for @googledrive mentions ---- */
  drive: [
    { path: "work/propel/q3-deck.pdf",        size: "2.4 MB" },
    { path: "work/propel/logo-concepts.fig",  size: "8.1 MB" },
    { path: "work/contracts/northwind-msa.pdf", size: "640 KB" },
    { path: "work/kettle/about-copy-v2.docx",  size: "120 KB" },
    { path: "school/cs401/project-proposal.pdf", size: "310 KB" },
    { path: "school/cs401/repo-links.md",       size: "4 KB" },
    { path: "school/library/citations.bib",     size: "22 KB" },
    { path: "personal/pongal-flights.pdf",      size: "180 KB" },
    { path: "personal/rent-agreement.pdf",      size: "1.1 MB" },
    { path: "finance/invoice-22.pdf",           size: "96 KB" },
    { path: "finance/stripe-payout.csv",        size: "18 KB" },
    { path: "portfolio/alex-portfolio-2026.pdf", size: "12 MB" }
  ],

  /* ---- smart composer resources ---- */
  corrections: {
    teh: "the", recieve: "receive", adn: "and", definately: "definitely",
    seperate: "separate", alot: "a lot", thier: "their", wich: "which",
    untill: "until", adress: "address", calender: "calendar", deliever: "deliver",
    tommorow: "tomorrow", documnet: "document", relpy: "reply"
  },
  snippets: {
    ";;sig": "Best,\nAlex\nalexmakes.co",
    ";;cal": "Here is my calendar link: cal.com/alex-makes",
    ";;addr": "12 Cubbon Lane, Bengaluru 560001",
    ";;thanks": "Thanks for the note. I will review and get back to you by tomorrow."
  },
  dictionary: [
    "Propel Studio", "Kettle & Co", "Northwind", "Maya Chen", "Lena Ortiz",
    "Priya", "Pongal", "CS401", "Rao", "Bengaluru", "alexmakes", "Kubernetes"
  ]
};
