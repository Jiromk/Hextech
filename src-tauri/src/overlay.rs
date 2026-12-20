//! Overlay en jeu : état/config, fenêtre transparente, hit-testing curseur, raccourcis (port de main.js).

use crate::common::{program_data_dir, read_json, user_data_dir, write_json, CmdResult};
use crate::winutil;
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, HashSet};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub const PICK_ROLES: [&str; 5] = ["top", "jungle", "middle", "bottom", "utility"];

#[derive(Clone, Default)]
pub struct HitRect {
    left: f64,
    top: f64,
    right: f64,
    bottom: f64,
    kind: String,
}

pub struct Ov {
    // --- réglages persistés (overlay-config.json) ---
    pub enabled: bool,
    pub hotkey: String,
    pub heads_hotkey: String,
    pub champ_heads: bool,
    pub skill_highlight: bool,
    pub skill_highlight_mode: String,
    pub key_layout: String,
    pub champ_select_pop: bool,
    pub auto_accept: bool,
    pub auto_ban: bool,
    pub ban_choices: [i64; 3],
    pub ban_choices_by_role: BTreeMap<String, [i64; 3]>,
    pub auto_pick: bool,
    pub pick_choices: [i64; 3],
    pub pick_choices_by_role: BTreeMap<String, [i64; 3]>,
    pub close_to_tray: bool,
    pub launch_at_startup: bool,
    pub start_minimized: bool,
    pub discord_rpc: bool,
    /// Éléments masqués du statut Discord (voir `DISCORD_ITEMS`).
    pub discord_hide: Vec<String>,
    // --- état d'exécution ---
    pub lol_hud_scale: f64,
    pub in_rift: bool,
    pub panel_open: bool,
    pub match_active: bool,
    pub preview_active: bool,
    pub preview_mode: String,
    pub shortcut_paused: bool,
    pub opened_by_hotkey: bool,
    pub focus: String,
    pub last_payload: Value,
    pub is_quitting: bool,
    pub in_champ_select: bool,
    pub handled_actions: HashSet<i64>,
    pub prepicked_actions: HashSet<i64>,
    hit_rects: Vec<HitRect>,
    dragging: bool,
    mouse_captured: bool,
    last_cursor: String,
    hit_loop: bool,
    registered: Vec<String>,
    last_hk_at: Option<Instant>,
    last_heads_at: Option<Instant>,
    /// Raccourcis lus par le capteur matériel (thread de surveillance).
    pub watch_hk: [Accel; 2],
}

#[derive(Clone, Copy, Default, PartialEq)]
pub struct Accel {
    pub vk: i32,
    pub ctrl: bool,
    pub alt: bool,
    pub shift: bool,
}

fn empty_roles() -> BTreeMap<String, [i64; 3]> {
    PICK_ROLES.iter().map(|r| (r.to_string(), [0; 3])).collect()
}

pub fn ov() -> &'static Mutex<Ov> {
    static OV: OnceLock<Mutex<Ov>> = OnceLock::new();
    OV.get_or_init(|| {
        Mutex::new(Ov {
            enabled: true,
            hotkey: "Alt+X".into(),
            heads_hotkey: "Alt+V".into(),
            champ_heads: true,
            skill_highlight: true,
            skill_highlight_mode: "onLevelUp".into(),
            key_layout: "azerty".into(),
            champ_select_pop: true,
            auto_accept: false,
            auto_ban: false,
            ban_choices: [0; 3],
            ban_choices_by_role: empty_roles(),
            auto_pick: false,
            pick_choices: [0; 3],
            pick_choices_by_role: empty_roles(),
            close_to_tray: true,
            launch_at_startup: true,
            start_minimized: true,
            discord_rpc: true,
            discord_hide: Vec::new(),
            lol_hud_scale: 0.48,
            in_rift: false,
            panel_open: false,
            match_active: false,
            preview_active: false,
            preview_mode: String::new(),
            shortcut_paused: false,
            opened_by_hotkey: false,
            focus: String::new(),
            last_payload: Value::Null,
            is_quitting: false,
            in_champ_select: false,
            handled_actions: HashSet::new(),
            prepicked_actions: HashSet::new(),
            hit_rects: Vec::new(),
            dragging: false,
            mouse_captured: false,
            last_cursor: String::new(),
            hit_loop: false,
            registered: Vec::new(),
            last_hk_at: None,
            last_heads_at: None,
            watch_hk: [Accel::default(); 2],
        })
    })
}

pub fn app() -> &'static AppHandle {
    crate::APP.get().expect("app")
}

// ---------------------------------------------------------------- configuration

fn config_path() -> std::path::PathBuf {
    user_data_dir().join("overlay-config.json")
}

fn sanitize_accelerator(v: &Value) -> Option<String> {
    let s = v.as_str()?.trim();
    if s.is_empty() || s.len() > 48 {
        return None;
    }
    let ok = s.chars().all(|c| c.is_ascii_alphanumeric() || "+`[]\\;',./=-".contains(c));
    ok.then(|| s.to_string())
}

