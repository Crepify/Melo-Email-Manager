//! SQLite cache: accounts, folders, messages, flags, and search.

use crate::CoreResult;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::json;

fn ensure_column(conn: &Connection, table: &str, column: &str, alter_sql: &str) -> CoreResult<()> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})"))?;
    let cols: Vec<String> = stmt
        .query_map([], |r| r.get::<_, String>(1))?
        .collect::<Result<Vec<_>, _>>()?;
    if !cols.iter().any(|c| c == column) {
        conn.execute(alter_sql, [])?;
    }
    Ok(())
}

pub fn open(path: &std::path::Path) -> CoreResult<Connection> {
    let conn = Connection::open(path)?;
    conn.execute_batch(
        "PRAGMA journal_mode=WAL;
         PRAGMA foreign_keys=ON;
         CREATE TABLE IF NOT EXISTS accounts (
           id INTEGER PRIMARY KEY,
           provider TEXT NOT NULL,
           email TEXT NOT NULL UNIQUE,
           display_name TEXT DEFAULT '',
           auth_type TEXT DEFAULT 'oauth'
         );
         CREATE TABLE IF NOT EXISTS folders (
           id INTEGER PRIMARY KEY,
           account_id INTEGER NOT NULL REFERENCES accounts(id),
           name TEXT NOT NULL,
           remote_name TEXT DEFAULT '',
           uid_validity TEXT DEFAULT '',
           uid_next INTEGER DEFAULT 1,
           UNIQUE(account_id, name)
         );
         CREATE TABLE IF NOT EXISTS messages (
           id INTEGER PRIMARY KEY,
           account_id INTEGER NOT NULL REFERENCES accounts(id),
           folder TEXT NOT NULL,
           remote_folder TEXT DEFAULT '',
           uid INTEGER NOT NULL,
           message_id TEXT DEFAULT '',
           in_reply_to TEXT DEFAULT '',
           refs TEXT DEFAULT '',
           from_addr TEXT DEFAULT '',
           from_name TEXT DEFAULT '',
           to_addrs TEXT DEFAULT '',
           cc_addrs TEXT DEFAULT '',
           subject TEXT DEFAULT '',
           date TEXT DEFAULT '',
           date_ts INTEGER DEFAULT 0,
           flags TEXT DEFAULT '',
           has_attachments INTEGER DEFAULT 0,
           attachments_json TEXT DEFAULT '[]',
           preview TEXT DEFAULT '',
           body_text TEXT DEFAULT '',
           body_html TEXT DEFAULT '',
           size INTEGER DEFAULT 0,
           UNIQUE(account_id, folder, uid)
         );
         CREATE INDEX IF NOT EXISTS idx_msg_folder ON messages(account_id, folder, uid);
         CREATE INDEX IF NOT EXISTS idx_msg_date ON messages(account_id, date);",
    )?;
    // Migrate pre-v0.2.3 databases safely in-place.
    ensure_column(
        &conn,
        "folders",
        "remote_name",
        "ALTER TABLE folders ADD COLUMN remote_name TEXT DEFAULT ''",
    )?;
    ensure_column(
        &conn,
        "messages",
        "remote_folder",
        "ALTER TABLE messages ADD COLUMN remote_folder TEXT DEFAULT ''",
    )?;
    ensure_column(
        &conn,
        "messages",
        "date_ts",
        "ALTER TABLE messages ADD COLUMN date_ts INTEGER DEFAULT 0",
    )?;
    ensure_column(
        &conn,
        "messages",
        "attachments_json",
        "ALTER TABLE messages ADD COLUMN attachments_json TEXT DEFAULT '[]'",
    )?;
    ensure_column(
        &conn,
        "messages",
        "list_unsub",
        "ALTER TABLE messages ADD COLUMN list_unsub TEXT DEFAULT ''",
    )?;
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_msg_date_ts ON messages(account_id, folder, date_ts DESC, uid DESC)",
        [],
    )?;
    Ok(conn)
}

pub fn upsert_account(conn: &Connection, provider: &str, email: &str, display_name: &str) -> CoreResult<i64> {
    conn.execute(
        "INSERT INTO accounts (provider, email, display_name) VALUES (?1, ?2, ?3)
         ON CONFLICT(email) DO UPDATE SET provider=excluded.provider, display_name=excluded.display_name",
        params![provider, email, display_name],
    )?;
    let id: i64 = conn.query_row("SELECT id FROM accounts WHERE email=?1", params![email], |r| r.get(0))?;
    Ok(id)
}

