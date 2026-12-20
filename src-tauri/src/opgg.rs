//! OP.GG (MCP + API REST) : builds, counters, profils. Port de opgg.js (même forme JSON).
//! Serveur MCP public (mcp-api.op.gg) + API publique champion (lol-api-champion.op.gg).
use crate::common::{http, CmdResult};
use regex::Regex;
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const URL_MCP: &str = "https://mcp-api.op.gg/mcp";
const URL_CHAMP_API: &str = "https://lol-api-champion.op.gg/api/global/champions";

fn positions(p: &str) -> Option<&'static str> {
    match p {
        "top" => Some("top"),
        "jungle" => Some("jungle"),
        "middle" | "mid" => Some("mid"),
        "bottom" | "adc" => Some("adc"),
        "utility" | "support" => Some("support"),
        _ => None,
    }
}

// ---------- Petits équivalents des règles JavaScript (valeurs JSON non typées) ----------

/// Valeur « vraie » au sens JS (`undefined` = None).
pub(crate) fn truthy(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::Number(n)) => n.as_f64().is_some_and(|f| f != 0.0),
        Some(Value::String(s)) => !s.is_empty(),
        _ => true,
    }
}

/// `v ?? …` : écarte `null` (et `undefined`).
pub(crate) fn nn(v: Option<&Value>) -> Option<&Value> {
    v.filter(|x| !x.is_null())
}

/// Chaînage optionnel `a?.b?.c` : `None` si un maillon intermédiaire est absent ou nul.
pub(crate) fn path<'a>(mut v: Option<&'a Value>, keys: &[&str]) -> Option<&'a Value> {
    for k in keys {
        v = nn(v).and_then(|x| x.get(*k));
    }
    v
}

/// `v ?? []` pour une liste.
pub(crate) fn arr(v: Option<&Value>) -> &[Value] {
    v.and_then(Value::as_array).map(Vec::as_slice).unwrap_or(&[])
}

/// Conversion `Number(str)` de JS (NaN si invalide).
fn str_to_number(s: &str) -> f64 {
    static RE: OnceLock<Regex> = OnceLock::new();
    let t = s.trim();
    if t.is_empty() {
        return 0.0;
    }
    match t {
        "Infinity" | "+Infinity" => return f64::INFINITY,
        "-Infinity" => return f64::NEG_INFINITY,
        _ => {}
    }
    let lower = t.to_ascii_lowercase();
    for (prefix, radix) in [("0x", 16), ("0o", 8), ("0b", 2)] {
        if let Some(d) = lower.strip_prefix(prefix) {
            return u64::from_str_radix(d, radix).map(|n| n as f64).unwrap_or(f64::NAN);
        }
    }
    let re = RE.get_or_init(|| Regex::new(r"^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$").unwrap());
    if re.is_match(t) {
        t.parse::<f64>().unwrap_or(f64::NAN)
    } else {
        f64::NAN
    }
}

/// `Number(v)` de JS (`undefined` → NaN, `null` → 0).
pub(crate) fn to_number(v: Option<&Value>) -> f64 {
    match v {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Bool(b)) => f64::from(u8::from(*b)),
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::String(s)) => str_to_number(s),
        Some(_) => f64::NAN,
    }
}

/// `Number(v) || 0`.
pub(crate) fn number_or0(v: Option<&Value>) -> f64 {
    let n = to_number(v);
    if n.is_nan() || n == 0.0 {
        0.0
    } else {
        n
    }
}

/// Nombre JS → JSON (entier si possible, `null` pour NaN/Infinity comme JSON.stringify).
pub(crate) fn num(f: f64) -> Value {
    if !f.is_finite() {
        Value::Null
    } else if f == f.trunc() && f.abs() < 9_007_199_254_740_992.0 {
        json!(f as i64)
    } else {
        json!(f)
    }
}

/// Affichage d'un nombre comme `String(n)` en JS.
pub(crate) fn fmt_num(f: f64) -> String {
    if f.is_nan() {
        "NaN".into()
    } else if f.is_infinite() {
        if f > 0.0 { "Infinity".into() } else { "-Infinity".into() }
    } else if f == 0.0 {
        "0".into()
    } else {
        format!("{f}")
    }
}