fn choices3(v: &Value) -> Option<[i64; 3]> {
    let a = v.as_array()?;
    Some([0, 1, 2].map(|i| a.get(i).and_then(|x| x.as_i64().or_else(|| x.as_f64().map(|f| f as i64))).unwrap_or(0)))
}

/// Réglages auto-accept / auto-ban / auto-pick (fichier de config ou patch des paramètres).
fn apply_champ_select_auto(o: &mut Ov, src: &Value) {
    if let Some(b) = src["autoAccept"].as_bool() { o.auto_accept = b; }
    if let Some(b) = src["autoBan"].as_bool() { o.auto_ban = b; }
    if let Some(b) = src["autoPick"].as_bool() { o.auto_pick = b; }
    if let Some(c) = choices3(&src["banChoices"]) { o.ban_choices = c; }
    if let Some(c) = choices3(&src["pickChoices"]) { o.pick_choices = c; }
    for r in PICK_ROLES {
        if let Some(c) = choices3(&src["banChoicesByRole"][r]) { o.ban_choices_by_role.insert(r.into(), c); }
        if let Some(c) = choices3(&src["pickChoicesByRole"][r]) { o.pick_choices_by_role.insert(r.into(), c); }
    }
}

pub fn load_config() {
    let Some(j) = read_json(&config_path()) else { return };
    let mut o = ov().lock().unwrap();
    if let Some(b) = j["enabled"].as_bool() { o.enabled = b; }
    if let Some(h) = sanitize_accelerator(&j["hotkey"]) { o.hotkey = h; }
    if let Some(h) = sanitize_accelerator(&j["headsHotkey"]) { o.heads_hotkey = h; }
    if let Some(b) = j["champHeads"].as_bool() { o.champ_heads = b; }
    if let Some(b) = j["skillHighlight"].as_bool() { o.skill_highlight = b; }
    o.skill_highlight_mode = match j["skillHighlightModeV2"].as_str() {
        Some(m @ ("always" | "onLevelUp")) => m.into(),
        _ => "onLevelUp".into(),
    };
    if let Some(k @ ("azerty" | "qwerty")) = j["keyLayout"].as_str() { o.key_layout = k.into(); }
    if let Some(b) = j["champSelectPop"].as_bool() { o.champ_select_pop = b; }
    apply_champ_select_auto(&mut o, &j);
    if let Some(b) = j["closeToTray"].as_bool() { o.close_to_tray = b; }
    if let Some(b) = j["launchAtStartup"].as_bool() { o.launch_at_startup = b; }
    if let Some(b) = j["startMinimized"].as_bool() { o.start_minimized = b; }
    if let Some(b) = j["discordRpc"].as_bool() { o.discord_rpc = b; }
    if let Some(h) = discord_hide_from(&j["discordHide"]) { o.discord_hide = h; }
}

/// Ce que l'utilisateur peut retirer de son statut Discord.
const DISCORD_ITEMS: [&str; 5] = ["kda", "cs", "kp", "rank", "links"];

fn discord_hide_from(v: &Value) -> Option<Vec<String>> {
    Some(v.as_array()?.iter().filter_map(Value::as_str).filter(|s| DISCORD_ITEMS.contains(s)).map(String::from).collect())
}

fn roles_json(m: &BTreeMap<String, [i64; 3]>) -> Value {
    Value::Object(m.iter().map(|(k, v)| (k.clone(), json!(v))).collect::<Map<_, _>>())
}

pub fn save_config() {
    let o = ov().lock().unwrap();
    let _ = write_json(
        &config_path(),
        &json!({
            "enabled": o.enabled,
            "hotkey": o.hotkey,
            "headsHotkey": o.heads_hotkey,
            "champHeads": o.champ_heads,
            "skillHighlight": o.skill_highlight,
            "skillHighlightModeV2": o.skill_highlight_mode,
            "keyLayout": o.key_layout,
            "champSelectPop": o.champ_select_pop,
            "autoAccept": o.auto_accept,
            "autoBan": o.auto_ban,
            "banChoices": o.ban_choices,
            "banChoicesByRole": roles_json(&o.ban_choices_by_role),
            "autoPick": o.auto_pick,
            "pickChoices": o.pick_choices,
            "pickChoicesByRole": roles_json(&o.pick_choices_by_role),
            "closeToTray": o.close_to_tray,
            "launchAtStartup": o.launch_at_startup,
            "startMinimized": o.start_minimized,
            "discordRpc": o.discord_rpc,
            "discordHide": o.discord_hide,
        }),
    );
}

