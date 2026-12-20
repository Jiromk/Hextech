//! Champ Select : événements du client, acceptation auto, auto-ban / auto-pick, import runes & objets.

use crate::common::CmdResult;
use crate::lcu::Lcu;
use crate::overlay::{app, broadcast_state, ov, sync_visibility};
use rand::seq::SliceRandom;
use serde_json::{json, Value};
use std::collections::HashSet;
use std::sync::Arc;
use tauri::{Emitter, Manager};

const PAGE_PREFIX: &str = "Hextech - ";
const LEGACY_PREFIXES: [&str; 2] = ["Jirol - ", "Outil LoL - "];

fn pos_label(p: &str) -> &'static str {
    match p {
        "top" => "Top",
        "jungle" => "Jungle",
        "mid" => "Mid",
        "adc" => "ADC",
        "support" => "Support",
        "aram" => "ARAM",
        _ => "",
    }
}

pub fn lcu() -> Arc<Lcu> {
    app().state::<Arc<Lcu>>().inner().clone()
}

/// Ramène Hextech au premier plan (Champ Select, double-clic sur l'exe…).
pub fn bring_to_front() {
    if let Some(w) = app().get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        crate::set_low_memory(&w, false);
        let _ = w.set_always_on_top(true);
        let _ = w.set_focus();
        let w2 = w.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(400)).await;
            let _ = w2.set_always_on_top(false);
        });
    }
}

fn enter_champ_select() {
    let pop = {
        let mut o = ov().lock().unwrap();
        if o.in_champ_select {
            return;
        }
        o.in_champ_select = true;
        o.champ_select_pop
    };
    if pop {
        bring_to_front();
        let _ = app().emit("champselect:focus", ());
    }
}

/// Événements WebSocket du client LoL.
pub fn on_lcu_event(uri: &str, event_type: &str, data: Value) {
    match uri {
        "/lol-champ-select/v1/session" => {
            let active = event_type != "Delete" && !data.is_null();
            if active {
                enter_champ_select();
            } else {
                let mut o = ov().lock().unwrap();
                o.in_champ_select = false;
                o.handled_actions.clear();
                o.prepicked_actions.clear();
            }
            let _ = app().emit("champselect", if active { data.clone() } else { Value::Null });
            if active {
                tauri::async_runtime::spawn(auto_prepick(data.clone()));
                tauri::async_runtime::spawn(auto_ban_pick(data));
            }
        }
        "/lol-gameflow/v1/gameflow-phase" => {
            let phase = data.as_str().unwrap_or_default();
            if phase == "ChampSelect" {
                enter_champ_select();
            } else {
                ov().lock().unwrap().in_champ_select = false;
            }
            if phase == "GameStart" || phase == "InProgress" {
                let started = {
                    let mut o = ov().lock().unwrap();
                    let started = !o.match_active;
                    o.match_active = true;
                    started
                };
                if started {
                    broadcast_state();
                }
            } else if ["WaitingForStats", "PreEndOfGame", "EndOfGame"].contains(&phase) {
                {
                    let mut o = ov().lock().unwrap();
                    o.match_active = false;
                    o.panel_open = false;
                }
                sync_visibility();
                broadcast_state();
                let _ = app().emit("game:ended", ());
            }
        }
        // Acceptation automatique de la file
        "/lol-matchmaking/v1/ready-check" => {
            let auto = ov().lock().unwrap().auto_accept;
            if auto && data["state"] == "InProgress" && data["playerResponse"] == "None" {
                tauri::async_runtime::spawn(async {
                    let _ = lcu().request("/lol-matchmaking/v1/ready-check/accept", "POST", None).await;
                });
            }
        }
        _ => {}
    }
}

fn ids(v: &Value) -> HashSet<i64> {
    v.as_array().map(|a| a.iter().filter_map(Value::as_i64).collect()).unwrap_or_default()
}

