//! IMAP sync + SMTP send. XOAUTH2 or app password (Advanced). Blocking, no tokio.

use crate::config::AccountCreds;
use crate::{CoreError, CoreResult};
use base64::Engine;
use serde::Serialize;
use std::collections::HashMap;

/// RAW XOAUTH2 blob (user=…␁auth=Bearer …␁␁). The imap crate's Authenticator
/// contract base64-encodes process() output itself — pre-encoding here sent
/// base64(base64(token)) to the server, which Gmail rejects with
/// "Invalid SASL argument" (reads failed while SMTP send worked).
pub fn xoauth2_raw(email: &str, access_token: &str) -> String {
    format!("user={email}\x01auth=Bearer {access_token}\x01\x01")
}

pub fn xoauth2_string(email: &str, access_token: &str) -> String {
    base64::engine::general_purpose::STANDARD.encode(xoauth2_raw(email, access_token).as_bytes())
}

fn imap_host_for(provider: &str) -> (&'static str, u16) {
    match provider {
        "google" => ("imap.gmail.com", 993),
        "microsoft" => ("outlook.office365.com", 993),
        _ => ("", 993),
    }
}

fn smtp_host_for(provider: &str) -> (&'static str, u16) {
    match provider {
        "google" => ("smtp.gmail.com", 587),
        "microsoft" => ("smtp.office365.com", 587),
        _ => ("", 587),
    }
}

#[derive(Debug, Default, Clone, Serialize)]
pub struct AttachmentMeta {
    pub filename: String,
    pub mime: String,
    pub size: usize,
}

/// Parsed message shape handed to the cache layer.
#[derive(Debug, Default, Clone)]
pub struct FetchedMessage {
    pub uid: i64,
    pub message_id: String,
    pub in_reply_to: String,
    pub refs: String,
    pub from_addr: String,
    pub from_name: String,
    pub to_addrs: String,
    pub cc_addrs: String,
    pub subject: String,
    pub date: String,
    pub date_ts: i64,
    pub flags: String,
    pub has_attachments: bool,
    pub attachments_json: String,
    pub preview: String,
    pub body_text: String,
    pub body_html: String,
    pub list_unsub: String,
    pub size: i64,
}

