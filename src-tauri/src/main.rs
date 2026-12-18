//! Melo desktop shell: thin glue over melo-core (mail, OAuth, cache, AI).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use melo_core::{ai, config, db, mail, oauth, Core, CoreResult};
use std::sync::Mutex;
use tauri::State;
use tauri_plugin_updater::UpdaterExt;

type CmdResult<T> = Result<T, String>;

fn map<T>(r: CoreResult<T>) -> CmdResult<T> {
    r.map_err(|e| e.to_string())
}

struct Pending {
    provider: String,
    port: u16,
    pkce: oauth::Pkce,
    listener: std::net::TcpListener,
    client_id: String,
    client_secret: String,
}

struct AppCore {
    inner: Mutex<Core>,
    pending: Mutex<Option<Pending>>,
}

fn now_secs() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

#[tauri::command]
fn core_status(state: State<'_, AppCore>) -> CmdResult<serde_json::Value> {
    let core = state.inner.lock().unwrap();
    map(core.status())
}

#[tauri::command]
fn save_signin_config(
    state: State<'_, AppCore>,
    google_client_id: String,
    google_client_secret: String,
    microsoft_client_id: String,
) -> CmdResult<serde_json::Value> {
    let mut core = state.inner.lock().unwrap();
    core.config.google_client_id = google_client_id.trim().to_string();
    core.config.google_client_secret = google_client_secret.trim().to_string();
    core.config.microsoft_client_id = microsoft_client_id.trim().to_string();
    map(core.save_config())?;
    map(core.status())
}

#[tauri::command]
fn oauth_begin(state: State<'_, AppCore>, provider: String) -> CmdResult<serde_json::Value> {
    let core = state.inner.lock().unwrap();
    let (client_id, client_secret) = match provider.as_str() {
        "google" => (core.config.google_client_id.clone(), core.config.google_client_secret.clone()),
        "microsoft" => (core.config.microsoft_client_id.clone(), String::new()),
        other => return Err(format!("unknown provider {other}")),
    };
    if client_id.is_empty() {
        return Err(format!(
            "paste your {} Client ID in Settings → Sign-in first",
            provider
        ));
    }
    drop(core);
    let pkce = oauth::new_pkce();
    let listener = std::net::TcpListener::bind(("127.0.0.1", 0)).map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let url = map(oauth::authorize_url(&provider, &client_id, &pkce, port))?;
    let mut pending = state.pending.lock().unwrap();
    *pending = Some(Pending { provider, port, pkce, listener, client_id, client_secret });
    Ok(serde_json::json!({ "url": url, "port": port }))
}

#[tauri::command]
fn oauth_wait(state: State<'_, AppCore>, provider: String) -> CmdResult<serde_json::Value> {
    let pending = {
        let mut p = state.pending.lock().unwrap();
        p.take()
    };
    let Some(pending) = pending else {
        return Err("no sign-in in progress".into());
    };
    if pending.provider != provider {
        return Err("sign-in provider mismatch".into());
    }
    let (code, _state) = map(oauth::wait_for_code(pending.listener, &pending.pkce.state))?;
    let ts = map(oauth::exchange_code(
        &pending.provider,
        &pending.client_id,
        &pending.client_secret,
        &code,
        &pending.pkce.verifier,
        pending.port,
    ))?;
    if ts.email.is_empty() {
        return Err("could not read the account email from the sign-in".into());
    }
    let mut core = state.inner.lock().unwrap();
    let account_id = {
        let conn = core.db.lock().unwrap();
        map(db::upsert_account(&conn, &pending.provider, &ts.email, ""))?
    };
    let entry = core.creds.tokens.entry(ts.email.clone()).or_default();
    entry.provider = pending.provider.clone();
    entry.access_token = ts.access_token;
    if !ts.refresh_token.is_empty() {
        entry.refresh_token = ts.refresh_token;
    }
    entry.expires_at = now_secs() + ts.expires_in;
    entry.password.clear();
    map(core.save_creds())?;
    map(core.status()).map(|mut v| {
        v["account_id"] = serde_json::json!(account_id);
        v
    })
}