pub fn list_accounts(conn: &Connection) -> CoreResult<Vec<serde_json::Value>> {
    let mut stmt = conn.prepare("SELECT id, provider, email, display_name FROM accounts ORDER BY id")?;
    let rows = stmt.query_map([], |r| {
        Ok(json!({
            "id": r.get::<_, i64>(0)?,
            "provider": r.get::<_, String>(1)?,
            "email": r.get::<_, String>(2)?,
            "display_name": r.get::<_, String>(3)?
        }))
    })?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

pub fn remove_account(conn: &Connection, id: i64) -> CoreResult<()> {
    conn.execute("DELETE FROM messages WHERE account_id=?1", params![id])?;
    conn.execute("DELETE FROM folders WHERE account_id=?1", params![id])?;
    conn.execute("DELETE FROM accounts WHERE id=?1", params![id])?;
    Ok(())
}

pub struct NewMessage<'a> {
    pub account_id: i64,
    pub folder: &'a str,
    pub remote_folder: &'a str,
    pub uid: i64,
    pub message_id: &'a str,
    pub in_reply_to: &'a str,
    pub refs: &'a str,
    pub from_addr: &'a str,
    pub from_name: &'a str,
    pub to_addrs: &'a str,
    pub cc_addrs: &'a str,
    pub subject: &'a str,
    pub date: &'a str,
    pub date_ts: i64,
    pub flags: &'a str,
    pub has_attachments: bool,
    pub attachments_json: &'a str,
    pub preview: &'a str,
    pub body_text: &'a str,
    pub body_html: &'a str,
    pub list_unsub: &'a str,
    pub size: i64,
}

pub fn upsert_message(conn: &Connection, m: &NewMessage<'_>) -> CoreResult<()> {
    conn.execute(
        "INSERT INTO messages (account_id, folder, remote_folder, uid, message_id, in_reply_to, refs,
           from_addr, from_name, to_addrs, cc_addrs, subject, date, date_ts, flags,
           has_attachments, attachments_json, preview, body_text, body_html, list_unsub, size)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22)
         ON CONFLICT(account_id, folder, uid) DO UPDATE SET
           remote_folder=excluded.remote_folder,
           date_ts=CASE WHEN excluded.date_ts > 0 THEN excluded.date_ts ELSE messages.date_ts END,
           flags=excluded.flags,
           preview=excluded.preview,
           body_text=excluded.body_text,
           body_html=excluded.body_html,
           list_unsub=excluded.list_unsub,
           has_attachments=excluded.has_attachments,
           attachments_json=excluded.attachments_json",
        params![
            m.account_id,
            m.folder,
            m.remote_folder,
            m.uid,
            m.message_id,
            m.in_reply_to,
            m.refs,
            m.from_addr,
            m.from_name,
            m.to_addrs,
            m.cc_addrs,
            m.subject,
            m.date,
            m.date_ts,
            m.flags,
            m.has_attachments as i64,
            m.attachments_json,
            m.preview,
            m.body_text,
            m.body_html,
            m.list_unsub,
            m.size,
        ],
    )?;
    Ok(())
}

fn parse_attachments(raw: &str) -> serde_json::Value {
    serde_json::from_str(raw).unwrap_or_else(|_| json!([]))
}

fn has_flag(flags: &str, token: &str) -> bool {
    flags.split(',').any(|t| t.trim().eq_ignore_ascii_case(token))
}

