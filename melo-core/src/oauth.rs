//! OAuth 2.0 for installed apps: PKCE + loopback capture + token exchange.
//! Google (desktop client) and Microsoft (public client). No tokio: std listener.

use crate::{CoreError, CoreResult};
use base64::Engine;
use serde_json::Value;

pub struct Pkce {
    pub verifier: String,
    pub challenge: String,
    pub state: String,
}

fn b64url(bytes: &[u8]) -> String {
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
}

pub fn new_pkce() -> Pkce {
    let mut buf = [0u8; 32];
    getrandom::getrandom(&mut buf).ok();
    let verifier = b64url(&buf);
    let mut hasher = sha2::Sha256::new();
    use sha2::Digest;
    hasher.update(verifier.as_bytes());
    let challenge = b64url(&hasher.finalize());
    let mut sbuf = [0u8; 16];
    getrandom::getrandom(&mut sbuf).ok();
    Pkce { verifier, challenge, state: b64url(&sbuf) }
}

pub struct OauthProvider {
    pub authorize_url: &'static str,
    pub token_url: &'static str,
    pub scopes: &'static str,
}

pub fn provider(name: &str) -> CoreResult<OauthProvider> {
    match name {
        "google" => Ok(OauthProvider {
            authorize_url: "https://accounts.google.com/o/oauth2/v2/auth",
            token_url: "https://oauth2.googleapis.com/token",
            scopes: "https://mail.google.com/ openid email profile",
        }),
        "microsoft" => Ok(OauthProvider {
            authorize_url: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
            token_url: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
            scopes: "https://outlook.office.com/IMAP.AccessAsUser.All https://outlook.office.com/SMTP.Send offline_access openid email",
        }),
        other => Err(CoreError::Auth(format!("unknown provider {other}"))),
    }
}

pub fn authorize_url(
    provider_name: &str,
    client_id: &str,
    pkce: &Pkce,
    port: u16,
    login_hint: &str,
) -> CoreResult<String> {
    let p = provider(provider_name)?;
    let redirect = format!("http://127.0.0.1:{port}/oauth");
    let mut url = format!(
        "{}?client_id={}&redirect_uri={}&response_type=code&scope={}&state={}&code_challenge={}&code_challenge_method=S256",
        p.authorize_url,
        urlenc(client_id),
        urlenc(&redirect),
        urlenc(p.scopes),
        urlenc(&pkce.state),
        urlenc(&pkce.challenge),
    );
    if login_hint.contains('@') {
        // Email-first sign-in: prefill + Home Realm Discovery. A federated
        // work/school domain routes straight to its own portal (ADFS/SSO/Okta).
        // Note: login_hint must never be combined with prompt=select_account.
        let domain = login_hint.rsplit('@').next().unwrap_or("");
        url.push_str(&format!("&login_hint={}", urlenc(login_hint)));
        if !domain.is_empty() {
            url.push_str(&format!("&domain_hint={}", urlenc(domain)));
        }
    } else {
        url.push_str("&prompt=select_account");
    }
    if provider_name == "google" {
        url.push_str("&access_type=offline");
    }
    Ok(url)
}

fn urlenc(s: &str) -> String {
    let mut out = String::with_capacity(s.len() * 2);
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => out.push(b as char),
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

/// Blocks until the browser redirects with ?code=... (120 s timeout).
/// The listener is bound by the caller (claimed at `begin` time). Returns (code, state).
pub fn wait_for_code(listener: std::net::TcpListener, want_state: &str) -> CoreResult<(String, String)> {
    listener.set_nonblocking(true)?;
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(120);
    loop {
        if std::time::Instant::now() > deadline {
            return Err(CoreError::Auth("sign-in timed out".into()));
        }
        let (mut stream, _) = match listener.accept() {
            Ok(s) => s,
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(std::time::Duration::from_millis(120));
                continue;
            }
            Err(_) => continue,
        };
        stream.set_read_timeout(Some(std::time::Duration::from_secs(5)))?;
        let mut buf = [0u8; 4096];
        use std::io::Read;
        let n = stream.read(&mut buf).unwrap_or(0);
        let req = String::from_utf8_lossy(&buf[..n]);
        let path = req.split_whitespace().nth(1).unwrap_or("");
        if !path.starts_with("/oauth") {
            respond(&mut stream, "Melo: nothing to see here.");
            continue;
        }
        let code = query_param(path, "code").unwrap_or_default();
        let state = query_param(path, "state").unwrap_or_default();
        if code.is_empty() {
            respond(&mut stream, "Melo: sign-in was cancelled or failed. You can close this tab.");
            return Err(CoreError::Auth("no code in redirect".into()));
        }
        if state != want_state {
            respond(&mut stream, "Melo: state mismatch. Close this tab and try again.");
            return Err(CoreError::Auth("state mismatch".into()));
        }
        respond(&mut stream, "Melo is connected. You can close this tab and go back to the app.");
        return Ok((code, state));
    }
}

