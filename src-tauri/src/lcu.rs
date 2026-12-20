//! Connexion au client League of Legends (LCU) : requêtes HTTPS locales + WebSocket d'événements.
//! Remplace `league-connect` : lecture du lockfile, reconnexion automatique, repli CommunityDragon hors connexion.

use crate::common::{http, http_insecure, program_data_dir, read_json};
use base64::Engine;
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::mpsc::UnboundedSender;

const CD_FR: &str = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/fr_fr/v1/";
const ASSETS_PREFIX: &str = "/lol-game-data/assets/v1/";

/// URIs écoutées sur le WebSocket du client.
const SUBSCRIPTIONS: [&str; 3] = [
    "OnJsonApiEvent_lol-champ-select_v1_session",
    "OnJsonApiEvent_lol-gameflow_v1_gameflow-phase",
    "OnJsonApiEvent_lol-matchmaking_v1_ready-check",
];

#[derive(Clone)]
struct Credentials {
    port: u16,
    auth: String, // « Basic … »
}

/// Événements remontés au reste de l'application.
pub enum LcuEvent {
    Connected(bool),
    Json { uri: String, event_type: String, data: Value },
}

pub struct Lcu {
    creds: Mutex<Option<Credentials>>,
    cd_cache: Mutex<HashMap<String, Value>>,
}

impl Lcu {
    pub fn new() -> Arc<Self> {
        Arc::new(Self { creds: Mutex::new(None), cd_cache: Mutex::new(HashMap::new()) })
    }

    pub fn connected(&self) -> bool {
        self.creds.lock().unwrap().is_some()
    }

    pub async fn get(&self, url: &str) -> Result<Value, String> {
        self.request(url, "GET", None).await
    }

    /// Requête vers le client LoL. Hors connexion, les données statiques `/lol-game-data/assets/v1/…`
    /// sont lues sur CommunityDragon (FR).
    pub async fn request(&self, url: &str, method: &str, body: Option<Value>) -> Result<Value, String> {
        let creds = self.creds.lock().unwrap().clone();
        let Some(c) = creds else {
            if method == "GET" {
                if let Some(rest) = url.strip_prefix(ASSETS_PREFIX) {
                    return self.cdragon(url, rest).await;
                }
            }
            return Err("Client LoL fermé".into());
        };
        let full = format!("https://127.0.0.1:{}{}", c.port, url);
        let m = reqwest::Method::from_bytes(method.as_bytes()).map_err(|e| e.to_string())?;
        // Le client coupe parfois la connexion : on réessaie
        let mut attempt = 0;
        loop {
            let mut req = http_insecure().request(m.clone(), &full).header("Authorization", &c.auth);
            if let Some(b) = &body {
                req = req.json(b);
            }
            match req.send().await {
                Ok(res) => {
                    let status = res.status();
                    if !status.is_success() {
                        return Err(format!("HTTP {}", status.as_u16()));
                    }
                    let text = res.text().await.map_err(|e| e.to_string())?;
                    if text.is_empty() {
                        return Ok(Value::Null);
                    }
                    return Ok(serde_json::from_str(&text).unwrap_or(Value::String(text)));
                }
                Err(e) if attempt < 2 && (e.is_connect() || e.is_request()) => {
                    attempt += 1;
                    tokio::time::sleep(Duration::from_millis(150)).await;
                }
                Err(e) => return Err(e.to_string()),
            }
        }
    }

    async fn cdragon(&self, key: &str, rest: &str) -> Result<Value, String> {
        if let Some(v) = self.cd_cache.lock().unwrap().get(key) {
            return Ok(v.clone());
        }
        let res = http().get(format!("{CD_FR}{rest}")).send().await.map_err(|e| e.to_string())?;
        if !res.status().is_success() {
            return Err(format!("HTTP {}", res.status().as_u16()));
        }
        let v: Value = res.json().await.map_err(|e| e.to_string())?;
        self.cd_cache.lock().unwrap().insert(key.to_string(), v.clone());
        Ok(v)
    }

