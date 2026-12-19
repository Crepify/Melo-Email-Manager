//! Melo desktop shell: thin glue over melo-core (mail, OAuth, cache, AI).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use melo_core::{ai, config, db, mail, oauth, Core, CoreResult};
use std::sync::{Arc, Mutex};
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

#[derive(Clone)]
struct AppCore {
    inner: Arc<Mutex<Core>>,
    pending: Arc<Mutex<Option<Pending>>>,
}

struct ResolvedAuth {
    email: String,
    provider: String,
    creds: config::AccountCreds,
    token: String,
}

fn now_secs() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

/// Resolve account credentials + fresh OAuth token WITHOUT holding `state.inner` across network I/O.
// Built-in OAuth client: sign-in works out of the box with zero setup (the same
// model Thunderbird, Spark and other desktop mail clients use). The values are
// injected at build time from CI secrets — a desktop client ID/secret is public
// by design (PKCE + loopback redirect), but kept out of the source tree. A
// client ID saved in Settings overrides this (advanced / recovery path). The
// same effective client must be used at authorization AND at token refresh.
const BUILTIN_GOOGLE_CLIENT_ID: &str = match option_env!("MELO_GOOGLE_CLIENT_ID") {
    Some(s) => s,
    None => "",
};
const BUILTIN_GOOGLE_CLIENT_SECRET: &str = match option_env!("MELO_GOOGLE_CLIENT_SECRET") {
    Some(s) => s,
    None => "",
};

fn effective_client(google_id: &str, google_secret: &str, ms_id: &str, provider: &str) -> (String, String) {
    match provider {
        "google" => (
            if google_id.trim().is_empty() { BUILTIN_GOOGLE_CLIENT_ID.to_string() } else { google_id.to_string() },
            if google_secret.trim().is_empty() { BUILTIN_GOOGLE_CLIENT_SECRET.to_string() } else { google_secret.to_string() },
        ),
        _ => (ms_id.to_string(), String::new()),
    }
}

fn resolve_account_auth(state: &AppCore, account_id: i64) -> CmdResult<ResolvedAuth> {
    let (email, provider, mut creds, client_id, client_secret) = {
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
        let (cid, csec) = effective_client(
            &core.config.google_client_id,
            &core.config.google_client_secret,
            &core.config.microsoft_client_id,
            &provider,
        );
        let creds = core
            .creds
            .tokens
            .get(&email)
            .cloned()
            .ok_or("no stored credentials for this account")?;
        (email, provider, creds, cid, csec)
    };

    let prev_access = creds.access_token.clone();
    let token = if creds.password.is_empty() {
        let t = map(mail::ensure_fresh_token(&mut creds, &provider, &client_id, &client_secret))?;
        if creds.access_token != prev_access && !creds.access_token.is_empty() {
            let mut core = state.inner.lock().unwrap();
            let entry = core.creds.tokens.entry(email.clone()).or_default();
            entry.access_token = creds.access_token.clone();
            entry.expires_at = creds.expires_at;
            map(core.save_creds())?;
        }
        t
    } else {
        String::new()
    };

    Ok(ResolvedAuth { email, provider, creds, token })
}

fn resolve_remote_folder(state: &AppCore, account_id: i64, canonical: &str) -> CmdResult<String> {
    let core = state.inner.lock().unwrap();
    let conn = core.db.lock().unwrap();
    let remote = map(db::folder_remote_name(&conn, account_id, canonical))?;
    Ok(if remote.is_empty() { canonical.to_string() } else { remote })
}

/// App version as shipped — read from tauri.conf.json (the field the release
/// pipeline bumps), falling back to the crate version.
fn app_version() -> &'static str {
    static V: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    V.get_or_init(|| {
        serde_json::from_str::<serde_json::Value>(include_str!("../tauri.conf.json"))
            .ok()
            .and_then(|c| c.get("version").and_then(|v| v.as_str()).map(str::to_string))
            .unwrap_or_else(|| "0.0.0".to_string())
    })
    .as_str()
}

#[tauri::command(rename_all = "snake_case")]
fn core_status(state: State<'_, AppCore>) -> CmdResult<serde_json::Value> {
    let core = state.inner.lock().unwrap();
    let mut v = map(core.status())?;
    if let Some(obj) = v.as_object_mut() {
        obj.insert(
            "version".to_string(),
            serde_json::Value::String(app_version().to_string()),
        );
    }
    Ok(v)
}

