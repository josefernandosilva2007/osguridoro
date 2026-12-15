//! Keep the deadline independent of WebView2's background timer throttling.
use serde_json::Value;
use std::{
    sync::mpsc::{channel, RecvTimeoutError, Sender},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
pub struct Alarm {
    id: String,
    at: u64,
    sound: bool,
    notify: bool,
}
pub type Schedule = Sender<Option<Alarm>>;

pub fn read(d: &Value) -> Option<Alarm> {
    let t = &d["timer"];
    let limit = t["limit"].as_u64()?;
    if limit == 0 || !t["pause"].is_null() {
        return None;
    }
    let at = t["start"]
        .as_u64()?
        .checked_add(t["paused"].as_u64()?)?
        .checked_add(limit)?;
    Some(Alarm {
        id: t["id"].as_str()?.to_owned(),
        at,
        sound: d["settings"]["sound"] == true,
        notify: d["settings"]["notify"] == true,
    })
}

pub fn start(app: tauri::AppHandle) -> Schedule {
    let (tx, rx) = channel::<Option<Alarm>>();
    std::thread::spawn(move || {
        let mut active: Option<Alarm> = None;
        loop {
            if let Some(a) = active.as_ref() {
                let now = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis() as u64;
                if now >= a.at {
                    let _ = crate::alert_done(app.clone(), a.id.clone(), a.sound, a.notify);
                    active = None;
                    continue;
                }
                match rx.recv_timeout(Duration::from_millis((a.at - now).min(30000))) {
                    Ok(next) => active = next,
                    Err(RecvTimeoutError::Timeout) => continue,
                    Err(_) => break,
                }
            } else if let Ok(next) = rx.recv() {
                active = next
            } else {
                break;
            }
        }
    });
    tx
}
#[test]
fn paused_timer_has_no_alarm() {
    let mut data = serde_json::json!({"timer":{"id":"x","start":1000,"paused":2000,"limit":60000,"pause":null}});
    assert_eq!(read(&data).unwrap().at, 63000);
    data["timer"]["pause"] = serde_json::json!(3500);
    assert!(read(&data).is_none());
}
