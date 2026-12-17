//! AI router: Ollama local / OpenAI-compatible / Anthropic. Blocking ureq.
//! One interface for every generation surface. Nothing runs without a button.

use crate::{CoreError, CoreResult};
use serde_json::{json, Value};

#[derive(Debug, Clone, serde::Serialize)]
pub struct AiMessage {
    pub role: String, // "system" | "user" | "assistant"
    pub content: String,
}

pub fn complete(
    provider: &str,
    ollama_url: &str,
    ollama_model: &str,
    cloud_base_url: &str,
    cloud_model: &str,
    api_key: &str,
    messages: Vec<AiMessage>,
) -> CoreResult<String> {
    match provider {
        "ollama" => ollama_complete(ollama_url, ollama_model, messages),
        "openai" => openai_complete(cloud_base_url, cloud_model, api_key, messages),
        "anthropic" => anthropic_complete(cloud_model, api_key, messages),
        other => Err(CoreError::Ai(format!("AI provider not set ({other})"))),
    }
}

fn ollama_complete(url: &str, model: &str, messages: Vec<AiMessage>) -> CoreResult<String> {
    let body = json!({ "model": model, "stream": false, "messages": messages });
    let resp = ureq::post(&format!("{}/api/chat", url.trim_end_matches('/')))
        .set("Content-Type", "application/json")
        .send_string(&body.to_string())
        .map_err(|e| CoreError::Ai(format!("ollama (is it running?): {e}")))?;
    let v: Value = resp.into_string().map_err(|e| CoreError::Ai(e.to_string()))?
        .parse().map_err(|e: serde_json::Error| CoreError::Ai(e.to_string()))?;
    Ok(v["message"]["content"].as_str().unwrap_or("").to_string())
}

fn openai_complete(base_url: &str, model: &str, api_key: &str, messages: Vec<AiMessage>) -> CoreResult<String> {
    if api_key.is_empty() {
        return Err(CoreError::Ai("no cloud API key — add one in Settings".into()));
    }
    let base = if base_url.is_empty() { "https://api.openai.com/v1" } else { base_url.trim_end_matches('/') };
    let body = json!({ "model": model, "messages": messages });
    let resp = ureq::post(&format!("{base}/chat/completions"))
        .set("Content-Type", "application/json")
        .set("Authorization", &format!("Bearer {api_key}"))
        .send_string(&body.to_string())
        .map_err(|e| CoreError::Ai(format!("cloud: {e}")))?;
    let v: Value = resp.into_string().map_err(|e| CoreError::Ai(e.to_string()))?
        .parse().map_err(|e: serde_json::Error| CoreError::Ai(e.to_string()))?;
    Ok(v["choices"][0]["message"]["content"].as_str().unwrap_or("").to_string())
}

fn anthropic_complete(model: &str, api_key: &str, messages: Vec<AiMessage>) -> CoreResult<String> {
    if api_key.is_empty() {
        return Err(CoreError::Ai("no Anthropic key — add one in Settings".into()));
    }
    let sys: Vec<&AiMessage> = messages.iter().filter(|m| m.role == "system").collect();
    let rest: Vec<Value> = messages
        .iter()
        .filter(|m| m.role != "system")
        .map(|m| json!({ "role": m.role, "content": m.content }))
        .collect();
    let mut body = json!({ "model": if model.is_empty() { "claude-sonnet-4-5" } else { model },
                           "max_tokens": 2048, "messages": rest });
    if let Some(s) = sys.first() {
        body["system"] = json!(s.content);
    }
    let resp = ureq::post("https://api.anthropic.com/v1/messages")
        .set("Content-Type", "application/json")
        .set("x-api-key", api_key)
        .set("anthropic-version", "2023-06-01")
        .send_string(&body.to_string())
        .map_err(|e| CoreError::Ai(format!("anthropic: {e}")))?;
    let v: Value = resp.into_string().map_err(|e| CoreError::Ai(e.to_string()))?
        .parse().map_err(|e: serde_json::Error| CoreError::Ai(e.to_string()))?;
    Ok(v["content"][0]["text"].as_str().unwrap_or("").to_string())
}

/// Health probe for the Settings screen.
pub fn ollama_alive(url: &str) -> bool {
    ureq::get(&format!("{}/api/tags", url.trim_end_matches('/')))
        .timeout(std::time::Duration::from_secs(3))
        .call()
        .is_ok()
}
