//! Historique des LP et suivi de session (port de lp-tracker.js).
//! Fichier : %APPDATA%\Hextech\lp-history.json (même format que la version Electron).

use super::{js_number, js_parse_int, js_string, js_trim, nullish, num, truthy, user_data_dir};
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};
use std::sync::Mutex;

const TIERS: [(&str, i64, &str); 10] = [
    ("IRON", 0, "Fer"),
    ("BRONZE", 400, "Bronze"),
    ("SILVER", 800, "Argent"),
    ("GOLD", 1200, "Or"),
    ("PLATINUM", 1600, "Platine"),
    ("EMERALD", 2000, "Émeraude"),
    ("DIAMOND", 2400, "Diamant"),
    ("MASTER", 2800, "Maître"),
    ("GRANDMASTER", 2800, "Grand Maître"),
    ("CHALLENGER", 2800, "Challenger"),
];

fn tier_info(tk: &str) -> Option<(i64, &'static str)> {
    TIERS.iter().find(|t| t.0 == tk).map(|t| (t.1, t.2))
}

fn is_apex(tk: &str) -> bool {
    matches!(tk, "MASTER" | "GRANDMASTER" | "CHALLENGER")
}

fn norm_tier(raw: Option<&Value>) -> String {
    let s = if truthy(raw) { js_string(raw) } else { String::new() };
    let k = js_trim(&s).to_uppercase();
    if tier_info(&k).is_some() { k } else { "UNRANKED".into() }
}

pub fn to_total_lp(tier: Option<&Value>, div: Option<&Value>, lp: Option<&Value>) -> Option<i64> {
    let tk = norm_tier(tier);
    let (base, _) = tier_info(&tk)?;
    let clean = js_parse_int(lp).unwrap_or(0);
    if is_apex(&tk) {
        return Some(base + clean.max(0));
    }
    let d = if truthy(div) { js_string(div) } else { "IV".into() };
    let dv = match js_trim(&d).to_uppercase().as_str() {
        "III" => 100,
        "II" => 200,
        "I" => 300,
        _ => 0,
    };
    Some(base + dv + clean.clamp(0, 100))
}

fn num_str(f: f64) -> String {
    if f.is_nan() {
        "NaN".into()
    } else if f.fract() == 0.0 && f.abs() < 1e21 {
        format!("{}", f as i64)
    } else {
        format!("{f}")
    }
}

fn label_fr(total: Option<f64>, tier: Option<&Value>, div: Option<&Value>, lp: Option<&Value>) -> String {
    if truthy(tier) {
        let tk = norm_tier(tier);
        if let Some((_, fr)) = tier_info(&tk) {
            let base = if is_apex(&tk) || !truthy(div) {
                fr.to_string()
            } else {
                format!("{fr} {}", js_string(div).to_uppercase())
            };
            return if !nullish(lp) && lp != Some(&Value::String(String::new())) {
                format!("{base} · {} LP", js_string(lp))
            } else {
                base
            };
        }
    }
    let Some(t) = total.filter(|t| *t >= 0.0) else { return "Non classé".into() };
    if t >= 2800.0 {
        return format!("Maître+ · {} LP", num_str(t - 2800.0));
    }
    let keys = ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND"];
    let t_idx = ((t / 400.0).floor() as usize).min(6);
    let rem = t % 400.0;
    let d_idx = ((rem / 100.0).floor() as usize).min(3);
    let lp = rem % 100.0;
    let div = ["IV", "III", "II", "I"][d_idx];
    format!("{} {div} · {} LP", tier_info(keys[t_idx]).unwrap().1, num_str(lp))
}

/// Clé hachée SHA-256 pour ne JAMAIS écrire un identifiant de connexion account_id en clair sur le disque
fn hash_account_key(region: Option<&Value>, account_id: Option<&Value>) -> String {
    let reg = if truthy(region) { js_string(region) } else { "euw".into() };
    let id = if truthy(account_id) { js_string(account_id) } else { String::new() };
    // Préfixe d'origine conservé : il sert de clé aux historiques de LP déjà enregistrés.
    let digest = Sha256::digest(format!("jirol_lp:{}:{}", reg.to_lowercase(), js_trim(&id).to_lowercase()).as_bytes());
    digest.iter().map(|b| format!("{b:02x}")).collect::<String>()[..24].to_string()
}

