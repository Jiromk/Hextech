//! Scouting des 10 joueurs (OP.GG + LCU). Port de scouting.js (même forme JSON).
use crate::common::CmdResult;
use crate::lcu::Lcu;
use crate::opgg::{arr, cap_tier, js_round, js_string, nn, num, path, to_number, truthy};
use futures_util::future::{BoxFuture, FutureExt, Shared};
use futures_util::StreamExt;
use serde_json::{json, Map, Value};
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

const APEX: [&str; 3] = ["MASTER", "GRANDMASTER", "CHALLENGER"];
const VALID_TIERS: [&str; 10] =
    ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND", "MASTER", "GRANDMASTER", "CHALLENGER"];
const ROLES: [&str; 5] = ["top", "jungle", "middle", "bottom", "utility"];

pub fn norm_pos(p: &str) -> Option<&'static str> {
    match p {
        "TOP" | "top" => Some("top"),
        "JUNGLE" | "jungle" => Some("jungle"),
        "MIDDLE" | "MID" | "middle" | "mid" => Some("middle"),
        "BOTTOM" | "BOT" | "ADC" | "bottom" | "adc" => Some("bottom"),
        "UTILITY" | "SUPPORT" | "SUPP" | "utility" | "support" => Some("utility"),
        _ => None,
    }
}

pub fn pos_fr(p: &str) -> Option<&'static str> {
    match p {
        "top" => Some("Top"),
        "jungle" => Some("Jungle"),
        "middle" => Some("Mid"),
        "bottom" => Some("ADC"),
        "utility" => Some("Support"),
        _ => None,
    }
}

fn is_valid_tier(v: Option<&Value>) -> bool {
    let t = if truthy(v) { js_string(v).to_uppercase() } else { String::new() };
    VALID_TIERS.contains(&t.as_str())
}

/// `String(v || '')`.
fn str_or_empty(v: Option<&Value>) -> String {
    if truthy(v) { js_string(v) } else { String::new() }
}

fn map_timeline_pos(lane: Option<&Value>, role: Option<&Value>, s1: Option<&Value>, s2: Option<&Value>, cs: f64, dur: Option<&Value>) -> Option<&'static str> {
    let is11 = |v: Option<&Value>| v.and_then(Value::as_f64) == Some(11.0);
    if is11(s1) || is11(s2) {
        return Some("jungle");
    }
    let l = str_or_empty(lane).to_uppercase();
    let r = str_or_empty(role).to_uppercase();
    let dur = to_number(dur);
    let csm = if dur > 0.0 { cs / (dur / 60.0) } else { 0.0 };
    match l.as_str() {
        "TOP" => return Some("top"),
        "JUNGLE" => return Some("jungle"),
        "MIDDLE" | "MID" => return Some("middle"),
        "BOTTOM" | "BOT" => {
            if csm >= 4.5 || r.contains("CARRY") {
                return Some("bottom");
            }
            if r.contains("SUPPORT") {
                return Some("utility");
            }
            return Some("bottom");
        }
        _ => {}
    }
    if r.contains("SUPPORT") && csm < 3.5 {
        return Some("utility");
    }
    None
}

// ---------- Région (cache 1 min) ----------

async fn detect_region(lcu: &Lcu) -> String {
    static CACHED: Mutex<(Option<Instant>, String)> = Mutex::new((None, String::new()));
    {
        let c = CACHED.lock().unwrap();
        if c.0.is_some_and(|at| at.elapsed() < Duration::from_secs(60)) && !c.1.is_empty() {
            return c.1.clone();
        }
    }
    if lcu.connected() {
        let r = lcu.get("/riotclient/region-locale").await.ok();
        let r = r.as_ref();
        let v = path(r, &["webRegion"]).filter(|v| truthy(Some(v))).or(path(r, &["region"]));
        let reg = str_or_empty(v).to_lowercase();
        if !reg.is_empty() {
            *CACHED.lock().unwrap() = (Some(Instant::now()), reg.clone());
            return reg;
        }
    }
    let c = CACHED.lock().unwrap();
    if c.1.is_empty() { "euw".into() } else { c.1.clone() }
}

// ---------- Données LCU d'un joueur ----------

struct Ranked {
    is_ranked: bool,
    tier: String,
    division: Value,
    lp: Value,
    wins: f64,
    losses: f64,
    queue_label: &'static str,
    prev_tier: Option<String>,
}

struct LcuData {
    resolved_name: Option<String>,
    level: Value,
    ranked: Option<Ranked>,
    recent_games: usize,
    recent_wins: usize,
    recent_wr: Option<f64>,
    streak: i64,
    rift_games: i64,
    role_counts: [i64; 5],
    main_role: Option<&'static str>,
    main_role_share: f64,
    recent_champs: Vec<Value>,
    recent_match_ids: Vec<Value>,
}

