//! SQLite cache: accounts, folders, messages. Search v1 = LIKE (FTS5 in M3).

use crate::CoreResult;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::json;

pub fn open(path: &std::path::Path) -> CoreResult<Connection> {
    let conn = Connection::open(path)?;
    conn.execute_batch(
        "PRAGMA journal_mode=WAL;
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
           uid_validity TEXT DEFAULT '',
           uid_next INTEGER DEFAULT 1,
           UNIQUE(account_id, name)
         );
         CREATE TABLE IF NOT EXISTS messages (
           id INTEGER PRIMARY KEY,
           account_id INTEGER NOT NULL REFERENCES accounts(id),
           folder TEXT NOT NULL,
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
           flags TEXT DEFAULT '',
           has_attachments INTEGER DEFAULT 0,
           preview TEXT DEFAULT '',
           body_text TEXT DEFAULT '',
           body_html TEXT DEFAULT '',
           size INTEGER DEFAULT 0,
           UNIQUE(account_id, folder, uid)
         );
         CREATE INDEX IF NOT EXISTS idx_msg_folder ON messages(account_id, folder, uid);
         CREATE INDEX IF NOT EXISTS idx_msg_date ON messages(account_id, date);",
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
        Ok(json!({ "id": r.get::<_, i64>(0)?, "provider": r.get::<_, String>(1)?,
                   "email": r.get::<_, String>(2)?, "display_name": r.get::<_, String>(3)? }))
    })?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

pub fn remove_account(conn: &Connection, id: i64) -> CoreResult<()> {
    conn.execute("DELETE FROM messages WHERE account_id=?1", params![id])?;
    conn.execute("DELETE FROM folders WHERE account_id=?1", params![id])?;
    conn.execute("DELETE FROM accounts WHERE id=?1", params![id])?;
    Ok(())
}

pub fn upsert_message(
    conn: &Connection,
    account_id: i64,
    folder: &str,
    uid: i64,
    message_id: &str,
    in_reply_to: &str,
    refs: &str,
    from_addr: &str,
    from_name: &str,
    to_addrs: &str,
    cc_addrs: &str,
    subject: &str,
    date: &str,
    flags: &str,
    has_attachments: bool,
    preview: &str,
    body_text: &str,
    body_html: &str,
    size: i64,
) -> CoreResult<()> {
    conn.execute(
        "INSERT INTO messages (account_id, folder, uid, message_id, in_reply_to, refs,
           from_addr, from_name, to_addrs, cc_addrs, subject, date, flags,
           has_attachments, preview, body_text, body_html, size)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18)
         ON CONFLICT(account_id, folder, uid) DO UPDATE SET
           flags=excluded.flags, preview=excluded.preview, body_text=excluded.body_text,
           body_html=excluded.body_html, has_attachments=excluded.has_attachments",
        params![account_id, folder, uid, message_id, in_reply_to, refs, from_addr, from_name,
                to_addrs, cc_addrs, subject, date, flags, has_attachments as i64, preview,
                body_text, body_html, size],
    )?;
    Ok(())
}

pub fn list_messages(conn: &Connection, account_id: i64, folder: &str, limit: i64, offset: i64, q: &str) -> CoreResult<Vec<serde_json::Value>> {
    let like = format!("%{}%", q);
    let mut stmt = conn.prepare(
        "SELECT id, uid, message_id, in_reply_to, refs, from_addr, from_name, to_addrs,
                subject, date, flags, has_attachments, preview, size
         FROM messages
         WHERE account_id=?1 AND folder=?2
           AND (?3='' OR subject LIKE ?4 OR from_name LIKE ?4 OR from_addr LIKE ?4 OR preview LIKE ?4)
         ORDER BY date DESC, uid DESC LIMIT ?5 OFFSET ?6",
    )?;
    let rows = stmt.query_map(params![account_id, folder, q, like, limit, offset], |r| {
        Ok(json!({
            "id": r.get::<_, i64>(0)?, "uid": r.get::<_, i64>(1)?,
            "messageId": r.get::<_, String>(2)?, "inReplyTo": r.get::<_, String>(3)?,
            "refs": r.get::<_, String>(4)?, "fromAddr": r.get::<_, String>(5)?,
            "fromName": r.get::<_, String>(6)?, "to": r.get::<_, String>(7)?,
            "subject": r.get::<_, String>(8)?, "date": r.get::<_, String>(9)?,
            "flags": r.get::<_, String>(10)?,
            "hasAttachments": r.get::<_, i64>(11)? != 0,
            "preview": r.get::<_, String>(12)?, "size": r.get::<_, i64>(13)?
        }))
    })?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

pub fn get_message(conn: &Connection, id: i64) -> CoreResult<Option<serde_json::Value>> {
    let row = conn
        .query_row(
            "SELECT id, account_id, folder, uid, message_id, in_reply_to, refs, from_addr,
                    from_name, to_addrs, cc_addrs, subject, date, flags, has_attachments,
                    preview, body_text, body_html, size
             FROM messages WHERE id=?1",
            params![id],
            |r| {
                Ok(json!({
                    "id": r.get::<_, i64>(0)?, "accountId": r.get::<_, i64>(1)?,
                    "folder": r.get::<_, String>(2)?, "uid": r.get::<_, i64>(3)?,
                    "messageId": r.get::<_, String>(4)?, "inReplyTo": r.get::<_, String>(5)?,
                    "refs": r.get::<_, String>(6)?, "fromAddr": r.get::<_, String>(7)?,
                    "fromName": r.get::<_, String>(8)?, "to": r.get::<_, String>(9)?,
                    "cc": r.get::<_, String>(10)?, "subject": r.get::<_, String>(11)?,
                    "date": r.get::<_, String>(12)?, "flags": r.get::<_, String>(13)?,
                    "hasAttachments": r.get::<_, i64>(14)? != 0,
                    "preview": r.get::<_, String>(15)?, "bodyText": r.get::<_, String>(16)?,
                    "bodyHtml": r.get::<_, String>(17)?, "size": r.get::<_, i64>(18)?
                }))
            },
        )
        .optional()?;
    Ok(row)
}

pub fn set_flags(conn: &Connection, account_id: i64, folder: &str, uid: i64, flags: &str) -> CoreResult<()> {
    conn.execute(
        "UPDATE messages SET flags=?1 WHERE account_id=?2 AND folder=?3 AND uid=?4",
        params![flags, account_id, folder, uid],
    )?;
    Ok(())
}

pub fn upsert_folder(conn: &Connection, account_id: i64, name: &str, uid_next: i64) -> CoreResult<()> {
    conn.execute(
        "INSERT INTO folders (account_id, name, uid_next) VALUES (?1, ?2, ?3)
         ON CONFLICT(account_id, name) DO UPDATE SET uid_next=MAX(uid_next, excluded.uid_next)",
        params![account_id, name, uid_next],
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