pub fn public_state() -> Value {
    let o = ov().lock().unwrap();
    json!({
        "enabled": o.enabled,
        "hotkey": o.hotkey,
        "headsHotkey": o.heads_hotkey,
        "champHeads": o.champ_heads,
        "skillHighlight": o.skill_highlight,
        "skillHighlightMode": o.skill_highlight_mode,
        "keyLayout": o.key_layout,
        "champSelectPop": o.champ_select_pop,
        "autoAccept": o.auto_accept,
        "autoBan": o.auto_ban,
        "banChoices": o.ban_choices,
        "banChoicesByRole": roles_json(&o.ban_choices_by_role),
        "autoPick": o.auto_pick,
        "pickChoices": o.pick_choices,
        "pickChoicesByRole": roles_json(&o.pick_choices_by_role),
        "closeToTray": o.close_to_tray,
        "launchAtStartup": o.launch_at_startup,
        "startMinimized": o.start_minimized,
        "discordRpc": o.discord_rpc,
        "discordHide": o.discord_hide,
        "lolHudScale": o.lol_hud_scale,
        "inRift": o.in_rift,
        "panelOpen": o.panel_open,
        "matchActive": o.match_active,
        "previewActive": o.preview_active,
        "previewMode": o.preview_mode,
    })
}

pub fn broadcast_state() {
    let st = public_state();
    let _ = app().emit("overlay:state", st.clone());
    let _ = app().emit("overlay:control", st);
}

/// GlobalScale d'un dossier Config de LoL, pris dans le plus récemment écrit de game.cfg et PersistedSettings.json.
fn hud_scale_in(dir: &std::path::Path) -> Option<f64> {
    let (cfg, persisted) = (dir.join("game.cfg"), dir.join("PersistedSettings.json"));
    let from_cfg = || {
        let raw = std::fs::read_to_string(&cfg).ok()?;
        raw.lines().find_map(|l| l.trim().strip_prefix("GlobalScale=")?.trim().parse::<f64>().ok())
    };
    let from_persisted = || {
        let raw = read_json(&persisted)?;
        let files = raw["files"].as_array()?;
        let game = files.iter().find(|f| f["name"].as_str().is_some_and(|n| n.eq_ignore_ascii_case("game.cfg")))?;
        let hud = game["sections"].as_array()?.iter().find(|s| s["name"] == "HUD")?;
        let gs = hud["settings"].as_array()?.iter().find(|s| s["name"] == "GlobalScale")?;
        gs["value"].as_str()?.parse::<f64>().ok()
    };
    let modified = |p: &std::path::Path| std::fs::metadata(p).and_then(|m| m.modified()).ok();
    if modified(&cfg) > modified(&persisted) { from_cfg().or_else(from_persisted) } else { from_persisted().or_else(from_cfg) }
}

/// Lit la « taille d'interface » du HUD LoL (GlobalScale).
pub fn read_lol_hud_global_scale() -> f64 {
    let mut candidates = vec![std::path::PathBuf::from("C:\\Riot Games\\League of Legends\\Config")];
    if let Some(inst) = read_json(&program_data_dir().join("Riot Games").join("RiotClientInstalls.json")) {
        if let Some(obj) = inst["associated_client"].as_object() {
            for k in obj.keys() {
                if k.to_lowercase().contains("league of legends") {
                    candidates.insert(0, std::path::Path::new(k).join("Config"));
                }
            }
        }
    }
    for p in candidates {
        if let Some(v) = hud_scale_in(&p).filter(|v| (0.0..=1.5).contains(v)) {
            ov().lock().unwrap().lol_hud_scale = v;
            return v;
        }
    }
    ov().lock().unwrap().lol_hud_scale
}

// ---------------------------------------------------------------- démarrage Windows

const RUN_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";

pub fn apply_windows_startup(enabled: bool) {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    // Les versions de développement ne touchent pas au démarrage de Windows
    if cfg!(debug_assertions) {
        return;
    }
    let Ok(exe) = std::env::current_exe() else { return };
    let Ok(run) = RegKey::predef(HKEY_CURRENT_USER).open_subkey_with_flags(RUN_KEY, winreg::enums::KEY_ALL_ACCESS) else { return };
    // Retire les anciennes entrées de la version Electron (Jirol-win32-x64\Jirol.exe) et l'ancien nom « Jirol »
    for (name, val) in run.enum_values().flatten() {
        if val.to_string().contains("Jirol-win32-x64") {
            let _ = run.delete_value(&name);
        }
    }
    let _ = run.delete_value("Jirol");
    if enabled {
        let _ = run.set_value("Hextech", &format!("\"{}\" --autostart", exe.display()));
    } else {
        let _ = run.delete_value("Hextech");
    }
}

// ---------------------------------------------------------------- fenêtre overlay

fn overlay_window() -> Option<tauri::WebviewWindow> {
    app().get_webview_window("overlay")
}

fn main_focused() -> bool {
    app().get_webview_window("main").is_some_and(|w| w.is_focused().unwrap_or(false))
}

fn primary_bounds() -> Option<(PhysicalPosition<i32>, PhysicalSize<u32>)> {
    let m = app().primary_monitor().ok().flatten()?;
    Some((*m.position(), *m.size()))
}