#[tauri::command]
fn add_password_account(
    state: State<'_, AppCore>,
    email: String,
    password: String,
    imap_host: String,
    imap_port: u16,
    smtp_host: String,
    smtp_port: u16,
) -> CmdResult<serde_json::Value> {
    let mut core = state.inner.lock().unwrap();
    let account_id = {
        let conn = core.db.lock().unwrap();
        map(db::upsert_account(&conn, "imap", &email, ""))?
    };
    let entry = core.creds.tokens.entry(email.clone()).or_default();
    entry.provider = "imap".into();
    entry.password = password;
    entry.imap_host = imap_host;
    entry.imap_port = imap_port;
    entry.smtp_host = smtp_host;
    entry.smtp_port = smtp_port;
    map(core.save_creds())?;
    map(core.status()).map(|mut v| {
        v["account_id"] = serde_json::json!(account_id);
        v
    })
}

#[tauri::command]
fn remove_account(state: State<'_, AppCore>, id: i64) -> CmdResult<serde_json::Value> {
    let mut core = state.inner.lock().unwrap();
    let email = {
        let conn = core.db.lock().unwrap();
        let accounts = map(db::list_accounts(&conn))?;
        accounts
            .iter()
            .find(|a| a["id"].as_i64() == Some(id))
            .and_then(|a| a["email"].as_str().map(String::from))
            .unwrap_or_default()
    };
    {
        let conn = core.db.lock().unwrap();
        map(db::remove_account(&conn, id))?;
    }
    core.creds.tokens.remove(&email);
    map(core.save_creds())?;
    map(core.status())
}

/// Sync one account's folders (INBOX + standard names that exist). Cap 200/run.
#[tauri::command]
fn sync_account(state: State<'_, AppCore>, account_id: i64) -> CmdResult<serde_json::Value> {
    let mut core = state.inner.lock().unwrap();
    let (email, provider) = {
        let conn = core.db.lock().unwrap();
        let accounts = map(db::list_accounts(&conn))?;
        let a = accounts
            .iter()
            .find(|a| a["id"].as_i64() == Some(account_id))
            .ok_or("account not found")?;
        (
            a["email"].as_str().unwrap_or("").to_string(),
            a["provider"].as_str().unwrap_or("").to_string(),
        )
    };
    let (client_id, client_secret) = match provider.as_str() {
        "google" => (core.config.google_client_id.clone(), core.config.google_client_secret.clone()),
        _ => (core.config.microsoft_client_id.clone(), String::new()),
    };
    let creds = core
        .creds
        .tokens
        .get(&email)
        .cloned()
        .ok_or("no stored credentials for this account")?;
    let mut creds = creds;
    let token = if creds.password.is_empty() {
        let t = map(mail::ensure_fresh_token(&mut creds, &provider, &client_id, &client_secret))?;
        if creds.access_token.is_empty() == false {
            let entry = core.creds.tokens.entry(email.clone()).or_default();
            entry.access_token = creds.access_token.clone();
            entry.expires_at = creds.expires_at;
            map(core.save_creds())?;
        }
        t
    } else {
        String::new()
    };
    let mut session = map(mail::imap_connect(&email, &creds, &token))?;
    let available = map(mail::list_folders(&mut session)).unwrap_or_default();
    let wanted = ["INBOX", "Sent", "Drafts", "Archive", "Junk", "Trash"];
    let mut synced = Vec::new();
    for folder in wanted {
        let exists = available.iter().any(|f| f.eq_ignore_ascii_case(folder));
        if !exists && folder != "INBOX" {
            continue;
        }
        let uid_next = {
            let conn = core.db.lock().unwrap();
            map(db::folder_uid_next(&conn, account_id, folder))?
        };
        let fetched = map(mail::sync_folder(&mut session, folder, uid_next, 200))?;
        let mut max_uid = uid_next;
        {
            let conn = core.db.lock().unwrap();
            for m in &fetched {
                max_uid = max_uid.max(m.uid + 1);
                map(db::upsert_message(
                    &conn,
                    account_id,
                    folder,
                    m.uid,
                    &m.message_id,
                    &m.in_reply_to,
                    &m.refs,
                    &m.from_addr,
                    &m.from_name,
                    &m.to_addrs,
                    &m.cc_addrs,
                    &m.subject,
                    &m.date,
                    &m.flags,
                    m.has_attachments,
                    &m.preview,
                    &m.body_text,
                    &m.body_html,
                    m.size,
                ))?;
            }
            map(db::upsert_folder(&conn, account_id, folder, max_uid))?;
        }
        synced.push(serde_json::json!({ "folder": folder, "new": fetched.len() }));
    }
    map(core.status()).map(|mut v| {
        v["synced"] = serde_json::json!(synced);
        v
    })
}