async fn fetch_lcu_player_data(lcu: &Lcu, game_name: &str, tag_line: &str, puuid: Option<&str>) -> Option<LcuData> {
    if !lcu.connected() {
        return None;
    }
    let mut target = puuid.map(String::from);
    let mut level = Value::Null;
    let mut resolved_name = (!game_name.is_empty() && !tag_line.is_empty()).then(|| format!("{game_name}#{tag_line}"));

    if target.is_none() && !game_name.is_empty() && !tag_line.is_empty() {
        let url = format!("/lol-summoner/v1/summoners?name={}", urlencoding::encode(&format!("{game_name}#{tag_line}")));
        if let Ok(s) = lcu.get(&url).await {
            if truthy(s.get("puuid")) {
                target = Some(js_string(s.get("puuid")));
                level = nn(s.get("summonerLevel")).cloned().unwrap_or(Value::Null);
                if truthy(s.get("gameName")) && truthy(s.get("tagLine")) {
                    resolved_name = Some(format!("{}#{}", js_string(s.get("gameName")), js_string(s.get("tagLine"))));
                }
            }
        }
    }
    let target = target?;

    let need_level = !truthy(Some(&level));
    let rk_url = format!("/lol-ranked/v1/ranked-stats/{target}");
    let mh_url = format!("/lol-match-history/v1/products/lol/{target}/matches?begIndex=0&endIndex=20");
    let (rk, mh, sum_by_puuid) = tokio::join!(
        lcu.get(&rk_url),
        lcu.get(&mh_url),
        async {
            if need_level {
                lcu.get(&format!("/lol-summoner/v2/summoners/puuid/{target}")).await.ok()
            } else {
                None
            }
        }
    );
    let (rk, mh) = (rk.ok(), mh.ok());
    let sum_by_puuid = sum_by_puuid.as_ref();

    if !truthy(Some(&level)) && truthy(path(sum_by_puuid, &["summonerLevel"])) {
        level = path(sum_by_puuid, &["summonerLevel"]).cloned().unwrap_or(Value::Null);
    }
    if resolved_name.is_none() && truthy(path(sum_by_puuid, &["gameName"])) && truthy(path(sum_by_puuid, &["tagLine"])) {
        resolved_name =
            Some(format!("{}#{}", js_string(path(sum_by_puuid, &["gameName"])), js_string(path(sum_by_puuid, &["tagLine"]))));
    }

    // Extraction du rang LCU (Solo/Duo prioritaire, sinon Flex)
    let mut ranked = None;
    if let Some(qm) = path(rk.as_ref(), &["queueMap"]).filter(|q| truthy(Some(q))) {
        let solo = qm.get("RANKED_SOLO_5x5").filter(|v| truthy(Some(v)));
        let flex = qm.get("RANKED_FLEX_SR").filter(|v| truthy(Some(v)));
        let solo_valid = solo.is_some() && is_valid_tier(path(solo, &["tier"]));
        let flex_valid = flex.is_some() && is_valid_tier(path(flex, &["tier"]));
        let pick = if solo_valid { solo } else if flex_valid { flex } else { solo };
        let raw_tier = str_or_empty(path(pick, &["tier"])).to_uppercase();
        let is_ranked = VALID_TIERS.contains(&raw_tier.as_str());
        let division = path(pick, &["division"]);
        let num0 = |k: &str| to_number(Some(nn(path(pick, &[k])).unwrap_or(&json!(0))));
        let prev = path(pick, &["previousSeasonEndTier"]);
        ranked = Some(Ranked {
            is_ranked,
            tier: if is_ranked { cap_tier(&raw_tier) } else { "Unranked".into() },
            division: if is_ranked
                && !APEX.contains(&raw_tier.as_str())
                && truthy(division)
                && division.and_then(Value::as_str) != Some("NA")
            {
                division.cloned().unwrap_or(Value::Null)
            } else {
                json!("")
            },
            lp: if is_ranked { num(num0("leaguePoints")) } else { Value::Null },
            wins: num0("wins"),
            losses: num0("losses"),
            queue_label: if solo_valid { "Solo/Duo" } else if flex_valid { "Flex" } else { "Solo/Duo" },
            prev_tier: is_valid_tier(prev).then(|| cap_tier(&js_string(prev))),
        });
    }

    // Analyse des 20 dernières parties (série V/D, WR récent, rôle principal, stats champions de secours)
    let raw_games: Vec<&Value> = arr(nn(path(mh.as_ref(), &["games", "games"])))
        .iter()
        .filter(|g| to_number(Some(nn(path(Some(g), &["gameDuration"])).unwrap_or(&json!(0)))) >= 300.0)
        .collect();
    let mut streak: i64 = 0;
    let mut recent_wins = 0;
    let mut role_counts = [0i64; 5];
    let mut rift_games = 0;
    let mut champs: Vec<(f64, [f64; 6])> = Vec::new(); // id, [games, wins, losses, kills, deaths, assists]
    let mut recent_match_ids = Vec::new();

    for (idx, g) in raw_games.iter().enumerate() {
        let parts = path(Some(g), &["participants"]);
        let mut part = parts.and_then(|p| p.get(0));
        let parts_arr = arr(parts);
        if parts_arr.len() > 1 && !arr(path(Some(g), &["participantIdentities"])).is_empty() {
            let pid = arr(path(Some(g), &["participantIdentities"]))
                .iter()
                .find(|pi| path(Some(pi), &["player", "puuid"]).and_then(Value::as_str) == Some(target.as_str()))
                .and_then(|pi| nn(pi.get("participantId")));
            if let Some(pid) = pid {
                part = parts_arr.iter().find(|x| x.get("participantId") == Some(pid)).or(part);
            }
        }
        let Some(stats) = path(part, &["stats"]).filter(|s| truthy(Some(s))) else { continue };
        let part = part.unwrap_or(&Value::Null);
        let win = truthy(stats.get("win"));
        if win {
            recent_wins += 1;
        }
        if truthy(g.get("gameId")) && idx < 15 {
            let at = to_number(Some(g.get("gameCreation").filter(|v| truthy(Some(v))).unwrap_or(&json!(0))));
            recent_match_ids.push(json!({ "id": format!("lcu:{}", js_string(g.get("gameId"))), "win": win, "at": num(at) }));
        }

        let idx = idx as i64;
        if idx == 0 {
            streak = if win { 1 } else { -1 };
        } else if streak > 0 && win && idx == streak {
            streak += 1;
        } else if streak < 0 && !win && idx == -streak {
            streak -= 1;
        }

        let n0 = |k: &str| to_number(Some(nn(stats.get(k)).unwrap_or(&json!(0))));
        // Rôle en Faille de l'invocateur
        if g.get("queueId").and_then(Value::as_f64).is_some_and(|q| [400.0, 420.0, 430.0, 440.0, 490.0].contains(&q)) {
            let total_cs = n0("totalMinionsKilled") + n0("neutralMinionsKilled");
            let pos = map_timeline_pos(
                path(Some(part), &["timeline", "lane"]),
                path(Some(part), &["timeline", "role"]),
                part.get("spell1Id"),
                part.get("spell2Id"),
                total_cs,
                g.get("gameDuration"),
            );
            if let Some(pos) = pos {
                let i = ROLES.iter().position(|r| *r == pos).unwrap_or(0);
                role_counts[i] += 1;
                rift_games += 1;
            }
        }

        let cid = to_number(part.get("championId"));
        if cid > 0.0 {
            let i = match champs.iter().position(|c| c.0 == cid) {
                Some(i) => i,
                None => {
                    champs.push((cid, [0.0; 6]));
                    champs.len() - 1
                }
            };
            let c = &mut champs[i].1;
            c[0] += 1.0;
            if win { c[1] += 1.0 } else { c[2] += 1.0 }
            c[3] += n0("kills");
            c[4] += n0("deaths");
            c[5] += n0("assists");
        }
    }

    let mut recent_champs: Vec<(f64, Value)> = champs
        .iter()
        .map(|(id, c)| {
            (
                c[0],
                json!({
                    "id": num(*id),
                    "games": num(c[0]),
                    "wins": num(c[1]),
                    "losses": num(c[2]),
                    "winRate": num(js_round((c[1] / c[0]) * 1000.0) / 10.0),
                    "kda": num(js_round(((c[3] + c[5]) / c[4].max(1.0)) * 100.0) / 100.0),
                }),
            )
        })
        .collect();
    recent_champs.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));

    let mut main_role = None;
    let mut main_role_share = 0.0;
    if rift_games >= 4 {
        let mut sorted: Vec<(usize, i64)> = role_counts.iter().copied().enumerate().collect();
        sorted.sort_by(|a, b| b.1.cmp(&a.1));
        if sorted[0].1 > 0 {
            main_role = Some(ROLES[sorted[0].0]);
            main_role_share = sorted[0].1 as f64 / rift_games as f64;
        }
    }

    let n = raw_games.len();
    Some(LcuData {
        resolved_name,
        level,
        ranked,
        recent_games: n,
        recent_wins,
        recent_wr: (n > 0).then(|| js_round((recent_wins as f64 / n as f64) * 1000.0) / 10.0),
        streak,
        rift_games,
        role_counts,
        main_role,
        main_role_share,
        recent_champs: recent_champs.into_iter().map(|x| x.1).collect(),
        recent_match_ids,
    })
}