/// `String(v)` de JS.
pub(crate) fn js_string(v: Option<&Value>) -> String {
    match v {
        None => "undefined".into(),
        Some(Value::Null) => "null".into(),
        Some(Value::Bool(b)) => b.to_string(),
        Some(Value::Number(n)) => match n.as_i64() {
            Some(i) if i.unsigned_abs() < (1 << 53) => i.to_string(),
            _ => fmt_num(n.as_f64().unwrap_or(f64::NAN)),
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

/// `Math.round` de JS (demi vers +∞).
pub(crate) fn js_round(x: f64) -> f64 {
    if !x.is_finite() {
        return x;
    }
    let f = x.floor();
    if x - f >= 0.5 {
        f + 1.0
    } else {
        f
    }
}

/// `Date.now()`.
pub(crate) fn now_ms() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as f64).unwrap_or(0.0)
}

/// `Date.parse` limité au format ISO 8601 renvoyé par OP.GG (NaN sinon).
/// Sans fuseau, l'heure est prise en UTC (JS la prendrait en heure locale ; OP.GG fournit toujours le fuseau).
pub(crate) fn date_parse(s: &str) -> f64 {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| {
        Regex::new(r"^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?(Z|[+-]\d{2}:?\d{2})?$").unwrap()
    });
    let Some(c) = re.captures(s.trim()) else { return f64::NAN };
    let n = |i: usize| c.get(i).map_or(0, |m| m.as_str().parse::<i64>().unwrap_or(0));
    let (y, mo, d, h, mi, se) = (n(1), n(2), n(3), n(4), n(5), n(6));
    if !(1..=12).contains(&mo) || !(1..=31).contains(&d) || h > 24 || mi > 59 || se > 59 {
        return f64::NAN;
    }
    let ms = c.get(7).map_or(0, |m| format!("{:0<3}", &m.as_str()[..m.as_str().len().min(3)]).parse::<i64>().unwrap_or(0));
    // Jours depuis 1970-01-01 (algorithme « days from civil »)
    let yy = if mo <= 2 { y - 1 } else { y };
    let era = yy.div_euclid(400);
    let yoe = yy - era * 400;
    let mp = (mo + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    let mut offset_min = 0;
    if let Some(z) = c.get(8).map(|m| m.as_str()).filter(|z| *z != "Z") {
        let digits: String = z[1..].chars().filter(char::is_ascii_digit).collect();
        let oh: i64 = digits[..2].parse().unwrap_or(0);
        let om: i64 = digits[2..].parse().unwrap_or(0);
        offset_min = if z.starts_with('-') { -(oh * 60 + om) } else { oh * 60 + om };
    }
    (((days * 24 + h) * 60 + mi - offset_min) * 60 + se) as f64 * 1000.0 + ms as f64
}

fn put(m: &mut Map<String, Value>, k: &str, v: Option<Value>) {
    if let Some(v) = v {
        m.insert(k.to_string(), v);
    }
}

// ---------- Serveur MCP ----------

async fn call_tool(name: &str, args: Value) -> Result<Value, String> {
    let body = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": { "name": name, "arguments": args } });
    let res = http()
        .post(URL_MCP)
        .header("Accept", "application/json, text/event-stream")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("OP.GG : {e}"))?;
    if !res.status().is_success() {
        return Err(format!("OP.GG : HTTP {}", res.status().as_u16()));
    }
    let json: Value = res.json().await.map_err(|e| format!("OP.GG : {e}"))?;
    let text = path(Some(&json), &["result", "content"]).and_then(|c| c.get(0)).and_then(|c| c.get("text"));
    if truthy(json.get("error")) || truthy(path(Some(&json), &["result", "isError"])) || !truthy(text) {
        let msg = nn(path(Some(&json), &["error", "message"]))
            .or(nn(text))
            .map(|v| js_string(Some(v)))
            .unwrap_or_else(|| "réponse vide".into());
        return Err(format!("OP.GG : {msg}"));
    }
    parse(&js_string(text))
}

/// La réponse MCP est au format "class X: a,b\n\nX(1,[2,3],Y("z"))" : on la transforme en objets.
/// (Un champ sans valeur est absent de l'objet, comme `undefined` en JS.)
pub fn parse(text: &str) -> Result<Value, String> {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| Regex::new(r"(?mR)^class ([A-Za-z0-9_]+): ([^\r\n]*)$").unwrap());
    let mut classes: HashMap<String, Vec<String>> = HashMap::new();
    for c in re.captures_iter(text) {
        classes.insert(c[1].to_string(), c[2].split(',').map(String::from).collect());
    }
    let src = match text.rfind("\n\n") {
        Some(p) => &text[p + 2..],
        None => text.char_indices().nth(1).map_or("", |(i, _)| &text[i..]),
    };
    let mut p = Parser { s: src.as_bytes(), i: 0, classes: &classes };
    p.value()
}

struct Parser<'a> {
    s: &'a [u8],
    i: usize,
    classes: &'a HashMap<String, Vec<String>>,
}

impl Parser<'_> {
    fn at(&self) -> Option<u8> {
        self.s.get(self.i).copied()
    }

    fn value(&mut self) -> Result<Value, String> {
        const BAD: &str = "OP.GG : réponse illisible";
        match self.at() {
            Some(b'"') => {
                let start = self.i;
                self.i += 1;
                loop {
                    match self.at() {
                        None => return Err(BAD.into()),
                        Some(b'"') => break,
                        Some(b'\\') => self.i += 2,
                        Some(_) => self.i += 1,
                    }
                }
                self.i += 1;
                let raw = std::str::from_utf8(&self.s[start..self.i]).map_err(|_| BAD.to_string())?;
                serde_json::from_str(raw).map_err(|_| BAD.into())
            }
            Some(b'[') => {
                self.i += 1;
                let mut list = Vec::new();
                while self.at() != Some(b']') {
                    list.push(self.value()?);
                    if self.at() == Some(b',') {
                        self.i += 1;
                    }
                }
                self.i += 1;
                Ok(Value::Array(list))
            }
            _ => {
                let start = self.i;
                while self.at().is_some_and(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'.' || c == b'-') {
                    self.i += 1;
                }
                if self.i == start {
                    return Err(BAD.into());
                }
                let word = std::str::from_utf8(&self.s[start..self.i]).map_err(|_| BAD.to_string())?.to_string();
                if self.at() != Some(b'(') {
                    if word == "None" || word == "null" {
                        return Ok(Value::Null);
                    }
                    let n = str_to_number(&word);
                    return Ok(if n.is_nan() { Value::String(word) } else { num(n) });
                }
                self.i += 1;
                let mut args = Vec::new();
                while self.at() != Some(b')') {
                    args.push(self.value()?);
                    if self.at() == Some(b',') {
                        self.i += 1;
                    }
                }
                self.i += 1;
                let mut obj = Map::new();
                if let Some(fields) = self.classes.get(&word) {
                    for (f, a) in fields.iter().zip(args) {
                        obj.insert(f.clone(), a);
                    }
                }
                Ok(Value::Object(obj))
            }
        }
    }
}

// ---------- Builds ----------