fn create_overlay_window() -> Option<tauri::WebviewWindow> {
    if let Some(w) = overlay_window() {
        return Some(w);
    }
    let (pos, size) = primary_bounds()?;
    let w = WebviewWindowBuilder::new(app(), "overlay", WebviewUrl::App("overlay.html".into()))
        .title("Hextech Overlay")
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .skip_taskbar(true)
        .always_on_top(true)
        .focusable(false)
        .focused(false)
        .visible(false)
        .additional_browser_args(crate::BROWSER_ARGS)
        .build()
        .ok()?;
    let _ = w.set_position(pos);
    let _ = w.set_size(size);
    let _ = w.set_ignore_cursor_events(true);
    ov().lock().unwrap().mouse_captured = false;
    Some(w)
}

fn destroy_overlay_window() {
    if let Some(w) = overlay_window() {
        let _ = w.destroy();
    }
}

/// Affiche / masque l'overlay selon le focus, la partie et l'aperçu (même logique que la version Electron).
pub fn sync_visibility() {
    tauri::async_runtime::spawn(async { sync_visibility_now() });
}

fn sync_visibility_now() {
    let app_focused = main_focused();
    let should_show = {
        let o = ov().lock().unwrap();
        let has_hud = o.champ_heads || o.skill_highlight;
        // Aucun widget HUD pendant l'écran de chargement : seulement une fois dans la Faille
        let hud = o.match_active && o.in_rift && !app_focused && o.focus == "game" && has_hud;
        let panel = o.enabled && o.panel_open && o.match_active && !app_focused && (o.focus == "game" || o.opened_by_hotkey);
        o.preview_active || hud || panel
    };
    if should_show {
        let Some(w) = create_overlay_window() else { return };
        if let Some((pos, size)) = primary_bounds() {
            if w.outer_position().ok() != Some(pos) || w.outer_size().ok() != Some(size) {
                let _ = w.set_position(pos);
                let _ = w.set_size(size);
            }
        }
        if !w.is_visible().unwrap_or(false) {
            let _ = w.set_always_on_top(true);
            let _ = w.show();
            ov().lock().unwrap().mouse_captured = false;
            let _ = w.set_ignore_cursor_events(true);
        }
        start_hit_loop();
    } else {
        stop_hit_loop();
        if let Some(w) = overlay_window() {
            if w.is_visible().unwrap_or(false) {
                let _ = w.hide();
            }
        }
    }
}

// ---------------------------------------------------------------- hit-testing curseur

fn point_in_rects(o: &Ov, rx: f64, ry: f64, width: f64, height: f64) -> bool {
    if o.hit_rects.iter().any(|r| rx >= r.left && rx <= r.right && ry >= r.top && ry <= r.bottom) {
        return true;
    }
    if o.panel_open && !o.hit_rects.iter().any(|r| r.kind == "panel") {
        return rx >= 36.0 && rx <= width - 36.0 && ry >= 28.0 && ry <= height - 28.0;
    }
    false
}

/// Coordonnées écran physiques → coordonnées CSS de l'overlay.
fn to_overlay_coords(w: &tauri::WebviewWindow, x: i32, y: i32) -> Option<(f64, f64, f64, f64)> {
    let pos = w.outer_position().ok()?;
    let size = w.outer_size().ok()?;
    let scale = w.scale_factor().unwrap_or(1.0);
    Some((
        (x - pos.x) as f64 / scale,
        (y - pos.y) as f64 / scale,
        size.width as f64 / scale,
        size.height as f64 / scale,
    ))
}

fn set_mouse_capture(capture: bool) {
    let Some(w) = overlay_window() else { return };
    let changed = {
        let mut o = ov().lock().unwrap();
        let changed = o.mouse_captured != capture;
        o.mouse_captured = capture;
        changed
    };
    if changed {
        let _ = w.set_ignore_cursor_events(!capture);
    }
}

pub fn tick_hit_test() {
    let Some(w) = overlay_window() else { return };
    if !w.is_visible().unwrap_or(false) {
        return;
    }
    let dragging = ov().lock().unwrap().dragging;
    let mut capture = dragging;
    if !dragging {
        let Some((cx, cy)) = winutil::cursor_pos() else { return };
        let Some((rx, ry, width, height)) = to_overlay_coords(&w, cx, cy) else { return };
        let mut o = ov().lock().unwrap();
        capture = point_in_rects(&o, rx, ry, width, height);
        // Position relayée à l'overlay : survol fiable même si le jeu absorbe la souris
        let cur = if capture { format!("{},{}", rx.round(), ry.round()) } else { String::new() };
        if cur != o.last_cursor {
            o.last_cursor = cur;
            drop(o);
            let payload = if capture { json!({ "x": rx, "y": ry }) } else { json!({ "x": -1, "y": -1 }) };
            let _ = app().emit("overlay:cursor", payload);
        }
    }
    set_mouse_capture(capture);
}

fn start_hit_loop() {
    {
        let mut o = ov().lock().unwrap();
        if o.hit_loop {
            return;
        }
        o.hit_loop = true;
    }
    tauri::async_runtime::spawn(async {
        let mut iv = tokio::time::interval(Duration::from_millis(20));
        while ov().lock().unwrap().hit_loop {
            iv.tick().await;
            tick_hit_test();
        }
    });
}

