//! Gestionnaire de comptes compatible LeagueAccounts + connexion automatique au Riot Client + suivi LP
//! (port de accounts.js, lp-tracker.js et des gestionnaires IPC correspondants de main.js).
//!
//! Fichiers (identiques à la version Electron) :
//! - %APPDATA%\LeagueAccounts\league_accounts.json (partagé avec LeagueAccounts : tous les champs sont conservés)
//! - %APPDATA%\Hextech\league_accounts.backup.json, %APPDATA%\Hextech\lp-history.json
//! - %APPDATA%\Hextech\bin\wincred-helper-v7.exe (helper Win32 : Gestionnaire d'identification, UI Automation)
//!
//! Pour les tests uniquement : la variable d'environnement HEXTECH_DATA_ROOT remplace %APPDATA% pour ce module.

#[path = "lp_tracker.rs"]
mod lp_tracker;

use crate::common::{http_insecure, read_json, roaming_dir, CmdResult};
use serde_json::{json, Map, Value};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const HELPER_NAME: &str = "wincred-helper-v7.exe";
static HELPER_BYTES: &[u8] = include_bytes!("../resources/wincred-helper-v7.exe");

const REGIONS: [(&str, &str); 17] = [
    ("euw", "EUW"), ("eune", "EUNE"), ("na", "NA"), ("kr", "KR"), ("br", "BR"), ("lan", "LAN"), ("las", "LAS"),
    ("oce", "OCE"), ("tr", "TR"), ("ru", "RU"), ("jp", "JP"), ("ph", "PH"), ("sg", "SG"), ("th", "TH"),
    ("tw", "TW"), ("vn", "VN"), ("me", "ME"),
];

fn region_display(reg: &str) -> String {
    REGIONS.iter().find(|r| r.0 == reg).map(|r| r.1.to_string()).unwrap_or_else(|| reg.to_uppercase())
}

// ---------------------------------------------------------------- sémantique JS

/// Valeur « vraie » au sens JS (`undefined` = None).
fn truthy(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::Number(n)) => n.as_f64().is_some_and(|f| f != 0.0 && !f.is_nan()),
        Some(Value::String(s)) => !s.is_empty(),
        Some(_) => true,
    }
}

/// `v == null`
fn nullish(v: Option<&Value>) -> bool {
    matches!(v, None | Some(Value::Null))
}

fn js_num_string(f: f64) -> String {
    if f.is_nan() {
        "NaN".into()
    } else if f.is_infinite() {
        if f > 0.0 { "Infinity".into() } else { "-Infinity".into() }
    } else if f.fract() == 0.0 && f.abs() < 1e21 {
        format!("{}", f as i128)
    } else {
        format!("{f}")
    }
}

/// `String(v)`
fn js_string(v: Option<&Value>) -> String {
    match v {
        None => "undefined".into(),
        Some(Value::Null) => "null".into(),
        Some(Value::Bool(b)) => b.to_string(),
        Some(Value::Number(n)) => match (n.as_i64(), n.as_f64()) {
            (Some(i), _) => i.to_string(),
            (_, Some(f)) => js_num_string(f),
            _ => n.to_string(),
        },
        Some(Value::String(s)) => s.clone(),
        Some(Value::Array(a)) => a
            .iter()
            .map(|x| if x.is_null() { String::new() } else { js_string(Some(x)) })
            .collect::<Vec<_>>()
            .join(","),
        Some(Value::Object(_)) => "[object Object]".into(),
    }
}

fn is_js_space(c: char) -> bool {
    matches!(
        c,
        '\t' | '\n' | '\u{b}' | '\u{c}' | '\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}'
            | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}'
    )
}

/// `s.trim()`
fn js_trim(s: &str) -> &str {
    s.trim_matches(is_js_space)
}

/// `Number(v)`
fn js_number(v: Option<&Value>) -> f64 {
    match v {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Bool(b)) => *b as u8 as f64,
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::String(s)) => {
            let t = js_trim(s);
            if t.is_empty() {
                0.0
            } else {
                t.parse::<f64>().ok().filter(|_| !t.contains(|c: char| c.is_ascii_alphabetic() && c != 'e' && c != 'E')).unwrap_or(f64::NAN)
            }
        }
        Some(_) => f64::NAN,
    }
}

/// `parseInt(v, 10)` (None = NaN)
fn js_parse_int(v: Option<&Value>) -> Option<i64> {
    let s = js_string(v);
    let t = js_trim(&s);
    let (neg, rest) = match t.as_bytes().first() {
        Some(b'-') => (true, &t[1..]),
        Some(b'+') => (false, &t[1..]),
        _ => (false, t),
    };
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    if digits.is_empty() {
        return None;
    }
    let n = digits.parse::<i64>().unwrap_or(i64::MAX);
    Some(if neg { -n } else { n })
}

/// Nombre JSON tel que l'écrirait JSON.stringify (entier si possible, null si NaN/Infinity).
fn num(f: f64) -> Value {
    if f.is_finite() && f.fract() == 0.0 && f.abs() < 9.0e15 {
        json!(f as i64)
    } else {
        serde_json::Number::from_f64(f).map(Value::Number).unwrap_or(Value::Null)
    }
}

fn now_ms() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

/// `cleanText(s)` : retire les marques d'isolation bidirectionnelle (U+2066–U+2069) et les espaces.
fn clean_text(v: Option<&Value>) -> String {
    let s = if nullish(v) { String::new() } else { js_string(v) };
    let s: String = s.chars().filter(|c| !('\u{2066}'..='\u{2069}').contains(c)).collect();
    js_trim(&s).to_string()
}

/// `String(region || 'euw').toLowerCase()`
fn reg_of(v: Option<&Value>) -> String {
    if truthy(v) { js_string(v).to_lowercase() } else { "euw".into() }
}

/// Clé `${region}:${account_id}` d'un compte brut.
fn acc_key(a: &Value) -> String {
    format!("{}:{}", reg_of(a.get("region")), js_string(a.get("account_id")))
}

/// Remplace (ou retire si `undefined`) une propriété, comme `{ ...obj, key: v }` suivi de JSON.stringify.
fn set_prop(o: &mut Value, key: &str, v: Option<Value>) {
    if let Some(m) = o.as_object_mut() {
        match v {
            Some(v) => {
                m.insert(key.into(), v);
            }
            None => {
                m.shift_remove(key);
            }
        }
    }
}

// ---------------------------------------------------------------- dossiers

fn data_root() -> PathBuf {
    std::env::var_os("HEXTECH_DATA_ROOT").map(PathBuf::from).unwrap_or_else(roaming_dir)
}
fn user_data_dir() -> PathBuf {
    crate::common::app_dir(&data_root())
}
fn la_dir() -> PathBuf {
    data_root().join("LeagueAccounts")
}
fn accounts_path() -> PathBuf {
    la_dir().join("league_accounts.json")
}
fn backup_path() -> PathBuf {
    user_data_dir().join("league_accounts.backup.json")
}

// ---------------------------------------------------------------- helper Win32

/// Extrait le helper embarqué dans %APPDATA%\Hextech\bin (sauf si une copie identique existe déjà).
fn ensure_helper() -> Result<PathBuf, String> {
    static READY: OnceLock<PathBuf> = OnceLock::new();
    if let Some(p) = READY.get() {
        return Ok(p.clone());
    }
    let dir = user_data_dir().join("bin");
    let exe = dir.join(HELPER_NAME);
    let identical = std::fs::read(&exe).is_ok_and(|b| b == HELPER_BYTES);
    if !identical {
        let written = std::fs::create_dir_all(&dir).and_then(|_| {
            let tmp = dir.join(format!("{HELPER_NAME}.tmp"));
            std::fs::write(&tmp, HELPER_BYTES)?;
            std::fs::rename(&tmp, &exe)
        });
        if let Err(e) = written {
            if !exe.exists() {
                return Err(format!("Installation du helper Win32 impossible : {e}"));
            }
        }
    }
    let _ = READY.set(exe.clone());
    Ok(exe)
}

/// Envoie une commande JSON au helper (stdin) et lit sa réponse JSON (stdout).
async fn call_helper(payload: Value) -> CmdResult {
    use tokio::io::AsyncWriteExt;
    let exe = tokio::task::spawn_blocking(ensure_helper).await.map_err(|e| e.to_string())??;
    let mut child = tokio::process::Command::new(exe)
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| e.to_string())?;
    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(format!("{payload}\n").as_bytes()).await;
    }
    let output = child.wait_with_output().await.map_err(|e| e.to_string())?;
    let out = String::from_utf8_lossy(&output.stdout).to_string();
    let err = String::from_utf8_lossy(&output.stderr).to_string();
    if !output.status.success() && out.is_empty() {
        return Err(if err.is_empty() { format!("Helper code {}", output.status.code().unwrap_or(-1)) } else { err });
    }
    serde_json::from_str(js_trim(&out)).map_err(|_| {
        if !err.is_empty() {
            err
        } else if !out.is_empty() {
            out
        } else {
            "Réponse helper invalide".into()
        }
    })
}