async fn fetch_champ_rest(champ_id: i64, pos: &str, mode: &str) -> Option<Value> {
    let endpoint = if mode == "aram" {
        format!("{URL_CHAMP_API}/aram/{champ_id}/none")
    } else {
        format!("{URL_CHAMP_API}/ranked/{champ_id}/{pos}")
    };
    let res = http().get(endpoint).send().await.ok()?;
    if !res.status().is_success() {
        return None;
    }
    let json: Value = res.json().await.ok()?;
    nn(json.get("data")).cloned()
}

const FIELDS: [&str; 15] = [
    "data.summary.{id}",
    "data.summary.positions[].name",
    "data.summary.average_stats.{ban_rate,kda,pick_rate,play,rank,tier,win_rate}",
    "data.runes.{primary_page_id,primary_rune_ids[],secondary_page_id,secondary_rune_ids[],stat_mod_ids[],play,win,pick_rate}",
    "data.summoner_spells.{ids[],play,win,pick_rate}",
    "data.starter_items.{ids[],play,win,pick_rate}",
    "data.boots.{ids[],play,win,pick_rate}",
    "data.core_items.{ids[],play,win,pick_rate}",
    "data.fourth_items[].{ids[],play,win,pick_rate}",
    "data.{fifth_items,sixth_items,strong_counters}",
    "data.weak_counters[].{champion_id,my_win_rate,play}",
    "data.summary.average_stats.tier_data.{rank,rank_prev}",
    "data.trends.win.{version}",
    "data.skills.{order[],play,win,pick_rate}",
    "data.skill_masteries.{ids[]}",
];

/// Partenaire de lane pour les synergies.
fn duo(pos: &str) -> Option<&'static str> {
    match pos {
        "adc" => Some("support"),
        "support" => Some("adc"),
        "mid" => Some("jungle"),
        "jungle" => Some("mid"),
        "top" => Some("jungle"),
        _ => None,
    }
}

fn counter(c: &Value) -> Value {
    let mut m = Map::new();
    put(&mut m, "id", c.get("champion_id").cloned());
    put(&mut m, "winRate", c.get("my_win_rate").cloned());
    put(&mut m, "games", c.get("play").cloned());
    Value::Object(m)
}

/// Taux de jeu de chaque champion par poste ({ id: { TOP: 0.93, ... } }), chargé une fois (un échec n'est pas retenu).
async fn get_role_rates() -> Option<&'static HashMap<String, HashMap<String, f64>>> {
    static RATES: tokio::sync::OnceCell<HashMap<String, HashMap<String, f64>>> = tokio::sync::OnceCell::const_new();
    RATES
        .get_or_try_init(|| async {
            let res = http().get(format!("{URL_CHAMP_API}/ranked")).send().await.map_err(|_| ())?;
            let j: Value = res.json().await.map_err(|_| ())?;
            let mut out = HashMap::new();
            for c in arr(nn(j.get("data"))) {
                let roles = arr(nn(c.get("positions")))
                    .iter()
                    .map(|p| {
                        let rate = nn(path(Some(p), &["stats", "role_rate"])).cloned().unwrap_or(json!(0));
                        (js_string(p.get("name")), to_number(Some(&rate)))
                    })
                    .collect();
                out.insert(js_string(c.get("id")), roles);
            }
            Ok::<_, ()>(out)
        })
        .await
        .ok()
}

/// Counters de lane limités aux champions réellement joués à ce poste (≥ 15 % de leurs parties).
async fn lane_counters(matchups: Option<&Value>, pos: &str) -> Option<Value> {
    let rates = get_role_rates().await?;
    let matchups = arr(matchups);
    if matchups.is_empty() {
        return None;
    }
    let up = pos.to_uppercase();
    let list: Vec<(f64, Value)> = matchups
        .iter()
        .filter(|c| {
            let rate = rates.get(&js_string(c.get("champion_id"))).and_then(|r| r.get(&up)).copied().unwrap_or(0.0);
            to_number(c.get("play")) >= 150.0 && rate >= 0.15
        })
        .map(|c| {
            let wr = to_number(c.get("win")) / to_number(c.get("play"));
            let mut m = Map::new();
            put(&mut m, "id", c.get("champion_id").cloned());
            m.insert("winRate".into(), num(wr));
            put(&mut m, "games", c.get("play").cloned());
            (wr, Value::Object(m))
        })
        .collect();
    if list.is_empty() {
        return None;
    }
    let pick = |asc: bool| {
        let mut l = list.clone();
        l.sort_by(|a, b| {
            let o = a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal);
            if asc { o } else { o.reverse() }
        });
        Value::Array(l.into_iter().take(5).map(|x| x.1).collect())
    };
    Some(json!({ "weak": pick(true), "strong": pick(false) }))
}

/// `set(s)` de opgg.js : `None` = undefined.
fn set(s: Option<&Value>) -> Option<Value> {
    let s = s?;
    if !truthy(Some(s)) {
        return Some(s.clone());
    }
    let mut m = Map::new();
    m.insert("ids".into(), nn(s.get("ids")).cloned().unwrap_or(json!([])));
    let wr = if truthy(s.get("play")) { num(to_number(s.get("win")) / to_number(s.get("play"))) } else { Value::Null };
    m.insert("winRate".into(), wr);
    put(&mut m, "pickRate", s.get("pick_rate").cloned());
    m.insert("games".into(), nn(s.get("play")).cloned().unwrap_or(json!(0)));
    Some(Value::Object(m))
}