fn stop_hit_loop() {
    {
        let mut o = ov().lock().unwrap();
        o.hit_loop = false;
        o.dragging = false;
        o.mouse_captured = false;
    }
    if let Some(w) = overlay_window() {
        let _ = w.set_ignore_cursor_events(true);
    }
}

/// Clic matériel (capteur GetAsyncKeyState) relayé à l'overlay quand le jeu intercepte la souris.
pub fn handle_hardware_mouse(button: &str, x: i32, y: i32, focus: &str) {
    if focus != "game" {
        return;
    }
    let Some(w) = overlay_window() else { return };
    if !w.is_visible().unwrap_or(false) || ov().lock().unwrap().dragging {
        return;
    }
    let Some((rx, ry, width, height)) = to_overlay_coords(&w, x, y) else { return };
    if !point_in_rects(&ov().lock().unwrap(), rx, ry, width, height) {
        return;
    }
    set_mouse_capture(true);
    let _ = app().emit("overlay:hwMouse", json!({ "button": button, "x": rx, "y": ry }));
}

// ---------------------------------------------------------------- raccourcis

fn debounce(last: &mut Option<Instant>) -> bool {
    let now = Instant::now();
    if last.is_some_and(|t| now.duration_since(t) < Duration::from_millis(280)) {
        return false;
    }
    *last = Some(now);
    true
}

/// Raccourci de la barre des têtes (raccourci global + capteur matériel : dédupliqués).
pub fn trigger_heads_hotkey() {
    let ok = {
        let mut o = ov().lock().unwrap();
        debounce(&mut o.last_heads_at) && !o.shortcut_paused && o.champ_heads && (o.match_active || o.preview_active)
    };
    if ok {
        let _ = app().emit("overlay:toggleHeads", ());
    }
}

pub fn trigger_overlay_hotkey() {
    {
        let mut o = ov().lock().unwrap();
        if !debounce(&mut o.last_hk_at) || o.shortcut_paused || (!o.match_active && !o.preview_active) {
            return;
        }
        if o.preview_active {
            if o.preview_mode == "hud" || o.panel_open {
                o.preview_active = false;
                o.preview_mode.clear();
                o.panel_open = false;
                o.opened_by_hotkey = false;
            } else {
                o.panel_open = true;
                o.opened_by_hotkey = true;
            }
        } else {
            if !o.enabled {
                return;
            }
            o.panel_open = !o.panel_open;
            o.opened_by_hotkey = o.panel_open;
        }
        if !o.panel_open {
            o.hit_rects.retain(|r| r.kind != "panel");
        }
    }
    sync_visibility();
    broadcast_state();
    tick_hit_test();
}

/// « CommandOrControl+Alt+num1 » (format Electron) → format du plugin de raccourcis globaux.
fn to_plugin_accel(hk: &str) -> Option<String> {
    let mut out = Vec::new();
    for p in hk.split('+').map(str::trim).filter(|s| !s.is_empty()) {
        let low = p.to_lowercase();
        let k = match low.as_str() {
            "commandorcontrol" | "ctrl" | "control" => "Control".to_string(),
            "alt" => "Alt".into(),
            "shift" => "Shift".into(),
            "space" => "Space".into(),
            "tab" => "Tab".into(),
            "`" => "Backquote".into(),
            "-" => "Minus".into(),
            "=" => "Equal".into(),
            "[" => "BracketLeft".into(),
            "]" => "BracketRight".into(),
            "\\" => "Backslash".into(),
            ";" => "Semicolon".into(),
            "'" => "Quote".into(),
            "," => "Comma".into(),
            "." => "Period".into(),
            "/" => "Slash".into(),
            "insert" => "Insert".into(),
            "delete" => "Delete".into(),
            "home" => "Home".into(),
            "end" => "End".into(),
            "pageup" => "PageUp".into(),
            "pagedown" => "PageDown".into(),
            "up" => "ArrowUp".into(),
            "down" => "ArrowDown".into(),
            "left" => "ArrowLeft".into(),
            "right" => "ArrowRight".into(),
            "numadd" => "NumpadAdd".into(),
            "numsub" => "NumpadSubtract".into(),
            "nummult" => "NumpadMultiply".into(),
            "numdiv" => "NumpadDivide".into(),
            _ if low.len() == 1 && low.chars().all(|c| c.is_ascii_alphabetic()) => format!("Key{}", low.to_uppercase()),
            _ if low.len() == 1 && low.chars().all(|c| c.is_ascii_digit()) => format!("Digit{low}"),
            _ if low.starts_with("num") && low[3..].parse::<u8>().is_ok() => format!("Numpad{}", &low[3..]),
            _ if low.starts_with('f') && low[1..].parse::<u8>().is_ok() => low.to_uppercase(),
            _ => return None,
        };
        out.push(k);
    }
    Some(out.join("+"))
}