// ---------- Dates locales (équivalent de new Date(ts).getFullYear()… en heure locale) ----------
mod localtime {
    use windows::Win32::Foundation::{FILETIME, SYSTEMTIME};
    use windows::Win32::System::Time::{
        FileTimeToSystemTime, SystemTimeToFileTime, SystemTimeToTzSpecificLocalTime, TzSpecificLocalTimeToSystemTime,
    };

    const EPOCH_DIFF_MS: i64 = 11_644_473_600_000;

    pub fn to_local(ts_ms: f64) -> Option<SYSTEMTIME> {
        if !ts_ms.is_finite() {
            return None;
        }
        let ft = ((ts_ms.floor() as i64 + EPOCH_DIFF_MS) * 10_000) as u64;
        let ft = FILETIME { dwLowDateTime: ft as u32, dwHighDateTime: (ft >> 32) as u32 };
        let mut utc = SYSTEMTIME::default();
        let mut local = SYSTEMTIME::default();
        unsafe {
            FileTimeToSystemTime(&ft, &mut utc).ok()?;
            SystemTimeToTzSpecificLocalTime(None, &utc, &mut local).ok()?;
        }
        Some(local)
    }

    /// Aujourd'hui à 00:01:00.000 (heure locale), en ms depuis l'epoch.
    pub fn start_of_today(now_ms: f64) -> f64 {
        let Some(mut l) = to_local(now_ms) else { return now_ms };
        l.wHour = 0;
        l.wMinute = 1;
        l.wSecond = 0;
        l.wMilliseconds = 0;
        let mut utc = SYSTEMTIME::default();
        let mut ft = FILETIME::default();
        unsafe {
            if TzSpecificLocalTimeToSystemTime(None, &l, &mut utc).is_err() || SystemTimeToFileTime(&utc, &mut ft).is_err() {
                return now_ms;
            }
        }
        let v = ((ft.dwHighDateTime as u64) << 32 | ft.dwLowDateTime as u64) as i64;
        (v / 10_000 - EPOCH_DIFF_MS) as f64
    }
}

fn day_stamp(ts: f64) -> String {
    match localtime::to_local(ts) {
        Some(d) => format!("{}-{:02}-{:02}", d.wYear, d.wMonth, d.wDay),
        None => "NaN-NaN-NaN".into(),
    }
}

fn now_ms() -> f64 {
    super::now_ms() as f64
}

// ---------- Stockage ----------
static STORE: Mutex<Option<Value>> = Mutex::new(None);

fn file_path() -> std::path::PathBuf {
    user_data_dir().join("lp-history.json")
}

fn fresh_store() -> Value {
    json!({ "version": 1, "accounts": {} })
}

fn load() -> Value {
    let path = file_path();
    if !path.exists() {
        return fresh_store();
    }
    match std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()) {
        Some(v) if v.get("accounts").is_some_and(|a| a.is_object()) => v,
        _ => fresh_store(),
    }
}

fn save(store: &Value) {
    let path = file_path();
    let _ = (|| -> std::io::Result<()> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = path.with_file_name("lp-history.json.tmp");
        std::fs::write(&tmp, serde_json::to_string_pretty(store).unwrap_or_default())?;
        std::fs::rename(&tmp, &path)
    })();
}

/// Exécute `f` sur le magasin chargé en mémoire (chargé une seule fois, comme la version JS).
fn with_store<R>(f: impl FnOnce(&mut Value) -> R) -> R {
    let mut guard = STORE.lock().unwrap();
    let store = guard.get_or_insert_with(load);
    f(store)
}

fn accounts_map(db: &mut Value) -> &mut Map<String, Value> {
    db["accounts"].as_object_mut().expect("accounts")
}

fn opt_num(v: Option<f64>) -> Value {
    v.map(num).unwrap_or(Value::Null)
}

fn f(v: &Value, k: &str) -> f64 {
    v.get(k).and_then(Value::as_f64).unwrap_or(f64::NAN)
}

