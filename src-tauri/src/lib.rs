//! Hextech — application Tauri (remplace la version Electron).

mod accounts;
mod champselect;
mod common;
mod discord;
mod discord_card;
mod lcu;
mod opgg;
mod overlay;
mod scouting;
mod updater;
mod winutil;

use common::CmdResult;
use overlay::{app, ov};
use serde_json::{json, Value};
use std::sync::OnceLock;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

/// Arguments WebView2 communs aux deux fenêtres (ils doivent être identiques).
/// --disable-gpu : rendu logiciel, environ 200 Mo de RAM en moins sans perte visible.
pub const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --disable-gpu";

pub static APP: OnceLock<AppHandle> = OnceLock::new();

// ---------------------------------------------------------------- commandes générales

#[tauri::command]
async fn lcu(data: Value) -> CmdResult {
    let url = data.as_str().ok_or("URL manquante")?;
    champselect::lcu().get(url).await
}

#[tauri::command]
async fn client_state() -> CmdResult {
    Ok(json!(champselect::lcu().connected()))
}

/// API en partie (disponible seulement pendant une partie).
#[tauri::command]
async fn live() -> CmdResult {
    let res = common::http_insecure()
        .get("https://127.0.0.1:2999/liveclientdata/allgamedata")
        .timeout(std::time::Duration::from_secs(3))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("HTTP {}", res.status().as_u16()));
    }
    let text = res.text().await.map_err(|e| e.to_string())?;
    Ok(serde_json::from_str(&text).unwrap_or(Value::String(text)))
}

/// Ouvre un lien dans le navigateur (profils OP.GG uniquement).
#[tauri::command]
async fn open_opgg(data: Value) -> CmdResult {
    let url = data.as_str().unwrap_or_default();
    if url.starts_with("https://www.op.gg/summoners/") {
        open_external(url);
    }
    Ok(Value::Null)
}

/// Ouvre une URL ou un dossier avec l'application Windows associée.
pub fn open_external(target: &str) {
    use std::os::windows::process::CommandExt;
    let _ = std::process::Command::new("explorer.exe").arg(target).creation_flags(0x0800_0000).spawn();
}

#[tauri::command]
async fn win_minimize() -> CmdResult {
    if let Some(w) = app().get_webview_window("main") {
        let _ = w.minimize();
    }
    Ok(Value::Null)
}

#[tauri::command]
async fn win_maximize() -> CmdResult {
    if let Some(w) = app().get_webview_window("main") {
        if w.is_maximized().unwrap_or(false) { let _ = w.unmaximize(); } else { let _ = w.maximize(); }
    }
    Ok(Value::Null)
}

#[tauri::command]
async fn win_close() -> CmdResult {
    let to_tray = { let o = ov().lock().unwrap(); o.close_to_tray && !o.is_quitting };
    if let Some(w) = app().get_webview_window("main") {
        if to_tray { hide_main(&w); } else { quit(); }
    }
    Ok(Value::Null)
}

#[tauri::command]
async fn app_quit() -> CmdResult {
    quit();
    Ok(Value::Null)
}

/// Démarre le déplacement de la fenêtre principale (barre de titre personnalisée).
#[tauri::command]
async fn win_start_drag() -> CmdResult {
    if let Some(w) = app().get_webview_window("main") {
        let _ = w.start_dragging();
    }
    Ok(Value::Null)
}

fn quit() {
    ov().lock().unwrap().is_quitting = true;
    app().exit(0);
}

// ---------------------------------------------------------------- barre système

pub fn rebuild_tray_menu() {
    let Some(tray) = app().tray_by_id("main") else { return };
    if let Ok(menu) = build_tray_menu(app()) {
        let _ = tray.set_menu(Some(menu));
    }
}