/// « Alt+X » → touche virtuelle + modificateurs pour le capteur matériel.
pub fn accel_to_vk(hk: &str) -> Accel {
    let mut a = Accel::default();
    let mut key = "";
    for p in hk.split('+').map(str::trim).filter(|s| !s.is_empty()) {
        match p.to_lowercase().as_str() {
            "commandorcontrol" | "ctrl" | "control" => a.ctrl = true,
            "alt" => a.alt = true,
            "shift" => a.shift = true,
            _ => key = p,
        }
    }
    let up = key.to_uppercase();
    a.vk = if up.len() == 1 && up.chars().all(|c| c.is_ascii_alphanumeric()) {
        up.as_bytes()[0] as i32
    } else if let Some(n) = up.strip_prefix('F').and_then(|n| n.parse::<i32>().ok()).filter(|n| (1..=24).contains(n)) {
        0x70 + n - 1
    } else if let Some(n) = up.strip_prefix("NUM").and_then(|n| n.parse::<i32>().ok()).filter(|n| (0..=9).contains(n)) {
        0x60 + n
    } else {
        match up.as_str() {
            "SPACE" => 0x20, "TAB" => 0x09, "`" => 0xC0, "-" => 0xBD, "=" => 0xBB,
            "[" => 0xDB, "]" => 0xDD, "\\" => 0xDC, ";" => 0xBA, "'" => 0xDE,
            "," => 0xBC, "." => 0xBE, "/" => 0xBF,
            "INSERT" => 0x2D, "DELETE" => 0x2E, "HOME" => 0x24, "END" => 0x23, "PAGEUP" => 0x21, "PAGEDOWN" => 0x22,
            "UP" => 0x26, "DOWN" => 0x28, "LEFT" => 0x25, "RIGHT" => 0x27,
            "NUMADD" => 0x6B, "NUMSUB" => 0x6D, "NUMMULT" => 0x6A, "NUMDIV" => 0x6F,
            _ => 0,
        }
    };
    a
}

/// (Ré)enregistre les deux raccourcis. Renvoie false si l'un d'eux est refusé par Windows.
pub fn register_shortcuts() -> bool {
    let gs = app().global_shortcut();
    let (hk, heads_hk, old) = {
        let mut o = ov().lock().unwrap();
        let hk = if !o.shortcut_paused && (o.enabled || o.preview_active) { o.hotkey.clone() } else { String::new() };
        let heads = if !o.shortcut_paused && o.champ_heads { o.heads_hotkey.clone() } else { String::new() };
        o.watch_hk = [accel_to_vk(&hk), accel_to_vk(&heads)];
        (hk, heads, std::mem::take(&mut o.registered))
    };
    for k in old {
        let _ = gs.unregister(k.as_str());
    }
    let mut ok = true;
    let mut registered = Vec::new();
    for (k, heads) in [(hk.clone(), false), (heads_hk.clone(), true)] {
        if k.is_empty() || (heads && k == hk) {
            continue;
        }
        let Some(acc) = to_plugin_accel(&k) else { ok = false; continue };
        let res = gs.on_shortcut(acc.as_str(), move |_app, _sc, ev| {
            if ev.state == ShortcutState::Pressed {
                if heads { trigger_heads_hotkey() } else { trigger_overlay_hotkey() }
            }
        });
        match res {
            Ok(()) => registered.push(acc),
            Err(_) => ok = false,
        }
    }
    ov().lock().unwrap().registered = registered;
    ok
}

// ---------------------------------------------------------------- capteur matériel (ex-helper C# watch_focus)

/// Thread unique et léger : raccourcis physiques, clics souris et fenêtre au premier plan.
pub fn start_watcher() {
    std::thread::spawn(|| {
        let my_pid = std::process::id();
        let mut was = [false; 2];
        let mut was_l = winutil::key_down(0x01);
        let mut was_r = winutil::key_down(0x02);
        let mut last_state = String::new();
        let mut last_game: isize = 0;
        let mut tick: u64 = 0;
        loop {
            let hks = ov().lock().unwrap().watch_hk;
            for (i, a) in hks.iter().enumerate() {
                if a.vk <= 0 {
                    continue;
                }
                let down = winutil::key_down(a.vk);
                if down && !was[i]
                    && winutil::key_down(0x11) == a.ctrl
                    && winutil::key_down(0x12) == a.alt
                    && winutil::key_down(0x10) == a.shift
                {
                    if i == 0 { trigger_overlay_hotkey() } else { trigger_heads_hotkey() }
                }
                was[i] = down;
            }
            for (vk, was_down, name) in [(0x01, &mut was_l, "left"), (0x02, &mut was_r, "right")] {
                let down = winutil::key_down(vk);
                if down && !*was_down {
                    if let Some((x, y)) = winutil::cursor_pos() {
                        handle_hardware_mouse(name, x, y, &last_state);
                    }
                }
                *was_down = down;
            }
            if tick % 12 == 0 {
                let fg = match winutil::foreground_window() {
                    Some((h, cls, pid)) => {
                        if cls == "RiotWindowClass" {
                            last_game = h;
                            "game"
                        } else if pid == my_pid {
                            "app"
                        } else {
                            let name = winutil::process_path(pid)
                                .and_then(|p| p.file_name().map(|f| f.to_string_lossy().to_lowercase()))
                                .unwrap_or_default();
                            if name == "league of legends.exe" {
                                last_game = h;
                                "game"
                            } else {
                                "other"
                            }
                        }
                    }
                    None if last_state == "game" && last_game != 0 && winutil::is_window(last_game) => "game",
                    None => "other",
                };
                if fg != last_state {
                    last_state = fg.to_string();
                    on_focus(fg);
                }
            }
            tick += 1;
            std::thread::sleep(Duration::from_millis(12));
        }
    });
}