#[tauri::command(rename_all = "snake_case")]
fn save_signin_config(
    state: State<'_, AppCore>,
    google_client_id: String,
    google_client_secret: String,
    microsoft_client_id: String,
) -> CmdResult<serde_json::Value> {
    let mut core = state.inner.lock().unwrap();
    if google_client_id.trim() != "__KEEP__" {
        core.config.google_client_id = google_client_id.trim().to_string();
    }
    if google_client_secret.trim() != "__KEEP__" {
        core.config.google_client_secret = google_client_secret.trim().to_string();
    }
    if microsoft_client_id.trim() != "__KEEP__" {
        core.config.microsoft_client_id = microsoft_client_id.trim().to_string();
    }
    map(core.save_config())?;
    map(core.status())
}

#[tauri::command(rename_all = "snake_case")]
fn oauth_begin(state: State<'_, AppCore>, provider: String, login_hint: String) -> CmdResult<serde_json::Value> {
    let (client_id, client_secret) = {
        let core = state.inner.lock().unwrap();
        match provider.as_str() {
            "google" | "microsoft" => effective_client(
                &core.config.google_client_id,
                &core.config.google_client_secret,
                &core.config.microsoft_client_id,
                provider.as_str(),
            ),
            other => return Err(format!("unknown provider {other}")),
        }
    };
    if client_id.is_empty() {
        return Err(
            "Microsoft needs a one-time free app registration. Open Settings -> Accounts and follow the steps under 'Advanced: use your own OAuth client'.".to_string(),
        );
    }
    let pkce = oauth::new_pkce();
    let listener = std::net::TcpListener::bind(("127.0.0.1", 18923))
        .map_err(|e| format!("cannot start sign-in (port 18923 busy — is another sign-in running?): {e}"))?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let url = map(oauth::authorize_url(&provider, &client_id, &pkce, port, &login_hint))?;
    let mut pending = state.pending.lock().unwrap();
    *pending = Some(Pending { provider, port, pkce, listener, client_id, client_secret });
    Ok(serde_json::json!({ "url": url, "port": port }))
}

#[tauri::command(rename_all = "snake_case")]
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

#[tauri::command(rename_all = "snake_case")]
fn add_password_account(
    state: State<'_, AppCore>,
    email: String,
    password: String,
    imap_host: String,
    imap_port: u16,
    smtp_host: String,
    smtp_port: u16,
) -> CmdResult<serde_json::Value> {
    let email = email.trim().to_string();
    if email.is_empty() || password.is_empty() || imap_host.trim().is_empty() || smtp_host.trim().is_empty() {
        return Err("email, app password, IMAP host, and SMTP host are required".into());
    }
    let mut core = state.inner.lock().unwrap();
    let account_id = {
        let conn = core.db.lock().unwrap();
        map(db::upsert_account(&conn, "imap", &email, ""))?
    };
    let entry = core.creds.tokens.entry(email).or_default();
    entry.provider = "imap".into();
    entry.password = password;
    entry.imap_host = imap_host.trim().to_string();
    entry.imap_port = imap_port;
    entry.smtp_host = smtp_host.trim().to_string();
    entry.smtp_port = smtp_port;
    map(core.save_creds())?;
    map(core.status()).map(|mut v| {
        v["account_id"] = serde_json::json!(account_id);
        v
    })
}

#[tauri::command(rename_all = "snake_case")]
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

/// Sync one account's folders (INBOX + mapped standard folders). Cap 200/run.
#[tauri::command(rename_all = "snake_case")]
async fn sync_account<'a>(state: State<'a, AppCore>, account_id: i64) -> CmdResult<serde_json::Value> {
    // IMAP sync is network-bound — run it off the main thread so the window
    // never stalls (the whole-app freeze class of bugs).
    let app = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || sync_account_blocking(&app, account_id))
        .await
        .map_err(|e| e.to_string())?
}