struct CredTargets {
    primary: String,
    fallback: String,
    user: String,
}

fn cred_targets(region: Option<&Value>, account_id: &str) -> CredTargets {
    let reg = reg_of(region);
    CredTargets {
        primary: format!("{reg}:{account_id}@LeagueAccounts"),
        fallback: format!("{account_id}@LeagueAccounts"),
        user: format!("{reg}:{account_id}"),
    }
}

// ---------------------------------------------------------------- fichier LeagueAccounts

/// Verrou des sections lecture → écriture synchrones (atomiques en JS).
static FILE_LOCK: Mutex<()> = Mutex::new(());

fn read_raw_accounts() -> Result<Vec<Value>, String> {
    let path = accounts_path();
    if !path.exists() {
        return Ok(Vec::new());
    }
    let txt = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let raw: Value = serde_json::from_str(&txt).map_err(|e| format!("league_accounts.json invalide : {e}"))?;
    match raw {
        Value::Array(a) => Ok(a),
        Value::Object(mut o) => match o.remove("accounts") {
            None | Some(Value::Null) => Ok(Vec::new()),
            Some(Value::Array(a)) => Ok(a),
            Some(_) => Err("league_accounts.json invalide".into()),
        },
        _ => Err("league_accounts.json invalide".into()),
    }
}

fn write_raw_accounts(list: &[Value]) -> Result<(), String> {
    let run = || -> std::io::Result<()> {
        std::fs::create_dir_all(la_dir())?;
        let (path, backup) = (accounts_path(), backup_path());
        if path.exists() && !backup.exists() {
            if let Some(d) = backup.parent() {
                std::fs::create_dir_all(d)?;
            }
            std::fs::copy(&path, &backup)?;
        }
        let tmp = la_dir().join("league_accounts.json.tmp");
        std::fs::write(&tmp, serde_json::to_string_pretty(list).unwrap_or_default())?;
        std::fs::rename(&tmp, &path)
    };
    run().map_err(|e| e.to_string())
}

fn find_raw(list: &[Value], region: Option<&Value>, account_id: &str) -> Option<usize> {
    let key = format!("{}:{account_id}", reg_of(region));
    list.iter().position(|a| acc_key(a) == key)
}

// ---------------------------------------------------------------- gestion des comptes

async fn list_accounts() -> Result<Vec<Value>, String> {
    let list = read_raw_accounts()?;
    let mut targets = Vec::new();
    for a in &list {
        let t = cred_targets(a.get("region"), &js_string(a.get("account_id")));
        targets.push(t.primary);
        targets.push(t.fallback);
    }
    let mut checks = Vec::new();
    if !targets.is_empty() {
        let res = call_helper(json!({ "cmd": "check", "targets": targets })).await.unwrap_or(json!({ "results": [] }));
        checks = res.get("results").and_then(Value::as_array).cloned().unwrap_or_default();
    }
    Ok(list
        .iter()
        .enumerate()
        .map(|(idx, a)| {
            let clean_name = clean_text(a.get("name"));
            let mut parts = clean_name.split('#');
            let game_name = parts.next().unwrap_or("").to_string();
            let tag_line = parts.next().unwrap_or("").to_string();
            let region = reg_of(a.get("region"));
            let or = |k: &str, d: Value| if truthy(a.get(k)) { a[k].clone() } else { d };
            let nn = |k: &str, d: Value| if nullish(a.get(k)) { d } else { a[k].clone() };
            let mut o = Map::new();
            if let Some(id) = a.get("account_id") {
                o.insert("account_id".into(), id.clone());
            }
            o.insert("name".into(), json!(clean_name));
            o.insert("gameName".into(), json!(game_name));
            o.insert("tagLine".into(), json!(tag_line));
            o.insert("riot_id_not_found".into(), json!(truthy(a.get("riot_id_not_found"))));
            o.insert("region".into(), json!(region));
            o.insert("region_display".into(), or("region_display", json!(region_display(&region))));
            o.insert("description".into(), nn("description", json!("")));
            o.insert("tier".into(), or("tier", json!("Unranked")));
            o.insert("division".into(), nn("division", json!("")));
            o.insert("lp".into(), nn("lp", json!("")));
            o.insert("level".into(), nn("level", json!("")));
            o.insert("reached_last_season".into(), or("reached_last_season", json!("Unranked")));
            o.insert("finished_last_season".into(), or("finished_last_season", json!("Unranked")));
            o.insert("tft".into(), nn("tft", json!({ "tier": "Unranked", "division": "", "lp": "", "last_set": "Unranked" })));
            o.insert("rank_provenance".into(), nn("rank_provenance", Value::Null));
            o.insert("hasPassword".into(), json!(truthy(checks.get(idx * 2)) || truthy(checks.get(idx * 2 + 1))));
            Value::Object(o)
        })
        .collect())
}

async fn save_account(d: &Value) -> Result<Vec<Value>, String> {
    let clean_id = clean_text(d.get("account_id"));
    if clean_id.is_empty() {
        return Err("L'identifiant de connexion Riot est requis.".into());
    }
    let reg = reg_of(d.get("region"));
    let clean_riot_id = clean_text(d.get("name"));
    let original_key_str = d.get("originalKey").and_then(Value::as_str).filter(|k| !k.is_empty());
    let mut list = read_raw_accounts()?;

    let target_key = format!("{reg}:{clean_id}");
    let existing_idx = original_key_str.and_then(|k| list.iter().position(|a| acc_key(a) == k));
    let dup_idx = list.iter().position(|a| acc_key(a) == target_key);
    if dup_idx.is_some() && dup_idx != existing_idx {
        return Err("Ce compte existe déjà dans cette région.".into());
    }

    let base = match existing_idx {
        Some(i) => list[i].clone(),
        None => json!({
            "account_id": clean_id,
            "name": clean_riot_id,
            "riot_id_not_found": false,
            "region": reg,
            "region_display": region_display(&reg),
            "description": "",
            "tier": "Unranked",
            "division": "",
            "lp": "",
            "level": "",
            "reached_last_season": "Unranked",
            "finished_last_season": "Unranked",
            "tft": { "tier": "Unranked", "division": "", "lp": "", "last_set": "Unranked" },
            "rank_provenance": null,
            "tft_provenance": null,
            "skip_profile_update": false,
        }),
    };

    let riot_id_changed = clean_text(base.get("name")).to_lowercase() != clean_riot_id.to_lowercase();
    let mut updated = base;
    let description = if nullish(d.get("description")) { String::new() } else { js_string(d.get("description")) };
    set_prop(&mut updated, "account_id", Some(json!(clean_id)));
    set_prop(&mut updated, "name", Some(json!(clean_riot_id)));
    set_prop(&mut updated, "region", Some(json!(reg)));
    set_prop(&mut updated, "region_display", Some(json!(region_display(&reg))));
    set_prop(&mut updated, "description", Some(json!(js_trim(&description))));
    if riot_id_changed {
        for (k, v) in [("tier", json!("Unranked")), ("division", json!("")), ("lp", json!("")), ("level", json!("")), ("riot_id_not_found", json!(false))] {
            set_prop(&mut updated, k, Some(v));
        }
    }

    match existing_idx {
        Some(i) => {
            if let Some(ok) = original_key_str.filter(|k| *k != target_key) {
                let (old_reg, old_rest) = ok.split_once(':').unwrap_or((ok, ""));
                let old_t = cred_targets(Some(&json!(old_reg)), old_rest);
                let _ = call_helper(json!({ "cmd": "delete", "target": old_t.primary, "fallback": old_t.fallback })).await;
            }
            list[i] = updated;
        }
        None => list.push(updated),
    }

    if let Some(pw) = d.get("password").and_then(Value::as_str).filter(|p| !p.is_empty()) {
        let t = cred_targets(Some(&json!(reg)), &clean_id);
        let res = call_helper(json!({ "cmd": "set", "target": t.primary, "user": t.user, "password": pw })).await?;
        if !truthy(res.get("ok")) {
            return Err("Échec d'écriture dans le Gestionnaire d'identification Windows.".into());
        }
    }

    write_raw_accounts(&list)?;

    if clean_riot_id.contains('#') && (existing_idx.is_none() || riot_id_changed) {
        let _ = refresh_account_rank(Some(&json!(reg)), Some(&json!(clean_id))).await;
    }
    list_accounts().await
}