/// Auto-ban / auto-pick : premier choix disponible, verrouillé dès que c'est mon tour.
/// Pré-pick : dès le début de la draft, survole le premier choix disponible (sans verrouiller)
/// pour montrer son champion aux alliés et éviter qu'ils le bannissent. Une seule fois par draft :
/// si le joueur change de survol, on ne le remplace pas.
async fn auto_prepick(session: Value) {
    let me = session["localPlayerCellId"].as_i64().unwrap_or(-1);
    let actions: Vec<&Value> = session["actions"].as_array().into_iter().flatten().flat_map(|g| g.as_array().into_iter().flatten()).collect();
    let Some(action) = actions.iter().find(|a| {
        a["actorCellId"].as_i64() == Some(me) && a["type"] == "pick" && a["completed"].as_bool() != Some(true)
    }) else {
        return;
    };
    // Déjà un survol (le joueur ou nous) : on n'y touche pas
    if action["championId"].as_i64().unwrap_or(0) != 0 {
        return;
    }
    let action_id = action["id"].as_i64().unwrap_or(-1);
    let my_team = session["myTeam"].as_array().cloned().unwrap_or_default();
    let role = my_team
        .iter()
        .find(|p| p["cellId"].as_i64() == Some(me))
        .and_then(|p| p["assignedPosition"].as_str())
        .unwrap_or_default()
        .to_lowercase();
    let choices = {
        let mut o = ov().lock().unwrap();
        if !o.auto_pick || o.prepicked_actions.contains(&action_id) {
            return;
        }
        let list = o.pick_choices_by_role.get(&role).filter(|l| l.iter().any(|&x| x != 0)).copied().unwrap_or(o.pick_choices);
        if !list.iter().any(|&x| x != 0) {
            return;
        }
        o.prepicked_actions.insert(action_id);
        list
    };
    let result: Result<(), String> = async {
        let available = ids(&lcu().get("/lol-champ-select/v1/pickable-champion-ids").await?);
        let Some(champion_id) = prepick_target(&session, &choices, &available) else {
            return Ok(());
        };
        lcu()
            .request(&format!("/lol-champ-select/v1/session/actions/{action_id}"), "PATCH", Some(json!({ "championId": champion_id })))
            .await?;
        Ok(())
    }
    .await;
    if result.is_err() {
        ov().lock().unwrap().prepicked_actions.remove(&action_id);
    }
}

/// Premier choix possédé et libre : pas survolé / pris par un allié, pas pris en face, pas banni.
fn prepick_target(session: &Value, choices: &[i64; 3], available: &HashSet<i64>) -> Option<i64> {
    let me = session["localPlayerCellId"].as_i64().unwrap_or(-1);
    let mut taken: HashSet<i64> = session["myTeam"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|p| p["cellId"].as_i64() != Some(me))
        .flat_map(|p| [p["championId"].as_i64(), p["championPickIntent"].as_i64()])
        .flatten()
        .collect();
    taken.extend(session["theirTeam"].as_array().into_iter().flatten().filter_map(|p| p["championId"].as_i64()));
    let bans = session["actions"].as_array().into_iter().flatten().flat_map(|g| g.as_array().into_iter().flatten());
    taken.extend(bans.filter(|a| a["type"] == "ban" && a["completed"].as_bool() == Some(true)).filter_map(|a| a["championId"].as_i64()));
    choices.iter().copied().find(|&id| id != 0 && available.contains(&id) && !taken.contains(&id))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prepick_skips_taken_champions() {
        // Moi = cellule 2. Choix : Ahri (103, survolée par un allié), Lux (99, bannie), Jinx (222, non possédée), Nami (267)
        let session = json!({
            "localPlayerCellId": 2,
            "myTeam": [
                { "cellId": 1, "championId": 0, "championPickIntent": 103 },
                { "cellId": 2, "championId": 0, "championPickIntent": 0 }
            ],
            "theirTeam": [{ "cellId": 6, "championId": 0 }],
            "actions": [[
                { "id": 1, "actorCellId": 6, "type": "ban", "completed": true, "championId": 99 },
                { "id": 2, "actorCellId": 1, "type": "ban", "completed": false, "championId": 267 }
            ]]
        });
        let available: HashSet<i64> = [103, 99, 267].into_iter().collect();
        // Le ban 267 n'est pas encore validé (simple survol de ban) : Nami reste possible
        assert_eq!(prepick_target(&session, &[103, 99, 267], &available), Some(267));
        assert_eq!(prepick_target(&session, &[103, 222, 0], &available), None);
        // Ma propre intention ne me bloque pas
        let mut s2 = session.clone();
        s2["myTeam"][1]["championPickIntent"] = json!(103);
        s2["myTeam"][0]["championPickIntent"] = json!(0);
        assert_eq!(prepick_target(&s2, &[103, 267, 0], &available), Some(103));
    }
}