fn sync_account_blocking(state: &AppCore, account_id: i64) -> CmdResult<serde_json::Value> {
    let auth = resolve_account_auth(state, account_id)?;
    let mut session = map(mail::imap_connect(&auth.email, &auth.creds, &auth.token))?;
    let infos = map(mail::list_folder_infos(&mut session)).unwrap_or_default();
    let resolved = mail::resolve_folders(&infos);
    let wanted = ["INBOX", "Sent", "Drafts", "Archive", "Junk", "Trash"];
    let mut synced = Vec::new();

    for folder in wanted {
        let Some(remote_folder) = resolved.get(folder) else {
            continue;
        };
        let uid_next = {
            let core = state.inner.lock().unwrap();
            let conn = core.db.lock().unwrap();
            map(db::folder_uid_next(&conn, account_id, folder))?
        };
        let fetched = match mail::sync_folder(&mut session, remote_folder, uid_next, 200) {
            Ok(list) => list,
            Err(_) if folder != "INBOX" => continue,
            Err(e) => return Err(e.to_string()),
        };
        let mut max_uid = uid_next;
        {
            let core = state.inner.lock().unwrap();
            let conn = core.db.lock().unwrap();
            for m in &fetched {
                max_uid = max_uid.max(m.uid + 1);
                map(db::upsert_message(
                    &conn,
                    &db::NewMessage {
                        account_id,
                        folder,
                        remote_folder,
                        uid: m.uid,
                        message_id: &m.message_id,
                        in_reply_to: &m.in_reply_to,
                        refs: &m.refs,
                        from_addr: &m.from_addr,
                        from_name: &m.from_name,
                        to_addrs: &m.to_addrs,
                        cc_addrs: &m.cc_addrs,
                        subject: &m.subject,
                        date: &m.date,
                        date_ts: m.date_ts,
                        flags: &m.flags,
                        has_attachments: m.has_attachments,
                        attachments_json: &m.attachments_json,
                        preview: &m.preview,
                        body_text: &m.body_text,
                        body_html: &m.body_html,
                        list_unsub: &m.list_unsub,
                        size: m.size,
                    },
                ))?;
            }
            map(db::upsert_folder(&conn, account_id, folder, remote_folder, max_uid))?;
        }
        synced.push(serde_json::json!({ "folder": folder, "remote": remote_folder, "new": fetched.len() }));
    }

    let _ = session.logout();
    let core = state.inner.lock().unwrap();
    map(core.status()).map(|mut v| {
        v["synced"] = serde_json::json!(synced);
        v
    })
}

#[tauri::command(rename_all = "snake_case")]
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

#[tauri::command(rename_all = "snake_case")]
fn get_message(state: State<'_, AppCore>, id: i64) -> CmdResult<Option<serde_json::Value>> {
    let core = state.inner.lock().unwrap();
    let conn = core.db.lock().unwrap();
    map(db::get_message(&conn, id))
}

#[tauri::command(rename_all = "snake_case")]
fn mark_seen(
    state: State<'_, AppCore>,
    account_id: i64,
    folder: String,
    uid: i64,
    seen: bool,
) -> CmdResult<()> {
    {
        let core = state.inner.lock().unwrap();
        let conn = core.db.lock().unwrap();
        map(db::set_flag_token(&conn, account_id, &folder, uid, "seen", seen))?;
    }
    if uid > 0 {
        let remote_folder = resolve_remote_folder(&state, account_id, &folder)?;
        let auth = resolve_account_auth(&state, account_id)?;
        let mut session = map(mail::imap_connect(&auth.email, &auth.creds, &auth.token))?;
        map(mail::mark_seen(&mut session, &remote_folder, uid, seen))?;
        let _ = session.logout();
    }
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
fn mark_starred(
    state: State<'_, AppCore>,
    account_id: i64,
    folder: String,
    uid: i64,
    starred: bool,
) -> CmdResult<()> {
    {
        let core = state.inner.lock().unwrap();
        let conn = core.db.lock().unwrap();
        map(db::set_flag_token(&conn, account_id, &folder, uid, "flagged", starred))?;
    }
    if uid > 0 {
        let remote_folder = resolve_remote_folder(&state, account_id, &folder)?;
        let auth = resolve_account_auth(&state, account_id)?;
        let mut session = map(mail::imap_connect(&auth.email, &auth.creds, &auth.token))?;
        map(mail::mark_starred(&mut session, &remote_folder, uid, starred))?;
        let _ = session.logout();
    }
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
fn move_message(
    state: State<'_, AppCore>,
    account_id: i64,
    from_folder: String,
    uid: i64,
    to_folder: String,
) -> CmdResult<()> {
    let to_remote = resolve_remote_folder(&state, account_id, &to_folder)?;
    if uid > 0 && to_folder != "Snoozed" {
        let from_remote = resolve_remote_folder(&state, account_id, &from_folder)?;
        let auth = resolve_account_auth(&state, account_id)?;
        let mut session = map(mail::imap_connect(&auth.email, &auth.creds, &auth.token))?;
        if let Err(e) = mail::move_message(&mut session, &from_remote, uid, &to_remote) {
            let _ = session.logout();
            return Err(e.to_string());
        }
        let _ = session.logout();
    }
    let core = state.inner.lock().unwrap();
    let conn = core.db.lock().unwrap();
    map(db::move_message(&conn, account_id, &from_folder, uid, &to_folder, &to_remote))
}

#[tauri::command(rename_all = "snake_case")]
fn save_draft(
    state: State<'_, AppCore>,
    account_id: i64,
    to: String,
    cc: String,
    subject: String,
    body_text: String,
) -> CmdResult<i64> {
    let auth = resolve_account_auth(&state, account_id)?;
    let core = state.inner.lock().unwrap();
    let conn = core.db.lock().unwrap();
    map(db::insert_local_message(
        &conn,
        account_id,
        "Drafts",
        &auth.email,
        "You",
        &to,
        &cc,
        &subject,
        "",
        now_secs(),
        &body_text,
    ))
}

/// Explicit send only. "Nothing sent automatically, ever."
#[tauri::command(rename_all = "snake_case")]
async fn send_email<'a>(
    state: State<'a, AppCore>,
    account_id: i64,
    to: String,
    cc: String,
    subject: String,
    body_text: String,
    body_html: String,
) -> CmdResult<()> {
    // SMTP + IMAP append can take seconds — keep it off the main thread
    // (this was the "send freezes the whole app" bug) and let the UI spin.
    let app = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        send_email_blocking(&app, account_id, to, cc, subject, body_text, body_html)
    })
    .await
    .map_err(|e| e.to_string())?
}

