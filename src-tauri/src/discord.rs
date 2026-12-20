//! Statut Discord (Rich Presence) : partie en cours, sélection des champions, file, salon.
//! Dialogue directement avec Discord par son tube local (`\\.\pipe\discord-ipc-N`).

use crate::champselect::lcu;
use crate::common::{http, read_json, user_data_dir};
use crate::overlay::ov;
use serde_json::{json, Value};
use std::sync::{Mutex, OnceLock};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::windows::named_pipe::{ClientOptions, NamedPipeClient};

const CDRAGON: &str = "https://cdn.communitydragon.org/latest";

/// Splash art (cadré au centre) du skin joué ; skin de base si ce skin n'a pas de splash (chromas).
async fn splash(champ: &str, skin: i64) -> String {
    static CACHE: std::sync::Mutex<Option<(String, String)>> = std::sync::Mutex::new(None);
    let url = format!("{CDRAGON}/champion/{champ}/splash-art/centered/skin/{skin}");
    if let Some((k, v)) = CACHE.lock().unwrap().as_ref() {
        if *k == url {
            return v.clone();
        }
    }
    let ok = skin == 0 || http().head(&url).send().await.is_ok_and(|r| r.status().is_success());
    let found = if ok { url.clone() } else { format!("{CDRAGON}/champion/{champ}/splash-art/centered/skin/0") };
    *CACHE.lock().unwrap() = Some((url, found.clone()));
    found
}

/// Application Discord et serveur d'images de Hextech, utilisés quand discord.json n'en donne pas d'autres.
const CLIENT_ID: &str = "1573015512789553172";
const IMAGE_HOST: &str = "https://hextech-discord.hextech-statut-7342.workers.dev";

/// Réglages facultatifs écrits par `discord-worker/setup.ps1` dans %APPDATA%\Hextech\discord.json :
/// application Discord (son nom est affiché « Joue à … ») et Worker Cloudflare qui héberge l'image.
struct Cfg {
    client_id: String,
    image_host: String,
    image_token: String,
}

fn read_cfg() -> Cfg {
    let j = read_json(&user_data_dir().join("discord.json")).unwrap_or_default();
    let s = |k: &str| j[k].as_str().unwrap_or_default().trim().trim_end_matches('/').to_string();
    // Sans jeton, une clé tirée au hasard à chaque lancement réserve la session au Worker.
    static KEY: OnceLock<String> = OnceLock::new();
    let or = |k: &str, default: &dyn Fn() -> String| Some(s(k)).filter(|v| !v.is_empty()).unwrap_or_else(default);
    Cfg {
        client_id: or("clientId", &|| CLIENT_ID.to_string()),
        image_host: or("imageHost", &|| IMAGE_HOST.to_string()),
        image_token: or("imageToken", &|| KEY.get_or_init(|| format!("{:032x}", rand::random::<u128>())).clone()),
    }
}

/// Image avec le KDA, les CS et la participation aux kills incrustés, envoyée au Worker.
/// Refaite seulement quand un de ces chiffres change (au plus une fois par passage de 10 s).
async fn card(cfg: &Cfg, splash_url: &str, name: &str, kda: Option<(i64, i64, i64)>, cs: Option<i64>, kp: Option<i64>) -> Option<String> {
    static BG: Mutex<Option<(String, image::RgbImage)>> = Mutex::new(None);
    static LAST: Mutex<Option<(String, String)>> = Mutex::new(None);
    static SESSION: OnceLock<u32> = OnceLock::new();
    if cfg.image_host.is_empty() || (kda.is_none() && cs.is_none() && kp.is_none()) {
        return None;
    }
    let id = format!("{splash_url}|{kda:?}|{cs:?}|{kp:?}");
    if let Some((i, url)) = LAST.lock().unwrap().as_ref() {
        if *i == id {
            return Some(url.clone());
        }
    }
    let cached = BG.lock().unwrap().as_ref().filter(|(u, _)| u == splash_url).map(|(_, img)| img.clone());
    let bg = match cached {
        Some(img) => img,
        None => {
            let bytes = http().get(splash_url).send().await.ok()?.bytes().await.ok()?;
            let img = crate::discord_card::background(&bytes)?;
            *BG.lock().unwrap() = Some((splash_url.to_string(), img.clone()));
            img
        }
    };
    let jpg = crate::discord_card::render(&bg, kda, cs, kp)?;
    let name: String = name.chars().filter(char::is_ascii_alphanumeric).collect();
    let n = |v: Option<i64>| v.map_or("x".to_string(), |v| v.to_string());
    let (k, d, a) = kda.map_or((None, None, None), |(k, d, a)| (Some(k), Some(d), Some(a)));
    let tag = [k, d, a, cs, kp].map(n).join("-");
    let url = format!("{}/{:x}-{name}-{tag}.jpg", cfg.image_host, SESSION.get_or_init(rand::random));
    let res = http().put(&url).bearer_auth(&cfg.image_token).body(jpg).send().await.ok()?;
    if !res.status().is_success() {
        return None;
    }
    *LAST.lock().unwrap() = Some((id, url.clone()));
    Some(url)
}

