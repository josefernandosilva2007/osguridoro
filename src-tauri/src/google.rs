use base64::{engine::general_purpose::URL_SAFE_NO_PAD as B64, Engine};
use reqwest::blocking::Client;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    io::{Read, Write},
    net::TcpListener,
    sync::Mutex,
    time::{Duration, Instant},
};
use url::Url;
type Error = Box<dyn std::error::Error + Send + Sync>;
type ResultG<T> = Result<T, Error>;
const TOKEN: &str = "https://oauth2.googleapis.com/token";
static ACCESS: Mutex<Option<(String, Instant)>> = Mutex::new(None);
fn entry() -> ResultG<keyring::Entry> {
    Ok(keyring::Entry::new("osGuridoro.Google", "desktop")?)
}
fn field<'a>(v: &'a Value, key: &str) -> ResultG<&'a str> {
    v[key]
        .as_str()
        .ok_or_else(|| format!("Campo ausente: {key}").into())
}
fn login(client: &Client) -> ResultG<Value> {
    let path = crate::picker()
        .set_title("Credenciais OAuth do tipo Desktop")
        .pick_file()
        .ok_or("Conexão cancelada.")?;
    let raw: Value = serde_json::from_slice(&std::fs::read(path)?)?;
    let cfg = &raw["installed"];
    let id = field(cfg, "client_id")?;
    let secret = field(cfg, "client_secret")?;
    let socket = TcpListener::bind("127.0.0.1:0")?;
    socket.set_nonblocking(true)?;
    let redirect = format!("http://{}/", socket.local_addr()?);
    let state = B64.encode(rand::random::<[u8; 32]>());
    let verifier = B64.encode(rand::random::<[u8; 32]>());
    let challenge = B64.encode(Sha256::digest(verifier.as_bytes()));
    let mut url = Url::parse("https://accounts.google.com/o/oauth2/v2/auth")?;
    url.query_pairs_mut().extend_pairs([("client_id",id),("redirect_uri",&redirect),("response_type","code"),("scope","https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events"),("state",&state),("code_challenge",&challenge),("code_challenge_method","S256"),("access_type","offline"),("prompt","consent")]);
    open::that(url.as_str())?;
    let started = Instant::now();
    let code = loop {
        if started.elapsed().as_secs() > 180 {
            return Err("Tempo de autorização esgotado.".into());
        }
        let Ok((mut stream, _)) = socket.accept() else {
            std::thread::sleep(Duration::from_millis(100));
            continue;
        };
        stream.set_read_timeout(Some(Duration::from_secs(3)))?;
        let mut buf = [0; 8192];
        let Ok(n) = stream.read(&mut buf) else {
            continue;
        };
        let line = String::from_utf8_lossy(&buf[..n]);
        let Some(path) = line.split_whitespace().nth(1) else {
            continue;
        };
        let result = Url::parse(&redirect)?.join(path)?;
        let params: std::collections::HashMap<_, _> = result.query_pairs().collect();
        if params.get("state").map(|s| s.as_ref()) != Some(&state) {
            continue;
        }
        let _=stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nVolte ao osGuridoro para continuar.");
        break params.get("code").ok_or("Acesso recusado.")?.to_string();
    };
    let body: Value = client
        .post(TOKEN)
        .form(&[
            ("client_id", id),
            ("client_secret", secret),
            ("code", &code),
            ("code_verifier", &verifier),
            ("redirect_uri", &redirect),
            ("grant_type", "authorization_code"),
        ])
        .send()?
        .error_for_status()?
        .json()?;
    entry()?.set_password(
        &json!({"id":id,"secret":secret,"refresh":field(&body,"refresh_token")?}).to_string(),
    )?;
    *ACCESS.lock().unwrap() = None;
    Ok(json!(true))
}
fn access(client: &Client) -> ResultG<String> {
    let mut cache = ACCESS.lock().unwrap();
    if let Some((token, at)) = cache.as_ref() {
        if at.elapsed().as_secs() < 3300 {
            return Ok(token.clone());
        }
    }
    let cred: Value = serde_json::from_str(&entry()?.get_password()?)?;
    let response: Value = client
        .post(TOKEN)
        .form(&[
            ("client_id", field(&cred, "id")?),
            ("client_secret", field(&cred, "secret")?),
            ("refresh_token", field(&cred, "refresh")?),
            ("grant_type", "refresh_token"),
        ])
        .send()?
        .error_for_status()?
        .json()?;
    let token = field(&response, "access_token")?.to_string();
    *cache = Some((token.clone(), Instant::now()));
    Ok(token)
}
fn request(q: Value) -> ResultG<Value> {
    let client = Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(25))
        .build()?;
    let op = field(&q, "op")?;
    if op == "connect" {
        return login(&client);
    }
    if op == "disconnect" {
        let e = entry()?;
        match e.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => (),
            Err(e) => return Err(e.into()),
        };
        *ACCESS.lock().unwrap() = None;
        return Ok(json!(true));
    }
    let token = access(&client)?;
    let mut url = Url::parse("https://www.googleapis.com/calendar/v3/")?;
    {
        let mut path = url.path_segments_mut().unwrap();
        path.pop_if_empty();
        if op == "calendars" {
            path.extend(["users", "me", "calendarList"]);
        } else {
            path.extend(["calendars", field(&q, "calendar")?, "events"]);
            if let Some(event) = q["event"].as_str() {
                path.push(event);
            }
        }
    }
    if let Some(params) = q["params"].as_object() {
        for (k, v) in params {
            if let Some(s) = v.as_str() {
                url.query_pairs_mut().append_pair(k, s);
            }
        }
    }
    let mut req = match op {
        "calendars" | "get" => client.get(url),
        "insert" => client.post(url).json(&q["body"]),
        "update" => client.patch(url).json(&q["body"]),
        "delete" => client.delete(url),
        _ => return Err("Operação inválida.".into()),
    };
    if matches!(op, "delete" | "update") {
        req = req.header("If-Match", field(&q, "etag")?)
    }
    let response = req.bearer_auth(token).send()?;
    let status = response.status().as_u16();
    if status == 401 {
        *ACCESS.lock().unwrap() = None
    }
    Ok(json!({"status":status,"body":response.json::<Value>().unwrap_or(Value::Null)}))
}
#[tauri::command]
pub async fn google(q: Value) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || request(q).map_err(|e| e.to_string()))
        .await
        .map_err(|e| e.to_string())?
}