/// `(rest?.x?.length ? rest.x.slice(0, n).map(set) : [set(data.x)]).filter(Boolean)`.
fn set_list(rest: Option<&Value>, mcp: Option<&Value>, n: usize) -> Vec<Value> {
    let items: Vec<Option<Value>> = match rest.and_then(Value::as_array).filter(|a| !a.is_empty()) {
        Some(a) => a.iter().take(n).map(|s| set(Some(s))).collect(),
        None => vec![set(mcp)],
    };
    items.into_iter().flatten().filter(|v| truthy(Some(v))).collect()
}

fn set_slice(v: Option<&Value>) -> Value {
    Value::Array(arr(nn(v)).iter().take(5).map(|s| set(Some(s)).unwrap_or(Value::Null)).collect())
}

/// Équivalent de `getBuild(alias, position, mode, champId)` de opgg.js (même forme JSON).
pub async fn get_build(alias: &str, position: &str, mode: &str, champ_id: Option<i64>) -> Result<Value, String> {
    let champion = alias.to_uppercase();
    let mut champ_id = champ_id.filter(|&id| id != 0);
    let mut pos = positions(position);
    let mut rest_prefetch: Option<Value> = None;
    let unexpected = || "OP.GG : réponse inattendue".to_string();

    if pos.is_none() && mode != "aram" {
        if let Some(id) = champ_id {
            rest_prefetch = fetch_champ_rest(id, "mid", "ranked").await;
            let top_pos = path(rest_prefetch.as_ref(), &["summary", "positions"])
                .and_then(|p| p.get(0))
                .and_then(|p| p.get("name"))
                .and_then(Value::as_str)
                .map(str::to_lowercase);
            pos = Some(top_pos.as_deref().and_then(positions).unwrap_or("mid"));
            if pos != Some("mid") {
                rest_prefetch = None;
            }
        } else {
            let res = call_tool(
                "lol_get_champion_analysis",
                json!({ "champion": champion, "position": "mid", "game_mode": mode,
                        "desired_output_fields": ["data.summary.{id}", "data.summary.positions[].name"] }),
            )
            .await?;
            let data = nn(res.get("data")).ok_or_else(unexpected)?;
            champ_id = nn(path(Some(data), &["summary", "id"])).map(|v| to_number(Some(v)) as i64).filter(|&id| id != 0);
            let summary = nn(data.get("summary")).ok_or_else(unexpected)?;
            let first = path(Some(summary), &["positions"]).and_then(|p| p.get(0)).and_then(|p| p.get("name"));
            pos = Some(first.and_then(Value::as_str).and_then(|n| positions(&n.to_lowercase())).unwrap_or("mid"));
        }
    }

    let target_pos = pos.unwrap_or("mid");
    let duo_pos = pos.and_then(duo);
    let mut fields: Vec<String> = FIELDS.iter().map(|s| s.to_string()).collect();
    if let Some(d) = duo_pos {
        fields.push(format!("data.synergies.{d}[].{{synergy_champion_id,play,win_rate}}"));
    }
    let mcp_fut = call_tool(
        "lol_get_champion_analysis",
        json!({ "champion": champion, "position": target_pos, "game_mode": mode, "lang": "fr_FR", "desired_output_fields": fields }),
    );
    let rest_fut = async {
        match (rest_prefetch, champ_id) {
            (Some(r), _) => Some(r),
            (None, Some(id)) => fetch_champ_rest(id, target_pos, mode).await,
            _ => None,
        }
    };
    let (mcp_res, rest_direct) = tokio::join!(mcp_fut, rest_fut);
    let mcp_res = mcp_res?;

    let data = nn(mcp_res.get("data")).ok_or_else(unexpected)?;
    let resolved_id = champ_id.or_else(|| {
        nn(path(Some(data), &["summary", "id"])).filter(|v| truthy(Some(v))).map(|v| to_number(Some(v)) as i64)
    });
    let rest = match rest_direct {
        Some(r) => Some(r),
        None => match resolved_id {
            Some(id) => fetch_champ_rest(id, target_pos, mode).await,
            None => None,
        },
    };
    let rest = rest.as_ref();

    let empty = Value::Object(Map::new());
    let r = data.get("runes");
    let avg = nn(path(rest, &["summary", "average_stats"]))
        .or(nn(path(Some(data), &["summary", "average_stats"])))
        .unwrap_or(&empty);
    // Stats précises de la position choisie (avec décimales exactes) si disponibles
    let pos_entry = arr(nn(path(rest, &["summary", "positions"]))).iter().find(|p| {
        p.get("name").and_then(Value::as_str).and_then(|n| positions(&n.to_lowercase())) == pos
    });
    let ps = nn(path(pos_entry, &["stats"])).unwrap_or(avg);
    let td = nn(ps.get("tier_data")).or(nn(avg.get("tier_data"))).unwrap_or(&empty);

    let boots_list = set_list(path(rest, &["boots"]), data.get("boots"), 2);
    let starter_list = set_list(path(rest, &["starter_items"]), data.get("starter_items"), 2);
    let core_list = set_list(path(rest, &["core_items"]), data.get("core_items"), 3);
    let spells_list = set_list(path(rest, &["summoner_spells"]), data.get("summoner_spells"), 2);
    let lane = if mode == "aram" { None } else { lane_counters(path(rest, &["counters"]), target_pos).await };

    let co = |a: &str, b: Option<&Value>| nn(ps.get(a)).or(b).cloned();
    let mut stats = Map::new();
    put(&mut stats, "winRate", co("win_rate", avg.get("win_rate")));
    put(&mut stats, "pickRate", co("pick_rate", avg.get("pick_rate")));
    put(&mut stats, "banRate", co("ban_rate", avg.get("ban_rate")));
    put(&mut stats, "kda", co("kda", avg.get("kda")));
    put(&mut stats, "tier", nn(td.get("tier")).or(avg.get("tier")).cloned());
    put(&mut stats, "games", co("play", avg.get("play")));
    put(&mut stats, "rank", nn(td.get("rank")).or(avg.get("rank")).cloned());
    put(&mut stats, "rankPrev", nn(td.get("rank_prev")).or(path(Some(avg), &["tier_data", "rank_prev"])).cloned());

    let runes = match r {
        Some(r) if truthy(Some(r)) => {
            let mut perks = Vec::new();
            for k in ["primary_rune_ids", "secondary_rune_ids", "stat_mod_ids"] {
                perks.extend(r.get(k).and_then(Value::as_array).ok_or("OP.GG : runes incomplètes")?.iter().cloned());
            }
            let mut m = Map::new();
            put(&mut m, "primaryStyleId", r.get("primary_page_id").cloned());
            put(&mut m, "subStyleId", r.get("secondary_page_id").cloned());
            m.insert("perkIds".into(), Value::Array(perks));
            let wr = if truthy(r.get("play")) { num(to_number(r.get("win")) / to_number(r.get("play"))) } else { Value::Null };
            m.insert("winRate".into(), wr);
            Some(Value::Object(m))
        }
        other => other.cloned(),
    };

    let counters = lane.unwrap_or_else(|| {
        let l = |k: &str| Value::Array(arr(nn(data.get(k))).iter().take(5).map(counter).collect());
        json!({ "weak": l("weak_counters"), "strong": l("strong_counters") })
    });

    let synergies = match duo_pos {
        Some(d) => {
            let mut list: Vec<&Value> = arr(nn(path(Some(data), &["synergies", d]))).iter().collect();
            list.sort_by(|a, b| {
                to_number(b.get("play")).partial_cmp(&to_number(a.get("play"))).unwrap_or(std::cmp::Ordering::Equal)
            });
            let list: Vec<Value> = list
                .into_iter()
                .take(5)
                .map(|x| {
                    let mut m = Map::new();
                    put(&mut m, "id", x.get("synergy_champion_id").cloned());
                    put(&mut m, "winRate", x.get("win_rate").cloned());
                    put(&mut m, "games", x.get("play").cloned());
                    Value::Object(m)
                })
                .collect();
            json!({ "position": d, "list": list })
        }
        None => Value::Null,
    };

    let pos_names: Vec<Value> = arr(nn(path(Some(data), &["summary", "positions"])))
        .iter()
        .map(|p| match p.get("name").and_then(Value::as_str) {
            Some("TOP") => json!("top"),
            Some("JUNGLE") => json!("jungle"),
            Some("MID") => json!("middle"),
            Some("ADC") => json!("bottom"),
            Some("SUPPORT") => json!("utility"),
            _ => Value::Null,
        })
        .collect();

    let mut out = Map::new();
    put(&mut out, "position", if mode == "aram" { Some(json!("aram")) } else { pos.map(|p| json!(p)) });
    put(&mut out, "patch", path(Some(data), &["trends", "win", "version"]).cloned());
    out.insert("positions".into(), Value::Array(pos_names));
    out.insert("stats".into(), Value::Object(stats));
    put(&mut out, "runes", runes);
    out.insert("spells".into(), spells_list.first().cloned().unwrap_or(Value::Null));
    out.insert("spellsList".into(), Value::Array(spells_list));
    out.insert("starter".into(), starter_list.first().cloned().unwrap_or(Value::Null));
    out.insert("starterList".into(), Value::Array(starter_list));
    out.insert("boots".into(), boots_list.first().cloned().unwrap_or(Value::Null));
    out.insert("bootsList".into(), Value::Array(boots_list));
    out.insert("core".into(), core_list.first().cloned().unwrap_or(Value::Null));
    out.insert("coreList".into(), Value::Array(core_list));
    out.insert("fourth".into(), set_slice(data.get("fourth_items")));
    out.insert("fifth".into(), set_slice(data.get("fifth_items")));
    out.insert("sixth".into(), set_slice(data.get("sixth_items")));
    out.insert("counters".into(), counters);
    out.insert("synergies".into(), synergies);
    out.insert("skills".into(), nn(path(Some(data), &["skills", "order"])).cloned().unwrap_or(json!([])));
    out.insert("skillPriority".into(), nn(path(Some(data), &["skill_masteries", "ids"])).cloned().unwrap_or(json!([])));
    Ok(Value::Object(out))
}