pub fn list_messages(
    conn: &Connection,
    account_id: i64,
    folder: &str,
    limit: i64,
    offset: i64,
    q: &str,
) -> CoreResult<Vec<serde_json::Value>> {
    let like = format!("%{}%", q.trim());
    let mut stmt = conn.prepare(
        "SELECT id, account_id, folder, remote_folder, uid, message_id, in_reply_to, refs,
                from_addr, from_name, to_addrs, cc_addrs, subject, date, date_ts, flags,
                has_attachments, attachments_json, preview, body_text, body_html, size, list_unsub
         FROM messages
         WHERE (?1 = 0 OR account_id = ?1)
           AND (?2 = '' OR folder = ?2)
           AND (?3 = '' OR subject LIKE ?4 OR from_name LIKE ?4 OR from_addr LIKE ?4 OR preview LIKE ?4 OR body_text LIKE ?4)
         ORDER BY date_ts DESC, uid DESC
         LIMIT ?5 OFFSET ?6",
    )?;
    let rows = stmt.query_map(params![account_id, folder, q.trim(), like, limit, offset], |r| {
        let flags: String = r.get(15)?;
        let att_raw: String = r.get(17)?;
        Ok(json!({
            "id": r.get::<_, i64>(0)?,
            "accountId": r.get::<_, i64>(1)?,
            "folder": r.get::<_, String>(2)?,
            "remoteFolder": r.get::<_, String>(3)?,
            "uid": r.get::<_, i64>(4)?,
            "messageId": r.get::<_, String>(5)?,
            "inReplyTo": r.get::<_, String>(6)?,
            "refs": r.get::<_, String>(7)?,
            "fromAddr": r.get::<_, String>(8)?,
            "fromName": r.get::<_, String>(9)?,
            "to": r.get::<_, String>(10)?,
            "cc": r.get::<_, String>(11)?,
            "subject": r.get::<_, String>(12)?,
            "date": r.get::<_, String>(13)?,
            "dateTs": r.get::<_, i64>(14)?,
            "flags": flags,
            "seen": has_flag(&flags, "seen"),
            "starred": has_flag(&flags, "flagged"),
            "hasAttachments": r.get::<_, i64>(16)? != 0,
            "attachments": parse_attachments(&att_raw),
            "preview": r.get::<_, String>(18)?,
            "bodyText": r.get::<_, String>(19)?,
            "bodyHtml": r.get::<_, String>(20)?,
            "size": r.get::<_, i64>(21)?,
            "listUnsub": r.get::<_, String>(22).unwrap_or_default()
        }))
    })?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

pub fn get_message(conn: &Connection, id: i64) -> CoreResult<Option<serde_json::Value>> {
    let row = conn
        .query_row(
            "SELECT id, account_id, folder, remote_folder, uid, message_id, in_reply_to, refs,
                    from_addr, from_name, to_addrs, cc_addrs, subject, date, date_ts, flags,
                    has_attachments, attachments_json, preview, body_text, body_html, size
             FROM messages WHERE id=?1",
            params![id],
            |r| {
                let flags: String = r.get(15)?;
                let att_raw: String = r.get(17)?;
                Ok(json!({
                    "id": r.get::<_, i64>(0)?,
                    "accountId": r.get::<_, i64>(1)?,
                    "folder": r.get::<_, String>(2)?,
                    "remoteFolder": r.get::<_, String>(3)?,
                    "uid": r.get::<_, i64>(4)?,
                    "messageId": r.get::<_, String>(5)?,
                    "inReplyTo": r.get::<_, String>(6)?,
                    "refs": r.get::<_, String>(7)?,
                    "fromAddr": r.get::<_, String>(8)?,
                    "fromName": r.get::<_, String>(9)?,
                    "to": r.get::<_, String>(10)?,
                    "cc": r.get::<_, String>(11)?,
                    "subject": r.get::<_, String>(12)?,
                    "date": r.get::<_, String>(13)?,
                    "dateTs": r.get::<_, i64>(14)?,
                    "flags": flags,
                    "seen": has_flag(&flags, "seen"),
                    "starred": has_flag(&flags, "flagged"),
                    "hasAttachments": r.get::<_, i64>(16)? != 0,
                    "attachments": parse_attachments(&att_raw),
                    "preview": r.get::<_, String>(18)?,
                    "bodyText": r.get::<_, String>(19)?,
                    "bodyHtml": r.get::<_, String>(20)?,
                    "size": r.get::<_, i64>(21)?
                }))
            },
        )
        .optional()?;
    Ok(row)
}

/// Toggle a single token (e.g. "seen" or "flagged") inside comma-separated flags without clobbering others.
pub fn set_flag_token(
    conn: &Connection,
    account_id: i64,
    folder: &str,
    uid: i64,
    token: &str,
    enabled: bool,
) -> CoreResult<String> {
    let cur: Option<String> = conn
        .query_row(
            "SELECT flags FROM messages WHERE account_id=?1 AND folder=?2 AND uid=?3",
            params![account_id, folder, uid],
            |r| r.get(0),
        )
        .optional()?;
    let mut parts: Vec<String> = cur
        .unwrap_or_default()
        .split(',')
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty() && s != "unseen" && !s.eq_ignore_ascii_case(token))
        .collect();
    if enabled {
        parts.push(token.to_lowercase());
    }
    parts.sort();
    parts.dedup();
    let updated = parts.join(",");
    conn.execute(
        "UPDATE messages SET flags=?1 WHERE account_id=?2 AND folder=?3 AND uid=?4",
        params![updated, account_id, folder, uid],
    )?;
    Ok(updated)
}