// ---------- Profil de base (OP.GG + LCU), cache 20 min ----------

struct Base {
    riot_id: Value,
    region: String,
    level: Value,
    tier: Value,
    division: Value,
    lp: Value,
    queue_label: Value,
    prev_rank: Value,
    wins: Value,
    losses: Value,
    games: f64,
    win_rate: Option<f64>,
    wr_source: &'static str,
    is_hot_streak: bool,
    streak: i64,
    recent_wr: Option<f64>,
    rift_games: i64,
    role_counts: [i64; 5],
    main_role: Option<&'static str>,
    main_role_share: f64,
    champion_pool: Vec<Value>,
    lcu_matches: Vec<Value>,
    opgg_matches: Vec<Value>,
}

type BaseFut = Shared<BoxFuture<'static, Arc<Base>>>;

fn base_cache() -> &'static Mutex<HashMap<String, (Instant, BaseFut)>> {
    static C: OnceLock<Mutex<HashMap<String, (Instant, BaseFut)>>> = OnceLock::new();
    C.get_or_init(Default::default)
}

fn get_base_profile(lcu: Arc<Lcu>, game_name: String, tag_line: String, puuid: Option<String>, region: String) -> BaseFut {
    let key = match &puuid {
        Some(p) => format!("p:{p}"),
        None => format!("n:{region}:{}#{}", game_name.to_lowercase(), tag_line.to_lowercase()),
    };
    let mut cache = base_cache().lock().unwrap();
    if let Some((at, fut)) = cache.get(&key) {
        if at.elapsed() < Duration::from_secs(20 * 60) {
            return fut.clone();
        }
    }
    let fut = compute_base(lcu, game_name, tag_line, puuid, region).map(Arc::new).boxed().shared();
    cache.insert(key, (Instant::now(), fut.clone()));
    fut
}