async fn bulk_add_accounts(d: &Value) -> Result<Value, String> {
    let reg = reg_of(d.get("region"));
    let lines = if nullish(d.get("lines")) { String::new() } else { js_string(d.get("lines")) };
    let mut added = 0;
    for line in lines.split('\n').map(|l| js_trim(l.strip_suffix('\r').unwrap_or(l))).filter(|l| !l.is_empty()) {
        let parts: Vec<&str> = line.split("--").map(js_trim).collect();
        if parts.len() < 2 {
            continue;
        }
        let has_riot_id = parts.len() >= 3;
        let name = if has_riot_id { parts[1] } else { "" };
        let password = if has_riot_id { parts[2] } else { parts[1] };
        if parts[0].is_empty() {
            continue;
        }
        let _ = save_account(&json!({ "account_id": parts[0], "name": name, "region": reg, "description": "", "password": password })).await;
        added += 1;
    }
    Ok(json!({ "added": added, "accounts": list_accounts().await? }))
}

async fn delete_account(d: &Value) -> Result<Vec<Value>, String> {
    let account_id = js_string(d.get("account_id"));
    let key = format!("{}:{account_id}", reg_of(d.get("region")));
    {
        let _g = FILE_LOCK.lock().unwrap();
        let list: Vec<Value> = read_raw_accounts()?.into_iter().filter(|a| acc_key(a) != key).collect();
        write_raw_accounts(&list)?;
    }
    let t = cred_targets(d.get("region"), &account_id);
    let _ = call_helper(json!({ "cmd": "delete", "target": t.primary, "fallback": t.fallback })).await;
    list_accounts().await
}

static CLIPBOARD_GEN: AtomicU64 = AtomicU64::new(0);

async fn copy_password(d: &Value) -> CmdResult {
    let t = cred_targets(d.get("region"), &js_string(d.get("account_id")));
    let res = call_helper(json!({ "cmd": "copy_secret", "target": t.primary, "fallback": t.fallback })).await?;
    if !truthy(res.get("ok")) {
        return Err("Aucun mot de passe enregistré pour ce compte.".into());
    }
    // Vide le presse-papiers 30 s plus tard (le dernier appel l'emporte)
    let gen = CLIPBOARD_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(30)).await;
        if CLIPBOARD_GEN.load(Ordering::SeqCst) == gen {
            let _ = call_helper(json!({ "cmd": "clear_clipboard" })).await;
        }
    });
    Ok(json!(true))
}

async fn refresh_account_rank(region: Option<&Value>, account_id: Option<&Value>) -> Result<Vec<Value>, String> {
    let account_id = js_string(account_id);
    let list = read_raw_accounts()?;
    let idx = find_raw(&list, region, &account_id).ok_or("Compte introuvable.")?;
    let acc = list[idx].clone();
    let clean_name = clean_text(acc.get("name"));
    if !clean_name.contains('#') {
        return Err("Renseigne un Riot ID (Nom#TAG) pour actualiser le rang.".into());
    }
    let mut parts = clean_name.split('#');
    let (game_name, tag_line) = (parts.next().unwrap_or(""), parts.next().unwrap_or(""));
    let prof_region = if truthy(acc.get("region")) { js_string(acc.get("region")) } else { "euw".into() };
    match crate::opgg::get_summoner_profile(game_name, tag_line, &prof_region).await {
        Ok(prof) => {
            let pick = |a: &str, b: &str| {
                if truthy(prof.get(a)) { prof.get(a).cloned() } else { acc.get(b).cloned() }
            };
            let mut next = acc.clone();
            set_prop(&mut next, "name", prof.get("name").cloned());
            set_prop(&mut next, "riot_id_not_found", Some(json!(false)));
            set_prop(&mut next, "tier", prof.get("tier").cloned());
            set_prop(&mut next, "division", prof.get("division").cloned());
            set_prop(&mut next, "lp", prof.get("lp").cloned());
            set_prop(&mut next, "level", pick("level", "level"));
            set_prop(&mut next, "finished_last_season", pick("finished_last_season", "finished_last_season"));
            let reached = acc.get("reached_last_season").filter(|v| truthy(Some(v)) && v.as_str() != Some("Unranked"));
            let reached = match reached {
                Some(v) => v.clone(),
                None if truthy(prof.get("finished_last_season")) => prof["finished_last_season"].clone(),
                None => json!("Unranked"),
            };
            set_prop(&mut next, "reached_last_season", Some(reached));
            let mut prov = Map::new();
            prov.insert("source".into(), json!("OP.GG"));
            prov.insert("fetchedAt".into(), json!(now_ms()));
            if let Some(v) = prof.get("sourceUpdatedAt") {
                prov.insert("sourceUpdatedAt".into(), v.clone());
            }
            prov.insert("freshness".into(), json!("fresh"));
            prov.insert("freshUntil".into(), json!(now_ms() + 15 * 60_000));
            prov.insert("renewalAttempted".into(), json!(true));
            prov.insert("renewalSucceeded".into(), json!(true));
            prov.insert("error".into(), Value::Null);
            set_prop(&mut next, "rank_provenance", Some(Value::Object(prov)));
            let mut list = list;
            list[idx] = next;
            write_raw_accounts(&list)?;
        }
        Err(e) => {
            if e.contains("introuvable") {
                let mut next = acc;
                set_prop(&mut next, "riot_id_not_found", Some(json!(true)));
                let mut list = list;
                list[idx] = next;
                write_raw_accounts(&list)?;
            }
            return Err(e);
        }
    }
    list_accounts().await
}

async fn refresh_all_ranks(on_progress: impl Fn(Value)) -> Result<Vec<Value>, String> {
    let list = read_raw_accounts()?;
    let total = list.len();
    for (i, a) in list.iter().enumerate() {
        if clean_text(a.get("name")).contains('#') {
            let _ = refresh_account_rank(a.get("region"), a.get("account_id")).await;
        }
        on_progress(json!({ "done": i + 1, "total": total }));
    }
    list_accounts().await
}

/// `syncLiveSummonerRank({ riotId, tier, division, lp, level })`
fn sync_live_summoner_rank(d: &Value) -> Result<bool, String> {
    let Some(riot_id) = d.get("riotId").and_then(Value::as_str).filter(|s| s.contains('#')) else { return Ok(false) };
    let norm = clean_text(Some(&json!(riot_id))).to_lowercase();
    let _g = FILE_LOCK.lock().unwrap();
    let mut list = read_raw_accounts()?;
    let Some(idx) = list.iter().position(|a| clean_text(a.get("name")).to_lowercase() == norm) else { return Ok(false) };
    let cur = &list[idx];
    let cap_t: Option<Value> = if truthy(d.get("tier")) {
        let t = js_string(d.get("tier"));
        let mut ch = t.chars();
        let first = ch.next().map(|c| c.to_uppercase().collect::<String>()).unwrap_or_default();
        Some(json!(format!("{first}{}", ch.as_str().to_lowercase())))
    } else {
        cur.get("tier").cloned()
    };
    let unranked = cap_t.as_ref().and_then(Value::as_str) == Some("Unranked");
    let next_div = if unranked {
        Some(json!(""))
    } else if !nullish(d.get("division")) {
        d.get("division").cloned()
    } else if !nullish(cur.get("division")) {
        cur.get("division").cloned()
    } else {
        Some(json!(""))
    };
    let next_lp = if unranked {
        Some(json!(""))
    } else if !nullish(d.get("lp")) {
        Some(json!(js_string(d.get("lp"))))
    } else {
        cur.get("lp").cloned()
    };
    let next_lvl = if !nullish(d.get("level")) { Some(json!(js_string(d.get("level")))) } else { cur.get("level").cloned() };

    // `a === b` (les objets ne sont jamais égaux entre eux)
    let strict_eq = |a: Option<&Value>, b: Option<&Value>| match (a, b) {
        (None, None) => true,
        (Some(Value::Number(x)), Some(Value::Number(y))) => x.as_f64() == y.as_f64(),
        (Some(x @ (Value::Null | Value::Bool(_) | Value::String(_))), Some(y)) => x == y,
        _ => false,
    };
    if strict_eq(cur.get("tier"), cap_t.as_ref())
        && strict_eq(cur.get("division"), next_div.as_ref())
        && js_string(cur.get("lp")) == js_string(next_lp.as_ref())
        && js_string(cur.get("level")) == js_string(next_lvl.as_ref())
    {
        return Ok(false);
    }
    let mut next = cur.clone();
    set_prop(&mut next, "tier", cap_t);
    set_prop(&mut next, "division", next_div);
    set_prop(&mut next, "lp", next_lp);
    set_prop(&mut next, "level", next_lvl);
    list[idx] = next;
    write_raw_accounts(&list)?;
    Ok(true)
}