// ---------------------------------------------------------------- protocole IPC

async fn send(pipe: &mut NamedPipeClient, op: u32, payload: &Value) -> std::io::Result<Value> {
    let body = payload.to_string().into_bytes();
    let mut frame = Vec::with_capacity(8 + body.len());
    frame.extend_from_slice(&op.to_le_bytes());
    frame.extend_from_slice(&(body.len() as u32).to_le_bytes());
    frame.extend_from_slice(&body);
    pipe.write_all(&frame).await?;
    let mut head = [0u8; 8];
    pipe.read_exact(&mut head).await?;
    let rop = u32::from_le_bytes(head[..4].try_into().unwrap());
    let mut buf = vec![0u8; u32::from_le_bytes(head[4..].try_into().unwrap()) as usize];
    pipe.read_exact(&mut buf).await?;
    let v: Value = serde_json::from_slice(&buf).unwrap_or(Value::Null);
    if rop == 2 || v["evt"] == "ERROR" {
        return Err(std::io::Error::other(v.to_string()));
    }
    Ok(v)
}

async fn connect(client_id: &str) -> Option<NamedPipeClient> {
    for i in 0..10 {
        if let Ok(mut p) = ClientOptions::new().open(format!(r"\\.\pipe\discord-ipc-{i}")) {
            if send(&mut p, 0, &json!({ "v": 1, "client_id": client_id })).await.is_ok() {
                return Some(p);
            }
        }
    }
    None
}

async fn set_activity(pipe: &mut NamedPipeClient, activity: &Value) -> std::io::Result<Value> {
    let nonce = format!("{:x}", rand::random::<u64>());
    send(pipe, 1, &json!({ "cmd": "SET_ACTIVITY", "args": { "pid": std::process::id(), "activity": activity }, "nonce": nonce })).await
}

// ---------------------------------------------------------------- contenu du statut

fn now_ms() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

fn queue_label(id: i64, fallback: &str) -> String {
    match id {
        420 => "Classée Solo/Duo",
        440 => "Classée Flexible",
        400 => "Normale (draft)",
        430 => "Normale (aveugle)",
        490 => "Partie rapide",
        450 => "ARAM",
        1700 | 1710 => "Arena",
        900 | 1900 => "URF",
        0 => "Partie personnalisée",
        _ => return fallback.to_string(),
    }
    .into()
}

fn capitalize(s: &str) -> String {
    let lower = s.to_lowercase();
    let mut c = lower.chars();
    c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
}

/// Infos du joueur lues une fois par passage : rang, icône, liens OP.GG.
struct Me {
    rank: Option<(String, String)>, // (texte, emblème)
    icon: String,
    opgg: Option<String>,
}

async fn read_me(queue_type: &str) -> Me {
    let c = lcu();
    let (sum, ranked, region) = tokio::join!(
        c.get("/lol-summoner/v1/current-summoner"),
        c.get("/lol-ranked/v1/current-ranked-stats"),
        c.get("/riotclient/region-locale"),
    );
    let sum = sum.unwrap_or_default();
    let ranked = ranked.unwrap_or_default();
    let q = if queue_type == "RANKED_FLEX_SR" { "RANKED_FLEX_SR" } else { "RANKED_SOLO_5x5" };
    let r = &ranked["queueMap"][q];
    let tier = r["tier"].as_str().unwrap_or_default();
    let rank = (!tier.is_empty() && tier != "NONE").then(|| {
        let apex = ["MASTER", "GRANDMASTER", "CHALLENGER"].contains(&tier);
        let div = if apex { String::new() } else { format!(" {}", r["division"].as_str().unwrap_or_default()) };
        let text = format!("{}{div} · {} LP", capitalize(tier), r["leaguePoints"].as_i64().unwrap_or(0));
        let crest = format!(
            "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/{}.png",
            tier.to_lowercase()
        );
        (text, crest)
    });
    let region = region.ok().and_then(|r| r["webRegion"].as_str().or(r["region"].as_str()).map(str::to_lowercase)).unwrap_or_default();
    let (name, tag) = (sum["gameName"].as_str().unwrap_or_default(), sum["tagLine"].as_str().unwrap_or_default());
    let opgg = (!name.is_empty() && !region.is_empty()).then(|| {
        format!("https://www.op.gg/summoners/{region}/{}-{}", urlencoding::encode(name), urlencoding::encode(tag))
    });
    Me { rank, icon: format!("{CDRAGON}/profile-icon/{}", sum["profileIconId"].as_i64().unwrap_or(29)), opgg }
}