async fn compute_base(lcu: Arc<Lcu>, game_name: String, tag_line: String, puuid: Option<String>, region: String) -> Base {
    let has_name = !game_name.is_empty() && !tag_line.is_empty();
    let (opgg, lcu_data, opgg_matches_init) = tokio::join!(
        async {
            if has_name { crate::opgg::get_summoner_scouting(&game_name, &tag_line, &region).await.ok() } else { None }
        },
        fetch_lcu_player_data(&lcu, &game_name, &tag_line, puuid.as_deref()),
        async {
            if has_name {
                crate::opgg::get_summoner_recent_matches(&game_name, &tag_line, &region).await.ok().map(|v| arr(Some(&v)).to_vec()).unwrap_or_default()
            } else {
                Vec::new()
            }
        }
    );

    // Si on n'avait que le puuid au départ et que LCU a résolu le Riot ID, on complète avec OP.GG
    let mut opgg_final = opgg;
    let mut opgg_matches = opgg_matches_init;
    if opgg_final.is_none() {
        if let Some(rn) = lcu_data.as_ref().and_then(|d| d.resolved_name.as_deref()).filter(|n| n.contains('#')) {
            let mut sp = rn.split('#');
            let gn = sp.next().unwrap_or_default().to_string();
            let tl = sp.next().unwrap_or_default().to_string();
            let (op2, om2) = tokio::join!(crate::opgg::get_summoner_scouting(&gn, &tl, &region), async {
                if opgg_matches.is_empty() {
                    crate::opgg::get_summoner_recent_matches(&gn, &tl, &region).await.ok().map(|v| arr(Some(&v)).to_vec()).unwrap_or_default()
                } else {
                    opgg_matches.clone()
                }
            });
            opgg_final = op2.ok();
            opgg_matches = om2;
        }
    }
    let op = opgg_final.as_ref();
    let og = |k: &str| path(op, &[k]);

    let lcu_ranked = lcu_data.as_ref().and_then(|d| d.ranked.as_ref());
    let use_lcu = lcu_ranked.filter(|r| r.is_ranked);
    let or_default = |k: &str, d: &str| og(k).filter(|v| truthy(Some(v))).cloned().unwrap_or(json!(d));
    let tier = use_lcu.map_or_else(|| or_default("tier", "Unranked"), |r| json!(r.tier));
    let division = use_lcu.map_or_else(|| or_default("division", ""), |r| r.division.clone());
    let lp = use_lcu.map_or_else(|| nn(og("lp")).cloned().unwrap_or(Value::Null), |r| r.lp.clone());
    let queue_label = use_lcu.map_or_else(|| or_default("queueLabel", "Solo/Duo"), |r| json!(r.queue_label));

    // Note : LCU masque `losses` (= 0) pour les autres joueurs que soi-même ; OP.GG fournit le vrai bilan V/D de la saison.
    let n0 = |v: Option<&Value>| to_number(Some(nn(v).unwrap_or(&json!(0))));
    let opgg_games = n0(og("wins")) + n0(og("losses"));
    let lcu_full = lcu_ranked.filter(|r| r.wins >= 0.0 && r.losses > 0.0);
    let (mut wins, mut losses) = (Value::Null, Value::Null);
    if opgg_games > 0.0 {
        wins = og("wins").cloned().unwrap_or(Value::Null);
        losses = og("losses").cloned().unwrap_or(Value::Null);
    } else if let Some(r) = lcu_full {
        wins = num(r.wins);
        losses = num(r.losses);
    }
    let mut ranked_games = n0(Some(&wins)) + n0(Some(&losses));
    let mut win_rate = (ranked_games > 0.0).then(|| js_round((to_number(Some(&wins)) / ranked_games) * 1000.0) / 10.0);
    let mut wr_source = "ranked";
    if win_rate.is_none() {
        if let Some(d) = lcu_data.as_ref().filter(|d| d.recent_wr.is_some()) {
            win_rate = d.recent_wr;
            wins = json!(d.recent_wins);
            losses = json!(d.recent_games - d.recent_wins);
            ranked_games = d.recent_games as f64;
            wr_source = "recent";
        }
    }

    // Fusion du pool de champions : saison OP.GG prioritaire, complétée par les 20 dernières parties LCU
    let mut pool: Vec<(String, Value)> = Vec::new();
    for c in arr(og("championStats")) {
        let mut e = c.as_object().cloned().unwrap_or_default();
        e.insert("source".into(), json!("season"));
        let k = js_string(c.get("id"));
        match pool.iter().position(|(id, _)| *id == k) {
            Some(i) => pool[i].1 = Value::Object(e),
            None => pool.push((k, Value::Object(e))),
        }
    }
    for rc in lcu_data.as_ref().map(|d| d.recent_champs.as_slice()).unwrap_or(&[]) {
        let k = js_string(rc.get("id"));
        if !pool.iter().any(|(id, _)| *id == k) {
            let mut e = rc.as_object().cloned().unwrap_or_default();
            e.insert("source".into(), json!("recent"));
            pool.push((k, Value::Object(e)));
        }
    }
    let mut champion_pool: Vec<Value> = pool.into_iter().map(|x| x.1).collect();
    champion_pool.sort_by(|a, b| {
        let sa = a.get("source") == Some(&json!("season"));
        let sb = b.get("source") == Some(&json!("season"));
        if sa != sb {
            return if sa { std::cmp::Ordering::Less } else { std::cmp::Ordering::Greater };
        }
        to_number(b.get("games")).partial_cmp(&to_number(a.get("games"))).unwrap_or(std::cmp::Ordering::Equal)
    });

    let riot_id = og("name")
        .filter(|v| truthy(Some(v)))
        .cloned()
        .or_else(|| lcu_data.as_ref().and_then(|d| d.resolved_name.clone()).filter(|n| !n.is_empty()).map(Value::String))
        .unwrap_or_else(|| if has_name { json!(format!("{game_name}#{tag_line}")) } else { Value::Null });
    let level = lcu_data
        .as_ref()
        .map(|d| d.level.clone())
        .filter(|l| truthy(Some(l)))
        .or_else(|| og("level").filter(|v| truthy(Some(v))).cloned())
        .unwrap_or(Value::Null);
    let fls = og("finished_last_season");
    let prev_rank = if truthy(fls) && fls.and_then(Value::as_str) != Some("Unranked") {
        fls.cloned().unwrap_or(Value::Null)
    } else {
        json!(lcu_ranked.and_then(|r| r.prev_tier.clone()).filter(|t| !t.is_empty()).unwrap_or_else(|| "Unranked".into()))
    };

    Base {
        riot_id,
        region,
        level,
        tier,
        division,
        lp,
        queue_label,
        prev_rank,
        wins,
        losses,
        games: ranked_games,
        win_rate,
        wr_source,
        is_hot_streak: truthy(og("isHotStreak")),
        streak: lcu_data.as_ref().map_or(0, |d| d.streak),
        recent_wr: lcu_data.as_ref().and_then(|d| d.recent_wr),
        rift_games: lcu_data.as_ref().map_or(0, |d| d.rift_games),
        role_counts: lcu_data.as_ref().map_or([0; 5], |d| d.role_counts),
        main_role: lcu_data.as_ref().and_then(|d| d.main_role),
        main_role_share: lcu_data.as_ref().map_or(0.0, |d| d.main_role_share),
        champion_pool,
        lcu_matches: lcu_data.as_ref().map(|d| d.recent_match_ids.clone()).unwrap_or_default(),
        opgg_matches,
    }
}