/// `wins != null && wins !== '' ? Number(wins) : null`
fn clean_count(v: Option<&Value>) -> Option<f64> {
    if nullish(v) || v == Some(&Value::String(String::new())) { None } else { Some(js_number(v)) }
}

/// `a === b` entre une valeur stockée et un nombre (ou null).
fn strict_eq_num(stored: Option<&Value>, n: Option<f64>) -> bool {
    match (stored, n) {
        (Some(Value::Null), None) => true,
        (Some(Value::Number(x)), Some(y)) => x.as_f64() == Some(y),
        _ => false,
    }
}

pub struct Rec<'a> {
    pub region: Option<&'a Value>,
    pub account_id: Option<&'a Value>,
    pub name: Option<&'a Value>,
    pub tier: Option<&'a Value>,
    pub division: Option<&'a Value>,
    pub lp: Option<&'a Value>,
    pub wins: Option<&'a Value>,
    pub losses: Option<&'a Value>,
    pub ts: f64,
}

fn record_account_state(db: &mut Value, r: Rec) -> bool {
    if !truthy(r.account_id) {
        return false;
    }
    let Some(total) = to_total_lp(r.tier, r.division, r.lp) else { return false };
    let key = hash_account_key(r.region, r.account_id);
    let entry = accounts_map(db).entry(key.clone()).or_insert_with(|| {
        json!({
            "key": key,
            "region": if truthy(r.region) { js_string(r.region) } else { "euw".into() }.to_lowercase(),
            "riotId": if truthy(r.name) { r.name.cloned().unwrap() } else { json!("") },
            "points": [],
        })
    });
    if truthy(r.name) {
        entry["riotId"] = r.name.cloned().unwrap();
    }
    let reg = if truthy(r.region) {
        js_string(r.region)
    } else if truthy(entry.get("region")) {
        js_string(entry.get("region"))
    } else {
        "euw".into()
    };
    entry["region"] = json!(reg.to_lowercase());

    let clean_lp = js_parse_int(r.lp).unwrap_or(0);
    let clean_w = clean_count(r.wins);
    let clean_l = clean_count(r.losses);
    let tk = norm_tier(r.tier);
    let dv = if is_apex(&tk) { String::new() } else { (if truthy(r.division) { js_string(r.division) } else { String::new() }).to_uppercase() };

    if !entry.get("points").is_some_and(Value::is_array) {
        entry["points"] = json!([]);
    }
    let points = entry["points"].as_array_mut().unwrap();
    if let Some(last) = points.last_mut() {
        let same_rank = f(last, "totalLp") == total as f64;
        let last_wins_null = nullish(last.get("wins"));
        let same_record = clean_w.is_none()
            || last_wins_null
            || (strict_eq_num(last.get("wins"), clean_w) && strict_eq_num(last.get("losses"), clean_l));
        let same_day = day_stamp(f(last, "ts")) == day_stamp(r.ts);
        if same_rank && same_record && same_day {
            // Met simplement à jour wins/losses s'ils n'étaient pas connus sur le point précédent
            if clean_w.is_some() && last_wins_null {
                last["wins"] = opt_num(clean_w);
                last["losses"] = opt_num(clean_l);
                save(db);
                return true;
            }
            return false;
        }
    }
    points.push(json!({
        "ts": num(r.ts),
        "tier": tk,
        "division": dv,
        "lp": clean_lp,
        "totalLp": total,
        "wins": opt_num(clean_w),
        "losses": opt_num(clean_l),
    }));
    if points.len() > 80 {
        let excess = points.len() - 80;
        points.drain(..excess);
    }
    save(db);
    true
}