// ---------- Profils d'invocateur ----------

const APEX: [&str; 3] = ["MASTER", "GRANDMASTER", "CHALLENGER"];

fn roman(v: Option<&Value>) -> Option<&'static str> {
    match js_string(v).as_str() {
        "1" => Some("I"),
        "2" => Some("II"),
        "3" => Some("III"),
        "4" => Some("IV"),
        _ => None,
    }
}

pub(crate) fn cap_tier(t: &str) -> String {
    let mut c = t.chars();
    match c.next() {
        None => "Unranked".into(),
        Some(f) => f.to_uppercase().collect::<String>() + &c.as_str().to_lowercase(),
    }
}

fn format_season_tier(ti: Option<&Value>) -> String {
    let Some(tier) = path(ti, &["tier"]).filter(|t| truthy(Some(t))) else { return "Unranked".into() };
    let tier_s = js_string(Some(tier));
    let ti = ti.unwrap_or(&Value::Null);
    let div = if APEX.contains(&tier_s.to_uppercase().as_str()) {
        String::new()
    } else {
        roman(ti.get("division")).map(|r| format!(" {r}")).unwrap_or_default()
    };
    let lp = nn(ti.get("lp")).map(|lp| format!(" {}LP", js_string(Some(lp)))).unwrap_or_default();
    format!("{}{div}{lp}", cap_tier(&tier_s))
}