// ---------- Vue d'un joueur ----------

fn or_chain(vals: &[Option<&Value>]) -> Value {
    vals.iter().find(|v| truthy(**v)).and_then(|v| v.cloned()).unwrap_or(json!(""))
}

fn put(m: &mut Map<String, Value>, k: &str, v: Option<&Value>) {
    if let Some(v) = v {
        m.insert(k.to_string(), v.clone());
    }
}

fn tag(kind: &str, label: String) -> Value {
    json!({ "kind": kind, "label": label })
}

fn build_player_view(input: &Value, base: Option<&Base>) -> Value {
    let champ_id = to_number(input.get("championId"));
    let champ_id = if champ_id.is_nan() { 0.0 } else { champ_id };
    let pos = input.get("position").and_then(Value::as_str).and_then(norm_pos);
    let mut out = Map::new();
    put(&mut out, "key", input.get("key"));
    out.insert("isBot".into(), json!(false));

    let Some(base) = base else {
        out.insert("unavailable".into(), json!(true));
        out.insert("riotId".into(), or_chain(&[input.get("riotId"), input.get("summonerName")]));
        out.insert("tier".into(), json!("Unranked"));
        out.insert("division".into(), json!(""));
        out.insert("lp".into(), Value::Null);
        out.insert("topChamps".into(), json!([]));
        out.insert("tags".into(), json!([]));
        return Value::Object(out);
    };

    let games = |c: &Value| to_number(c.get("games"));
    let id_is = |c: &Value, id: f64| c.get("id").and_then(Value::as_f64) == Some(id);
    let season: Vec<&Value> = base.champion_pool.iter().filter(|c| c.get("source") == Some(&json!("season"))).collect();
    let season_total: f64 = season.iter().map(|c| games(c)).sum();
    let primary: Vec<&Value> = if season.is_empty() { base.champion_pool.iter().collect() } else { season };
    let top_champs: Vec<Value> = primary
        .iter()
        .take(3)
        .map(|c| {
            let mut e = c.as_object().cloned().unwrap_or_default();
            e.insert("isCurrent".into(), json!(champ_id > 0.0 && id_is(c, champ_id)));
            Value::Object(e)
        })
        .collect();

    let current = (champ_id > 0.0).then(|| {
        base.champion_pool.iter().find(|c| id_is(c, champ_id)).cloned().unwrap_or_else(|| {
            json!({ "id": num(champ_id), "games": 0, "wins": 0, "losses": 0, "winRate": null, "kda": null })
        })
    });

    // Tags tactiques haute précision (max 3 sur une seule ligne, sans doublon ni faux "1re fois" sur les non-classés)
    let mut tags: Vec<Value> = Vec::new();
    let top1 = primary.first();
    let total_pool: f64 = primary.iter().map(|c| games(c)).sum();
    let tier_s = if truthy(Some(&base.tier)) { js_string(Some(&base.tier)) } else { "Unranked".into() };
    let is_ranked_account = tier_s.to_lowercase() != "unranked" || season_total >= 10.0;

    // 1. Maîtrise ou inexpérience sur le champion joué
    if let Some(top1) = top1.filter(|t| champ_id > 0.0 && id_is(t, champ_id)) {
        if games(top1) >= 25.0 && total_pool > 0.0 && games(top1) / total_pool >= 0.38 {
            tags.push(tag("otp", "OTP".into()));
        } else if games(top1) >= 8.0 {
            tags.push(tag("main", "Main #1".into()));
        }
    } else if let Some(cur) = current.as_ref().filter(|_| champ_id > 0.0 && is_ranked_account && season_total >= 15.0) {
        let g = cur.get("games");
        if g.and_then(Value::as_f64) == Some(0.0) {
            tags.push(tag("first", "1re fois".into()));
        } else if to_number(g) <= 2.0 {
            tags.push(tag("lowgames", format!("Peu joué ({}p)", js_string(g))));
        }
    }

    // 2. Rôle / Autofill (fusionné en un seul badge clair "Hors rôle · Main X" au lieu de deux badges séparés)
    let mut is_off_role = false;
    if let Some(pos) = pos.filter(|_| base.rift_games >= 7) {
        let played = ROLES.iter().position(|r| *r == pos).map_or(0, |i| base.role_counts[i]);
        if (played as f64) / (base.rift_games as f64) < 0.15 {
            is_off_role = true;
            let label = match base.main_role.and_then(|m| pos_fr(m).filter(|_| m != pos)) {
                Some(fr) => format!("Hors rôle ({fr})"),
                None => "Hors rôle".into(),
            };
            tags.push(tag("autofill", label));
        }
    }

    // 3. Dynamique récente (série de victoires / défaites ou haut winrate)
    if base.streak >= 3 {
        tags.push(tag("hot", format!("Série +{}V", base.streak)));
    } else if base.streak <= -3 {
        tags.push(tag("cold", format!("Série {}D", base.streak)));
    } else if base.is_hot_streak && base.streak >= 1 {
        tags.push(tag("hot", "En série".into()));
    }

    if let Some(wr) = base.win_rate.filter(|_| tags.len() < 3 && is_ranked_account && base.games >= 15.0) {
        if truthy(Some(&base.level)) && to_number(Some(&base.level)) <= 58.0 && wr >= 62.0 {
            tags.push(tag("smurf", "Smurf ?".into()));
        } else if wr >= 60.0 {
            tags.push(tag("smurf", format!("{}% WR", crate::opgg::fmt_num(js_round(wr)))));
        }
    }

    // 4. Rôle principal affiché seulement s'il reste de la place et pas déjà inclus dans Hors rôle
    if let Some((role, fr)) = base.main_role.and_then(|m| pos_fr(m).map(|fr| (m, fr))) {
        if !is_off_role && tags.len() < 2 && base.main_role_share >= 0.48 {
            tags.push(json!({ "kind": "role", "role": role, "label": format!("Main {fr}") }));
        }
    }
    tags.truncate(3);

    let opt = |v: Option<f64>| v.map_or(Value::Null, num);
    out.insert("riotId".into(), or_chain(&[Some(&base.riot_id), input.get("riotId"), input.get("summonerName")]));
    out.insert("region".into(), json!(base.region));
    out.insert("level".into(), base.level.clone());
    out.insert("tier".into(), base.tier.clone());
    out.insert("division".into(), base.division.clone());
    out.insert("lp".into(), base.lp.clone());
    out.insert("queueLabel".into(), base.queue_label.clone());
    out.insert("prevRank".into(), base.prev_rank.clone());
    out.insert("wins".into(), base.wins.clone());
    out.insert("losses".into(), base.losses.clone());
    out.insert("games".into(), num(base.games));
    out.insert("winRate".into(), opt(base.win_rate));
    out.insert("wrSource".into(), json!(base.wr_source));
    out.insert("recentWr".into(), opt(base.recent_wr));
    out.insert("streak".into(), json!(base.streak));
    out.insert("currentChamp".into(), current.unwrap_or(Value::Null));
    out.insert("topChamps".into(), Value::Array(top_champs));
    out.insert("tags".into(), Value::Array(tags));
    Value::Object(out)
}