fn sync_list(db: &mut Value, list: &[Value]) -> bool {
    let mut changed = false;
    // Si un compte a déjà un historique antérieur, on l'enregistre avec l'horodatage courant ;
    // si c'est sa toute première empreinte, on l'initialise au début de la journée pour servir de référence de session !
    let start_of_today = localtime::start_of_today(now_ms());
    for a in list {
        let k = hash_account_key(a.get("region"), a.get("account_id"));
        let is_first = db["accounts"]
            .get(&k)
            .and_then(|e| e.get("points"))
            .and_then(Value::as_array)
            .map_or(true, |p| p.is_empty());
        let did = record_account_state(
            db,
            Rec {
                region: a.get("region"),
                account_id: a.get("account_id"),
                name: a.get("name"),
                tier: a.get("tier"),
                division: a.get("division"),
                lp: a.get("lp"),
                wins: a.get("wins"),
                losses: a.get("losses"),
                ts: if is_first { start_of_today } else { now_ms() },
            },
        );
        changed |= did;
    }
    changed
}

/// `syncAccountsList(accountsList)`
pub fn sync_accounts_list(list: &[Value]) -> bool {
    with_store(|db| sync_list(db, list))
}

/// `recordLiveRiotId({ riotId, tier, division, lp, wins, losses }, rawAccounts)`
pub fn record_live_riot_id(data: &Value, raw_accounts: &[Value]) {
    let Some(riot_id) = data.get("riotId").and_then(Value::as_str) else { return };
    if riot_id.is_empty() || !riot_id.contains('#') {
        return;
    }
    let norm = js_trim(riot_id).to_lowercase();
    let matched = raw_accounts.iter().find(|a| {
        let n = if truthy(a.get("name")) { js_string(a.get("name")) } else { String::new() };
        js_trim(&n).to_lowercase() == norm
    });
    let public_id = json!(format!("public:{norm}"));
    let live = json!("live");
    let (region, account_id) = match matched {
        Some(m) => (m.get("region"), m.get("account_id")),
        // Même si le compte actif n'est pas encore dans la liste sauvegardée, on trace par Riot ID public
        None => (Some(&live), Some(&public_id)),
    };
    with_store(|db| {
        record_account_state(
            db,
            Rec {
                region,
                account_id,
                name: data.get("riotId"),
                tier: data.get("tier"),
                division: data.get("division"),
                lp: data.get("lp"),
                wins: data.get("wins"),
                losses: data.get("losses"),
                ts: now_ms(),
            },
        )
    });
}

fn compute_summary(points: &[Value]) -> Option<Value> {
    let latest = points.last()?;
    let now = now_ms();
    let today_key = day_stamp(now);
    let seven_days_ago = now - 7.0 * 24.0 * 3600e3;

    // Point de référence du début de journée : dernier point d'avant aujourd'hui, sinon 1er point d'aujourd'hui
    let base_today = points
        .iter()
        .rev()
        .find(|p| day_stamp(f(p, "ts")) != today_key)
        .or_else(|| points.iter().find(|p| day_stamp(f(p, "ts")) == today_key))
        .unwrap_or(&points[0]);
    let base_7d = points.iter().find(|p| f(p, "ts") >= seven_days_ago).unwrap_or(&points[0]);
    let mut peak = &points[0];
    for p in points {
        if f(p, "totalLp") > f(peak, "totalLp") {
            peak = p;
        }
    }

    let today_lp = f(latest, "totalLp") - f(base_today, "totalLp");
    let week_lp = f(latest, "totalLp") - f(base_7d, "totalLp");

    let count = |v: Option<&Value>| if nullish(v) { None } else { Some(js_number(v)) };
    let (lw, bw) = (count(latest.get("wins")), count(base_today.get("wins")));
    let (today_wins, today_losses) = match (lw, bw) {
        (Some(lw), Some(bw)) if lw >= bw => {
            let ll = count(latest.get("losses")).unwrap_or(0.0);
            let bl = count(base_today.get("losses")).unwrap_or(0.0);
            (lw - bw, (ll - bl).max(0.0))
        }
        _ => {
            // Estimation par variations successives de LP aujourd'hui
            let mut seq: Vec<&Value> = Vec::new();
            if day_stamp(f(base_today, "ts")) != today_key {
                seq.push(base_today);
            }
            seq.extend(points.iter().filter(|p| day_stamp(f(p, "ts")) == today_key));
            let (mut w, mut l) = (0.0, 0.0);
            for pair in seq.windows(2) {
                let diff = f(pair[1], "totalLp") - f(pair[0], "totalLp");
                if diff > 0.0 {
                    w += 1.0;
                } else if diff < 0.0 {
                    l += 1.0;
                }
            }
            (w, l)
        }
    };

    let label = |p: &Value| {
        let t = p.get("totalLp").filter(|v| !v.is_null()).map(|_| f(p, "totalLp"));
        label_fr(t, p.get("tier"), p.get("division"), p.get("lp"))
    };
    let start = points.len().saturating_sub(24);
    let tail = &points[start..];
    let pts: Vec<Value> = tail
        .iter()
        .enumerate()
        .map(|(i, p)| {
            let mut o = Map::new();
            for k in ["ts", "tier", "division", "lp", "totalLp"] {
                if let Some(v) = p.get(k) {
                    o.insert(k.into(), v.clone());
                }
            }
            o.insert("label".into(), json!(label(p)));
            o.insert("delta".into(), if i > 0 { num(f(p, "totalLp") - f(&tail[i - 1], "totalLp")) } else { json!(0) });
            Value::Object(o)
        })
        .collect();

    let mut o = Map::new();
    o.insert("currentTotalLp".into(), latest.get("totalLp").cloned().unwrap_or(Value::Null));
    o.insert("currentLabel".into(), json!(label(latest)));
    o.insert("todayLp".into(), num(today_lp));
    o.insert("todayWins".into(), num(today_wins));
    o.insert("todayLosses".into(), num(today_losses));
    o.insert("todayMoved".into(), json!(today_lp != 0.0 || today_wins > 0.0 || today_losses > 0.0));
    o.insert("weekLp".into(), num(week_lp));
    o.insert("peakTotalLp".into(), peak.get("totalLp").cloned().unwrap_or(Value::Null));
    o.insert("peakLabel".into(), json!(label(peak)));
    o.insert("points".into(), Value::Array(pts));
    Some(Value::Object(o))
}