    /// Boucle de connexion : cherche le client, ouvre le WebSocket, se reconnecte à la fermeture.
    pub fn spawn(self: &Arc<Self>, tx: UnboundedSender<LcuEvent>) {
        let me = self.clone();
        tauri::async_runtime::spawn(async move {
            loop {
                if let Some(c) = find_credentials() {
                    *me.creds.lock().unwrap() = Some(c.clone());
                    // Le client répond-il vraiment (lockfile périmé après un crash) ?
                    if me.get("/riotclient/region-locale").await.is_ok() {
                        let _ = tx.send(LcuEvent::Connected(true));
                        let _ = run_socket(&c, &tx).await;
                        let _ = tx.send(LcuEvent::Connected(false));
                    }
                    *me.creds.lock().unwrap() = None;
                }
                tokio::time::sleep(Duration::from_secs(2)).await;
            }
        });
    }
}

async fn run_socket(c: &Credentials, tx: &UnboundedSender<LcuEvent>) -> Result<(), String> {
    use tokio_tungstenite::tungstenite::client::IntoClientRequest;
    let mut req = format!("wss://127.0.0.1:{}", c.port).into_client_request().map_err(|e| e.to_string())?;
    req.headers_mut().insert("Authorization", c.auth.parse().map_err(|_| "auth")?);
    let tls = native_tls::TlsConnector::builder()
        .danger_accept_invalid_certs(true)
        .build()
        .map_err(|e| e.to_string())?;
    let (ws, _) = tokio_tungstenite::connect_async_tls_with_config(
        req,
        None,
        false,
        Some(tokio_tungstenite::Connector::NativeTls(tls)),
    )
    .await
    .map_err(|e| e.to_string())?;
    let (mut write, mut read) = ws.split();
    for s in SUBSCRIPTIONS {
        write
            .send(tokio_tungstenite::tungstenite::Message::Text(json!([5, s]).to_string()))
            .await
            .map_err(|e| e.to_string())?;
    }
    while let Some(msg) = read.next().await {
        let Ok(msg) = msg else { break };
        let tokio_tungstenite::tungstenite::Message::Text(txt) = msg else { continue };
        // Format WAMP : [8, "OnJsonApiEvent_…", { uri, eventType, data }]
        let Ok(Value::Array(arr)) = serde_json::from_str::<Value>(&txt) else { continue };
        if arr.first().and_then(Value::as_i64) != Some(8) {
            continue;
        }
        if let Some(p) = arr.get(2) {
            let _ = tx.send(LcuEvent::Json {
                uri: p["uri"].as_str().unwrap_or_default().to_string(),
                event_type: p["eventType"].as_str().unwrap_or_default().to_string(),
                data: p["data"].clone(),
            });
        }
    }
    Ok(())
}

/// Dossiers possibles du client LoL : installations déclarées par le Riot Client, emplacement par défaut,
/// puis dossier de l'exécutable LeagueClientUx.exe s'il tourne.
fn client_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Some(inst) = read_json(&program_data_dir().join("Riot Games").join("RiotClientInstalls.json")) {
        if let Some(obj) = inst["associated_client"].as_object() {
            for k in obj.keys() {
                if k.to_lowercase().contains("league of legends") {
                    dirs.push(PathBuf::from(k));
                }
            }
        }
    }
    dirs.push(PathBuf::from("C:\\Riot Games\\League of Legends"));
    if let Some(exe) = crate::winutil::process_path_by_name("LeagueClientUx.exe") {
        if let Some(d) = exe.parent() {
            dirs.insert(0, d.to_path_buf());
        }
    }
    dirs
}

fn find_credentials() -> Option<Credentials> {
    for d in client_dirs() {
        let Ok(txt) = std::fs::read_to_string(d.join("lockfile")) else { continue };
        // LeagueClient:PID:PORT:MOT_DE_PASSE:https
        let parts: Vec<&str> = txt.trim().split(':').collect();
        if parts.len() < 5 {
            continue;
        }
        let Ok(port) = parts[2].parse::<u16>() else { continue };
        let token = base64::engine::general_purpose::STANDARD.encode(format!("riot:{}", parts[3]));
        return Some(Credentials { port, auth: format!("Basic {token}") });
    }
    None
}
