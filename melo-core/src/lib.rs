//! melo-core: mail, OAuth, cache and AI behind small named interfaces.
//! Pure Rust (no tokio, no tauri): the desktop app is a thin shell around this.

pub mod ai;
pub mod config;
pub mod db;
pub mod mail;
pub mod oauth;

use std::fmt;
use std::sync::Mutex;

#[derive(Debug)]
pub enum CoreError {
    Config(String),
    Db(String),
    Auth(String),
    Mail(String),
    Ai(String),
    Http(String),
}

impl fmt::Display for CoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            CoreError::Config(s) | CoreError::Db(s) | CoreError::Auth(s)
            | CoreError::Mail(s) | CoreError::Ai(s) | CoreError::Http(s) => write!(f, "{s}"),
        }
    }
}

impl std::error::Error for CoreError {}

pub type CoreResult<T> = Result<T, CoreError>;

impl From<rusqlite::Error> for CoreError {
    fn from(e: rusqlite::Error) -> Self {
        CoreError::Db(e.to_string())
    }
}

impl From<std::io::Error> for CoreError {
    fn from(e: std::io::Error) -> Self {
        CoreError::Http(e.to_string())
    }
}

/// The one handle the app holds: config + db connection + creds, serialised.
pub struct Core {
    pub config: config::Config,
    pub creds: config::Credentials,
    pub db: Mutex<rusqlite::Connection>,
    pub data_dir: std::path::PathBuf,
}

impl Core {
    pub fn open() -> CoreResult<Core> {
        let data_dir = config::data_dir()?;
        std::fs::create_dir_all(&data_dir)?;
        let config = config::Config::load(&data_dir)?;
        let creds = config::Credentials::load(&data_dir)?;
        let db = Mutex::new(db::open(&data_dir.join("mail.db"))?);
        Ok(Core { config, creds, db, data_dir })
    }

    pub fn save_config(&mut self) -> CoreResult<()> {
        self.config.save(&self.data_dir)
    }

    pub fn save_creds(&mut self) -> CoreResult<()> {
        self.creds.save(&self.data_dir)
    }

    /// What the UI needs on boot: mode + providers ready + accounts.
    pub fn status(&self) -> CoreResult<serde_json::Value> {
        let accounts = db::list_accounts(&self.db.lock().unwrap())?;
        Ok(serde_json::json!({
            "mode": if accounts.is_empty() { "demo" } else { "live" },
            "accounts": accounts,
            "google_ready": !self.config.google_client_id.is_empty(),
            "microsoft_ready": !self.config.microsoft_client_id.is_empty(),
            "ai_provider": self.config.ai_provider,
            "ollama_url": self.config.ollama_url,
            "ollama_model": self.config.ollama_model,
            "cloud_base_url": self.config.cloud_base_url,
            "cloud_model": self.config.cloud_model,
            "route_draft": self.config.route_draft,
            "route_summary": self.config.route_summary,
            "route_tone": self.config.route_tone,
            "has_cloud_key": !self.creds.cloud_api_key.is_empty(),
        }))
    }
}