fn summary_of(rec: Option<&Value>) -> Option<Value> {
    let points = rec?.get("points").and_then(Value::as_array).map(Vec::as_slice).unwrap_or(&[]);
    compute_summary(points)
}

fn merge_into(mut head: Map<String, Value>, summary: Value) -> Value {
    if let Value::Object(s) = summary {
        head.extend(s);
    }
    Value::Object(head)
}

/// `getOverview(accountsList)`
pub fn get_overview(list: &[Value]) -> Value {
    with_store(|db| {
        sync_list(db, list);
        let mut by_public = Map::new();
        let (mut t_lp, mut t_w, mut t_l, mut active) = (0.0, 0.0, 0.0, 0);

        for (idx, a) in list.iter().enumerate() {
            let k = hash_account_key(a.get("region"), a.get("account_id"));
            let Some(summary) = summary_of(db["accounts"].get(&k)) else { continue };
            let pub_key = if truthy(a.get("name")) { js_string(a.get("name")).to_lowercase() } else { format!("idx_{idx}") };
            let mut head = Map::new();
            head.insert(
                "riotId".into(),
                if truthy(a.get("name")) { a["name"].clone() } else { json!(format!("Compte #{}", idx + 1)) },
            );
            head.insert(
                "region".into(),
                if truthy(a.get("region_display")) {
                    a["region_display"].clone()
                } else {
                    json!((if truthy(a.get("region")) { js_string(a.get("region")) } else { "euw".into() }).to_uppercase())
                },
            );
            if summary["todayMoved"] == json!(true) {
                t_lp += f(&summary, "todayLp");
                t_w += f(&summary, "todayWins");
                t_l += f(&summary, "todayLosses");
                active += 1;
            }
            by_public.insert(pub_key, merge_into(head, summary));
        }

        // Ajoute aussi d'éventuels comptes live non enregistrés dans LeagueAccounts
        for rec in db["accounts"].as_object().unwrap().values() {
            let Some(riot_id) = rec.get("riotId").and_then(Value::as_str).filter(|s| !s.is_empty()) else { continue };
            if by_public.contains_key(&riot_id.to_lowercase()) {
                continue;
            }
            let Some(summary) = summary_of(Some(rec)) else { continue };
            let mut head = Map::new();
            head.insert("riotId".into(), json!(riot_id));
            let reg = if truthy(rec.get("region")) { js_string(rec.get("region")) } else { "EUW".into() };
            head.insert("region".into(), json!(reg.to_uppercase()));
            by_public.insert(riot_id.to_lowercase(), merge_into(head, summary));
        }

        json!({
            "session": {
                "todayLp": num(t_lp),
                "todayWins": num(t_w),
                "todayLosses": num(t_l),
                "activeAccountsToday": active,
            },
            "accounts": by_public,
        })
    })
}