fn on_focus(fg: &str) {
    // L'overlay appartient aussi à notre processus : on reste en « game » tant que la fenêtre principale n'a pas le focus
    if fg == "app" && !main_focused() {
        return;
    }
    {
        let mut o = ov().lock().unwrap();
        if o.focus == "game" && fg != "game" {
            o.opened_by_hotkey = false;
        }
        o.focus = fg.to_string();
    }
    sync_visibility();
}

// ---------------------------------------------------------------- commandes

#[tauri::command]
pub async fn overlay_get_config() -> CmdResult {
    Ok(public_state())
}

#[tauri::command]
pub async fn overlay_pause_shortcut(data: Value) -> CmdResult {
    ov().lock().unwrap().shortcut_paused = data.as_bool().unwrap_or(false);
    register_shortcuts();
    Ok(json!(true))
}

#[tauri::command]
pub async fn overlay_set_config(data: Value) -> CmdResult {
    let p = &data;
    let (prev_hk, prev_heads) = {
        let mut o = ov().lock().unwrap();
        let prev = (o.hotkey.clone(), o.heads_hotkey.clone());
        if let Some(b) = p["enabled"].as_bool() { o.enabled = b; }
        if let Some(b) = p["champHeads"].as_bool() { o.champ_heads = b; }
        if let Some(b) = p["skillHighlight"].as_bool() { o.skill_highlight = b; }
        if let Some(m @ ("always" | "onLevelUp")) = p["skillHighlightMode"].as_str() { o.skill_highlight_mode = m.into(); }
        if let Some(k @ ("azerty" | "qwerty")) = p["keyLayout"].as_str() { o.key_layout = k.into(); }
        if let Some(b) = p["champSelectPop"].as_bool() { o.champ_select_pop = b; }
        apply_champ_select_auto(&mut o, p);
        if let Some(b) = p["closeToTray"].as_bool() { o.close_to_tray = b; }
        if let Some(b) = p["startMinimized"].as_bool() { o.start_minimized = b; }
        if let Some(b) = p["launchAtStartup"].as_bool() { o.launch_at_startup = b; }
        if let Some(b) = p["discordRpc"].as_bool() { o.discord_rpc = b; }
        if let Some(h) = discord_hide_from(&p["discordHide"]) { o.discord_hide = h; }
        for (key, field) in [("hotkey", 0), ("headsHotkey", 1)] {
            if !p[key].is_null() {
                let clean = sanitize_accelerator(&p[key]).ok_or("Raccourci invalide.")?;
                if field == 0 { o.hotkey = clean } else { o.heads_hotkey = clean }
            }
        }
        if (!p["hotkey"].is_null() || !p["headsHotkey"].is_null()) && o.heads_hotkey == o.hotkey {
            o.hotkey = prev.0.clone();
            o.heads_hotkey = prev.1.clone();
            return Err("Ce raccourci est déjà utilisé par l'autre action de l'overlay.".into());
        }
        if !o.enabled && !o.preview_active {
            o.panel_open = false;
        }
        o.shortcut_paused = false;
        prev
    };
    if let Some(b) = p["launchAtStartup"].as_bool() {
        apply_windows_startup(b);
    }
    let ok = register_shortcuts();
    if !ok && (!p["hotkey"].is_null() || !p["headsHotkey"].is_null()) {
        {
            let mut o = ov().lock().unwrap();
            o.hotkey = prev_hk;
            o.heads_hotkey = prev_heads;
        }
        register_shortcuts();
        return Err("Ce raccourci est déjà réservé par Windows ou une autre application.".into());
    }
    save_config();
    crate::rebuild_tray_menu();
    sync_visibility();
    broadcast_state();
    Ok(public_state())
}

#[tauri::command]
pub async fn overlay_reset_positions() -> CmdResult {
    let _ = app().emit("overlay:resetPositions", ());
    Ok(json!(true))
}

#[tauri::command]
pub async fn overlay_toggle_panel(data: Value) -> CmdResult {
    let destroy = {
        let mut o = ov().lock().unwrap();
        o.panel_open = data.as_bool().unwrap_or(!o.panel_open);
        let mut destroy = false;
        if !o.panel_open {
            let was_panel_preview = o.preview_active && o.preview_mode != "hud";
            if was_panel_preview {
                o.preview_active = false;
                o.preview_mode.clear();
            }
            o.hit_rects.retain(|r| r.kind != "panel");
            destroy = was_panel_preview && !o.match_active;
        }
        destroy
    };
    if destroy {
        stop_hit_loop();
        destroy_overlay_window();
    }
    sync_visibility_now();
    broadcast_state();
    tick_hit_test();
    Ok(public_state())
}