fn pct_decode(s: &str) -> String {
    let b = s.replace('+', " ");
    let bytes = b.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(v) = u8::from_str_radix(&b[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn query_param(path: &str, key: &str) -> Option<String> {
    let q = path.split_once('?')?.1;
    for pair in q.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == key {
                return Some(pct_decode(v));
            }
        }
    }
    None
}

fn respond(stream: &mut std::net::TcpStream, msg: &str) {
    use std::io::Write;
    let body = format!(
        "<!doctype html><meta charset='utf-8'><title>Melo</title><body style='font-family:sans-serif;background:#12151c;color:#e8ecf4;display:flex;align-items:center;justify-content:center;height:100vh'><div style='text-align:center'><h2>{msg}</h2></div></body>"
    );
    let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
    let _ = stream.write_all(resp.as_bytes());
}

#[derive(Debug, Clone, Default, serde::Serialize)]
pub struct TokenSet {
    pub access_token: String,
    pub refresh_token: String,
    pub expires_in: i64,
    pub email: String,
}

pub fn exchange_code(provider_name: &str, client_id: &str, client_secret: &str, code: &str, verifier: &str, port: u16) -> CoreResult<TokenSet> {
    let p = provider(provider_name)?;
    let redirect = format!("http://127.0.0.1:{port}/oauth");
    let mut form = format!(
        "code={}&client_id={}&redirect_uri={}&grant_type=authorization_code&code_verifier={}",
        urlenc(code), urlenc(client_id), urlenc(&redirect), urlenc(verifier)
    );
    if !client_secret.is_empty() {
        form.push_str(&format!("&client_secret={}", urlenc(client_secret)));
    }
    let tokens = post_form(p.token_url, &form)?;
    let mut ts = parse_tokens(&tokens);
    if ts.refresh_token.is_empty() {
        // Microsoft sometimes omits it on re-consent; Google needs access_type=offline (set).
        ts.refresh_token = String::new();
    }
    ts.email = fetch_email(provider_name, &ts.access_token)?;
    Ok(ts)
}

pub fn refresh(provider_name: &str, client_id: &str, client_secret: &str, refresh_token: &str) -> CoreResult<TokenSet> {
    let p = provider(provider_name)?;
    let mut form = format!(
        "refresh_token={}&client_id={}&grant_type=refresh_token",
        urlenc(refresh_token), urlenc(client_id)
    );
    if !client_secret.is_empty() {
        form.push_str(&format!("&client_secret={}", urlenc(client_secret)));
    }
    let tokens = post_form(p.token_url, &form)?;
    let mut ts = parse_tokens(&tokens);
    if ts.refresh_token.is_empty() {
        ts.refresh_token = refresh_token.to_string();
    }
    Ok(ts)
}

fn post_form(url: &str, form: &str) -> CoreResult<Value> {
    let resp = match ureq::post(url)
        .timeout(std::time::Duration::from_secs(20))
        .set("Content-Type", "application/x-www-form-urlencoded")
        .send_string(form)
    {
        Ok(r) => r,
        Err(ureq::Error::Status(code, r)) => {
            let detail = r.into_string().unwrap_or_default();
            return Err(CoreError::Auth(format!("token endpoint HTTP {code}: {}", detail.chars().take(240).collect::<String>())));
        }
        Err(e) => return Err(CoreError::Http(format!("token endpoint: {e}"))),
    };
    let body = resp.into_string().map_err(|e| CoreError::Http(e.to_string()))?;
    serde_json::from_str(&body).map_err(|e| CoreError::Http(format!("token response: {e}")))
}

fn parse_tokens(v: &Value) -> TokenSet {
    TokenSet {
        access_token: v["access_token"].as_str().unwrap_or("").into(),
        refresh_token: v["refresh_token"].as_str().unwrap_or("").into(),
        expires_in: v["expires_in"].as_i64().unwrap_or(3600),
        email: String::new(),
    }
}

fn fetch_email(provider_name: &str, access: &str) -> CoreResult<String> {
    let url = if provider_name == "google" {
        "https://openidconnect.googleapis.com/v1/userinfo"
    } else {
        "https://graph.microsoft.com/oidc/userinfo"
    };
    let resp = ureq::get(url)
        .set("Authorization", &format!("Bearer {access}"))
        .call()
        .map_err(|e| CoreError::Http(format!("userinfo: {e}")))?;
    let body = resp.into_string().map_err(|e| CoreError::Http(e.to_string()))?;
    let v: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
    let email = v["email"].as_str().unwrap_or("").to_string();
    if !email.is_empty() {
        return Ok(email);
    }
    // Federated work/school accounts (college SSO) often omit the email claim;
    // their login id rides in preferred_username / upn instead.
    for key in ["preferred_username", "upn", "mail"] {
        if let Some(s) = v[key].as_str() {
            if !s.is_empty() && s.contains('@') {
                return Ok(s.to_string());
            }
        }
    }
    Ok(String::new())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pkce_and_authorize_url() {
        let p = new_pkce();
        assert!(!p.verifier.is_empty());
        assert!(!p.challenge.is_empty());
        assert!(!p.state.is_empty());
        let g = authorize_url("google", "cid-123", &p, 43210).unwrap();
        assert!(g.contains("access_type=offline"));
        assert!(g.contains("http%3A%2F%2F127.0.0.1%3A43210%2Fcallback"));
        let m = authorize_url("microsoft", "mid-456", &p, 43211).unwrap();
        assert!(!m.contains("access_type=offline"));
    }

    #[test]
    fn query_param_decodes_percent_sequences() {
        let path = "/callback?code=4%2F0AQlEd8%2Babc%3D%3D&state=st_1";
        assert_eq!(query_param(path, "code").as_deref(), Some("4/0AQlEd8+abc=="));
        assert_eq!(query_param(path, "state").as_deref(), Some("st_1"));
        assert_eq!(query_param(path, "missing"), None);
    }
}
