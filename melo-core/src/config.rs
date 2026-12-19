//! App config (client IDs, AI settings) and credentials (tokens, API keys).
//! config.json is plain; credentials.json is written 0600. (D18: keyring later.)

use crate::{CoreError, CoreResult};
use serde::{Deserialize, Serialize};
use std::io::Write;
use std::path::{Path, PathBuf};

pub fn data_dir() -> CoreResult<PathBuf> {
    let base = dirs::config_dir().ok_or_else(|| CoreError::Config("no config dir".into()))?;
    Ok(base.join("melo"))
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Config {
    #[serde(default)]
    pub google_client_id: String,
    #[serde(default)]
    pub google_client_secret: String,
    #[serde(default)]
    pub microsoft_client_id: String,
    #[serde(default)]
    pub ai_provider: String, // "ollama" | "openai" | "anthropic" | ""
    #[serde(default)]
    pub ollama_url: String,
    #[serde(default)]
    pub ollama_model: String,
    #[serde(default)]
    pub cloud_base_url: String,
    #[serde(default)]
    pub cloud_model: String,
    // AI router (P1): per-feature model overrides; empty = use the main model.
    #[serde(default)]
    pub route_draft: String,
    #[serde(default)]
    pub route_summary: String,
    #[serde(default)]
    pub route_tone: String,
}

impl Config {
    pub fn load(dir: &Path) -> CoreResult<Config> {
        let p = dir.join("config.json");
        if !p.exists() {
            return Ok(Config {
                ollama_url: "http://127.0.0.1:11434".into(),
                ollama_model: "llama3.2:3b".into(),
                ..Config::default()
            });
        }
        let s = std::fs::read_to_string(&p)?;
        Ok(serde_json::from_str(&s).map_err(|e| CoreError::Config(e.to_string()))?)
    }

    pub fn save(&self, dir: &Path) -> CoreResult<()> {
        let p = dir.join("config.json");
        std::fs::write(&p, serde_json::to_string_pretty(self).unwrap())?;
        Ok(())
    }
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Credentials {
    /// account email -> secret material
    #[serde(default)]
    pub tokens: std::collections::HashMap<String, AccountCreds>,
    /// optional cloud AI key
    #[serde(default)]
    pub cloud_api_key: String,
}

#[derive(Debug, Default, Serialize, Deserialize, Clone)]
pub struct AccountCreds {
    #[serde(default)]
    pub provider: String, // google | microsoft | imap
    #[serde(default)]
    pub access_token: String,
    #[serde(default)]
    pub refresh_token: String,
    /// unix seconds when access_token expires
    #[serde(default)]
    pub expires_at: i64,
    /// app-password path (Advanced); empty when OAuth
    #[serde(default)]
    pub password: String,
    #[serde(default)]
    pub imap_host: String,
    #[serde(default)]
    pub imap_port: u16,
    #[serde(default)]
    pub smtp_host: String,
    #[serde(default)]
    pub smtp_port: u16,
}

impl Credentials {
    pub fn load(dir: &Path) -> CoreResult<Credentials> {
        let p = dir.join("credentials.json");
        if !p.exists() {
            return Ok(Credentials::default());
        }
        let s = std::fs::read_to_string(&p)?;
        Ok(serde_json::from_str(&s).map_err(|e| CoreError::Config(e.to_string()))?)
    }

    pub fn save(&self, dir: &Path) -> CoreResult<()> {
        let p = dir.join("credentials.json");
        let tmp = dir.join("credentials.json.tmp");
        let bytes = serde_json::to_string_pretty(self).unwrap();
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            let mut f = std::fs::OpenOptions::new()
                .write(true)
                .create(true)
                .truncate(true)
                .mode(0o600)
                .open(&tmp)?;
            f.write_all(bytes.as_bytes())?;
            f.sync_all()?;
        }
        #[cfg(not(unix))]
        {
            let mut f = std::fs::File::create(&tmp)?;
            f.write_all(bytes.as_bytes())?;
        }
        std::fs::rename(&tmp, &p)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn credentials_roundtrip_and_permissions() {
        let dir = tempfile::tempdir().unwrap();
        let mut creds = Credentials::default();
        creds.cloud_api_key = "sk-test".into();
        creds.tokens.insert(
            "a@example.com".into(),
            AccountCreds {
                provider: "google".into(),
                access_token: "tok".into(),
                ..Default::default()
            },
        );
        creds.save(dir.path()).unwrap();
        let loaded = Credentials::load(dir.path()).unwrap();
        assert_eq!(loaded.cloud_api_key, "sk-test");
        assert_eq!(loaded.tokens["a@example.com"].access_token, "tok");
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = std::fs::metadata(dir.path().join("credentials.json"))
                .unwrap()
                .permissions()
                .mode()
                & 0o777;
            assert_eq!(mode, 0o600);
        }
    }
}