fn strip_html_for_preview(html: &str) -> String {
    let mut out = String::with_capacity(html.len().min(2048));
    let lower = html.to_lowercase();
    let bytes = html.as_bytes();
    let lbytes = lower.as_bytes();
    let mut i = 0;
    let mut in_tag = false;
    while i < bytes.len() {
        if !in_tag && (lbytes[i..].starts_with(b"<style") || lbytes[i..].starts_with(b"<script")) {
            let end_tag = if lbytes[i..].starts_with(b"<style") { b"</style>".as_slice() } else { b"</script>".as_slice() };
            if let Some(pos) = lower[i..].find(std::str::from_utf8(end_tag).unwrap()) {
                i += pos + end_tag.len();
                out.push(' ');
                continue;
            }
        }
        let ch = html[i..].chars().next().unwrap();
        i += ch.len_utf8();
        if ch == '<' {
            in_tag = true;
            out.push(' ');
        } else if ch == '>' {
            in_tag = false;
        } else if !in_tag {
            out.push(ch);
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn extract_cd_filename(cd_raw: &str) -> Option<String> {
    for part in cd_raw.split(';') {
        let trimmed = part.trim();
        let lower = trimmed.to_lowercase();
        if let Some(rest) = lower.strip_prefix("filename=").or_else(|| lower.strip_prefix("filename*=")) {
            let idx = trimmed.len() - rest.len();
            let val = trimmed[idx..].trim().trim_matches('"').trim_matches('\'');
            let clean = val.split("''").last().unwrap_or(val).trim();
            if !clean.is_empty() {
                return Some(clean.to_string());
            }
        }
    }
    None
}

pub fn parse_rfc822(uid: i64, raw: &[u8], flags: &str) -> FetchedMessage {
    let mut m = FetchedMessage {
        uid,
        flags: flags.to_string(),
        attachments_json: "[]".into(),
        size: raw.len() as i64,
        ..Default::default()
    };
    let parsed = match mailparse::parse_mail(raw) {
        Ok(p) => p,
        Err(_) => return m,
    };
    for h in &parsed.headers {
        let key = h.get_key().to_lowercase();
        let val = h.get_value().trim().to_string();
        match key.as_str() {
            "message-id" => m.message_id = val,
            "in-reply-to" => m.in_reply_to = val,
            "references" => m.refs = val,
            "list-unsubscribe" => m.list_unsub = val,
            "from" => {
                if let Some(mailparse::MailAddr::Single(mb)) =
                    mailparse::addrparse(&val).ok().and_then(|a| a.first().cloned())
                {
                    m.from_addr = mb.addr;
                    m.from_name = mb.display_name.unwrap_or_default().trim_matches('"').to_string();
                }
                if m.from_addr.is_empty() {
                    m.from_addr = val.clone();
                }
            }
            "to" => m.to_addrs = val,
            "cc" => m.cc_addrs = val,
            "subject" => m.subject = val,
            "date" => {
                m.date_ts = mailparse::dateparse(&val).unwrap_or(0);
                m.date = val;
            }
            _ => {}
        }
    }
    // Walk parts depth-first (preserving natural MIME part order).
    let mut attachments = Vec::new();
    let mut stack = vec![parsed];
    while let Some(part) = stack.pop() {
        let ctype = part.ctype.mimetype.to_lowercase();
        let cd_raw = part
            .headers
            .iter()
            .find(|h| h.get_key().to_lowercase() == "content-disposition")
            .map(|h| h.get_value())
            .unwrap_or_default();
        let cd_lower = cd_raw.to_lowercase();
        let fname = extract_cd_filename(&cd_raw)
            .or_else(|| part.ctype.params.get("name").cloned());

        if cd_lower.contains("attachment") || (fname.is_some() && ctype != "text/plain" && ctype != "text/html") {
            m.has_attachments = true;
            let body_len = part.get_body_raw().map(|b| b.len()).unwrap_or(0);
            attachments.push(AttachmentMeta {
                filename: fname.unwrap_or_else(|| "attachment".into()),
                mime: ctype.clone(),
                size: body_len,
            });
        }
        if ctype == "text/plain" && m.body_text.is_empty() && !cd_lower.contains("attachment") {
            m.body_text = part.get_body().unwrap_or_default();
        } else if ctype == "text/html" && m.body_html.is_empty() && !cd_lower.contains("attachment") {
            m.body_html = part.get_body().unwrap_or_default();
        } else if ctype.starts_with("multipart/") {
            for sub in part.subparts.into_iter().rev() {
                stack.push(sub);
            }
        }
    }
    if !attachments.is_empty() {
        m.attachments_json = serde_json::to_string(&attachments).unwrap_or_else(|_| "[]".into());
    }
    let clean_text = m.body_text.split_whitespace().collect::<Vec<_>>().join(" ");
    m.preview = if !clean_text.is_empty() {
        clean_text.chars().take(400).collect()
    } else {
        strip_html_for_preview(&m.body_html).chars().take(400).collect()
    };
    m
}

/// Fresh access token if the stored one is within 60 s of expiry (needs refresh).
pub fn ensure_fresh_token(
    creds: &mut AccountCreds,
    provider: &str,
    client_id: &str,
    client_secret: &str,
) -> CoreResult<String> {
    if creds.access_token.is_empty() {
        return Err(CoreError::Auth("no access token — connect the account again".into()));
    }
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    if creds.expires_at - now > 60 || creds.refresh_token.is_empty() {
        return Ok(creds.access_token.clone());
    }
    let ts = crate::oauth::refresh(provider, client_id, client_secret, &creds.refresh_token)?;
    creds.access_token = ts.access_token.clone();
    creds.expires_at = now + ts.expires_in;
    Ok(ts.access_token)
}

/// IMAP session type alias (TLS stream).
pub type ImapSession = imap::Session<native_tls::TlsStream<std::net::TcpStream>>;

pub fn imap_connect(email: &str, creds: &AccountCreds, access_token: &str) -> CoreResult<ImapSession> {
    let (host, port) = if !creds.imap_host.is_empty() {
        (creds.imap_host.as_str(), creds.imap_port)
    } else {
        imap_host_for(&creds.provider)
    };
    if host.is_empty() {
        return Err(CoreError::Mail("no IMAP host configured".into()));
    }
    let tls = native_tls::TlsConnector::builder()
        .build()
        .map_err(|e| CoreError::Mail(format!("tls: {e}")))?;
    let client = imap::connect((host, port), host, &tls)
        .map_err(|e| CoreError::Mail(format!("IMAP connect: {e}")))?;
    let mut session = if creds.password.is_empty() {
        let x = xoauth2_raw(email, access_token); // imap crate base64-encodes process() output itself
        client
            .authenticate("XOAUTH2", &XoAuth2Auth { initial: x.into_bytes() })
            .map_err(|e| CoreError::Auth(format!("IMAP XOAUTH2: {}", e.0)))?
    } else {
        client
            .login(email, &creds.password)
            .map_err(|e| CoreError::Auth(format!("IMAP login: {}", e.0)))?
    };
    session
        .select("INBOX")
        .map_err(|e| CoreError::Mail(format!("select: {e}")))?;
    Ok(session)
}

struct XoAuth2Auth {
    initial: Vec<u8>,
}

impl imap::Authenticator for XoAuth2Auth {
    type Response = Vec<u8>;
    fn process(&self, _challenge: &[u8]) -> Self::Response {
        self.initial.clone()
    }
}

#[derive(Debug, Clone)]
pub struct FolderInfo {
    pub name: String,
    pub attrs: Vec<String>,
    pub selectable: bool,
}

pub fn list_folder_infos(session: &mut ImapSession) -> CoreResult<Vec<FolderInfo>> {
    let list = session.list(Some(""), Some("*")).map_err(|e| CoreError::Mail(e.to_string()))?;
    let mut out = Vec::new();
    for n in list.iter() {
        let mut selectable = true;
        let mut attrs = Vec::new();
        for a in n.attributes() {
            match a {
                imap::types::NameAttribute::NoSelect => selectable = false,
                imap::types::NameAttribute::Custom(c) => {
                    attrs.push(c.trim_start_matches('\\').to_lowercase());
                }
                _ => {}
            }
        }
        out.push(FolderInfo {
            name: n.name().to_string(),
            attrs,
            selectable,
        });
    }
    Ok(out)
}

pub fn list_folders(session: &mut ImapSession) -> CoreResult<Vec<String>> {
    Ok(list_folder_infos(session)?.into_iter().map(|f| f.name).collect())
}

/// Map canonical Melo folder names ("INBOX", "Sent", "Drafts", "Archive", "Junk", "Trash")
/// to actual server mailbox names using RFC 6154 SPECIAL-USE attributes and common provider aliases.
pub fn resolve_folders(infos: &[FolderInfo]) -> HashMap<&'static str, String> {
    let mut map = HashMap::new();
    let selectable: Vec<&FolderInfo> = infos.iter().filter(|f| f.selectable).collect();

    if let Some(inbox) = selectable.iter().find(|f| f.name.eq_ignore_ascii_case("INBOX")) {
        map.insert("INBOX", inbox.name.clone());
    } else {
        map.insert("INBOX", "INBOX".to_string());
    }

    let rules: &[(&str, &[&str], &[&str])] = &[
        ("Sent", &["sent"], &["sent", "sent mail", "sent items", "[gmail]/sent mail", "sent messages"]),
        ("Drafts", &["drafts"], &["drafts", "draft", "[gmail]/drafts"]),
        ("Archive", &["archive", "all"], &["archive", "archives", "[gmail]/all mail"]),
        ("Junk", &["junk"], &["junk", "spam", "junk email", "[gmail]/spam"]),
        ("Trash", &["trash"], &["trash", "deleted", "deleted items", "deleted messages", "[gmail]/trash", "[gmail]/bin"]),
    ];

    for (canonical, attr_names, aliases) in rules {
        let by_attr = selectable.iter().find(|f| {
            f.attrs.iter().any(|a| attr_names.iter().any(|want| a == want))
        });
        let found = by_attr.or_else(|| {
            selectable.iter().find(|f| {
                let lower = f.name.to_lowercase();
                let leaf = lower.rsplit('/').next().unwrap_or(&lower);
                aliases.iter().any(|al| lower == *al || leaf == *al)
            })
        });
        if let Some(f) = found {
            map.insert(*canonical, f.name.clone());
        }
    }
    map
}

fn format_imap_flags(flags: &[imap::types::Flag<'_>]) -> String {
    let mut out = Vec::new();
    if flags.iter().any(|fl| matches!(fl, imap::types::Flag::Seen)) {
        out.push("seen");
    }
    if flags.iter().any(|fl| matches!(fl, imap::types::Flag::Flagged)) {
        out.push("flagged");
    }
    out.join(",")
}

/// Fetch new UIDs in `remote_folder` (uid_next..*), newest-first capped at `cap`.
pub fn sync_folder(
    session: &mut ImapSession,
    remote_folder: &str,
    uid_next: i64,
    cap: usize,
) -> CoreResult<Vec<FetchedMessage>> {
    session
        .select(remote_folder)
        .map_err(|e| CoreError::Mail(format!("select {remote_folder}: {e}")))?;
    let uids = session
        .uid_search(&(if uid_next > 1 { format!("{uid_next}:*") } else { "1:*".to_string() }))
        .map_err(|e| CoreError::Mail(format!("search: {e}")))?;
    let mut uid_list: Vec<u32> = uids
        .into_iter()
        .filter(|&u| (u as i64) >= uid_next)
        .collect();
    uid_list.sort_unstable();
    if uid_list.len() > cap {
        uid_list = uid_list[uid_list.len() - cap..].to_vec();
    }
    if uid_list.is_empty() {
        return Ok(vec![]);
    }
    let set = uid_list.iter().map(|u| u.to_string()).collect::<Vec<_>>().join(",");
    let fetches = session
        .uid_fetch(&set, "(FLAGS RFC822)")
        .map_err(|e| CoreError::Mail(format!("fetch: {e}")))?;
    let mut out = Vec::new();
    for f in fetches.iter() {
        let uid = f.uid.map(|u| u as i64).unwrap_or(0);
        if let Some(body) = f.body() {
            let flags = format_imap_flags(f.flags());
            out.push(parse_rfc822(uid, body, &flags));
        }
    }
    Ok(out)
}

pub fn mark_seen(session: &mut ImapSession, folder: &str, uid: i64, seen: bool) -> CoreResult<()> {
    session
        .select(folder)
        .map_err(|e| CoreError::Mail(format!("select {folder}: {e}")))?;
    let uid_s = uid.to_string();
    if seen {
        session.uid_store(&uid_s, "+FLAGS (\\Seen)").map_err(|e| CoreError::Mail(e.to_string()))?;
    } else {
        session.uid_store(&uid_s, "-FLAGS (\\Seen)").map_err(|e| CoreError::Mail(e.to_string()))?;
    }
    Ok(())
}

pub fn mark_starred(session: &mut ImapSession, folder: &str, uid: i64, starred: bool) -> CoreResult<()> {
    session
        .select(folder)
        .map_err(|e| CoreError::Mail(format!("select {folder}: {e}")))?;
    let uid_s = uid.to_string();
    if starred {
        session.uid_store(&uid_s, "+FLAGS (\\Flagged)").map_err(|e| CoreError::Mail(e.to_string()))?;
    } else {
        session.uid_store(&uid_s, "-FLAGS (\\Flagged)").map_err(|e| CoreError::Mail(e.to_string()))?;
    }
    Ok(())
}

pub fn move_message(session: &mut ImapSession, from_folder: &str, uid: i64, to_folder: &str) -> CoreResult<()> {
    session
        .select(from_folder)
        .map_err(|e| CoreError::Mail(format!("select {from_folder}: {e}")))?;
    let uid_s = uid.to_string();
    if session.uid_mv(&uid_s, to_folder).is_err() {
        session
            .uid_copy(&uid_s, to_folder)
            .map_err(|e| CoreError::Mail(format!("copy to {to_folder}: {e}")))?;
        session
            .uid_store(&uid_s, "+FLAGS (\\Deleted)")
            .map_err(|e| CoreError::Mail(format!("mark deleted: {e}")))?;
        let _ = session.expunge();
    }
    Ok(())
}

pub fn append_sent(session: &mut ImapSession, sent_folder: &str, raw_rfc822: &[u8]) -> CoreResult<()> {
    session
        .append_with_flags(sent_folder, raw_rfc822, &[imap::types::Flag::Seen])
        .map_err(|e| CoreError::Mail(format!("append {sent_folder}: {e}")))?;
    Ok(())
}

/// Send a plain/HTML mail via SMTP (STARTTLS). Returns formatted RFC822 bytes for optional Sent append.
pub fn send_email(
    email: &str,
    creds: &AccountCreds,
    access_token: &str,
    to: &str,
    cc: &str,
    subject: &str,
    body_text: &str,
    body_html: &str,
) -> CoreResult<Vec<u8>> {
    use lettre::message::{header::ContentType, MultiPart, SinglePart};
    use lettre::transport::smtp::authentication::{Credentials as SmtpCreds, Mechanism};
    use lettre::{Message, SmtpTransport, Transport};

    let (host, port) = if !creds.smtp_host.is_empty() {
        (creds.smtp_host.as_str(), creds.smtp_port)
    } else {
        smtp_host_for(&creds.provider)
    };
    if host.is_empty() {
        return Err(CoreError::Mail("no SMTP host configured".into()));
    }

    let mut builder = Message::builder()
        .from(email.parse().map_err(|e| CoreError::Mail(format!("from: {e}")))?)
        .subject(subject);
    let mut recipient_count = 0;
    for a in to.split(',').filter(|s| !s.trim().is_empty()) {
        builder = builder.to(a.trim().parse().map_err(|e| CoreError::Mail(format!("to: {e}")))?);
        recipient_count += 1;
    }
    if recipient_count == 0 {
        return Err(CoreError::Mail("recipient address is required".into()));
    }
    for a in cc.split(',').filter(|s| !s.trim().is_empty()) {
        builder = builder.cc(a.trim().parse().map_err(|e| CoreError::Mail(format!("cc: {e}")))?);
    }

    let body = if body_html.is_empty() {
        MultiPart::mixed().singlepart(
            SinglePart::builder()
                .header(ContentType::TEXT_PLAIN)
                .body(body_text.to_string()),
        )
    } else {
        MultiPart::alternative()
            .singlepart(SinglePart::builder().header(ContentType::TEXT_PLAIN).body(body_text.to_string()))
            .singlepart(SinglePart::builder().header(ContentType::TEXT_HTML).body(body_html.to_string()))
    };
    let email_msg = builder.multipart(body).map_err(|e| CoreError::Mail(format!("build: {e}")))?;
    let raw = email_msg.formatted();

    let creds_for_auth = if creds.password.is_empty() {
        SmtpCreds::new(email.to_string(), access_token.to_string())
    } else {
        SmtpCreds::new(email.to_string(), creds.password.clone())
    };
    let mechanisms = if creds.password.is_empty() {
        vec![Mechanism::Xoauth2]
    } else {
        vec![Mechanism::Plain]
    };

    let transport = SmtpTransport::starttls_relay(host)
        .map_err(|e| CoreError::Mail(format!("smtp relay: {e}")))?
        .port(port)
        .credentials(creds_for_auth)
        .authentication(mechanisms)
        .build();
    transport
        .send(&email_msg)
        .map_err(|e| CoreError::Mail(format!("send: {e}")))?;
    Ok(raw)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_multipart_attachments_and_date_ts() {
        let raw = concat!(
            "From: \"Maya Chen\" <maya@northwind.co>\r\n",
            "To: alex@gmail.com\r\n",
            "Subject: Invoice #22\r\n",
            "Date: Fri, 18 Dec 2026 10:30:00 +0000\r\n",
            "Message-ID: <inv22@northwind.co>\r\n",
            "MIME-Version: 1.0\r\n",
            "Content-Type: multipart/mixed; boundary=\"B1\"\r\n\r\n",
            "--B1\r\n",
            "Content-Type: text/plain; charset=utf-8\r\n\r\n",
            "Hi Alex,\r\nPlease see attached invoice.\r\n",
            "--B1\r\n",
            "Content-Type: application/pdf; name=\"invoice-22.pdf\"\r\n",
            "Content-Disposition: attachment; filename=\"invoice-22.pdf\"\r\n\r\n",
            "PDFDATA\r\n",
            "--B1--\r\n"
        );
        let m = parse_rfc822(7, raw.as_bytes(), "seen,flagged");
        assert_eq!(m.from_name, "Maya Chen");
        assert_eq!(m.from_addr, "maya@northwind.co");
        assert_eq!(m.subject, "Invoice #22");
        assert!(m.date_ts > 1_700_000_000);
        assert!(m.has_attachments);
        assert!(m.attachments_json.contains("invoice-22.pdf"));
        assert!(m.preview.contains("Please see attached invoice."));
    }

    #[test]
    fn strips_style_blocks_from_html_only_preview() {
        let raw = concat!(
            "From: news@example.com\r\n",
            "Subject: Digest\r\n",
            "Content-Type: text/html; charset=utf-8\r\n\r\n",
            "<style>body { color: red; }</style><div>Hello <b>world</b>!</div>"
        );
        let m = parse_rfc822(1, raw.as_bytes(), "");
        assert!(!m.preview.contains("color: red"));
        assert!(m.preview.contains("Hello world !"));
    }

    #[test]
    fn resolves_gmail_and_outlook_folders() {
        let gmail = vec![
            FolderInfo { name: "INBOX".into(), attrs: vec![], selectable: true },
            FolderInfo { name: "[Gmail]".into(), attrs: vec![], selectable: false },
            FolderInfo { name: "[Gmail]/Sent Mail".into(), attrs: vec!["sent".into()], selectable: true },
            FolderInfo { name: "[Gmail]/Spam".into(), attrs: vec!["junk".into()], selectable: true },
            FolderInfo { name: "[Gmail]/Trash".into(), attrs: vec!["trash".into()], selectable: true },
            FolderInfo { name: "[Gmail]/All Mail".into(), attrs: vec!["all".into()], selectable: true },
            FolderInfo { name: "[Gmail]/Drafts".into(), attrs: vec!["drafts".into()], selectable: true },
        ];
        let map = resolve_folders(&gmail);
        assert_eq!(map["INBOX"], "INBOX");
        assert_eq!(map["Sent"], "[Gmail]/Sent Mail");
        assert_eq!(map["Junk"], "[Gmail]/Spam");
        assert_eq!(map["Trash"], "[Gmail]/Trash");
        assert_eq!(map["Archive"], "[Gmail]/All Mail");
        assert_eq!(map["Drafts"], "[Gmail]/Drafts");
    }

    #[test]
    fn xoauth2_raw_is_unencoded() {
        // imap's Authenticator::process must return the RAW string — the crate
        // base64-encodes it before sending (double-encoding broke Gmail XOAUTH2).
        let r = xoauth2_raw("a@b.com", "tok");
        assert!(r.starts_with("user=a@b.com\x01auth=Bearer tok"));
        assert!(!r.starts_with("dXNlcg")); // base64("user=") would mean pre-encoding crept back
    }

    #[test]
    fn xoauth2_encodes_properly() {
        let s = xoauth2_string("a@b.com", "tok");
        let decoded = base64::engine::general_purpose::STANDARD.decode(s).unwrap();
        assert_eq!(decoded, b"user=a@b.com\x01auth=Bearer tok\x01\x01");
    }
}