// ---------------------------------------------------------------- API locale du Riot Client

struct RiotLockfile {
    port: u16,
    password: String,
}

fn read_riot_lockfile() -> Option<RiotLockfile> {
    let local = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(|| {
        PathBuf::from(std::env::var_os("USERPROFILE").unwrap_or_default()).join("AppData").join("Local")
    });
    let txt = std::fs::read_to_string(local.join("Riot Games").join("Riot Client").join("Config").join("lockfile")).ok()?;
    let parts: Vec<&str> = txt.trim().split(':').collect();
    if parts.len() < 4 {
        return None;
    }
    let port = parts[2].trim().parse::<u16>().ok().filter(|p| *p != 0)?;
    Some(RiotLockfile { port, password: parts[3].to_string() })
}

struct RiotRes {
    status: u16,
    body: Value,
}

async fn riot_api_request(method: &str, path: &str, body: Option<Value>) -> Option<RiotRes> {
    use base64::Engine;
    let info = read_riot_lockfile()?;
    let auth = base64::engine::general_purpose::STANDARD.encode(format!("riot:{}", info.password));
    let m = reqwest::Method::from_bytes(method.as_bytes()).ok()?;
    let mut req = http_insecure()
        .request(m, format!("https://127.0.0.1:{}{path}", info.port))
        .timeout(Duration::from_millis(2500))
        .header("Authorization", format!("Basic {auth}"))
        .header("Accept", "application/json");
    if let Some(b) = body {
        req = req.header("Content-Type", "application/json").body(b.to_string());
    }
    let res = req.send().await.ok()?;
    let status = res.status().as_u16();
    let text = res.text().await.ok()?;
    let body = if text.is_empty() { Value::Null } else { serde_json::from_str(&text).unwrap_or(Value::Null) };
    Some(RiotRes { status, body })
}

#[derive(PartialEq, Clone, Copy)]
enum SessionKind {
    Unavailable,
    SignedIn,
    SignedOut,
    Interaction,
    Starting,
}

impl SessionKind {
    fn label(self) -> &'static str {
        match self {
            SessionKind::Unavailable => "Riot Client ne répond pas encore",
            SessionKind::SignedIn => "un compte est connecté",
            SessionKind::SignedOut => "aucun compte connecté",
            SessionKind::Interaction => "Riot Client attend une action (validation, conditions, 2FA)",
            SessionKind::Starting => "Riot Client démarre",
        }
    }
}

struct SessionState {
    kind: SessionKind,
    action_required: bool,
    ready_for_game: bool,
}

async fn read_riot_session_state() -> SessionState {
    let st = |kind| SessionState { kind, action_required: false, ready_for_game: false };
    let Some(res) = riot_api_request("GET", "/player-session-lifecycle/v1/session", None).await else {
        return st(SessionKind::Unavailable);
    };
    let b = &res.body;
    if res.status != 200 || !truthy(Some(b)) {
        return st(SessionKind::Unavailable);
    }
    if b.get("puuid").and_then(Value::as_str).is_some_and(|p| !p.is_empty()) {
        let action_required = truthy(b.get("actionRequired"));
        return SessionState {
            kind: SessionKind::SignedIn,
            action_required,
            ready_for_game: b.get("loginState").and_then(Value::as_str) == Some("PendingProductContext") && !action_required,
        };
    }
    if b.get("loginState").and_then(Value::as_str) == Some("PendingLoginStrategy") {
        return st(SessionKind::SignedOut);
    }
    if truthy(b.get("actionRequired")) {
        return st(SessionKind::Interaction);
    }
    st(SessionKind::Starting)
}

fn parse_user_info(res: &RiotRes) -> Option<Value> {
    match res.body.get("userInfo")? {
        Value::String(s) => serde_json::from_str(s).ok(),
        v => Some(v.clone()),
    }
}

async fn read_riot_signed_in_username() -> Option<String> {
    let res = riot_api_request("GET", "/rso-auth/v1/authorization/userinfo", None).await?;
    if res.status != 200 || !truthy(Some(&res.body)) {
        return None;
    }
    parse_user_info(&res)?.get("username").and_then(Value::as_str).filter(|s| !s.is_empty()).map(String::from)
}

async fn align_riot_league_region() {
    let (u, cur, reg) = tokio::join!(
        riot_api_request("GET", "/rso-auth/v1/authorization/userinfo", None),
        riot_api_request("GET", "/riotclient/region-locale", None),
        riot_api_request("GET", "/data-store/v1/system-settings/region_data", None),
    );
    let (Some(u), Some(cur), Some(reg)) = (u, cur, reg) else { return };
    if u.status != 200 || cur.status != 200 || reg.status != 200 {
        return;
    }
    let info = if u.body.get("userInfo").is_some_and(Value::is_string) {
        match parse_user_info(&u) {
            Some(i) => i,
            None => return,
        }
    } else {
        u.body.get("userInfo").cloned().unwrap_or(Value::Null)
    };
    let cur_region = cur.body.get("region").cloned();
    let regions = if nullish(Some(&reg.body)) { json!({}) } else { reg.body.clone() };
    let rso_of = |k: &Value| regions.get(js_string(Some(k))).and_then(|r| r.get("rso_platform_id")).cloned();

    let mut candidates = vec![info.get("lol").cloned().unwrap_or(Value::Null)];
    if let Some(arr) = info.get("lol_region").and_then(Value::as_array) {
        candidates.extend(arr.iter().cloned());
    }
    let platforms: Vec<Value> = candidates
        .into_iter()
        .filter(|x| truthy(Some(x)) && x.get("active") != Some(&json!(false)) && truthy(x.get("cpid")))
        .map(|x| x["cpid"].clone())
        .collect();
    if platforms.is_empty() {
        return;
    }
    if let Some(cr) = cur_region.as_ref().filter(|c| truthy(Some(c))) {
        if let Some(p) = rso_of(cr).filter(|p| truthy(Some(p))) {
            if platforms.contains(&p) {
                return;
            }
        }
    }
    let target = &platforms[0];
    let new_region = if truthy(rso_of(target).as_ref()) {
        Some(target.clone())
    } else {
        regions
            .as_object()
            .and_then(|o| o.iter().find(|(_, v)| v.get("rso_platform_id") == Some(target)).map(|(k, _)| json!(k)))
    };
    if let Some(nr) = new_region.filter(|n| truthy(Some(n)) && Some(n) != cur_region.as_ref()) {
        let mut body = Map::new();
        body.insert("region".into(), nr);
        if let Some(l) = cur.body.get("locale") {
            body.insert("locale".into(), l.clone());
        }
        riot_api_request("PUT", "/riotclient/region-locale", Some(Value::Object(body))).await;
    }
}

// ---------------------------------------------------------------- processus Riot / League

fn find_riot_services_path() -> Option<PathBuf> {
    let installs = crate::common::program_data_dir().join("Riot Games").join("RiotClientInstalls.json");
    if let Some(j) = read_json(&installs) {
        for k in ["rc_default", "rc_live"] {
            if let Some(p) = j.get(k).and_then(Value::as_str).filter(|p| !p.is_empty()) {
                let p = PathBuf::from(p.replace('/', "\\"));
                if p.exists() {
                    return Some(p);
                }
            }
        }
    }
    let fallback = PathBuf::from("C:\\Riot Games\\Riot Client\\RiotClientServices.exe");
    fallback.exists().then_some(fallback)
}

fn list_processes() -> HashSet<String> {
    crate::winutil::list_processes().into_iter().map(|(_, n)| n.to_lowercase()).collect()
}

async fn kill_process_names(names: &[&str], force: bool) {
    let mut args: Vec<&str> = if force { vec!["/F", "/T"] } else { vec!["/T"] };
    for n in names {
        args.push("/IM");
        args.push(n);
    }
    let _ = tokio::process::Command::new("taskkill.exe")
        .args(&args)
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .creation_flags(CREATE_NO_WINDOW)
        .status()
        .await;
}

async fn sleep(ms: u64) {
    tokio::time::sleep(Duration::from_millis(ms)).await;
}

const LEAGUE_PROCS: [&str; 4] = ["LeagueClient.exe", "LeagueClientUx.exe", "LeagueClientUxRender.exe", "League of Legends.exe"];

fn league_running(procs: &HashSet<String>) -> bool {
    LEAGUE_PROCS.iter().any(|p| procs.contains(&p.to_lowercase()))
}

async fn close_league_processes() -> bool {
    kill_process_names(&LEAGUE_PROCS, false).await;
    for i in 0..16 {
        sleep(350).await;
        if !league_running(&list_processes()) {
            return true;
        }
        if i == 6 {
            kill_process_names(&LEAGUE_PROCS, true).await;
        }
    }
    !league_running(&list_processes())
}