fn send_email_blocking(
    state: &AppCore,
    account_id: i64,
    to: String,
    cc: String,
    subject: String,
    body_text: String,
    body_html: String,
) -> CmdResult<()> {
    let auth = resolve_account_auth(state, account_id)?;
    let raw = map(mail::send_email(
        &auth.email,
        &auth.creds,
        &auth.token,
        &to,
        &cc,
        &subject,
        &body_text,
        &body_html,
    ))?;

    // Gmail SMTP saves Sent automatically; for Outlook/custom IMAP, append to Sent if resolved.
    if auth.provider != "google" {
        let sent_remote = resolve_remote_folder(state, account_id, "Sent")?;
        if let Ok(mut session) = mail::imap_connect(&auth.email, &auth.creds, &auth.token) {
            let _ = mail::append_sent(&mut session, &sent_remote, &raw);
            let _ = session.logout();
        }
    }
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
fn save_ai_config(
    state: State<'_, AppCore>,
    ai_provider: String,
    ollama_url: String,
    ollama_model: String,
    cloud_base_url: String,
    cloud_model: String,
    cloud_api_key: String,
    route_draft: Option<String>,
    route_summary: Option<String>,
    route_tone: Option<String>,
) -> CmdResult<serde_json::Value> {
    let mut core = state.inner.lock().unwrap();
    core.config.ai_provider = ai_provider.trim().to_string();
    core.config.ollama_url = ollama_url.trim().to_string();
    core.config.ollama_model = ollama_model.trim().to_string();
    core.config.cloud_base_url = cloud_base_url.trim().to_string();
    core.config.cloud_model = cloud_model.trim().to_string();
    if let Some(v) = route_draft {
        core.config.route_draft = v.trim().to_string();
    }
    if let Some(v) = route_summary {
        core.config.route_summary = v.trim().to_string();
    }
    if let Some(v) = route_tone {
        core.config.route_tone = v.trim().to_string();
    }
    if !cloud_api_key.trim().is_empty() {
        core.creds.cloud_api_key = cloud_api_key.trim().to_string();
    }
    map(core.save_config())?;
    map(core.save_creds())?;
    map(core.status())
}

#[tauri::command(rename_all = "snake_case")]
fn ai_status(state: State<'_, AppCore>) -> CmdResult<serde_json::Value> {
    let (provider, ollama_url, ollama_model, cloud_model, has_cloud_key) = {
        let core = state.inner.lock().unwrap();
        (
            core.config.ai_provider.clone(),
            core.config.ollama_url.clone(),
            core.config.ollama_model.clone(),
            core.config.cloud_model.clone(),
            !core.creds.cloud_api_key.is_empty(),
        )
    };
    let models = ai::ollama_models(&ollama_url);
    let ollama_alive = !models.is_empty() || ai::ollama_alive(&ollama_url);
    Ok(serde_json::json!({
        "provider": provider,
        "ollama_alive": ollama_alive,
        "ollama_model": ollama_model,
        "ollama_models": models,
        "cloud_model": cloud_model,
        "has_cloud_key": has_cloud_key,
    }))
}

// ---------- one-click local AI setup: install / pull / live status ----------
struct PullState {
    running: bool,
    done: bool,
    ok: bool,
    tail: String,
}

static PULL: Mutex<PullState> = Mutex::new(PullState {
    running: false,
    done: false,
    ok: false,
    tail: String::new(),
});

fn ollama_bin_present() -> bool {
    use std::process::{Command, Stdio};
    let mut child = match Command::new("ollama")
        .arg("--version")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
    {
        Ok(c) => c,
        Err(_) => return false,
    };
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(3);
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return status.success(),
            Ok(None) => {
                if std::time::Instant::now() > deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    return false;
                }
                std::thread::sleep(std::time::Duration::from_millis(100));
            }
            Err(_) => return false,
        }
    }
}