#[tauri::command]
fn list_messages(
    state: State<'_, AppCore>,
    account_id: i64,
    folder: String,
    limit: i64,
    offset: i64,
    q: String,
) -> CmdResult<Vec<serde_json::Value>> {
    let core = state.inner.lock().unwrap();
    let conn = core.db.lock().unwrap();
    map(db::list_messages(&conn, account_id, &folder, limit, offset, &q))
}

#[tauri::command]
fn get_message(state: State<'_, AppCore>, id: i64) -> CmdResult<Option<serde_json::Value>> {
    let core = state.inner.lock().unwrap();
    let conn = core.db.lock().unwrap();
    map(db::get_message(&conn, id))
}

#[tauri::command]
fn mark_seen(
    state: State<'_, AppCore>,
    account_id: i64,
    folder: String,
    uid: i64,
    seen: bool,
) -> CmdResult<()> {
    let mut core = state.inner.lock().unwrap();
    let (email, provider) = {
        let conn = core.db.lock().unwrap();
        let accounts = map(db::list_accounts(&conn))?;
        let a = accounts
            .iter()
            .find(|a| a["id"].as_i64() == Some(account_id))
            .ok_or("account not found")?;
        (
            a["email"].as_str().unwrap_or("").to_string(),
            a["provider"].as_str().unwrap_or("").to_string(),
        )
    };
    let mut creds = core
        .creds
        .tokens
        .get(&email)
        .cloned()
        .ok_or("no stored credentials")?;
    let token = if creds.password.is_empty() {
        let (cid, csec) = match provider.as_str() {
            "google" => (core.config.google_client_id.clone(), core.config.google_client_secret.clone()),
            _ => (core.config.microsoft_client_id.clone(), String::new()),
        };
        map(mail::ensure_fresh_token(&mut creds, &provider, &cid, &csec))?
    } else {
        String::new()
    };
    let mut session = map(mail::imap_connect(&email, &creds, &token))?;
    map(mail::mark_seen(&mut session, &folder, uid, seen))?;
    let flags = if seen { "seen" } else { "unseen" };
    let conn = core.db.lock().unwrap();
    map(db::set_flags(&conn, account_id, &folder, uid, flags))?;
    Ok(())
}

/// Explicit send only. "Nothing sent automatically, ever."
#[tauri::command]
fn send_email(
    state: State<'_, AppCore>,
    account_id: i64,
    to: String,
    cc: String,
    subject: String,
    body_text: String,
    body_html: String,
) -> CmdResult<()> {
    let core = state.inner.lock().unwrap();
    let (email, provider) = {
        let conn = core.db.lock().unwrap();
        let accounts = map(db::list_accounts(&conn))?;
        let a = accounts
            .iter()
            .find(|a| a["id"].as_i64() == Some(account_id))
            .ok_or("account not found")?;
        (
            a["email"].as_str().unwrap_or("").to_string(),
            a["provider"].as_str().unwrap_or("").to_string(),
        )
    };
    let mut creds = core
        .creds
        .tokens
        .get(&email)
        .cloned()
        .ok_or("no stored credentials")?;
    let token = if creds.password.is_empty() {
        let (cid, csec) = match provider.as_str() {
            "google" => (core.config.google_client_id.clone(), core.config.google_client_secret.clone()),
            _ => (core.config.microsoft_client_id.clone(), String::new()),
        };
        map(mail::ensure_fresh_token(&mut creds, &provider, &cid, &csec))?
    } else {
        String::new()
    };
    map(mail::send_email(&email, &creds, &token, &to, &cc, &subject, &body_text, &body_html))
}