/// `ti?.tier?.toUpperCase()` (None si absent ou vide).
fn raw_tier(ti: Option<&Value>) -> Option<String> {
    path(ti, &["tier"]).and_then(Value::as_str).map(str::to_uppercase).filter(|t| !t.is_empty())
}

fn parse_lp_histories(raw: Option<&Value>) -> Value {
    let mut list: Vec<(f64, Value)> = arr(nn(raw))
        .iter()
        .filter_map(|h| {
            let ti = path(Some(h), &["tier_info"]);
            let raw_t = raw_tier(ti)?;
            let created = path(Some(h), &["created_at"]);
            let ts = if truthy(created) { date_parse(&js_string(created)) } else { 0.0 };
            if ts.is_nan() || ts == 0.0 {
                return None;
            }
            let ti = ti.unwrap_or(&Value::Null);
            let division = if APEX.contains(&raw_t.as_str()) { "" } else { roman(ti.get("division")).unwrap_or("") };
            let lp = to_number(Some(nn(ti.get("lp")).unwrap_or(&json!(0))));
            Some((ts, json!({ "ts": num(ts), "tier": cap_tier(&raw_t), "division": division, "lp": num(lp) })))
        })
        .collect();
    list.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal));
    Value::Array(list.into_iter().map(|x| x.1).collect())
}

fn source_updated_at(sum: &Value) -> Value {
    let u = sum.get("updated_at");
    num(if truthy(u) { date_parse(&js_string(u)) } else { now_ms() })
}

/// Équivalent de `getSummonerProfile(gameName, tagLine, region)`.
pub async fn get_summoner_profile(game_name: &str, tag_line: &str, region: &str) -> Result<Value, String> {
    let res = call_tool(
        "lol_get_summoner_profile",
        json!({
            "game_name": game_name,
            "tag_line": tag_line,
            "region": region.to_uppercase(),
            "desired_output_fields": [
                "data.summoner.{game_name,tagline,level,profile_image_url,updated_at}",
                "data.summoner.league_stats[].{game_type,win,lose}",
                "data.summoner.league_stats[].tier_info.{tier,division,lp}",
                "data.summoner.previous_seasons[].tier_info.{tier,division,lp}",
                "data.summoner.lp_histories[].{created_at}",
                "data.summoner.lp_histories[].tier_info.{tier,division,lp}",
            ],
        }),
    )
    .await?;
    let sum = path(Some(&res), &["data", "summoner"]);
    let Some(sum) = sum.filter(|s| truthy(s.get("game_name"))) else {
        return Err("Profil introuvable sur OP.GG".into());
    };
    let solo = arr(nn(sum.get("league_stats")))
        .iter()
        .find(|s| s.get("game_type").and_then(Value::as_str) == Some("SOLORANKED"));
    let ti = path(solo, &["tier_info"]);
    let raw = raw_tier(ti);
    let ti_v = ti.unwrap_or(&Value::Null);
    let prev = sum.get("previous_seasons").and_then(|p| nn(p.get(0))).and_then(|p| p.get("tier_info"));
    static ICON: OnceLock<Regex> = OnceLock::new();
    let icon_re = ICON.get_or_init(|| Regex::new(r"profileIcon(\d+)").unwrap());
    let url = js_string(Some(nn(sum.get("profile_image_url")).unwrap_or(&json!(""))));
    let icon = icon_re.captures(&url).map_or(Value::Null, |c| num(str_to_number(&c[1])));
    Ok(json!({
        "name": format!("{}#{}", js_string(sum.get("game_name")), js_string(sum.get("tagline"))),
        "tier": raw.as_deref().map_or("Unranked".into(), cap_tier),
        "division": match &raw {
            Some(t) if !APEX.contains(&t.as_str()) => roman(ti_v.get("division")).unwrap_or(""),
            _ => "",
        },
        "lp": match (&raw, nn(ti_v.get("lp"))) { (Some(_), Some(lp)) => js_string(Some(lp)), _ => String::new() },
        "level": nn(sum.get("level")).map(|l| js_string(Some(l))).unwrap_or_default(),
        "wins": nn(path(solo, &["win"])).cloned().unwrap_or(Value::Null),
        "losses": nn(path(solo, &["lose"])).cloned().unwrap_or(Value::Null),
        "finished_last_season": if truthy(prev) { format_season_tier(prev) } else { "Unranked".into() },
        "profileIconId": icon,
        "lpHistories": parse_lp_histories(sum.get("lp_histories")),
        "sourceUpdatedAt": source_updated_at(sum),
    }))
}