#[tauri::command]
pub async fn overlay_set_preview(data: Value) -> CmdResult {
    let (active, mode) = if data.is_object() {
        (data["active"].as_bool().unwrap_or(false), data["mode"].as_str().unwrap_or("panel").to_string())
    } else {
        (data.as_bool().unwrap_or(false), "panel".to_string())
    };
    if active {
        read_lol_hud_global_scale();
    }
    let destroy = {
        let mut o = ov().lock().unwrap();
        o.preview_active = active;
        o.preview_mode = if active { mode.clone() } else { String::new() };
        o.panel_open = active && mode == "panel";
        !active && !o.match_active
    };
    if destroy {
        stop_hit_loop();
        destroy_overlay_window();
    }
    register_shortcuts();
    sync_visibility_now();
    broadcast_state();
    tick_hit_test();
    Ok(public_state())
}

#[tauri::command]
pub async fn overlay_set_interactive(data: Value) -> CmdResult {
    set_mouse_capture(data.as_bool().unwrap_or(false));
    Ok(Value::Null)
}

#[tauri::command]
pub async fn overlay_set_hit_rects(data: Value) -> CmdResult {
    let rects = data
        .as_array()
        .map(|a| {
            a.iter()
                .map(|r| HitRect {
                    left: r["left"].as_f64().unwrap_or(0.0),
                    top: r["top"].as_f64().unwrap_or(0.0),
                    right: r["right"].as_f64().unwrap_or(0.0),
                    bottom: r["bottom"].as_f64().unwrap_or(0.0),
                    kind: r["kind"].as_str().unwrap_or_default().to_string(),
                })
                .collect()
        })
        .unwrap_or_default();
    ov().lock().unwrap().hit_rects = rects;
    tick_hit_test();
    Ok(Value::Null)
}

#[tauri::command]
pub async fn overlay_set_dragging(data: Value) -> CmdResult {
    ov().lock().unwrap().dragging = data.as_bool().unwrap_or(false);
    tick_hit_test();
    Ok(Value::Null)
}

#[tauri::command]
pub async fn overlay_push_data(data: Value) -> CmdResult {
    let (started, ended, active, preview) = {
        let mut o = ov().lock().unwrap();
        o.last_payload = data.clone();
        let was = o.match_active;
        o.match_active = data["matchActive"].as_bool().unwrap_or(false);
        o.in_rift = o.match_active
            && !data["loadingScreen"].as_bool().unwrap_or(false)
            && data["gameTime"].as_f64().unwrap_or(0.0) >= 3.0;
        let started = o.match_active && !was;
        let ended = !o.match_active && was && !o.preview_active;
        if ended {
            o.panel_open = false;
            o.in_rift = false;
            o.hit_rects.clear();
        }
        (started, ended, o.match_active, o.preview_active)
    };
    if active {
        // Relu à chaque envoi : la taille d'interface peut changer en cours de partie
        read_lol_hud_global_scale();
    }
    if started {
        // Fenêtre préparée seulement quand une partie démarre vraiment
        create_overlay_window();
    } else if ended {
        stop_hit_loop();
        // Libère complètement la fenêtre overlay à la fin de la partie
        destroy_overlay_window();
    }
    sync_visibility_now();
    broadcast_state();
    if !data.is_null() && (active || preview) {
        let _ = app().emit("overlay:data", data);
    }
    Ok(Value::Null)
}

/// Envoie l'état et les dernières données à l'overlay une fois sa page chargée.
#[tauri::command]
pub async fn overlay_ready() -> CmdResult {
    let _ = app().emit("overlay:control", public_state());
    let payload = ov().lock().unwrap().last_payload.clone();
    if !payload.is_null() {
        let _ = app().emit("overlay:data", payload);
    }
    Ok(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hud_scale_prend_le_fichier_le_plus_recent() {
        let dir = std::env::temp_dir().join(format!("hextech-hud-scale-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let persisted = r#"{"files":[{"name":"Game.cfg","sections":[{"name":"HUD","settings":[{"name":"GlobalScale","value":"0.1300"}]}]}]}"#;
        std::fs::write(dir.join("PersistedSettings.json"), persisted).unwrap();
        assert_eq!(hud_scale_in(&dir), Some(0.13));
        std::thread::sleep(Duration::from_millis(50));
        std::fs::write(dir.join("game.cfg"), "[General]\nWidth=1920\n[HUD]\nShopScale=0.1400\nGlobalScale=0.5300\n").unwrap();
        assert_eq!(hud_scale_in(&dir), Some(0.53));
        std::thread::sleep(Duration::from_millis(50));
        std::fs::write(dir.join("PersistedSettings.json"), persisted).unwrap();
        assert_eq!(hud_scale_in(&dir), Some(0.13));
        std::fs::write(dir.join("PersistedSettings.json"), "{").unwrap();
        assert_eq!(hud_scale_in(&dir), Some(0.53));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