pub fn set_flags(conn: &Connection, account_id: i64, folder: &str, uid: i64, flags: &str) -> CoreResult<()> {
    conn.execute(
        "UPDATE messages SET flags=?1 WHERE account_id=?2 AND folder=?3 AND uid=?4",
        params![flags, account_id, folder, uid],
    )?;
    Ok(())
}

pub fn move_message(
    conn: &Connection,
    account_id: i64,
    from_folder: &str,
    uid: i64,
    to_folder: &str,
    to_remote_folder: &str,
) -> CoreResult<()> {
    // Use a negative synthetic uid if destination already has a colliding uid.
    let conflict: i64 = conn.query_row(
        "SELECT COUNT(*) FROM messages WHERE account_id=?1 AND folder=?2 AND uid=?3",
        params![account_id, to_folder, uid],
        |r| r.get(0),
    )?;
    let target_uid = if conflict > 0 {
        let min_uid: i64 = conn.query_row(
            "SELECT COALESCE(MIN(uid), 0) FROM messages WHERE account_id=?1 AND folder=?2",
            params![account_id, to_folder],
            |r| r.get(0),
        )?;
        (min_uid.min(0)) - 1
    } else {
        uid
    };
    conn.execute(
        "UPDATE messages SET folder=?1, remote_folder=?2, uid=?3 WHERE account_id=?4 AND folder=?5 AND uid=?6",
        params![to_folder, to_remote_folder, target_uid, account_id, from_folder, uid],
    )?;
    Ok(())
}

