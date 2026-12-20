//! Briques partagées par tous les modules : dossiers de données, clients HTTP, type de retour des commandes.

use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::Duration;

/// Résultat renvoyé par toutes les commandes Tauri : la valeur JSON, ou un message d'erreur lisible (en français).
pub type CmdResult = Result<serde_json::Value, String>;

/// %APPDATA% (dossier « Roaming »).
pub fn roaming_dir() -> PathBuf {
    std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."))
}

/// %APPDATA%\Hextech (overlay-config.json, lp-history.json, sauvegardes…).
pub fn user_data_dir() -> PathBuf {
    app_dir(&roaming_dir())
}

/// Dossier de l'appli sous `root` : « Hextech », ou l'ancien « Jirol » tant qu'il n'a pas pu être renommé.
pub fn app_dir(root: &std::path::Path) -> PathBuf {
    let new = root.join("Hextech");
    let old = root.join("Jirol");
    if !new.exists() && old.exists() { old } else { new }
}

/// Renomme l'ancien dossier %APPDATA%\Jirol en %APPDATA%\Hextech (une seule fois, au démarrage).
pub fn migrate_data_dir() {
    let (old, new) = (roaming_dir().join("Jirol"), roaming_dir().join("Hextech"));
    if old.exists() && !new.exists() {
        let _ = std::fs::rename(old, new);
    }
}

/// %PROGRAMDATA%
pub fn program_data_dir() -> PathBuf {
    std::env::var_os("PROGRAMDATA").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("C:\\ProgramData"))
}

/// Client HTTP standard (OP.GG, CommunityDragon…).
pub fn http() -> &'static reqwest::Client {
    static C: OnceLock<reqwest::Client> = OnceLock::new();
    C.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Hextech/2.0")
            .timeout(Duration::from_secs(20))
            .gzip(true)
            .build()
            .expect("client HTTP")
    })
}

/// Client HTTP qui accepte les certificats auto-signés de Riot (client LoL, API en partie 2999, Riot Client).
pub fn http_insecure() -> &'static reqwest::Client {
    static C: OnceLock<reqwest::Client> = OnceLock::new();
    C.get_or_init(|| {
        reqwest::Client::builder()
            .danger_accept_invalid_certs(true)
            .timeout(Duration::from_secs(8))
            .build()
            .expect("client HTTP local")
    })
}

/// Lit un fichier JSON ; `None` s'il est absent ou invalide.
pub fn read_json(path: &std::path::Path) -> Option<serde_json::Value> {
    let txt = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(txt.trim_start_matches('\u{feff}')).ok()
}

/// Écrit un fichier JSON (indenté), en créant le dossier parent.
pub fn write_json(path: &std::path::Path, value: &serde_json::Value) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    std::fs::write(path, serde_json::to_string_pretty(value).unwrap_or_default())
}