/// Équivalent de `getSummonerScouting(gameName, tagLine, region)`.
pub async fn get_summoner_scouting(game_name: &str, tag_line: &str, region: &str) -> Result<Value, String> {
    let region = if region.is_empty() { "euw" } else { region };
    let res = call_tool(
        "lol_get_summoner_profile",
        json!({
            "game_name": game_name,
            "tag_line": tag_line,
            "region": region.to_uppercase(),
            "desired_output_fields": [
                "data.summoner.{game_name,tagline,level,profile_image_url,updated_at}",
                "data.summoner.league_stats[].{game_type,win,lose,is_hot_streak,is_fresh_blood,is_veteran}",
                "data.summoner.league_stats[].tier_info.{tier,division,lp}",
                "data.summoner.previous_seasons[].tier_info.{tier,division,lp}",
                "data.summoner.most_champions.champion_stats[].{id,play,win,lose,kill,death,assist,minion_kill,neutral_minion_kill,game_length_second}",
                "data.summoner.lp_histories[].{created_at}",
                "data.summoner.lp_histories[].tier_info.{tier,division,lp}",
            ],
        }),
    )
    .await?;
    let sum = path(Some(&res), &["data", "summoner"]);
    let Some(sum) = sum.filter(|s| truthy(s.get("game_name"))) else {
        return Err("Profil introuvable sur OP.GG".into());
    };
    let stats = arr(nn(sum.get("league_stats")));
    let is_type = |s: &&Value, t: &str| s.get("game_type").and_then(Value::as_str) == Some(t);
    let solo = stats.iter().find(|s| is_type(s, "SOLORANKED") && truthy(path(Some(s), &["tier_info", "tier"])));
    let flex = stats.iter().find(|s| is_type(s, "FLEXRANKED") && truthy(path(Some(s), &["tier_info", "tier"])));
    let chosen = solo.or(flex).or_else(|| stats.iter().find(|s| is_type(s, "SOLORANKED")));
    let ti = path(chosen, &["tier_info"]);
    let raw = raw_tier(ti);
    let ti_v = ti.unwrap_or(&Value::Null);
    let prev = sum.get("previous_seasons").and_then(|p| nn(p.get(0))).and_then(|p| p.get("tier_info"));

    let mut champion_stats: Vec<(f64, Value)> = arr(nn(path(Some(sum), &["most_champions", "champion_stats"])))
        .iter()
        .filter(|c| truthy(Some(c)) && to_number(c.get("id")) > 0.0 && to_number(c.get("play")) > 0.0)
        .map(|c| {
            let games = number_or0(c.get("play"));
            let wins = number_or0(c.get("win"));
            let lose = number_or0(c.get("lose"));
            let losses = if lose != 0.0 { lose } else { (games - wins).max(0.0) };
            let kills = number_or0(c.get("kill"));
            let deaths = number_or0(c.get("death"));
            let assists = number_or0(c.get("assist"));
            let cs = number_or0(c.get("minion_kill")) + number_or0(c.get("neutral_minion_kill"));
            let dur_sec = number_or0(c.get("game_length_second"));
            let v = json!({
                "id": num(to_number(c.get("id"))),
                "games": num(games),
                "wins": num(wins),
                "losses": num(losses),
                "kills": num(kills),
                "deaths": num(deaths),
                "assists": num(assists),
                "cs": num(cs),
                "durSec": num(dur_sec),
                "csm": if dur_sec > 60.0 { num(js_round((cs / (dur_sec / 60.0)) * 10.0) / 10.0) } else { Value::Null },
                "winRate": if games > 0.0 { num(js_round((wins / games) * 1000.0) / 10.0) } else { Value::Null },
                "kda": num(js_round(((kills + assists) / deaths.max(1.0)) * 100.0) / 100.0),
            });
            (games, v)
        })
        .collect();
    champion_stats.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));

    let opt_num = |v: Option<&Value>| nn(v).map_or(Value::Null, |x| num(to_number(Some(x))));
    Ok(json!({
        "name": format!("{}#{}", js_string(sum.get("game_name")), js_string(sum.get("tagline"))),
        "tier": raw.as_deref().map_or("Unranked".into(), cap_tier),
        "division": match &raw {
            Some(t) if !APEX.contains(&t.as_str()) => roman(ti_v.get("division")).unwrap_or(""),
            _ => "",
        },
        "lp": if raw.is_some() { opt_num(ti_v.get("lp")) } else { Value::Null },
        "queueLabel": if solo.is_some() { "Solo/Duo" } else if flex.is_some() { "Flex" } else { "Solo/Duo" },
        "wins": opt_num(path(chosen, &["win"])),
        "losses": opt_num(path(chosen, &["lose"])),
        "isHotStreak": truthy(path(chosen, &["is_hot_streak"])),
        "level": opt_num(sum.get("level")),
        "finished_last_season": if truthy(prev) { format_season_tier(prev) } else { "Unranked".into() },
        "championStats": champion_stats.into_iter().map(|x| x.1).collect::<Vec<_>>(),
        "lpHistories": parse_lp_histories(sum.get("lp_histories")),
        "sourceUpdatedAt": source_updated_at(sum),
    }))
}

/// Équivalent de `getSummonerRecentMatches(gameName, tagLine, region)`.
pub async fn get_summoner_recent_matches(game_name: &str, tag_line: &str, region: &str) -> Result<Value, String> {
    let region = if region.is_empty() { "euw" } else { region };
    let res = call_tool(
        "lol_list_summoner_matches",
        json!({
            "game_name": game_name,
            "tag_line": tag_line,
            "region": region.to_uppercase(),
            "limit": 10,
            "desired_output_fields": [
                "data.game_history[].{id,created_at}",
                "data.game_history[].participants[].{team_key}",
                "data.game_history[].participants[].summoner.{game_name,tagline}",
                "data.game_history[].participants[].stats.{result}",
            ],
        }),
    )
    .await?;
    let me_norm = format!("{}#{}", game_name.to_lowercase(), tag_line.to_lowercase());
    let or_empty = |v: Option<&Value>| if truthy(v) { js_string(v).to_lowercase() } else { String::new() };
    let list = arr(nn(path(Some(&res), &["data", "game_history"])))
        .iter()
        .filter_map(|g| {
            let parts = arr(nn(path(Some(g), &["participants"])));
            let me = parts
                .iter()
                .find(|p| {
                    let n = or_empty(path(Some(p), &["summoner", "game_name"]));
                    let t = or_empty(path(Some(p), &["summoner", "tagline"]));
                    format!("{n}#{t}") == me_norm
                })
                .or(parts.first());
            let id = path(Some(g), &["id"]);
            if !truthy(id) {
                return None;
            }
            let created = path(Some(g), &["created_at"]);
            Some(json!({
                "id": format!("opgg:{}", js_string(id)),
                "win": path(me, &["stats", "result"]).and_then(Value::as_str) == Some("WIN"),
                "at": if truthy(created) { num(date_parse(&js_string(created))) } else { json!(0) },
            }))
        })
        .collect::<Vec<_>>();
    Ok(Value::Array(list))
}