/// Insert a locally-created message (Drafts / Scheduled / local Sent fallback) with negative uid.
pub fn insert_local_message(
    conn: &Connection,
    account_id: i64,
    folder: &str,
    from_addr: &str,
    from_name: &str,
    to_addrs: &str,
    cc_addrs: &str,
    subject: &str,
    date: &str,
    date_ts: i64,
    body_text: &str,
) -> CoreResult<i64> {
    let min_uid: i64 = conn.query_row(
        "SELECT COALESCE(MIN(uid), 0) FROM messages WHERE account_id=?1 AND folder=?2",
        params![account_id, folder],
        |r| r.get(0),
    )?;
    let uid = min_uid.min(0) - 1;
    let preview: String = body_text.chars().take(400).collect::<String>().replace('\n', " ");
    conn.execute(
        "INSERT INTO messages (account_id, folder, remote_folder, uid, from_addr, from_name, to_addrs, cc_addrs,
           subject, date, date_ts, flags, has_attachments, attachments_json, preview, body_text, body_html, size)
         VALUES (?1,?2,'',?3,?4,?5,?6,?7,?8,?9,?10,'seen',0,'[]',?11,?12,'',?13)",
        params![
            account_id,
            folder,
            uid,
            from_addr,
            from_name,
            to_addrs,
            cc_addrs,
            subject,
            date,
            date_ts,
            preview,
            body_text,
            body_text.len() as i64,
        ],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn upsert_folder(
    conn: &Connection,
    account_id: i64,
    name: &str,
    remote_name: &str,
    uid_next: i64,
) -> CoreResult<()> {
    conn.execute(
        "INSERT INTO folders (account_id, name, remote_name, uid_next) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(account_id, name) DO UPDATE SET
           remote_name=CASE WHEN excluded.remote_name != '' THEN excluded.remote_name ELSE folders.remote_name END,
           uid_next=MAX(uid_next, excluded.uid_next)",
        params![account_id, name, remote_name, uid_next],
    )?;
    Ok(())
}

pub fn folder_uid_next(conn: &Connection, account_id: i64, name: &str) -> CoreResult<i64> {
    let v: Option<i64> = conn
        .query_row(
            "SELECT uid_next FROM folders WHERE account_id=?1 AND name=?2",
            params![account_id, name],
            |r| r.get(0),
        )
        .optional()?;
    Ok(v.unwrap_or(1))
}

pub fn folder_remote_name(conn: &Connection, account_id: i64, name: &str) -> CoreResult<String> {
    let v: Option<String> = conn
        .query_row(
            "SELECT remote_name FROM folders WHERE account_id=?1 AND name=?2",
            params![account_id, name],
            |r| r.get(0),
        )
        .optional()?;
    Ok(v.unwrap_or_default().trim().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_conn() -> Connection {
        open(std::path::Path::new(":memory:")).unwrap()
    }

    #[test]
    fn chronological_sorting_uses_date_ts() {
        let conn = test_conn();
        let aid = upsert_account(&conn, "google", "a@gmail.com", "A").unwrap();
        upsert_message(
            &conn,
            &NewMessage {
                account_id: aid,
                folder: "INBOX",
                remote_folder: "INBOX",
                uid: 1,
                message_id: "<1@x>",
                in_reply_to: "",
                refs: "",
                from_addr: "x@y.com",
                from_name: "X",
                to_addrs: "a@gmail.com",
                cc_addrs: "",
                subject: "Older Wednesday",
                date: "Wed, 16 Dec 2026 10:00:00 +0000",
                date_ts: 1797415200,
                flags: "",
                has_attachments: false,
                attachments_json: "[]",
                preview: "old",
                body_text: "old",
                body_html: "",
                size: 10,
            },
        )
        .unwrap();
        upsert_message(
            &conn,
            &NewMessage {
                account_id: aid,
                folder: "INBOX",
                remote_folder: "INBOX",
                uid: 2,
                message_id: "<2@x>",
                in_reply_to: "",
                refs: "",
                from_addr: "y@y.com",
                from_name: "Y",
                to_addrs: "a@gmail.com",
                cc_addrs: "",
                subject: "Newer Friday",
                date: "Fri, 18 Dec 2026 10:00:00 +0000",
                date_ts: 1797588000,
                flags: "seen",
                has_attachments: true,
                attachments_json: r#"[{"filename":"a.pdf","mime":"application/pdf","size":42}]"#,
                preview: "new",
                body_text: "full body needle",
                body_html: "",
                size: 20,
            },
        )
        .unwrap();

        let rows = list_messages(&conn, aid, "INBOX", 50, 0, "").unwrap();
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0]["subject"], "Newer Friday");
        assert_eq!(rows[1]["subject"], "Older Wednesday");
        assert_eq!(rows[0]["attachments"][0]["filename"], "a.pdf");

        let found = list_messages(&conn, aid, "INBOX", 50, 0, "needle").unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0]["uid"], 2);
    }

    #[test]
    fn flag_tokens_preserve_other_flags_and_move_works() {
        let conn = test_conn();
        let aid = upsert_account(&conn, "imap", "u@ex.com", "").unwrap();
        upsert_message(
            &conn,
            &NewMessage {
                account_id: aid,
                folder: "INBOX",
                remote_folder: "INBOX",
                uid: 42,
                message_id: "",
                in_reply_to: "",
                refs: "",
                from_addr: "f@ex.com",
                from_name: "F",
                to_addrs: "",
                cc_addrs: "",
                subject: "S",
                date: "",
                date_ts: 100,
                flags: "seen",
                has_attachments: false,
                attachments_json: "[]",
                preview: "",
                body_text: "",
                body_html: "",
                size: 1,
            },
        )
        .unwrap();

        let f1 = set_flag_token(&conn, aid, "INBOX", 42, "flagged", true).unwrap();
        assert_eq!(f1, "flagged,seen");
        let f2 = set_flag_token(&conn, aid, "INBOX", 42, "seen", false).unwrap();
        assert_eq!(f2, "flagged");

        move_message(&conn, aid, "INBOX", 42, "Archive", "Archive").unwrap();
        assert!(list_messages(&conn, aid, "INBOX", 10, 0, "").unwrap().is_empty());
        assert_eq!(list_messages(&conn, aid, "Archive", 10, 0, "").unwrap().len(), 1);
    }
}