fn build_tray_menu(a: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let (startup, to_tray) = { let o = ov().lock().unwrap(); (o.launch_at_startup, o.close_to_tray) };
    Menu::with_items(
        a,
        &[
            &MenuItem::with_id(a, "open", "Ouvrir Hextech", true, None::<&str>)?,
            &MenuItem::with_id(a, "settings", "Paramètres", true, None::<&str>)?,
            &PredefinedMenuItem::separator(a)?,
            &CheckMenuItem::with_id(a, "startup", "Lancer à l'allumage du PC", true, startup, None::<&str>)?,
            &CheckMenuItem::with_id(a, "tray", "Réduire dans la barre système à la fermeture", true, to_tray, None::<&str>)?,
            &PredefinedMenuItem::separator(a)?,
            &MenuItem::with_id(a, "quit", "Quitter complètement Hextech", true, None::<&str>)?,
        ],
    )
}

fn create_tray(a: &AppHandle) -> tauri::Result<()> {
    let menu = build_tray_menu(a)?;
    TrayIconBuilder::with_id("main")
        .icon(a.default_window_icon().cloned().expect("icône"))
        .tooltip("Hextech — Compagnon League of Legends")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|_a, ev| match ev.id().as_ref() {
            "open" => champselect::bring_to_front(),
            "settings" => {
                champselect::bring_to_front();
                let _ = app().emit("nav:goto", "settings");
            }
            "startup" => {
                let on = { let mut o = ov().lock().unwrap(); o.launch_at_startup = !o.launch_at_startup; o.launch_at_startup };
                overlay::apply_windows_startup(on);
                overlay::save_config();
                overlay::broadcast_state();
            }
            "tray" => {
                { let mut o = ov().lock().unwrap(); o.close_to_tray = !o.close_to_tray; }
                overlay::save_config();
                overlay::broadcast_state();
            }
            "quit" => quit(),
            _ => {}
        })
        .on_tray_icon_event(|_t, ev| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                let w = app().get_webview_window("main");
                match w {
                    Some(w) if w.is_visible().unwrap_or(false) && w.is_focused().unwrap_or(false) => { hide_main(&w); }
                    _ => champselect::bring_to_front(),
                }
            }
        })
        .build(a)?;
    Ok(())
}

// ---------------------------------------------------------------- fenêtre principale

fn create_main_window(a: &AppHandle, start_hidden: bool) -> tauri::Result<()> {
    let (sw, sh) = a
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| {
            let s = m.size().to_logical::<f64>(m.scale_factor());
            (s.width, s.height)
        })
        .unwrap_or((1920.0, 1080.0));
    let w = WebviewWindowBuilder::new(a, "main", WebviewUrl::App("index.html".into()))
        .title("Hextech")
        .inner_size(1420f64.min(sw - 40.0), 900f64.min(sh - 80.0))
        .min_inner_size(1020.0, 680.0)
        .center()
        .decorations(false)
        .shadow(true)
        .background_color(tauri::window::Color(6, 14, 23, 255))
        .visible(!start_hidden)
        .additional_browser_args(BROWSER_ARGS)
        .build()?;
    if start_hidden { set_low_memory(&w, true); }
    w.on_window_event(|ev| match ev {
        WindowEvent::Resized(_) => {
            if let Some(w) = app().get_webview_window("main") {
                let _ = app().emit("win:maximized", w.is_maximized().unwrap_or(false));
            }
        }
        WindowEvent::Focused(_) => overlay::sync_visibility(),
        WindowEvent::CloseRequested { api, .. } => {
            let to_tray = { let o = ov().lock().unwrap(); o.close_to_tray && !o.is_quitting };
            if to_tray {
                api.prevent_close();
                if let Some(w) = app().get_webview_window("main") {
                    hide_main(&w);
                }
            } else {
                quit();
            }
        }
        _ => {}
    });
    Ok(())
}

/// Cache la fenêtre principale et demande à WebView2 de libérer sa mémoire.
pub fn hide_main(w: &tauri::WebviewWindow) {
    let _ = w.hide();
    set_low_memory(w, true);
}

