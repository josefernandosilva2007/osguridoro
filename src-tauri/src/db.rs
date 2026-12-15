use rusqlite::{Connection, OptionalExtension};
#[cfg(test)]
use serde_json::json;
use serde_json::Value;
const TABLES: [(&str, &str); 4] = [
    ("categories", "Category"),
    ("activities", "Activity"),
    ("sessions", "FocusSession"),
    ("links", "GoogleCalendarMapping"),
];

pub fn init(c: &mut Connection) -> rusqlite::Result<()> {
    c.execute_batch("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;")?;
    let v: i32 = c.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if v == 0 {
        let t = c.transaction()?;
        t.execute_batch(include_str!("../../migrations/001_initial.sql"))?;
        t.commit()?;
    }
    if v > 1 {
        return Err(rusqlite::Error::InvalidQuery);
    }
    Ok(())
}
pub fn load(c: &Connection) -> rusqlite::Result<Option<Value>> {
    let raw: Option<String> = c
        .query_row("SELECT body FROM UserSettings", [], |r| r.get(0))
        .optional()?;
    let Some(s) = raw else { return Ok(None) };
    let parse =
        |s: String| serde_json::from_str::<Value>(&s).map_err(|_| rusqlite::Error::InvalidQuery);
    let mut data = parse(s)?;
    data["sync"] = parse(c.query_row("SELECT body FROM SyncState", [], |r| r.get(0))?)?;
    for (key, table) in TABLES {
        let mut st = c.prepare(&format!("SELECT body FROM {table} ORDER BY rowid"))?;
        let rows = st.query_map([], |r| r.get::<_, String>(0))?;
        data[key] = Value::Array(rows.map(|r| parse(r?)).collect::<rusqlite::Result<_>>()?);
    }
    Ok(Some(data))
}
pub fn save(c: &mut Connection, mut data: Value) -> rusqlite::Result<()> {
    let tx = c.transaction()?;
    tx.execute_batch("PRAGMA defer_foreign_keys=ON;")?;
    for (key, table) in TABLES {
        let values = data[key].take();
        let items = values.as_array().ok_or(rusqlite::Error::InvalidQuery)?;
        let mut known = std::collections::HashSet::new();
        let mut put=tx.prepare(&format!("INSERT INTO {table}(body) VALUES(?1) ON CONFLICT(id) DO UPDATE SET body=excluded.body WHERE body<>excluded.body"))?;
        for item in items {
            let id = item["id"].as_str().ok_or(rusqlite::Error::InvalidQuery)?;
            if !known.insert(id) {
                return Err(rusqlite::Error::InvalidQuery);
            }
            put.execute([item.to_string()])?;
        }
        let mut st = tx.prepare(&format!("SELECT id FROM {table}"))?;
        let ids = st
            .query_map([], |r| r.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        for id in ids {
            if !known.contains(id.as_str()) {
                tx.execute(&format!("DELETE FROM {table} WHERE id=?"), [id])?;
            }
        }
    }
    tx.execute(
        "REPLACE INTO SyncState VALUES(1,?)",
        [data["sync"].take().to_string()],
    )?;
    tx.execute("REPLACE INTO UserSettings VALUES(1,?)", [data.to_string()])?;
    tx.commit()
}
#[test]
fn roundtrip() {
    let mut c = Connection::open_in_memory().unwrap();
    init(&mut c).unwrap();
    let mut d = json!({"categories":[{"id":"c"}],"activities":[{"id":"a","start":30,"end":90,"category":"c"}],"links":[],"sessions":[],"sync":{}});
    save(&mut c, d.clone()).unwrap();
    assert_eq!(load(&c).unwrap().unwrap(), d);
    d["activities"][0]["end"] = json!(10);
    assert!(save(&mut c, d).is_err());
    assert_eq!(load(&c).unwrap().unwrap()["activities"][0]["end"], 90);
}
