//! Mises à jour automatiques : la dernière version publiée sur GitHub (Releases) est téléchargée en arrière-plan,
//! vérifiée avec le SHA-256 annoncé par GitHub, puis installée au lancement suivant.

use crate::common::{http, CmdResult};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::sync::Mutex;
use std::time::Duration;
use tauri::Emitter;

const LATEST: &str = "https://api.github.com/repos/Jiromk/Hextech/releases/latest";
const ASSET: &str = "Hextech.exe";

/// Version téléchargée, prête à être installée.
static READY: Mutex<Option<String>> = Mutex::new(None);

/// À appeler tout au début du programme : installe la mise à jour téléchargée (s'il y en a une) et relance.
pub fn apply_staged() {
    let Ok(exe) = std::env::current_exe() else { return };
    let (new, old) = (exe.with_extension("exe.new"), exe.with_extension("exe.old"));
    let after_update = std::env::args().any(|a| a == "--after-update");
    if after_update {
        // Laisse l'instance précédente se fermer (instance unique, ancien exe encore ouvert)
        std::thread::sleep(Duration::from_millis(1500));
    }
    if !new.exists() {
        let _ = std::fs::remove_file(&old);
        return;
    }
    let _ = std::fs::remove_file(&old);
    if std::fs::rename(&exe, &old).is_err() {
        return;
    }
    if std::fs::rename(&new, &exe).is_err() {
        let _ = std::fs::rename(&old, &exe);
        return;
    }
    let args: Vec<String> = std::env::args().skip(1).filter(|a| a != "--after-update").collect();
    if std::process::Command::new(&exe).args(args).arg("--after-update").spawn().is_ok() {
        std::process::exit(0);
    }
}

fn version_parts(v: &str) -> [u64; 3] {
    let mut it = v.trim_start_matches('v').split('.').map(|p| p.parse().unwrap_or(0));
    [0; 3].map(|_| it.next().unwrap_or(0))
}

/// Télécharge la dernière version si elle est plus récente ; renvoie son numéro une fois prête.
async fn fetch_newer() -> Option<String> {
    let url = std::env::var("HEXTECH_UPDATE_URL").unwrap_or_else(|_| LATEST.into());
    let rel: Value = http().get(url).send().await.ok()?.error_for_status().ok()?.json().await.ok()?;
    let tag = rel["tag_name"].as_str()?;
    if version_parts(tag) <= version_parts(env!("CARGO_PKG_VERSION")) {
        return None;
    }
    let asset = rel["assets"].as_array()?.iter().find(|a| a["name"] == ASSET)?;
    let expected = asset["digest"].as_str()?.strip_prefix("sha256:")?.to_lowercase();
    let bytes = http()
        .get(asset["browser_download_url"].as_str()?)
        .timeout(Duration::from_secs(300))
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .bytes()
        .await
        .ok()?;
    let got: String = Sha256::digest(&bytes).iter().map(|b| format!("{b:02x}")).collect();
    if got != expected {
        return None;
    }
    let exe = std::env::current_exe().ok()?;
    let part = exe.with_extension("exe.part");
    std::fs::write(&part, &bytes).ok()?;
    std::fs::rename(&part, exe.with_extension("exe.new")).ok()?;
    Some(tag.trim_start_matches('v').to_string())
}

/// Vérifie au démarrage puis toutes les 6 heures. Les versions de développement ne se mettent pas à jour.
pub fn start(app: tauri::AppHandle) {
    if cfg!(debug_assertions) && std::env::var("HEXTECH_UPDATE_URL").is_err() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(20)).await;
        loop {
            if let Some(v) = fetch_newer().await {
                *READY.lock().unwrap() = Some(v.clone());
                let _ = app.emit("update:ready", v);
                return;
            }
            tokio::time::sleep(Duration::from_secs(6 * 3600)).await;
        }
    });
}

#[tauri::command]
pub async fn update_status() -> CmdResult {
    Ok(json!(*READY.lock().unwrap()))
}

/// Relance Hextech tout de suite : la nouvelle version s'installe au démarrage.
#[tauri::command]
pub async fn update_restart() -> CmdResult {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    std::process::Command::new(exe).arg("--after-update").spawn().map_err(|e| e.to_string())?;
    crate::quit();
    Ok(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::version_parts;

    #[test]
    fn versions_compare() {
        assert!(version_parts("v2.0.1") > version_parts("2.0.0"));
        assert!(version_parts("v2.10.0") > version_parts("2.9.9"));
        assert!(version_parts("v2.0.0") <= version_parts("2.0.0"));
        assert!(version_parts("n'importe quoi") <= version_parts("2.0.0"));
    }
}