async fn auto_ban_pick(session: Value) {
    let me = session["localPlayerCellId"].as_i64().unwrap_or(-1);
    let actions: Vec<&Value> = session["actions"].as_array().into_iter().flatten().flat_map(|g| g.as_array().into_iter().flatten()).collect();
    let Some(action) = actions.iter().find(|a| {
        a["actorCellId"].as_i64() == Some(me)
            && a["isInProgress"].as_bool() == Some(true)
            && a["completed"].as_bool() != Some(true)
            && (a["type"] == "ban" || a["type"] == "pick")
    }) else {
        return;
    };
    let action_id = action["id"].as_i64().unwrap_or(-1);
    let is_ban = action["type"] == "ban";
    let my_team = session["myTeam"].as_array().cloned().unwrap_or_default();
    // Liste du rôle attribué si elle est remplie, sinon liste par défaut (blind pick, rôle vide)
    let role = my_team
        .iter()
        .find(|p| p["cellId"].as_i64() == Some(me))
        .and_then(|p| p["assignedPosition"].as_str())
        .unwrap_or_default()
        .to_lowercase();
    let choices = {
        let mut o = ov().lock().unwrap();
        if o.handled_actions.contains(&action_id) {
            return;
        }
        let (on, by_role, default) = if is_ban {
            (o.auto_ban, &o.ban_choices_by_role, o.ban_choices)
        } else {
            (o.auto_pick, &o.pick_choices_by_role, o.pick_choices)
        };
        let list = by_role.get(&role).filter(|l| l.iter().any(|&x| x != 0)).copied().unwrap_or(default);
        if !on || !list.iter().any(|&x| x != 0) {
            return;
        }
        o.handled_actions.insert(action_id);
        list
    };
    let kind = if is_ban { "bannable" } else { "pickable" };
    let result: Result<(), String> = async {
        let available = ids(&lcu().get(&format!("/lol-champ-select/v1/{kind}-champion-ids")).await?);
        // On ne bannit pas un champion qu'un allié a choisi ou survole
        let allies: HashSet<i64> = my_team
            .iter()
            .flat_map(|p| [p["championId"].as_i64(), p["championPickIntent"].as_i64()])
            .flatten()
            .collect();
        let mut champion = choices.iter().copied().find(|&id| id != 0 && available.contains(&id) && !(is_ban && allies.contains(&id)));
        if champion.is_none() && is_ban {
            // Tous les bans souhaités sont indisponibles : ban aléatoire parmi les champions absents de la draft
            let mut present = allies.clone();
            present.extend(session["theirTeam"].as_array().into_iter().flatten().filter_map(|p| p["championId"].as_i64()));
            present.extend(actions.iter().filter_map(|a| a["championId"].as_i64()));
            let pool: Vec<i64> = available.iter().copied().filter(|id| !present.contains(id)).collect();
            champion = pool.choose(&mut rand::thread_rng()).copied();
        }
        let Some(champion_id) = champion else { return Ok(()) };
        lcu()
            .request(
                &format!("/lol-champ-select/v1/session/actions/{action_id}"),
                "PATCH",
                Some(json!({ "championId": champion_id, "completed": true })),
            )
            .await?;
        Ok(())
    }
    .await;
    if result.is_err() {
        // Réessai à la prochaine mise à jour de la session
        ov().lock().unwrap().handled_actions.remove(&action_id);
    }
}

#[tauri::command]
pub async fn win_focus_champ_select() -> CmdResult {
    enter_champ_select_quiet();
    Ok(Value::Null)
}

fn enter_champ_select_quiet() {
    let pop = {
        let mut o = ov().lock().unwrap();
        if o.in_champ_select {
            return;
        }
        o.in_champ_select = true;
        o.champ_select_pop
    };
    if pop {
        bring_to_front();
    }
}

