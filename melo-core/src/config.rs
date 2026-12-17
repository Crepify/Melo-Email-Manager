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
        let f = std::fs::File::create(&p)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            f.set_permissions(std::fs::Permissions::from_mode(0o600))?;
        }
        let mut f = f;
        f.write_all(serde_json::to_string_pretty(self).unwrap().as_bytes())?;
        Ok(())
    }
}