/// `mergeExternalHistory({ name, lpHistories }, rawAccounts)` (seule forme utilisée par main.js)
pub fn merge_external_history(name: &str, lp_histories: &[Value], raw_accounts: &[Value]) -> bool {
    if lp_histories.is_empty() {
        return false;
    }
    let norm = js_trim(name).to_lowercase();
    let matched = raw_accounts.iter().find(|a| {
        let n = if truthy(a.get("name")) { js_string(a.get("name")) } else { String::new() };
        js_trim(&n).to_lowercase() == norm
    });
    let (region, account_id) = match matched {
        Some(m) => (m.get("region").cloned(), m.get("account_id").cloned()),
        None => (Some(json!("live")), Some(json!(format!("public:{norm}")))),
    };
    if !truthy(account_id.as_ref()) {
        return false;
    }
    with_store(|db| {
        let key = hash_account_key(region.as_ref(), account_id.as_ref());
        let entry = accounts_map(db).entry(key.clone()).or_insert_with(|| {
            json!({
                "key": key,
                "region": if truthy(region.as_ref()) { js_string(region.as_ref()) } else { "euw".into() }.to_lowercase(),
                "riotId": name,
                "points": [],
            })
        });
        if !name.is_empty() {
            entry["riotId"] = json!(name);
        }

        let mut combined: Vec<Value> = entry.get("points").and_then(Value::as_array).cloned().unwrap_or_default();
        let now = now_ms();
        for h in lp_histories {
            let Some(total) = to_total_lp(h.get("tier"), h.get("division"), h.get("lp")) else { continue };
            if !truthy(h.get("ts")) {
                continue;
            }
            // Ignore les points OP.GG ayant un horodatage futur (décalage fuseau KST d'OP.GG) supérieur à maintenant
            let ts = js_number(h.get("ts"));
            let clean_ts = if ts.is_nan() { f64::NAN } else { now.min(ts) };
            let tk = norm_tier(h.get("tier"));
            let dv = if is_apex(&tk) {
                String::new()
            } else {
                (if truthy(h.get("division")) { js_string(h.get("division")) } else { String::new() }).to_uppercase()
            };
            let exists = combined
                .iter()
                .any(|p| f(p, "totalLp") == total as f64 && (f(p, "ts") - clean_ts).abs() < 18.0 * 3600e3);
            if !exists {
                combined.push(json!({
                    "ts": num(clean_ts),
                    "tier": tk,
                    "division": dv,
                    "lp": js_parse_int(h.get("lp")).unwrap_or(0),
                    "totalLp": total,
                    "wins": null,
                    "losses": null,
                }));
            }
        }

        combined.sort_by(|a, b| f(a, "ts").partial_cmp(&f(b, "ts")).unwrap_or(std::cmp::Ordering::Equal));
        // Déduplique les points consécutifs identiques le même jour
        let mut deduped: Vec<Value> = Vec::new();
        for pt in combined {
            if let Some(prev) = deduped.last_mut() {
                if f(prev, "totalLp") == f(&pt, "totalLp") && day_stamp(f(prev, "ts")) == day_stamp(f(&pt, "ts")) {
                    if !nullish(pt.get("wins")) && nullish(prev.get("wins")) {
                        prev["wins"] = pt.get("wins").cloned().unwrap_or(Value::Null);
                        prev["losses"] = pt.get("losses").cloned().unwrap_or(Value::Null);
                    }
                    continue;
                }
            }
            deduped.push(pt);
        }
        let excess = deduped.len().saturating_sub(80);
        deduped.drain(..excess);
        entry["points"] = Value::Array(deduped);
        save(db);
        true
    })
}