fn spawn_riot_client_ui(services: &Path) {
    use std::os::windows::process::CommandExt;
    const DETACHED_PROCESS: u32 = 0x0000_0008;
    const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
    let _ = std::process::Command::new(services)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .creation_flags(DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP)
        .spawn();
}

// ---------------------------------------------------------------- fenêtre principale (getCoverBounds / keepAppOnTop)

/// Position/taille de la fenêtre principale en pixels logiques (équivalent de `win.getBounds()`), sauf si réduite/masquée.
fn cover_bounds() -> Option<(i64, i64, i64, i64)> {
    let w = crate::overlay::app().get_webview_window("main")?;
    if w.is_minimized().unwrap_or(false) || !w.is_visible().unwrap_or(true) {
        return None;
    }
    let sf = w.scale_factor().ok()?;
    let pos = w.outer_position().ok()?.to_logical::<f64>(sf);
    let size = w.outer_size().ok()?.to_logical::<f64>(sf);
    Some((pos.x.round() as i64, pos.y.round() as i64, size.width.round() as i64, size.height.round() as i64))
}

/// Remet Hextech au-dessus du Riot Client sans lui donner le focus (équivalent de `win.moveTop()`).
fn keep_app_on_top() {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, HWND_TOP, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE};
    let Some(w) = crate::overlay::app().get_webview_window("main") else { return };
    if w.is_minimized().unwrap_or(false) {
        return;
    }
    if let Ok(h) = w.hwnd() {
        unsafe {
            let _ = SetWindowPos(HWND(h.0 as *mut _), HWND_TOP, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
    }
}

/// Ajoute `tuck` (+ coordonnées de la fenêtre Hextech) à une commande du helper.
fn with_tuck(mut payload: Value) -> Value {
    let o = payload.as_object_mut().unwrap();
    o.insert("tuck".into(), json!(true));
    if let Some((x, y, w, h)) = cover_bounds().filter(|b| b.2 != 0 && b.3 != 0) {
        o.insert("coverX".into(), json!(x));
        o.insert("coverY".into(), json!(y));
        o.insert("coverW".into(), json!(w));
        o.insert("coverH".into(), json!(h));
    }
    payload
}

/// Lit le Riot ID du compte connecté au client LoL (`Nom#TAG`), s'il est ouvert.
async fn read_connected_summoner() -> Option<String> {
    let lcu = crate::champselect::lcu();
    if !lcu.connected() {
        return None;
    }
    let me = lcu.get("/lol-summoner/v1/current-summoner").await.ok()?;
    truthy(me.get("gameName")).then(|| format!("{}#{}", js_string(me.get("gameName")), js_string(me.get("tagLine"))))
}

// ---------------------------------------------------------------- connexion automatique

static LOGIN_TOKEN: Mutex<Option<Arc<AtomicBool>>> = Mutex::new(None);

/// Journal de la dernière tentative de connexion, montré quand elle échoue.
/// Jamais d'identifiant de connexion ni de mot de passe : seulement le Riot ID public.
static LOGIN_LOG: Mutex<Option<(Instant, Vec<String>)>> = Mutex::new(None);

fn log_start() {
    *LOGIN_LOG.lock().unwrap() = Some((Instant::now(), Vec::new()));
}

fn log(msg: impl AsRef<str>) {
    if let Some((start, lines)) = LOGIN_LOG.lock().unwrap().as_mut() {
        lines.push(format!("{:>5.1} s  {}", start.elapsed().as_secs_f32(), msg.as_ref()));
    }
}

/// Note l'état de la session Riot quand il change.
fn log_session(seen: &mut Option<SessionKind>, kind: SessionKind) {
    if *seen != Some(kind) {
        *seen = Some(kind);
        log(format!("Session Riot : {}", kind.label()));
    }
}

fn riot_procs() -> String {
    let mut v: Vec<String> = list_processes().into_iter().filter(|p| p.contains("riot") || p.contains("league")).collect();
    v.sort();
    if v.is_empty() { "aucun".into() } else { v.join(", ") }
}

fn helper_code_label(code: &str) -> String {
    let text = match code {
        "window_not_ready" => "fenêtre Riot Client introuvable",
        "form_not_ready" => "fenêtre trouvée, mais les champs de connexion ne sont pas affichés",
        "pattern_unavailable" => "champs trouvés, mais Windows UI Automation ne peut pas y écrire",
        "submit_not_found" => "champs remplis, mais bouton de validation introuvable",
        "no_password" => "aucun mot de passe enregistré dans le Gestionnaire d'identification",
        _ => "réponse inattendue du helper",
    };
    format!("{text} ({code})")
}

fn cancelled(token: Option<&AtomicBool>) -> bool {
    token.is_some_and(|t| t.load(Ordering::SeqCst))
}

fn dir_string(services: &Path) -> String {
    services.parent().map(|p| p.to_string_lossy().to_string()).unwrap_or_default()
}

async fn preflight_login(d: &Value, current_summoner: Option<String>) -> CmdResult {
    find_riot_services_path().ok_or("Riot Client introuvable sur ce PC.")?;
    let account_id = js_string(d.get("account_id"));
    let t = cred_targets(d.get("region"), &account_id);
    let check = call_helper(json!({ "cmd": "check", "targets": [t.primary, t.fallback] })).await?;
    let results = check.get("results");
    if !truthy(results.and_then(|r| r.get(0))) && !truthy(results.and_then(|r| r.get(1))) {
        return Err("Aucun mot de passe enregistré pour ce compte. Clique sur « ⋯ → Modifier » pour enregistrer le mot de passe.".into());
    }

    let list = read_raw_accounts()?;
    let clean_riot_id = clean_text(find_raw(&list, d.get("region"), &account_id).and_then(|i| list[i].get("name")));

    let procs = list_processes();
    let in_game = procs.contains("league of legends.exe");
    let league_open = in_game || procs.contains("leagueclient.exe") || procs.contains("leagueclientux.exe");

    if league_open {
        let rso_user = read_riot_signed_in_username().await;
        let same_by_lcu = current_summoner
            .as_ref()
            .is_some_and(|c| !c.is_empty() && !clean_riot_id.is_empty() && c.to_lowercase() == clean_riot_id.to_lowercase());
        let same_by_rso = rso_user.is_some_and(|u| u.to_lowercase() == account_id.to_lowercase());
        if same_by_lcu || same_by_rso {
            return Ok(json!({ "alreadySignedIn": true }));
        }
        return Ok(json!({ "needsConfirm": true, "inGame": in_game }));
    }
    Ok(json!({ "ready": true }))
}

async fn submit_credentials_uia(services: &Path, riot_dir: &str, region: Option<&Value>, account_id: &str, token: Option<&AtomicBool>) -> CmdResult {
    let t = cred_targets(region, account_id);
    let mut last_code = String::from("window_not_ready");
    let mut spawned_wake = false;
    let started = Instant::now();
    let mut logged: Option<String> = None;
    let mut attempts = 0;

    for attempt in 0..36 {
        if cancelled(token) {
            return Ok(json!({ "cancelled": true }));
        }
        let res = call_helper(with_tuck(json!({
            "cmd": "fill_and_submit",
            "accountId": account_id,
            "target": t.primary,
            "fallback": t.fallback,
            "riotDir": riot_dir,
        })))
        .await?;

        attempts = attempt + 1;
        if truthy(res.get("ok")) {
            log(format!("Saisie des identifiants, essai {attempts} : formulaire rempli et validé"));
            keep_app_on_top();
            return Ok(json!({ "ok": true }));
        }

        last_code = if truthy(res.get("code")) { js_string(res.get("code")) } else { "unknown".into() };
        if logged.as_deref() != Some(last_code.as_str()) {
            logged = Some(last_code.clone());
            log(format!("Saisie des identifiants, essai {attempts} : {}", helper_code_label(&last_code)));
        }
        if matches!(last_code.as_str(), "no_password" | "pattern_unavailable" | "submit_not_found") {
            break;
        }

        // window_not_ready ou form_not_ready : réveille Riot Client s'il était masqué dans le tray et attend le montage React
        if (last_code == "window_not_ready" && !spawned_wake) || attempt == 7 {
            spawned_wake = true;
            open_riot_window(services).await;
            sleep(220).await;
            keep_app_on_top();
        }
        sleep(380).await;
    }

    log(format!(
        "Saisie abandonnée après {attempts} essai(s) en {:.0} s, dernier état : {}",
        started.elapsed().as_secs_f32(),
        helper_code_label(&last_code)
    ));
    Err(match last_code.as_str() {
        "no_password" => "Aucun mot de passe enregistré pour ce compte.",
        "window_not_ready" => "La fenêtre Riot Client n'est pas apparue à temps.",
        "form_not_ready" => "Le formulaire de connexion Riot Client n'est pas encore prêt.",
        "pattern_unavailable" => "Les champs du Riot Client ne répondent pas à Windows UI Automation.",
        "submit_not_found" => "Bouton de validation introuvable dans Riot Client.",
        _ => "La connexion automatique au Riot Client a échoué.",
    }
    .into())
}

async fn retype_credentials(d: &Value) -> CmdResult {
    let services = find_riot_services_path().ok_or("Riot Client introuvable sur ce PC.")?;
    let riot_dir = dir_string(&services);
    submit_credentials_uia(&services, &riot_dir, d.get("region"), &js_string(d.get("account_id")), None).await
}

/// Demande à Riot Client d'afficher son interface. Une fois masquée par `hide_riot`, sa fenêtre reste figée
/// sur l'ancien compte, invisible pour Windows UI Automation, et relancer RiotClientServices.exe ne la rouvre pas.
/// L'inverse (« hide ») est à éviter : sans jeu lancé, Riot Client passe en arrière-plan et son API ne répond plus.
async fn riot_ux_show() -> bool {
    riot_api_request("POST", "/riot-client-lifecycle/v1/show", None).await.is_some_and(|r| r.status < 300)
}

async fn hide_riot(riot_dir: &str) {
    let _ = call_helper(json!({ "cmd": "hide_riot", "riotDir": riot_dir })).await;
}
async fn show_riot(riot_dir: &str) {
    riot_ux_show().await;
    let _ = call_helper(json!({ "cmd": "show_riot", "riotDir": riot_dir })).await;
}

/// Fait apparaître la fenêtre Riot Client : par son API s'il tourne déjà, sinon en le lançant.
async fn open_riot_window(services: &Path) {
    if riot_ux_show().await {
        log("Demande d'affichage de sa fenêtre envoyée à Riot Client");
    } else {
        log("Riot Client ne répond pas : lancement de RiotClientServices.exe");
        spawn_riot_client_ui(services);
    }
}
async fn clear_form(riot_dir: &str) {
    let _ = call_helper(json!({ "cmd": "clear_form", "riotDir": riot_dir })).await;
}

fn step(name: &str, message: &str) {
    log(message);
    let _ = crate::overlay::app().emit("accounts:loginStep", json!({ "step": name, "message": message }));
}

async fn launch_league_and_verify(services: &Path, riot_dir: &str, account_id: &str, clean_riot_id: &str, token: &AtomicBool) -> CmdResult {
    let tok = Some(token);
    step("launchGame", "Préparation du lancement de League of Legends…");

    // Attend que la session Riot atteigne PendingProductContext (prête à lancer un jeu)
    let ctx_deadline = Instant::now() + Duration::from_secs(60);
    let mut shown_for_action = false;
    let mut seen = None;
    let mut ready = false;
    while Instant::now() < ctx_deadline {
        if cancelled(tok) {
            return Ok(json!({ "cancelled": true }));
        }
        let st = read_riot_session_state().await;
        log_session(&mut seen, st.kind);
        if st.kind == SessionKind::SignedIn && st.ready_for_game {
            ready = true;
            break;
        }
        if (st.kind == SessionKind::Interaction || st.action_required) && !shown_for_action {
            shown_for_action = true;
            spawn_riot_client_ui(services);
            show_riot(riot_dir).await;
            step("launchGame", "Action requise dans Riot Client (conditions ou validation)…");
        }
        sleep(450).await;
    }
    log(if ready { "Session prête à lancer un jeu" } else { "La session n'est pas devenue prête en 60 s : lancement tenté quand même" });

    align_riot_league_region().await;
    if cancelled(tok) {
        return Ok(json!({ "cancelled": true }));
    }

    // Après une déconnexion, Riot Client garde l'autorisation « lol » du compte précédent : le client League
    // s'ouvrirait sur l'ancien compte ou resterait sans session. On la retire tant que League est fermé.
    if !league_running(&list_processes()) {
        let del = riot_api_request("DELETE", "/rso-auth/v2/authorizations/lol", None).await;
        log(format!("Retrait de l'ancienne autorisation League dans Riot Client : {}", del.map_or("sans réponse".into(), |r| format!("HTTP {}", r.status))));
    }

    // Masque Riot Client dès que la session est authentifiée et prête à lancer le jeu
    hide_riot(riot_dir).await;
    step("launchGame", "Lancement de League of Legends…");

    // Demande le lancement du jeu via l'API locale Riot Client et attend l'ouverture effective du client LoL
    let mut game_deadline = Instant::now() + Duration::from_secs(95);
    let mut launch_sent_at: Option<Instant> = None;
    let mut launch_status: Option<Option<u16>> = None;
    let mut league_seen = false;
    let mut no_session_since: Option<Instant> = None;
    let mut relaunched = false;
    let account_low = account_id.to_lowercase();
    while Instant::now() < game_deadline {
        if cancelled(tok) {
            return Ok(json!({ "cancelled": true }));
        }
        let procs = list_processes();
        let league_up = procs.contains("leagueclient.exe") || procs.contains("leagueclientux.exe");

        if !league_up && launch_sent_at.map_or(true, |t| t.elapsed() > Duration::from_millis(2500)) {
            launch_sent_at = Some(Instant::now());
            let lr = riot_api_request("POST", "/product-launcher/v1/products/league_of_legends/patchlines/live", Some(json!({}))).await;
            let status = lr.as_ref().map(|r| r.status);
            if launch_status != Some(status) {
                launch_status = Some(status);
                log(format!("Demande de lancement de League of Legends : {}", status.map_or("sans réponse".into(), |s| format!("HTTP {s}"))));
            }
            if lr.is_some_and(|r| r.status == 424) {
                step("launchGame", "Mise à jour League of Legends en cours dans Riot Client…");
            }
        }

        if league_up {
            if !league_seen {
                league_seen = true;
                log("Client League of Legends détecté, attente du profil connecté");
            }
            // Juste après un changement de compte, Riot Client ne transmet parfois pas au client League la
            // configuration du nouveau compte : il répond mais reste sans session. Une relance le débloque.
            if !crate::champselect::lcu().get("/lol-login/v1/session").await.is_err_and(|e| e == "HTTP 404") {
                no_session_since = None;
            } else if no_session_since.get_or_insert_with(Instant::now).elapsed() > Duration::from_secs(10) && !relaunched {
                relaunched = true;
                log("Client League ouvert mais sans session depuis 10 s : fermeture et relance");
                close_league_processes().await;
                (league_seen, no_session_since, launch_sent_at, launch_status) = (false, None, None, None);
                game_deadline = Instant::now() + Duration::from_secs(95);
                continue;
            }
            let rso_user = read_riot_signed_in_username().await;
            if rso_user.as_ref().is_some_and(|u| u.to_lowercase() != account_low) {
                return Err("Un autre compte Riot a pris la session pendant le lancement.".into());
            }
            let rso_confirmed = rso_user.is_some();
            if let Some(signed) = read_connected_summoner().await {
                if !rso_confirmed && !clean_riot_id.is_empty() && signed.to_lowercase() != clean_riot_id.to_lowercase() {
                    return Err(format!("Connecté sur {signed} au lieu de {clean_riot_id}."));
                }
                hide_riot(riot_dir).await;
                let _ = crate::overlay::app().emit("accounts:loginStep", json!({ "step": "verified", "summoner": signed, "message": "" }));
                return Ok(json!({ "ok": true, "verified": true, "summoner": signed }));
            }
            // Si LeagueClientUx tourne déjà avec le bon compte RSO confirmé, on attend encore un instant le profil LCU
            if rso_confirmed && procs.contains("leagueclientux.exe") {
                sleep(1400).await;
                let s2 = read_connected_summoner().await;
                if s2.is_some() || clean_riot_id.is_empty() {
                    hide_riot(riot_dir).await;
                    let summoner = s2.unwrap_or_else(|| clean_riot_id.to_string());
                    let _ = crate::overlay::app().emit("accounts:loginStep", json!({ "step": "verified", "summoner": summoner, "message": "" }));
                    return Ok(json!({ "ok": true, "verified": true, "summoner": summoner }));
                }
            }
        }
        sleep(900).await;
    }

    Err("League of Legends met plus de temps que prévu à démarrer (vérifie si une mise à jour est en cours dans Riot Client).".into())
}

async fn login_account(d: &Value) -> CmdResult {
    let token = Arc::new(AtomicBool::new(false));
    *LOGIN_TOKEN.lock().unwrap() = Some(token.clone());
    let tok = Some(&*token);

    let services = find_riot_services_path().ok_or("Riot Client introuvable (RiotClientServices.exe absent).")?;
    let riot_dir = dir_string(&services);
    let region = d.get("region");
    let account_id = js_string(d.get("account_id"));
    let account_low = account_id.to_lowercase();
    let list = read_raw_accounts()?;
    let clean_riot_id = clean_text(find_raw(&list, region, &account_id).and_then(|i| list[i].get("name")));
    log(format!("Compte : {clean_riot_id}"));
    log(format!("Riot Client : {}", services.display()));
    log(format!("Processus Riot et League au départ : {}", riot_procs()));

    // 0. Ferme League of Legends si une autre session de jeu tournait
    if league_running(&list_processes()) && truthy(d.get("closeRunning")) {
        step("openClient", "Fermeture du client League of Legends actuel…");
        if !close_league_processes().await {
            return Err("Impossible de fermer le client League of Legends en cours.".into());
        }
    }
    if cancelled(tok) {
        return Ok(json!({ "cancelled": true }));
    }

    // 1. Étape 1 : Ouverture du Riot Client en arrière-plan derrière Hextech
    step("openClient", "Ouverture du Riot Client…");
    let check_window = || call_helper(with_tuck(json!({ "cmd": "check_window", "riotDir": riot_dir })));
    let initial_ok = check_window().await.is_ok_and(|w| truthy(w.get("ok")));
    if initial_ok {
        log("Fenêtre Riot Client déjà ouverte");
    } else {
        open_riot_window(&services).await;
    }

    // Attend que l'API de session du Riot Client réponde, maintient Riot Client derrière Hextech et déconnecte un éventuel autre compte (Étape 2)
    let session_deadline = Instant::now() + Duration::from_secs(45);
    let mut sign_out_requested_at: Option<Instant> = None;
    let mut tucked_once = initial_ok;
    let mut seen = None;
    loop {
        if cancelled(tok) {
            return Ok(json!({ "cancelled": true }));
        }
        if Instant::now() > session_deadline {
            return Err("Riot Client n'a pas répondu à temps.".into());
        }
        if !tucked_once && check_window().await.is_ok_and(|w| truthy(w.get("ok"))) {
            tucked_once = true;
            log("Fenêtre Riot Client apparue");
            keep_app_on_top();
        }

        let st = read_riot_session_state().await;
        log_session(&mut seen, st.kind);
        match st.kind {
            SessionKind::SignedIn => {
                let current_user = read_riot_signed_in_username().await;
                if current_user.as_ref().is_some_and(|u| u.to_lowercase() == account_low) {
                    // Déjà connecté au bon compte Riot : lancement direct du jeu !
                    log("Riot Client est déjà connecté à ce compte");
                    return launch_league_and_verify(&services, &riot_dir, &account_id, &clean_riot_id, &token).await;
                }
                if current_user.is_some() && sign_out_requested_at.is_none() {
                    step("signOut", "Déconnexion du compte actuel…");
                    let del = riot_api_request("DELETE", "/player-session-lifecycle/v1/session", None).await;
                    log(format!("Riot Client est sur un autre compte, demande de déconnexion : {}", del.as_ref().map_or("sans réponse".into(), |r| format!("HTTP {}", r.status))));
                    if del.map_or(true, |r| r.status >= 400) {
                        return Err("La déconnexion automatique du compte précédent a été refusée par Riot Client.".into());
                    }
                    sign_out_requested_at = Some(Instant::now());
                } else if sign_out_requested_at.is_some_and(|t| t.elapsed() > Duration::from_secs(15)) {
                    return Err("La déconnexion du compte précédent a expiré.".into());
                }
            }
            SessionKind::SignedOut => break,
            SessionKind::Interaction => {
                show_riot(&riot_dir).await;
                step("openClient", "Validation demandée dans la fenêtre Riot Client…");
            }
            _ => {}
        }
        sleep(250).await;
    }

    // 2. Étape 2 validée -> Étape 3 : Connexion directe en arrière-plan via Windows UI Automation (sans focus ni presse-papiers)
    step("signIn", "Authentification automatique auprès de Riot Client…");
    let sub = submit_credentials_uia(&services, &riot_dir, region, &account_id, tok).await?;
    if truthy(sub.get("cancelled")) || cancelled(tok) {
        clear_form(&riot_dir).await;
        return Ok(json!({ "cancelled": true }));
    }

    // Attend la confirmation RSO (avec détection automatique de 2FA / validation sécurité ou d'erreur mot de passe)
    let auth_deadline = Instant::now() + Duration::from_secs(180);
    let submitted_at = Instant::now();
    let mut retried_once = false;
    let mut mfa_notified = false;
    let mut seen = None;
    let mut form_seen = String::new();

    while Instant::now() < auth_deadline {
        if cancelled(tok) {
            clear_form(&riot_dir).await;
            return Ok(json!({ "cancelled": true }));
        }
        sleep(420).await;
        let st = read_riot_session_state().await;
        log_session(&mut seen, st.kind);

        if st.kind == SessionKind::SignedIn {
            let user = read_riot_signed_in_username().await;
            if user.is_some_and(|u| u.to_lowercase() != account_low) {
                return Err("Un compte différent a été connecté dans Riot Client.".into());
            }
            hide_riot(&riot_dir).await;
            return launch_league_and_verify(&services, &riot_dir, &account_id, &clean_riot_id, &token).await;
        }

        if st.kind == SessionKind::Interaction {
            if !mfa_notified {
                mfa_notified = true;
                show_riot(&riot_dir).await;
                step("signIn", "Vérification 2FA ou sécurité demandée : valide dans la fenêtre Riot Client…");
            }
            continue;
        }

        if st.kind == SessionKind::SignedOut && !mfa_notified {
            let elapsed = submitted_at.elapsed();
            if elapsed > Duration::from_millis(2800) {
                let form = call_helper(json!({ "cmd": "inspect_form", "riotDir": riot_dir })).await.unwrap_or(json!({ "ok": false }));
                // Si les champs identifiant/mot de passe ont laissé place à l'écran de code 2FA ou à une boîte de sécurité, on affiche Riot Client
                let doc_count = form.get("docCount").and_then(Value::as_f64).unwrap_or(f64::NAN);
                let form_now = format!(
                    "Formulaire après l'envoi : lisible = {}, champs identifiant et mot de passe = {}, pages = {doc_count}",
                    truthy(form.get("ok")),
                    truthy(form.get("hasUserPass"))
                );
                if form_now != form_seen {
                    log(&form_now);
                    form_seen = form_now;
                }
                if truthy(form.get("ok")) && (!truthy(form.get("hasUserPass")) || doc_count >= 2.0) {
                    mfa_notified = true;
                    show_riot(&riot_dir).await;
                    step("signIn", "Vérification demandée (code 2FA ou sécurité) : valide dans la fenêtre Riot Client…");
                    continue;
                }
            }

            if !retried_once && elapsed > Duration::from_millis(4800) {
                retried_once = true;
                log("Toujours aucun compte connecté 4,8 s après l'envoi : nouvelle saisie des identifiants");
                let _ = submit_credentials_uia(&services, &riot_dir, region, &account_id, tok).await;
            } else if retried_once && elapsed > Duration::from_millis(10500) {
                // Efface systématiquement l'identifiant confidentiel avant d'interrompre la tentative
                clear_form(&riot_dir).await;
                return Err("Identifiant ou mot de passe refusé par Riot Client (vérifie le mot de passe dans « ⋯ → Modifier »).".into());
            }
        }
    }

    clear_form(&riot_dir).await;
    Err("Délai d'authentification dépassé.".into())
}

// ---------------------------------------------------------------- commandes Tauri

fn arg(data: Option<Value>) -> Value {
    data.unwrap_or(Value::Null)
}

#[tauri::command]
pub async fn accounts_list() -> CmdResult {
    let list = list_accounts().await?;
    lp_tracker::sync_accounts_list(&list);
    Ok(json!(list))
}

#[tauri::command]
pub async fn accounts_save(data: Option<Value>) -> CmdResult {
    let list = save_account(&arg(data)).await?;
    lp_tracker::sync_accounts_list(&list);
    Ok(json!(list))
}

#[tauri::command]
pub async fn accounts_bulk_add(data: Option<Value>) -> CmdResult {
    let res = bulk_add_accounts(&arg(data)).await?;
    lp_tracker::sync_accounts_list(res["accounts"].as_array().map(Vec::as_slice).unwrap_or(&[]));
    Ok(res)
}

#[tauri::command]
pub async fn accounts_delete(data: Option<Value>) -> CmdResult {
    Ok(json!(delete_account(&arg(data)).await?))
}

#[tauri::command]
pub async fn accounts_copy_password(data: Option<Value>) -> CmdResult {
    copy_password(&arg(data)).await
}

#[tauri::command]
pub async fn accounts_refresh_rank(data: Option<Value>) -> CmdResult {
    let d = arg(data);
    let list = refresh_account_rank(d.get("region"), d.get("account_id")).await?;
    lp_tracker::sync_accounts_list(&list);
    Ok(json!(list))
}

#[tauri::command]
pub async fn accounts_refresh_all(app: tauri::AppHandle) -> CmdResult {
    let list = refresh_all_ranks(|p| {
        let _ = app.emit("accounts:refreshProgress", p);
    })
    .await?;
    lp_tracker::sync_accounts_list(&list);
    Ok(json!(list))
}

#[tauri::command]
pub async fn accounts_preflight(data: Option<Value>) -> CmdResult {
    log_start();
    let current = read_connected_summoner().await;
    let res = preflight_login(&arg(data), current).await;
    if let Err(e) = &res {
        log(format!("ÉCHEC avant la connexion : {e}"));
    }
    res
}

#[tauri::command]
pub async fn accounts_login(data: Option<Value>) -> CmdResult {
    log_start();
    let res = login_account(&arg(data)).await;
    match &res {
        Err(e) => {
            log(format!("ÉCHEC : {e}"));
            log(format!("Processus Riot et League à l'échec : {}", riot_procs()));
        }
        Ok(v) if truthy(v.get("cancelled")) => log("Connexion annulée"),
        Ok(_) => log("Connexion réussie"),
    }
    res
}

#[tauri::command]
pub async fn accounts_login_log() -> CmdResult {
    Ok(json!(LOGIN_LOG.lock().unwrap().as_ref().map(|(_, lines)| lines.clone()).unwrap_or_default()))
}

#[tauri::command]
pub async fn accounts_cancel_login() -> CmdResult {
    if let Some(t) = LOGIN_TOKEN.lock().unwrap().as_ref() {
        t.store(true, Ordering::SeqCst);
    }
    Ok(Value::Null)
}

#[tauri::command]
pub async fn accounts_retype(data: Option<Value>) -> CmdResult {
    retype_credentials(&arg(data)).await
}

#[tauri::command]
pub async fn accounts_open_folder() -> CmdResult {
    crate::open_external(&la_dir().to_string_lossy());
    Ok(json!(""))
}

#[tauri::command]
pub async fn lp_overview() -> CmdResult {
    let list = list_accounts().await?;
    Ok(lp_tracker::get_overview(&list))
}

async fn record_live(d: &Value) -> CmdResult {
    // Initialise d'abord l'état antérieur de league_accounts.json avant d'enregistrer le nouveau LP LCU en direct !
    let raw_before = read_raw_accounts()?;
    lp_tracker::sync_accounts_list(&raw_before);
    lp_tracker::record_live_riot_id(d, &raw_before);
    let updated_file = sync_live_summoner_rank(d)?;
    let list = list_accounts().await?;
    Ok(json!({
        "updatedFile": updated_file,
        "overview": lp_tracker::get_overview(&list),
        "accounts": if updated_file { json!(list) } else { Value::Null },
    }))
}

#[tauri::command]
pub async fn lp_record_live(data: Option<Value>) -> CmdResult {
    record_live(&arg(data)).await
}

async fn opgg_season(d: &Value) -> CmdResult {
    let (game_name, tag_line) = (d.get("gameName"), d.get("tagLine"));
    if !truthy(game_name) || !truthy(tag_line) {
        return Ok(Value::Null);
    }
    let (game_name, tag_line) = (js_string(game_name), js_string(tag_line));
    let reg = reg_of(d.get("region"));
    let c_key = format!("{reg}:{}#{}", game_name.to_lowercase(), tag_line.to_lowercase());

    static CACHE: OnceLock<Mutex<HashMap<String, (Instant, Value)>>> = OnceLock::new();
    let cache = CACHE.get_or_init(Default::default);
    let hit = cache.lock().unwrap().get(&c_key).filter(|(at, _)| at.elapsed() < Duration::from_secs(600)).map(|(_, v)| v.clone());
    let season = match hit {
        Some(v) => v,
        None => {
            let s = crate::opgg::get_summoner_scouting(&game_name, &tag_line, &reg).await.unwrap_or(Value::Null);
            if truthy(Some(&s)) {
                cache.lock().unwrap().insert(c_key, (Instant::now(), s.clone()));
            }
            s
        }
    };
    let raw_list = read_raw_accounts()?;
    if let Some(h) = season.get("lpHistories").and_then(Value::as_array).filter(|h| !h.is_empty()) {
        lp_tracker::merge_external_history(&format!("{game_name}#{tag_line}"), h, &raw_list);
    }
    let list = list_accounts().await?;
    Ok(json!({ "season": season, "overview": lp_tracker::get_overview(&list) }))
}

#[tauri::command]
pub async fn profile_opgg_season(data: Option<Value>) -> CmdResult {
    opgg_season(&arg(data)).await
}

// ---------------------------------------------------------------- collection (skins, champions, monnaies)

fn collections_path() -> PathBuf {
    user_data_dir().join("collections.json")
}

/// Relève la collection du compte connecté au client LoL et la garde pour l'afficher ensuite hors connexion :
/// ces données ne sont lisibles que lorsque le compte est connecté. Seuls les comptes enregistrés sont relevés.
async fn record_collection() -> CmdResult {
    let lcu = crate::champselect::lcu();
    let me = lcu.get("/lol-summoner/v1/current-summoner").await?;
    let riot_id = format!("{}#{}", js_string(me.get("gameName")), js_string(me.get("tagLine"))).to_lowercase();
    if !read_raw_accounts()?.iter().any(|a| clean_text(a.get("name")).to_lowercase() == riot_id) {
        return Ok(Value::Null);
    }
    let sid = me.get("summonerId").and_then(Value::as_u64).ok_or("Invocateur inconnu")?;
    let inventory = format!("/lol-champions/v1/inventories/{sid}");
    let (skins_url, champs_url) = (format!("{inventory}/skins-minimal"), format!("{inventory}/champions-minimal"));
    let (skins, champs, wallet) = tokio::join!(
        lcu.get(&skins_url),
        lcu.get(&champs_url),
        lcu.get("/lol-inventory/v1/wallet?currencyTypes=%5B%22RP%22,%22lol_blue_essence%22%5D"),
    );
    let (skins, champs, wallet) = (skins?, champs?, wallet?);
    let owned = |x: &Value| x.pointer("/ownership/owned") == Some(&json!(true));
    // Vrais champions seulement : le client liste aussi des variantes de modes de jeu (identifiants 60000 et plus).
    let real = |id: Option<&Value>| id.and_then(Value::as_i64).is_some_and(|id| id > 0 && id < 60000);
    let champs: Vec<&Value> = champs.as_array().map(|c| c.iter().filter(|c| real(c.get("id"))).collect()).unwrap_or_default();
    if champs.is_empty() {
        return Err("Inventaire pas encore chargé".into());
    }
    let skins: Vec<Value> = skins
        .as_array()
        .map(|s| s.iter().filter(|s| owned(*s) && !truthy(s.get("isBase")) && real(s.get("championId"))).map(|s| json!({ "id": s.get("id"), "championId": s.get("championId"), "name": s.get("name"), "tilePath": s.get("tilePath") })).collect())
        .unwrap_or_default();
    let snap = json!({
        "ts": now_ms(),
        "level": me.get("summonerLevel"),
        "rp": wallet.get("RP"),
        "be": wallet.get("lol_blue_essence"),
        "champions": champs.iter().filter(|c| owned(**c)).count(),
        "championsTotal": champs.len(),
        "skins": skins,
    });
    let mut all = read_json(&collections_path()).filter(Value::is_object).unwrap_or_else(|| json!({}));
    all[riot_id.as_str()] = snap.clone();
    crate::common::write_json(&collections_path(), &all).map_err(|e| e.to_string())?;
    Ok(snap)
}

#[tauri::command]
pub async fn accounts_collection_record() -> CmdResult {
    record_collection().await
}

#[tauri::command]
pub async fn accounts_collection(data: Option<Value>) -> CmdResult {
    let key = clean_text(arg(data).get("name")).to_lowercase();
    Ok(read_json(&collections_path()).and_then(|c| c.get(&key).cloned()).unwrap_or(Value::Null))
}

/// Initialisation au démarrage : extraction du helper Win32 embarqué.
pub fn init(_app: &tauri::AppHandle) {
    std::thread::spawn(|| {
        let _ = ensure_helper();
    });
}