/// Commande `build_get` (ex-IPC 'build:get') : { id, alias, position, mode }, cache 30 min.
#[tauri::command]
pub async fn build_get(data: Value) -> CmdResult {
    static CACHE: OnceLock<Mutex<HashMap<String, (Instant, Value)>>> = OnceLock::new();
    let cache = CACHE.get_or_init(Default::default);
    let key = format!("{}|{}|{}", js_string(data.get("alias")), js_string(data.get("position")), js_string(data.get("mode")));
    if let Some((at, build)) = cache.lock().unwrap().get(&key) {
        if at.elapsed() < Duration::from_secs(30 * 60) {
            return Ok(build.clone());
        }
    }
    let alias = data.get("alias").and_then(Value::as_str).ok_or("Champion manquant")?;
    let position = data.get("position").and_then(Value::as_str).unwrap_or("");
    let mode = data.get("mode").and_then(Value::as_str).unwrap_or("ranked");
    let id = to_number(data.get("id"));
    let id = (id.is_finite() && id != 0.0).then_some(id as i64);
    let build = get_build(alias, position, mode, id).await?;
    cache.lock().unwrap().insert(key, (Instant::now(), build.clone()));
    Ok(build)
}

/// Commande `champ_stats` : winrate classé actuel de chaque champion, global et par poste.
/// { "<id>": { "all": 50.8, "utility": { "wr": 50.8, "rate": 99.9 }, ... } } (en %), cache 30 min.
#[tauri::command]
pub async fn champ_stats() -> CmdResult {
    static CACHE: Mutex<Option<(Instant, Value)>> = Mutex::new(None);
    if let Some((at, v)) = CACHE.lock().unwrap().as_ref() {
        if at.elapsed() < Duration::from_secs(30 * 60) {
            return Ok(v.clone());
        }
    }
    let res = http().get(format!("{URL_CHAMP_API}/ranked")).send().await.map_err(|e| format!("OP.GG : {e}"))?;
    let j: Value = res.json().await.map_err(|e| format!("OP.GG : {e}"))?;
    let pct = |v: Option<&Value>| (to_number(v) * 1000.0).round() / 10.0;
    let mut out = Map::new();
    for c in arr(nn(j.get("data"))) {
        let mut m = Map::new();
        m.insert("all".into(), json!(pct(path(Some(c), &["average_stats", "win_rate"]))));
        for p in arr(nn(c.get("positions"))) {
            let role = match js_string(p.get("name")).as_str() {
                "TOP" => "top",
                "JUNGLE" => "jungle",
                "MID" => "middle",
                "ADC" => "bottom",
                "SUPPORT" => "utility",
                _ => continue,
            };
            let st = p.get("stats");
            m.insert(role.into(), json!({ "wr": pct(path(st, &["win_rate"])), "rate": pct(path(st, &["role_rate"])) }));
        }
        out.insert(js_string(c.get("id")), Value::Object(m));
    }
    let v = Value::Object(out);
    *CACHE.lock().unwrap() = Some((Instant::now(), v.clone()));
    Ok(v)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Écrit les sorties Rust dans le fichier donné par HEXTECH_OUT (comparaison avec opgg.js).
    /// Compte interrogé : HEXTECH_GN (pseudo) et HEXTECH_TL (tag), région EUW.
    #[tokio::test]
    #[ignore]
    async fn opgg_dump() {
        let (gn, tl) = (&std::env::var("HEXTECH_GN").unwrap(), &std::env::var("HEXTECH_TL").unwrap());
        let ok = |r: Result<Value, String>| r.unwrap_or_else(|e| json!({ "error": e }));
        let out = json!({
            "darius": ok(get_build("Darius", "top", "ranked", Some(122)).await),
            "ahri": ok(get_build("Ahri", "mid", "ranked", Some(103)).await),
            "jinx": ok(get_build("Jinx", "aram", "aram", Some(222)).await),
            "dariusNoPos": ok(get_build("Darius", "", "ranked", Some(122)).await),
            "leeNoId": ok(get_build("LeeSin", "", "ranked", None).await),
            "scouting": ok(get_summoner_scouting(gn, tl, "euw").await),
            "profile": ok(get_summoner_profile(gn, tl, "euw").await),
            "recent": ok(get_summoner_recent_matches(gn, tl, "euw").await),
        });
        let txt = serde_json::to_string_pretty(&out).unwrap();
        match std::env::var("HEXTECH_OUT") {
            Ok(p) => std::fs::write(p, txt).unwrap(),
            Err(_) => println!("{txt}"),
        }
    }

    #[test]
    fn parse_and_dates() {
        let v = parse("class A: x,y,z\nclass B: n\n\nA(1.5,[B(\"a\\\"b\"),None],-3)").unwrap();
        assert_eq!(v, json!({ "x": 1.5, "y": [{ "n": "a\"b" }, null], "z": -3 }));
        assert_eq!(parse("class A: x,y\n\nA(16.24)").unwrap(), json!({ "x": 16.24 }));
        assert_eq!(date_parse("2026-12-18T01:47:20+09:00"), 1_797_526_040_000.0);
        assert_eq!(date_parse("1970-01-01T00:00:00.5Z"), 500.0);
        assert!(date_parse("hier").is_nan());
        assert_eq!(js_round(2.5), 3.0);
        assert_eq!(js_round(-2.5), -2.0);
    }
}