#[tauri::command]
pub async fn runes_import(data: Value) -> CmdResult {
    let name = data["name"].as_str().unwrap_or_default();
    let build = &data["build"];
    let l = lcu();
    let pages = l.get("/lol-perks/v1/pages").await?;
    let can_add = l.get("/lol-perks/v1/inventory").await?["canAddCustomPage"].as_bool().unwrap_or(false);
    let pages = pages.as_array().cloned().unwrap_or_default();
    let is_own = |p: &Value| p["name"].as_str().is_some_and(|n| n.starts_with(PAGE_PREFIX) || LEGACY_PREFIXES.iter().any(|l| n.starts_with(l)));
    let editable = |p: &&Value| p["isEditable"].as_bool() == Some(true);
    // On remplace notre propre page ; s'il n'y en a pas et qu'aucun emplacement n'est libre, la page active
    let old = pages
        .iter()
        .filter(editable)
        .find(|p| is_own(p))
        .or_else(|| if can_add { None } else { pages.iter().filter(editable).find(|p| p["current"].as_bool() == Some(true)) })
        .cloned();
    if old.is_none() && !can_add {
        return Err("Aucun emplacement de page de runes libre ni modifiable".into());
    }
    if let Some(o) = &old {
        l.request(&format!("/lol-perks/v1/pages/{}", o["id"]), "DELETE", None).await?;
    }
    let pos = build["position"].as_str().unwrap_or_default();
    l.request(
        "/lol-perks/v1/pages",
        "POST",
        Some(json!({
            "name": format!("{PAGE_PREFIX}{name} {}", pos_label(pos)),
            "primaryStyleId": build["runes"]["primaryStyleId"],
            "subStyleId": build["runes"]["subStyleId"],
            "selectedPerkIds": build["runes"]["perkIds"],
            "current": true,
        })),
    )
    .await?;
    let replaced = old.filter(|o| !is_own(o)).map(|o| o["name"].clone()).unwrap_or(Value::Null);
    Ok(json!({ "replaced": replaced }))
}

/// Ensemble d'objets du client (visible dans la boutique en jeu), un par champion.
#[tauri::command]
pub async fn items_import(data: Value) -> CmdResult {
    let champion_id = data["championId"].clone();
    let name = data["name"].as_str().unwrap_or_default();
    let build = &data["build"];
    let l = lcu();
    let summoner_id = l.get("/lol-summoner/v1/current-summoner").await?["summonerId"].clone();
    let url = format!("/lol-item-sets/v1/item-sets/{summoner_id}/sets");
    let mut current = l.get(&url).await?;
    let uid = format!("Hextech_{champion_id}");
    let legacy_uids = [format!("Jirol_{champion_id}"), format!("OutilLoL_{champion_id}")];
    let block = |kind: &str, ids: Vec<Value>| {
        json!({
            "type": kind, "hideIfSummonerSpell": "", "showIfSummonerSpell": "",
            "items": ids.into_iter().map(|id| json!({ "id": id.to_string().trim_matches('"'), "count": 1 })).collect::<Vec<_>>(),
        })
    };
    let ids_of = |v: &Value| v["ids"].as_array().cloned().unwrap_or_default();
    let dedup = |list: Vec<Value>| {
        let mut seen = HashSet::new();
        list.into_iter().filter(|v| seen.insert(v.to_string())).collect::<Vec<_>>()
    };
    let boots_src: Vec<Value> = match build["bootsList"].as_array() {
        Some(l) if !l.is_empty() => l.clone(),
        _ => vec![build["boots"].clone()],
    };
    let boot_ids = dedup(boots_src.iter().filter(|b| !b.is_null()).flat_map(ids_of).collect());
    let firsts = |k: &str| dedup(build[k].as_array().into_iter().flatten().filter_map(|f| f["ids"].get(0).cloned()).collect());
    let mut blocks = Vec::new();
    if !build["starter"].is_null() { blocks.push(block("Départ", ids_of(&build["starter"]))); }
    if !boot_ids.is_empty() { blocks.push(block("Bottes", boot_ids)); }
    if !build["core"].is_null() { blocks.push(block("Objets principaux", ids_of(&build["core"]))); }
    for (k, label) in [("fourth", "4e objet (au choix)"), ("fifth", "5e objet (au choix)"), ("sixth", "6e objet (au choix)")] {
        let ids = firsts(k);
        if !ids.is_empty() { blocks.push(block(label, ids)); }
    }
    let pos = build["position"].as_str().unwrap_or_default();
    let set = json!({
        "uid": uid, "title": format!("{PAGE_PREFIX}{name} {}", pos_label(pos)), "type": "custom", "map": "any", "mode": "any",
        "sortrank": 0, "startedFrom": "blank", "preferredItemSlots": [],
        "associatedChampions": [champion_id], "associatedMaps": [if pos == "aram" { 12 } else { 11 }],
        "blocks": blocks,
    });
    let mut sets: Vec<Value> = current["itemSets"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(|s| s["uid"] != uid.as_str() && !legacy_uids.iter().any(|l| s["uid"] == l.as_str()))
        .collect();
    sets.push(set);
    current["itemSets"] = Value::Array(sets);
    current["timestamp"] = json!(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0));
    l.request(&url, "PUT", Some(current)).await?;
    Ok(Value::Null)
}