#[tauri::command]
fn save_ai_config(
    state: State<'_, AppCore>,
    ai_provider: String,
    ollama_url: String,
    ollama_model: String,
    cloud_base_url: String,
    cloud_model: String,
    cloud_api_key: String,
) -> CmdResult<serde_json::Value> {
    let mut core = state.inner.lock().unwrap();
    core.config.ai_provider = ai_provider.trim().to_string();
    core.config.ollama_url = ollama_url.trim().to_string();
    core.config.ollama_model = ollama_model.trim().to_string();
    core.config.cloud_base_url = cloud_base_url.trim().to_string();
    core.config.cloud_model = cloud_model.trim().to_string();
    if !cloud_api_key.trim().is_empty() {
        core.creds.cloud_api_key = cloud_api_key.trim().to_string();
    }
    map(core.save_config())?;
    map(core.save_creds())?;
    map(core.status())
}

#[tauri::command]
fn ai_status(state: State<'_, AppCore>) -> CmdResult<serde_json::Value> {
    let core = state.inner.lock().unwrap();
    Ok(serde_json::json!({
        "provider": core.config.ai_provider,
        "ollama_alive": ai::ollama_alive(&core.config.ollama_url),
        "ollama_model": core.config.ollama_model,
        "cloud_model": core.config.cloud_model,
        "has_cloud_key": !core.creds.cloud_api_key.is_empty(),
    }))
}

#[tauri::command]
fn ai_complete(state: State<'_, AppCore>, system: String, prompt: String) -> CmdResult<String> {
    let core = state.inner.lock().unwrap();
    let mut messages = Vec::new();
    if !system.is_empty() {
        messages.push(ai::AiMessage { role: "system".into(), content: system });
    }
    messages.push(ai::AiMessage { role: "user".into(), content: prompt });
    map(ai::complete(
        &core.config.ai_provider,
        &core.config.ollama_url,
        &core.config.ollama_model,
        &core.config.cloud_base_url,
        &core.config.cloud_model,
        &core.creds.cloud_api_key,
        messages,
    ))
}

#[tauri::command]
async fn update_check(app: tauri::AppHandle) -> CmdResult<Option<serde_json::Value>> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    match updater.check().await {
        Ok(Some(u)) => Ok(Some(serde_json::json!({
            "version": u.version,
            "current": u.current_version,
            "body": u.body,
            "date": u.date.map(|d| d.to_string()),
        }))),
        Ok(None) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Download, verify signature, install, relaunch. User-button only.
#[tauri::command]
async fn update_install(app: tauri::AppHandle) -> CmdResult<()> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    match updater.check().await {
        Ok(Some(update)) => {
            update
                .download_and_install(|_chunk, _total| {}, || {})
                .await
                .map_err(|e| e.to_string())?;
            update.restart_after_install().map_err(|e| e.to_string())?;
            Ok(())
        }
        Ok(None) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

fn main() {
    let core = Core::open().expect("melo-core failed to open");
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(AppCore { inner: Mutex::new(core), pending: Mutex::new(None) })
        .invoke_handler(tauri::generate_handler![
            core_status,
            save_signin_config,
            oauth_begin,
            oauth_wait,
            add_password_account,
            remove_account,
            sync_account,
            list_messages,
            get_message,
            mark_seen,
            send_email,
            save_ai_config,
            ai_status,
            ai_complete,
            update_check,
            update_install,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Melo");
}