#[tauri::command(rename_all = "snake_case")]
fn ai_setup_status(state: State<'_, AppCore>) -> CmdResult<serde_json::Value> {
    let (url, model) = {
        let core = state.inner.lock().unwrap();
        (core.config.ollama_url.clone(), core.config.ollama_model.clone())
    };
    let alive = ai::ollama_alive(&url);
    let models = ai::ollama_models(&url);
    let bin = alive || ollama_bin_present();
    let pull = PULL.lock().unwrap();
    Ok(serde_json::json!({
        "ollama_bin": bin,
        "ollama_alive": alive,
        "ollama_models": models,
        "configured_model": model,
        "pull_running": pull.running,
        "pull_done": pull.done,
        "pull_ok": pull.ok,
        "pull_tail": pull.tail,
        "platform": std::env::consts::OS,
    }))
}

#[tauri::command(rename_all = "snake_case")]
fn ai_setup_install() -> CmdResult<serde_json::Value> {
    use std::process::{Command, Stdio};
    if cfg!(windows) {
        Command::new("winget")
            .args([
                "install",
                "--id",
                "Ollama.Ollama",
                "-e",
                "--accept-package-agreements",
                "--accept-source-agreements",
            ])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| {
                "winget not found — open https://ollama.com/download and install Ollama manually, then click Pull model."
                    .to_string()
            })?;
        return Ok(serde_json::json!({ "started": true, "method": "winget" }));
    }
    // Unix: run the official installer inside a terminal (sudo needs a TTY).
    let script = std::env::temp_dir().join("melo-ollama-install.sh");
    let body = "#!/bin/sh\necho \"Melo: installing Ollama (enter your password if asked)...\"\ncurl -fsSL https://ollama.com/install.sh | sh\necho\necho \"Done — close this window, then click Pull model in Melo.\"\nprintf \"Press Enter to close...\"\nread x\n";
    std::fs::write(&script, body).map_err(|e| format!("could not write installer script: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&script, std::fs::Permissions::from_mode(0o755));
    }
    let script_str = script.to_string_lossy().to_string();
    let candidates: Vec<(&str, Vec<&str>)> = vec![
        ("xdg-terminal-exec", vec![script_str.as_str()]),
        ("konsole", vec!["-e", script_str.as_str()]),
        ("gnome-terminal", vec!["--", script_str.as_str()]),
        ("kgx", vec!["-e", script_str.as_str()]),
        ("xfce4-terminal", vec!["-e", script_str.as_str()]),
        ("mate-terminal", vec!["-e", script_str.as_str()]),
        ("kitty", vec!["-e", script_str.as_str()]),
        ("alacritty", vec!["-e", script_str.as_str()]),
        ("foot", vec!["-e", script_str.as_str()]),
        ("xterm", vec!["-e", script_str.as_str()]),
    ];
    for (term, args) in &candidates {
        if Command::new(term)
            .args(args)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .is_ok()
        {
            return Ok(serde_json::json!({ "started": true, "method": term }));
        }
    }
    Err(
        "No terminal found — run this yourself, then click Pull model: curl -fsSL https://ollama.com/install.sh | sh"
            .to_string(),
    )
}

