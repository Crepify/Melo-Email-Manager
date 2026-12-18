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

fn post_json(req: ureq::Request, body: &Value, ctx: &str) -> CoreResult<Value> {
    let resp = match req
        .timeout(std::time::Duration::from_secs(45))
        .set("Content-Type", "application/json")
        .send_string(&body.to_string())
    {
        Ok(r) => r,
        Err(ureq::Error::Status(code, r)) => {
            let detail = r.into_string().unwrap_or_default();
            return Err(CoreError::Ai(format!("{ctx} HTTP {code}: {}", detail.chars().take(240).collect::<String>())));
        }
        Err(e) => return Err(CoreError::Ai(format!("{ctx}: {e}"))),
    };
    let text = resp.into_string().map_err(|e| CoreError::Ai(e.to_string()))?;
    serde_json::from_str(&text).map_err(|e| CoreError::Ai(format!("{ctx} json: {e}")))
}

fn ollama_complete(url: &str, model: &str, messages: Vec<AiMessage>) -> CoreResult<String> {
    let body = json!({ "model": model, "stream": false, "messages": messages });
    let v = post_json(
        ureq::post(&format!("{}/api/chat", url.trim_end_matches('/'))),
        &body,
        "ollama (is it running?)",
    )?;
    Ok(v["message"]["content"].as_str().unwrap_or("").to_string())
}

fn openai_complete(base_url: &str, model: &str, api_key: &str, messages: Vec<AiMessage>) -> CoreResult<String> {
    if api_key.is_empty() {
        return Err(CoreError::Ai("no cloud API key — add one in Settings".into()));
    }
    let base = if base_url.is_empty() { "https://api.openai.com/v1" } else { base_url.trim_end_matches('/') };
    let body = json!({ "model": if model.is_empty() { "gpt-4o-mini" } else { model }, "messages": messages });
    let v = post_json(
        ureq::post(&format!("{base}/chat/completions")).set("Authorization", &format!("Bearer {api_key}")),
        &body,
        "cloud",
    )?;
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
    let v = post_json(
        ureq::post("https://api.anthropic.com/v1/messages")
            .set("x-api-key", api_key)
            .set("anthropic-version", "2023-06-01"),
        &body,
        "anthropic",
    )?;
    Ok(v["content"][0]["text"].as_str().unwrap_or("").to_string())
}

/// Health probe + installed models for the Settings screen.
pub fn ollama_models(url: &str) -> Vec<String> {
    let Ok(resp) = ureq::get(&format!("{}/api/tags", url.trim_end_matches('/')))
        .timeout(std::time::Duration::from_secs(3))
        .call()
    else {
        return Vec::new();
    };
    let Ok(text) = resp.into_string() else { return Vec::new() };
    let Ok(v) = serde_json::from_str::<Value>(&text) else { return Vec::new() };
    v["models"]
        .as_array()
        .map(|arr| arr.iter().filter_map(|m| m["name"].as_str().map(String::from)).collect())
        .unwrap_or_default()
}

pub fn ollama_alive(url: &str) -> bool {
    ureq::get(&format!("{}/api/tags", url.trim_end_matches('/')))
        .timeout(std::time::Duration::from_secs(3))
        .call()
        .is_ok()
}