/// Début de la phase en cours (stable tant que la phase ne change pas, pour le chrono Discord).
struct Clock {
    key: String,
    start: i64,
}

impl Clock {
    fn at(&mut self, key: &str, elapsed_ms: i64) -> i64 {
        if self.key != key {
            self.key = key.to_string();
            self.start = now_ms() - elapsed_ms;
        }
        self.start
    }
}

async fn build_activity(clock: &mut Clock, cfg: &Cfg, hide: &[String]) -> Option<Value> {
    let show = |item: &str| !hide.iter().any(|h| h == item);
    let c = lcu();
    if !c.connected() {
        return None;
    }
    let phase = c.get("/lol-gameflow/v1/gameflow-phase").await.ok()?.as_str()?.to_string();
    let session = c.get("/lol-gameflow/v1/session").await.unwrap_or_default();
    let queue = &session["gameData"]["queue"];
    let qlabel = queue_label(queue["id"].as_i64().unwrap_or(-1), queue["description"].as_str().unwrap_or(""));
    let me = read_me(queue["type"].as_str().unwrap_or_default()).await;

    let mut details: String;
    let mut state = qlabel.clone();
    let mut large = (me.icon.clone(), "League of Legends".to_string());
    let mut start = None;
    let mut buttons = Vec::new();

    match phase.as_str() {
        "None" => {
            details = "Dans le client".into();
            state = me.rank.as_ref().filter(|_| show("rank")).map(|r| r.0.clone()).unwrap_or_default();
        }
        "Lobby" => details = "Dans le salon".into(),
        "Matchmaking" | "ReadyCheck" => {
            details = "En file d'attente".into();
            let secs = c.get("/lol-matchmaking/v1/search").await.ok().and_then(|s| s["timeInQueue"].as_f64()).unwrap_or(0.0);
            start = Some(clock.at("queue", (secs * 1000.0) as i64));
        }
        "ChampSelect" => {
            details = "Sélection des champions".into();
            start = Some(clock.at("select", 0));
            let cs = c.get("/lol-champ-select/v1/session").await.unwrap_or_default();
            let cell = cs["localPlayerCellId"].as_i64();
            let mine = cs["myTeam"].as_array().and_then(|t| t.iter().find(|p| p["cellId"].as_i64() == cell)).cloned().unwrap_or_default();
            let id = mine["championId"].as_i64().filter(|&i| i > 0).or(mine["championPickIntent"].as_i64().filter(|&i| i > 0));
            if let Some(id) = id {
                let name = c.get(&format!("/lol-game-data/assets/v1/champions/{id}.json")).await.ok()
                    .and_then(|v| v["name"].as_str().map(String::from)).unwrap_or_default();
                details = format!("Sélection des champions · {name}");
                let skin = mine["selectedSkinId"].as_i64().filter(|s| s / 1000 == id).map_or(0, |s| s % 1000);
                large = (splash(&id.to_string(), skin).await, name);
            }
        }
        "GameStart" | "InProgress" | "Reconnect" => {
            details = format!("En partie · {qlabel}");
            state = "Écran de chargement".into();
            let live = crate::live().await.ok().filter(|v| v.is_object());
            if let Some(g) = live {
                let rid = g["activePlayer"]["riotId"].as_str().unwrap_or_default();
                let players = g["allPlayers"].as_array().cloned().unwrap_or_default();
                if let Some(p) = players.iter().find(|p| p["riotId"].as_str() == Some(rid)) {
                    let champ = p["championName"].as_str().unwrap_or_default();
                    let key = p["rawChampionName"].as_str().unwrap_or_default().trim_start_matches("game_character_displayname_");
                    let s = &p["scores"];
                    let (k, d, a) = (s["kills"].as_i64().unwrap_or(0), s["deaths"].as_i64().unwrap_or(0), s["assists"].as_i64().unwrap_or(0));
                    let team_kills: i64 = players.iter().filter(|o| o["team"] == p["team"]).map(|o| o["scores"]["kills"].as_i64().unwrap_or(0)).sum();
                    let cs = s["creepScore"].as_i64().unwrap_or(0);
                    let minutes = g["gameData"]["gameTime"].as_f64().unwrap_or(0.0) / 60.0;
                    let kda = show("kda").then_some((k, d, a));
                    let kp = (team_kills > 0 && show("kp")).then(|| (k + a) * 100 / team_kills);
                    let mut parts = Vec::new();
                    if kda.is_some() {
                        parts.push(format!("{k}/{d}/{a}"));
                    }
                    if let Some(kp) = kp {
                        parts.push(format!("{kp} % KP"));
                    }
                    if minutes >= 1.0 && show("cs") {
                        parts.push(format!("{:.1} CS/min", cs as f64 / minutes));
                    }
                    details = format!("{champ} · {qlabel}");
                    state = parts.join(" · ");
                    let skin = p["skinID"].as_i64().unwrap_or(0);
                    let art = splash(key, skin).await;
                    let art = card(cfg, &art, &format!("{key}{skin}"), kda, show("cs").then_some(cs), kp).await.unwrap_or(art);
                    large = (art, format!("{champ} · niveau {}", p["level"].as_i64().unwrap_or(1)));
                    start = Some(clock.at("game", (minutes * 60_000.0) as i64));
                }
            }
            if let Some(u) = me.opgg.as_ref().filter(|_| show("links")) {
                buttons.push(json!({ "label": "Partie en direct (OP.GG)", "url": format!("{u}/ingame") }));
            }
        }
        _ => return None,
    }
    // Discord n'affiche que deux boutons : le second est toujours le site de Hextech
    if let Some(u) = me.opgg.as_ref().filter(|_| show("links") && buttons.is_empty()) {
        buttons.push(json!({ "label": "Profil OP.GG", "url": u }));
    }
    buttons.push(json!({ "label": "Obtenir Hextech", "url": "https://jiromk.github.io/Hextech/" }));

    let mut assets = json!({ "large_image": large.0, "large_text": large.1 });
    if let Some((text, crest)) = me.rank.as_ref().filter(|_| show("rank")) {
        assets["small_image"] = json!(crest);
        assets["small_text"] = json!(text);
    }
    let mut act = json!({ "type": 0, "details": details, "assets": assets });
    if !state.is_empty() {
        act["state"] = json!(state);
    }
    if let Some(s) = start {
        act["timestamps"] = json!({ "start": s });
    }
    act["buttons"] = json!(buttons);
    Some(act)
}

