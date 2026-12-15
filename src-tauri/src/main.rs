#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod alarm;
mod db;
mod google;
use rusqlite::Connection;
use serde_json::Value;
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{Manager, State};
use tauri_plugin_notification::NotificationExt;
type Db = Mutex<Connection>;
#[tauri::command]
fn load(db: State<Db>) -> Result<Option<Value>, String> {
    db::load(&db.lock().unwrap()).map_err(|e| e.to_string())
}
#[tauri::command]
async fn save(
    db: State<'_, Db>,
    schedule: State<'_, alarm::Schedule>,
    data: Value,
) -> Result<(), String> {
    let next = alarm::read(&data);
    db::save(&mut db.lock().unwrap(), data).map_err(|e| e.to_string())?;
    let _ = schedule.send(next);
    Ok(())
}

#[tauri::command]
fn alert_done(app: tauri::AppHandle, id: String, sound: bool, notify: bool) -> Result<(), String> {
    static LAST: Mutex<String> = Mutex::new(String::new());
    let mut last = LAST.lock().unwrap();
    if *last == id {
        return Ok(());
    }
    *last = id;
    drop(last);
    if sound {
        #[link(name = "winmm")]
        extern "system" {
            fn PlaySoundW(name: *const u16, module: usize, flags: u32) -> i32;
        }
        let name: Vec<u16> = "SystemAsterisk\0".encode_utf16().collect();
        unsafe {
            PlaySoundW(name.as_ptr(), 0, 0x10001);
        }
    }
    if notify {
        app.notification()
            .builder()
            .title("osGuridoro")
            .body("Seu tempo de foco terminou. Sessão registrada.")
            .show()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}
fn picker() -> rfd::FileDialog {
    rfd::FileDialog::new().add_filter("JSON", &["json"])
}
#[tauri::command]
async fn restore() -> Result<Option<Value>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let Some(path) = picker().pick_file() else {
            return Ok(None);
        };
        let raw = fs::read(path).map_err(|e| e.to_string())?;
        serde_json::from_slice(&raw)
            .map(Some)
            .map_err(|_| "Arquivo JSON inválido.".into())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn backup(
    app: tauri::AppHandle,
    data: Value,
    export: bool,
) -> Result<Option<String>, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("Backups");
    tauri::async_runtime::spawn_blocking(move || {
        let name = format!(
            "osGuridoro-{}.json",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_millis()
        );
        let path: PathBuf = if export {
            let Some(p) = picker().set_file_name(name).save_file() else {
                return Ok(None);
            };
            p
        } else {
            fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            dir.join(name)
        };
        fs::write(&path, data.to_string()).map_err(|e| e.to_string())?;
        Ok(Some(path.display().to_string()))
    })
    .await
    .map_err(|e| e.to_string())?
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let dir = app.path().app_local_data_dir()?;
            fs::create_dir_all(&dir)?;
            let mut c = Connection::open(dir.join("osGuridoro.sqlite3"))?;
            db::init(&mut c)?;
            let schedule = alarm::start(app.handle().clone());
            if let Some(d) = db::load(&c)? {
                let _ = schedule.send(alarm::read(&d));
            }
            app.manage(schedule);
            app.manage(Mutex::new(c));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load,
            save,
            alert_done,
            backup,
            restore,
            google::google
        ])
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar osGuridoro");
}