#[tauri::command(rename_all = "snake_case")]
fn ai_setup_pull(model: String) -> CmdResult<serde_json::Value> {
    use std::process::{Command, Stdio};
    let m = model.trim();
    if m.is_empty()
        || m.len() > 80
        || !m
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | ':' | '-'))
    {
        return Err("invalid model name".into());
    }
    {
        let mut pull = PULL.lock().unwrap();
        if pull.running {
            return Err("a pull is already running".into());
        }
        pull.running = true;
        pull.done = false;
        pull.ok = false;
        pull.tail = String::new();
    }
    let mut child = match Command::new("ollama")
        .arg("pull")
        .arg(m)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
    {
        Ok(c) => c,
        Err(e) => {
            let msg = format!("could not start ollama pull ({e}) — install Ollama first");
            let mut pull = PULL.lock().unwrap();
            pull.running = false;
            pull.done = true;
            pull.ok = false;
            pull.tail = msg.clone();
            return Err(msg);
        }
    };
    let mut child_out = child.stdout.take();
    let mut child_err = child.stderr.take();
    std::thread::spawn(move || {
        use std::io::Read;
        let err_thread = std::thread::spawn(move || {
            let mut s = String::new();
            if let Some(mut e) = child_err.take() {
                let _ = e.read_to_string(&mut s);
            }
            s
        });
        let mut out = String::new();
        if let Some(mut o) = child_out.take() {
            let _ = o.read_to_string(&mut out);
        }
        let ok = child.wait().map(|s| s.success()).unwrap_or(false);
        let err = err_thread.join().unwrap_or_default();
        let mut combined = format!("{out}\n{err}");
        if combined.chars().count() > 600 {
            combined = combined.chars().rev().take(600).collect::<String>().chars().rev().collect();
        }
        let mut pull = PULL.lock().unwrap();
        pull.running = false;
        pull.done = true;
        pull.ok = ok;
        pull.tail = combined;
    });
    Ok(serde_json::json!({ "started": true }))
}

#[tauri::command(rename_all = "snake_case")]
fn ai_complete(
    state: State<'_, AppCore>,
    system: String,
    prompt: String,
    feature: Option<String>,
) -> CmdResult<String> {
    let (provider, ollama_url, mut ollama_model, cloud_base_url, mut cloud_model, api_key, routes) = {
        let core = state.inner.lock().unwrap();
        (
            core.config.ai_provider.clone(),
            core.config.ollama_url.clone(),
            core.config.ollama_model.clone(),
            core.config.cloud_base_url.clone(),
            core.config.cloud_model.clone(),
            core.creds.cloud_api_key.clone(),
            (
                core.config.route_draft.clone(),
                core.config.route_summary.clone(),
                core.config.route_tone.clone(),
            ),
        )
    };
    // AI router (P1): per-feature model override. Button-triggered only, as ever.
    let route = match feature.as_deref() {
        Some("draft") => routes.0,
        Some("summary") => routes.1,
        Some("tone") => routes.2,
        _ => String::new(),
    };
    let route = route.trim().to_string();
    if !route.is_empty() {
        if provider == "ollama" {
            ollama_model = route;
        } else {
            cloud_model = route;
        }
    }
    let mut messages = Vec::new();
    if !system.is_empty() {
        messages.push(ai::AiMessage { role: "system".into(), content: system });
    }
    messages.push(ai::AiMessage { role: "user".into(), content: prompt });
    map(ai::complete(
        &provider,
        &ollama_url,
        &ollama_model,
        &cloud_base_url,
        &cloud_model,
        &api_key,
        messages,
    ))
}

#[tauri::command(rename_all = "snake_case")]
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
#[tauri::command(rename_all = "snake_case")]
async fn update_install(app: tauri::AppHandle) -> CmdResult<()> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    match updater.check().await {
        Ok(Some(update)) => {
            update
                .download_and_install(|_chunk, _total| {}, || {})
                .await
                .map_err(|e| e.to_string())?;
            app.restart();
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
        .manage(AppCore { inner: Arc::new(Mutex::new(core)), pending: Arc::new(Mutex::new(None)) })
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
            mark_starred,
            move_message,
            save_draft,
            send_email,
            save_ai_config,
            ai_status,
            ai_complete,
            ai_setup_status,
            ai_setup_install,
            ai_setup_pull,
            update_check,
            update_install,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Melo");
}