// ---------------------------------------------------------------- boucle

/// Met à jour le statut toutes les 10 s (Discord limite à 5 mises à jour / 20 s).
/// Sans activité, la connexion est fermée, ce qui efface le statut.
pub fn start() {
    tauri::async_runtime::spawn(async {
        let mut pipe: Option<NamedPipeClient> = None;
        let mut last: Option<Value> = None;
        let mut clock = Clock { key: String::new(), start: 0 };
        loop {
            let cfg = read_cfg();
            let (on, hide) = {
                let o = ov().lock().unwrap();
                (o.discord_rpc && !cfg.client_id.is_empty(), o.discord_hide.clone())
            };
            let act = if on { build_activity(&mut clock, &cfg, &hide).await } else { None };
            match act {
                None => {
                    pipe = None;
                    last = None;
                    clock.key.clear();
                }
                Some(a) if last.as_ref() != Some(&a) => {
                    if pipe.is_none() {
                        pipe = connect(&cfg.client_id).await;
                    }
                    if let Some(p) = pipe.as_mut() {
                        if set_activity(p, &a).await.is_ok() {
                            last = Some(a);
                        } else {
                            pipe = None;
                            last = None;
                        }
                    }
                }
                _ => {}
            }
            tokio::time::sleep(std::time::Duration::from_secs(10)).await;
        }
    });
}