/// Caché : WebView2 passe invisible (libère le rendu GPU) et en MemoryUsageTargetLevel Low.
pub fn set_low_memory(w: &tauri::WebviewWindow, low: bool) {
    let _ = w.with_webview(move |wv| unsafe {
        use webview2_com::Microsoft::Web::WebView2::Win32::*;
        use windows_core::Interface;
        let ctrl = wv.controller();
        let _ = ctrl.SetIsVisible(!low);
        if let Ok(c) = ctrl.CoreWebView2().and_then(|c| c.cast::<ICoreWebView2_19>()) {
            let _ = c.SetMemoryUsageTargetLevel(if low { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL });
        }
    });
}

// ---------------------------------------------------------------- démarrage

pub fn run() {
    updater::apply_staged();
    let is_autostart = std::env::args().any(|a| a == "--autostart");
    common::migrate_data_dir();
    tauri::Builder::default()
        // Instance unique : relancer Hextech.exe ramène la fenêtre existante
        .plugin(tauri_plugin_single_instance::init(|_a, _args, _cwd| champselect::bring_to_front()))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(move |a| {
            let _ = APP.set(a.handle().clone());
            overlay::load_config();
            overlay::read_lol_hud_global_scale();
            let (startup, start_min) = { let o = ov().lock().unwrap(); (o.launch_at_startup, o.start_minimized) };
            overlay::apply_windows_startup(startup);
            create_tray(a.handle())?;
            create_main_window(a.handle(), is_autostart && start_min)?;
            overlay::register_shortcuts();
            overlay::start_watcher();

            // Client LoL : connexion + événements
            let lcu = lcu::Lcu::new();
            a.manage(lcu.clone());
            let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
            lcu.spawn(tx);
            tauri::async_runtime::spawn(async move {
                while let Some(ev) = rx.recv().await {
                    match ev {
                        lcu::LcuEvent::Connected(c) => { let _ = app().emit("client", c); }
                        lcu::LcuEvent::Json { uri, event_type, data } => champselect::on_lcu_event(&uri, &event_type, data),
                    }
                }
            });
            accounts::init(a.handle());
            discord::start();
            updater::start(a.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            lcu,
            client_state,
            live,
            open_opgg,
            win_minimize,
            win_maximize,
            win_close,
            win_start_drag,
            app_quit,
            champselect::win_focus_champ_select,
            champselect::runes_import,
            champselect::items_import,
            overlay::overlay_get_config,
            overlay::overlay_set_config,
            overlay::overlay_pause_shortcut,
            overlay::overlay_toggle_panel,
            overlay::overlay_set_preview,
            overlay::overlay_reset_positions,
            overlay::overlay_push_data,
            overlay::overlay_set_interactive,
            overlay::overlay_set_hit_rects,
            overlay::overlay_set_dragging,
            overlay::overlay_ready,
            opgg::build_get,
            opgg::champ_stats,
            scouting::scout_players,
            accounts::accounts_list,
            accounts::accounts_save,
            accounts::accounts_bulk_add,
            accounts::accounts_delete,
            accounts::accounts_copy_password,
            accounts::accounts_refresh_rank,
            accounts::accounts_refresh_all,
            accounts::accounts_preflight,
            accounts::accounts_login,
            accounts::accounts_login_log,
            accounts::accounts_cancel_login,
            accounts::accounts_retype,
            accounts::accounts_open_folder,
            accounts::lp_overview,
            accounts::lp_record_live,
            accounts::profile_opgg_season,
            accounts::accounts_collection_record,
            accounts::accounts_collection,
            updater::update_status,
            updater::update_restart,
        ])
        .build(tauri::generate_context!())
        .expect("démarrage de Hextech")
        .run(|_a, ev| {
            // Reste dans la barre système quand la fenêtre est masquée
            if let tauri::RunEvent::ExitRequested { api, code, .. } = ev {
                if code.is_none() && !ov().lock().unwrap().is_quitting {
                    api.prevent_exit();
                }
            }
        });
}