// ---------- Scouting complet ----------

/// `{ games, wins }` partagés entre deux listes de parties (même id et même résultat).
fn check_list(a: &[Value], b: &[Value]) -> (u32, u32) {
    if a.is_empty() || b.is_empty() {
        return (0, 0);
    }
    let map_a: HashMap<String, Option<&Value>> = a.iter().map(|m| (js_string(m.get("id")), m.get("win"))).collect();
    let (mut games, mut wins) = (0, 0);
    for m in b {
        if map_a.get(&js_string(m.get("id"))).is_some_and(|w| *w == m.get("win")) {
            games += 1;
            if truthy(m.get("win")) {
                wins += 1;
            }
        }
    }
    (games, wins)
}

fn count_shared(a: &Base, b: &Base) -> (u32, u32) {
    let l = check_list(&a.lcu_matches, &b.lcu_matches);
    let o = check_list(&a.opgg_matches, &b.opgg_matches);
    if l.0 >= o.0 { l } else { o }
}

/// Équivalent de `scoutPlayers(players)` de scouting.js.
pub async fn scout_players_with(lcu: Arc<Lcu>, players: Vec<Value>) -> Value {
    let region = detect_region(&lcu).await;

    // Complète si possible les puuid / Riot ID via /lol-gameflow/v1/session
    let mut gf_by_champ: HashMap<String, Value> = HashMap::new();
    let mut gf_by_name: HashMap<String, Value> = HashMap::new();
    if lcu.connected() {
        let gf = lcu.get("/lol-gameflow/v1/session").await.ok();
        let teams = [path(gf.as_ref(), &["gameData", "teamOne"]), path(gf.as_ref(), &["gameData", "teamTwo"])];
        for gp in teams.into_iter().flat_map(|t| arr(nn(t))) {
            if truthy(gp.get("championId")) {
                gf_by_champ.insert(crate::opgg::fmt_num(to_number(gp.get("championId"))), gp.clone());
            }
            let gn = [gp.get("riotIdGameName"), gp.get("summonerName")].into_iter().find(|v| truthy(*v)).flatten();
            if gn.is_some() {
                gf_by_name.insert(js_string(gn).to_lowercase(), gp.clone());
            }
        }
    }

    // Exécution par lots de 5 joueurs en parallèle
    let processed: Vec<(String, Value, Option<Arc<Base>>)> = futures_util::stream::iter(players.iter().cloned())
        .map(|p| {
            let (lcu, region, gf_by_champ, gf_by_name) = (lcu.clone(), region.clone(), &gf_by_champ, &gf_by_name);
            async move {
                let key = js_string(p.get("key"));
                if truthy(p.get("isBot")) {
                    let mut m = Map::new();
                    put(&mut m, "key", p.get("key"));
                    m.insert("isBot".into(), json!(true));
                    return (key, Value::Object(m), None);
                }
                let name = [p.get("gameName"), p.get("summonerName")].into_iter().find(|v| truthy(*v)).flatten();
                let gf_match = gf_by_name.get(&str_or_empty(name).to_lowercase()).or_else(|| {
                    truthy(p.get("championId"))
                        .then(|| gf_by_champ.get(&crate::opgg::fmt_num(to_number(p.get("championId")))))
                        .flatten()
                });

                let mut game_name = str_or_empty(p.get("gameName"));
                let mut tag_line = str_or_empty(p.get("tagLine"));
                let split = |s: &str| {
                    let mut it = s.split('#');
                    (it.next().unwrap_or_default().to_string(), it.next().unwrap_or_default().to_string())
                };
                let riot_id = p.get("riotId").and_then(Value::as_str);
                if game_name.is_empty() || tag_line.is_empty() {
                    if let Some(r) = riot_id.filter(|r| r.contains('#')) {
                        (game_name, tag_line) = split(r);
                    }
                }
                if game_name.is_empty() || tag_line.is_empty() {
                    if let Some(r) = path(gf_match, &["riotId"]).and_then(Value::as_str).filter(|r| r.contains('#')) {
                        (game_name, tag_line) = split(r);
                    }
                }
                let puuid = [p.get("puuid"), path(gf_match, &["puuid"])]
                    .into_iter()
                    .find(|v| truthy(*v))
                    .flatten()
                    .map(|v| js_string(Some(v)));

                if puuid.is_none() && (game_name.is_empty() || tag_line.is_empty()) {
                    let mut m = Map::new();
                    put(&mut m, "key", p.get("key"));
                    let is_bot = !riot_id.is_some_and(|r| r.contains('#')) && truthy(path(gf_match, &["botDifficulty"]));
                    m.insert("isBot".into(), json!(is_bot));
                    m.insert("unavailable".into(), json!(true));
                    m.insert("tier".into(), json!("Unranked"));
                    m.insert("topChamps".into(), json!([]));
                    m.insert("tags".into(), json!([]));
                    return (key, Value::Object(m), None);
                }

                let base = get_base_profile(lcu, game_name, tag_line, puuid, region).await;
                let view = build_player_view(&p, Some(&base));
                (key, view, Some(base))
            }
        })
        .buffer_unordered(5)
        .collect()
        .await;

    let mut results: Map<String, Value> = Map::new();
    let mut bases: HashMap<String, Arc<Base>> = HashMap::new();
    for (k, v, b) in processed {
        results.insert(k.clone(), v);
        if let Some(b) = b {
            bases.insert(k, b);
        }
    }
    let input_by_key: HashMap<String, &Value> = players.iter().map(|p| (js_string(p.get("key")), p)).collect();

    // ---------- Détection des Premades / DuoQ par équipe ----------
    let mut by_team: Vec<(String, Vec<String>)> = Vec::new();
    for p in &players {
        let k = js_string(p.get("key"));
        if truthy(p.get("isBot")) || !bases.contains_key(&k) {
            continue;
        }
        let t = if truthy(p.get("team")) { js_string(p.get("team")) } else { "ALL".into() };
        match by_team.iter_mut().find(|(tk, _)| *tk == t) {
            Some((_, keys)) => keys.push(k),
            None => by_team.push((t, vec![k])),
        }
    }

    for (_, team_keys) in &by_team {
        // arêtes : (autre, parties, victoires)
        let mut adj: HashMap<&String, Vec<(&String, u32, u32)>> = team_keys.iter().map(|k| (k, Vec::new())).collect();
        for i in 0..team_keys.len() {
            for j in i + 1..team_keys.len() {
                let (ka, kb) = (&team_keys[i], &team_keys[j]);
                let (g, w) = count_shared(&bases[ka], &bases[kb]);
                if g >= 2 {
                    adj.get_mut(ka).unwrap().push((kb, g, w));
                    adj.get_mut(kb).unwrap().push((ka, g, w));
                }
            }
        }

        let mut visited: HashSet<&String> = HashSet::new();
        let mut group_num = 0;
        for k in team_keys {
            if visited.contains(k) || adj[k].is_empty() {
                continue;
            }
            group_num += 1;
            let mut comp: Vec<&String> = Vec::new();
            let mut stack = vec![k];
            visited.insert(k);
            while let Some(cur) = stack.pop() {
                comp.push(cur);
                for (other, _, _) in &adj[cur] {
                    if visited.insert(*other) {
                        stack.push(*other);
                    }
                }
            }
            if comp.len() < 2 {
                continue;
            }

            let kind = if group_num == 1 { "duo1" } else { "duo2" };
            for member in &comp {
                let edges = &adj[*member];
                let best = edges.iter().fold(edges[0], |best, e| if e.1 > best.1 { *e } else { best });
                let partners: Vec<String> = comp
                    .iter()
                    .filter(|x| *x != member)
                    .map(|x| {
                        let r = or_chain(&[path(results.get(x.as_str()), &["riotId"]), input_by_key.get(x.as_str()).and_then(|p| p.get("riotId"))]);
                        let first = js_string(Some(&r)).split('#').next().unwrap_or_default().to_string();
                        if first.is_empty() { "Allié".into() } else { first }
                    })
                    .collect();
                let wr = (best.1 > 0).then(|| js_round((best.2 as f64 / best.1 as f64) * 100.0));
                let base_lbl = match comp.len() {
                    n if n >= 4 => "Premade".to_string(),
                    3 => "Trio".into(),
                    _ if group_num > 1 => format!("Duo {group_num}"),
                    _ => "Duo".into(),
                };
                let label = format!("{base_lbl} · {}p", best.1);
                let wr_txt = wr.map(|w| format!(" ({}% WR)", crate::opgg::fmt_num(w))).unwrap_or_default();
                let tip = format!("Premade avec {} — {} parties récentes ensemble{wr_txt}", partners.join(" & "), best.1);
                if let Some(Value::Object(r)) = results.get_mut(member.as_str()) {
                    r.insert(
                        "premade".into(),
                        json!({ "group": group_num, "size": comp.len(), "games": best.1, "winRate": wr.map_or(Value::Null, num), "partners": partners }),
                    );
                    let mut tags = vec![json!({ "kind": kind, "label": label, "tip": tip })];
                    tags.extend(arr(r.get("tags")).iter().cloned());
                    tags.truncate(3);
                    r.insert("tags".into(), Value::Array(tags));
                }
            }
        }
    }

    json!({ "region": region, "players": results })
}

/// Commande `scout_players` (ex-IPC 'scout:players').
#[tauri::command]
pub async fn scout_players(_app: tauri::AppHandle, data: Value) -> CmdResult {
    let players = data.as_array().cloned().unwrap_or_default();
    Ok(scout_players_with(crate::champselect::lcu(), players).await)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Scouting de la liste HEXTECH_PLAYERS (JSON) ; résultat écrit dans HEXTECH_OUT. Utilise le client LoL s'il est ouvert.
    #[tokio::test]
    #[ignore]
    async fn scouting_dump() {
        let players: Value = serde_json::from_str(&std::fs::read_to_string(std::env::var("HEXTECH_PLAYERS").unwrap()).unwrap()).unwrap();
        let lcu = Lcu::new();
        if std::env::var("HEXTECH_NO_LCU").is_err() {
            let (tx, _rx) = tokio::sync::mpsc::unbounded_channel();
            lcu.spawn(tx);
            for _ in 0..50 {
                if lcu.connected() {
                    break;
                }
                tokio::time::sleep(Duration::from_millis(200)).await;
            }
        }
        eprintln!("LCU connecté : {}", lcu.connected());
        let out = scout_players_with(lcu, players.as_array().cloned().unwrap_or_default()).await;
        std::fs::write(std::env::var("HEXTECH_OUT").unwrap(), serde_json::to_string_pretty(&out).unwrap()).unwrap();
    }
}
