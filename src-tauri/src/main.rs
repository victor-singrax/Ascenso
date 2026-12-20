#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]
mod voice;
mod game;
mod history;
mod releases;
mod spell;
mod tools;
mod updater;
use base64::{engine::general_purpose::STANDARD, Engine};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::{
    fs,
    io::{BufRead, BufReader, Write},
    path::PathBuf,
    process::{Command, Stdio},
};
use tauri::{Emitter, Manager};

type Result<T> = std::result::Result<T, String>;
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn folder() -> Result<PathBuf> {
    std::env::current_exe()
        .map_err(err)?
        .parent()
        .map(PathBuf::from)
        .ok_or("Diretório inválido".into())
}
fn tool(name: &str) -> Result<Command> {
    let mut cmd = Command::new(folder()?.join(format!("{}{}", name, std::env::consts::EXE_SUFFIX)));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd.env_remove("GH_TOKEN")
        .env_remove("GITHUB_TOKEN")
        .env("GH_HOST", "github.com")
        .env("NO_COLOR", "1")
        .env("GH_NO_UPDATE_NOTIFIER", "1")
        .env("GH_PROMPT_DISABLED", "1");
    Ok(cmd)
}
fn db(app: &tauri::AppHandle) -> Result<Connection> {
    let path = app.path().app_data_dir().map_err(err)?;
    fs::create_dir_all(&path).map_err(err)?;
    let c = Connection::open(path.join("ascenso.sqlite")).map_err(err)?;
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,rev INTEGER,body TEXT); CREATE TABLE IF NOT EXISTS edits(project TEXT,k TEXT,stamp INTEGER,prev TEXT,next TEXT); CREATE INDEX IF NOT EXISTS edit_keys ON edits(project,k);",
    )
    .map_err(err)?;
    Ok(c)
}
#[tauri::command]
fn thunder_settings(app: tauri::AppHandle, id: String, data: Option<Value>) -> Result<Value> {
    let dir = app.path().app_data_dir().map_err(err)?.join("thunderstore");
    let key = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(id.as_bytes());
    let path = dir.join(format!("{key}.json"));
    if let Some(listing) = data {
        fs::create_dir_all(&dir).map_err(err)?;
        game::put(&path, listing.to_string().as_bytes())?;
        return Ok(Value::Null);
    }
    if !path.exists() { return Ok(Value::Null); }
    serde_json::from_slice(&fs::read(path).map_err(err)?).map_err(err)
}

#[tauri::command]
fn variant_settings(app: tauri::AppHandle, data: Option<Value>) -> Result<Value> {
    let dir = app.path().app_data_dir().map_err(err)?;
    fs::create_dir_all(&dir).map_err(err)?;
    let path = dir.join("variant-menus.json");
    if let Some(settings) = data {
        game::put(&path, settings.to_string().as_bytes())?;
        return Ok(Value::Null);
    }
    if !path.exists() { return Ok(json!({})); }
    serde_json::from_slice(&fs::read(path).map_err(err)?).map_err(err)
}

#[tauri::command]
fn load(app: tauri::AppHandle) -> Result<Vec<Value>> {
    let conn = db(&app)?;
    let mut stmt = conn
        .prepare("SELECT rev,body FROM projects ORDER BY rowid DESC")
        .map_err(err)?;
    let rows = stmt
        .query_map([], |r| Ok((r.get::<_, u64>(0)?, r.get::<_, String>(1)?)))
        .map_err(err)?;
    let mut arr = vec![];
    for row in rows {
        let (rev, body) = row.map_err(err)?;
        let mut p: Value = serde_json::from_str(&body).map_err(err)?;
        p["rev"] = json!(rev);
        arr.push(p);
    }
    Ok(arr)
}
#[tauri::command]
async fn save(app: tauri::AppHandle, project: Value, rev: u64, group_history: Option<bool>) -> Result<u64> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut db_conn = db(&app)?;
        let conn = db_conn
            .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
            .map_err(err)?;
        let id = project["id"].as_str().ok_or("Sem ID")?;
        let old: Value = if rev == 0 {
            Value::Null
        } else {
            use rusqlite::OptionalExtension;
            let previous = conn
                .query_row("SELECT body FROM projects WHERE id=?1", [id], |r| {
                    r.get::<_, String>(0)
                })
                .optional()
                .map_err(err)?;
            serde_json::from_str(previous.as_deref().unwrap_or("null")).map_err(err)?
        };
        let count = if rev == 0 {
            conn.execute(
                "INSERT OR IGNORE INTO projects VALUES(?1,1,?2)",
                params![id, project.to_string()],
            )
        } else {
            conn.execute(
                "UPDATE projects SET rev=rev+1,body=?2 WHERE id=?1 AND rev=?3",
                params![id, project.to_string(), rev],
            )
        }
        .map_err(err)?;
        if count == 0 {
            return Err("Outra janela alterou este projeto. Baixe uma cópia e reabra.".into());
        }
        history::record(
            &conn,
            &app.path().app_data_dir().map_err(err)?,
            id,
            &project,
            &old,
            group_history.unwrap_or(false),
        )?;
        conn.commit().map_err(err)?;
        Ok(rev + 1)
    })
    .await
    .map_err(err)?
}
#[tauri::command]
async fn extract() -> Result<String> {
    let dir = rfd::AsyncFileDialog::new()
        .set_title("White Knuckle")
        .pick_folder()
        .await
        .ok_or("Seleção cancelada")?;
    let out = tool("uv")?
        .args([
            "run",
            "--no-project",
            "--python",
            "3.12",
            "--with",
            "UnityPy==1.25.4",
            "python",
            "-I",
        ])
        .arg(folder()?.join("extract.py"))
        .arg(dir.path())
        .output()
        .map_err(err)?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr)
            .lines()
            .rev()
            .take(4)
            .collect::<Vec<_>>()
            .join(" "));
    }
    String::from_utf8(out.stdout).map_err(err)
}
#[tauri::command]
async fn download(app:tauri::AppHandle,name: String, body: String, project:Option<String>, plugin:Option<String>) -> Result<bool> {
    let Some(dest) = rfd::AsyncFileDialog::new()
        .set_file_name(
            PathBuf::from(name)
                .file_name()
                .ok_or("Arquivo inválido")?
                .to_string_lossy(),
        )
        .save_file()
        .await
    else {
        return Ok(false);
    };
    let data=STANDARD.decode(body).map_err(err)?;
    if let (Some(id),Some(name))=(project,plugin){voice::package(&app,&id,dest.path(),&name,data)?;}else{fs::write(dest.path(),data).map_err(err)?;}
    Ok(true)
}
fn api(endpoint: &str, method: &str, data: Option<Value>) -> Result<Value> {
    serde_json::from_slice(&api_bytes(endpoint, method, data, false)?).map_err(err)
}

fn api_bytes(endpoint: &str, method: &str, data: Option<Value>, raw: bool) -> Result<Vec<u8>> {
    let mut cmd = tool("gh")?;
    if raw {
        cmd.args(["-H", "Accept: application/vnd.github.raw+json"]);
    } else if method == "GET" && endpoint.ends_with("/contents/ascenso.json.gz") {
        cmd.args(["-H", "Accept: application/vnd.github.object+json"]);
    }
    cmd.args(["api", "--hostname", "github.com", "-X", method, endpoint])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    if data.is_some() {
        cmd.args(["--input", "-"]).stdin(Stdio::piped());
    }
    let mut proc = cmd.spawn().map_err(err)?;
    if let Some(payload) = data {
        proc.stdin
            .take()
            .ok_or("stdin")?
            .write_all(payload.to_string().as_bytes())
            .map_err(err)?;
    }
    let out = proc.wait_with_output().map_err(err)?;
    if !out.status.success() {
        let message = String::from_utf8_lossy(&out.stderr);
        return Err(if message.contains("409") || message.contains("422") {
            "Conflito ou nome já usado. Sincronize de novo para verificar a versão atual."
                .to_string()
        } else {
            message.chars().take(270).collect()
        });
    }
    Ok(out.stdout)
}
mod snapshot;
#[tauri::command]
async fn login(app: tauri::AppHandle) -> Result<String> {
    let mut child = tool("gh")?
        .args([
            "auth",
            "login",
            "--hostname",
            "github.com",
            "--git-protocol",
            "https",
            "--web",
        ])
        .stdin(Stdio::null())
        .stderr(Stdio::piped())
        .stdout(Stdio::null())
        .spawn()
        .map_err(err)?;
    for line in BufReader::new(child.stderr.take().ok_or("GitHub")?)
        .lines()
        .map_while(|s| s.ok())
    {
        for word in line.split_whitespace() {
            if word.len() == 9
                && word.as_bytes()[4] == b'-'
                && word
                    .chars()
                    .all(|x| x.is_ascii_uppercase() || x.is_ascii_digit() || x == '-')
            {
                let _ = app.emit("device-code", word);
                let url = "https://github.com/login/device";
                #[cfg(target_os = "linux")]
                let _ = Command::new("xdg-open").arg(url).status();
                #[cfg(windows)]
                let _ = Command::new("rundll32.exe")
                    .args(["url.dll,FileProtocolHandler", url])
                    .status();
            }
        }
    }
    if !child.wait().map_err(err)?.success() {
        return Err("Autorização cancelada ou expirada.".into());
    }
    account().await
}
#[tauri::command]
async fn account() -> Result<String> {
    api("user", "GET", None)?["login"]
        .as_str()
        .map(str::to_owned)
        .ok_or("Entre no GitHub".into())
}
#[tauri::command]
async fn cloud(
    action: String,
    account_name: Option<String>,
    private: bool,
    message: String,
    repo: String,
    owner: String,
    sha: String,
    body: String,
) -> Result<Value> {
    if repo.is_empty()
        || repo.len() > 100
        || repo.starts_with('.')
        || !repo
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
    {
        return Err("Use letras sem acentos, números, - ou _ no repositório.".into());
    }
    let login = account().await?;
    if owner.is_empty() || owner.len()>39 || !owner.bytes().all(|b| b.is_ascii_alphanumeric() || b==b'-') {
        return Err("Invalid GitHub owner".into());
    }
    if !login.eq_ignore_ascii_case(account_name.as_deref().unwrap_or(&owner))
        || (matches!(action.as_str(), "create" | "visibility") && !login.eq_ignore_ascii_case(&owner)) {
        return Err("Conta diferente. Reconecte o proprietário.".into());
    }
    let path = format!("repos/{owner}/{repo}");
    if action == "create" {
        api(
            "user/repos",
            "POST",
            Some(json!({"name":repo,"private":private,"auto_init":true})),
        )?;
    }
    let meta = api(&path, "GET", None)?;
    if !meta["owner"]["login"].as_str().is_some_and(|s| s.eq_ignore_ascii_case(&owner)) || !meta["private"].is_boolean() {
        return Err("Escolha um repositório da sua conta.".into());
    }
    if meta["permissions"]["push"] != true || meta["archived"] == true {
        return Err("GitHub: write access required / acesso de escrita necessário".into());
    }
    if action == "inspect" {
        return Ok(json!({"private":meta["private"],"id":meta["id"]}));
    }
    if action == "visibility" {
        if meta["id"].to_string() != sha || meta["permissions"]["admin"] != true {
            return Err("Escolha um repositório da sua conta.".into());
        }
        let result = if meta["private"] == private {
            meta
        } else {
            api(&path, "PATCH", Some(json!({"private":private})))?
        };
        if result["private"] != private {
            return Err("Visibility was not updated.".into());
        }
        return Ok(json!({"private":result["private"],"id":result["id"]}));
    }
    if meta["private"] != private {
        return Err("A visibilidade no GitHub mudou. Confirme a visibilidade na aba GitHub antes de sincronizar.".into());
    }
    if !login.eq_ignore_ascii_case(&owner) && !matches!(action.as_str(),"read"|"progress"|"push") {
        return Err("Invalid collaborator operation".into());
    }
    let file = format!("{path}/contents/ascenso.json.gz");
    if action == "progress" {
        return progress::publish(&path, &file, &sha, &body);
    }
    if action == "read" {
        let v = api(&file, "GET", None)?;
        return snapshot::read(v, |revision| {
            api_bytes(&format!("{path}/git/blobs/{revision}"), "GET", None, true)
        });
    }
    if !login.eq_ignore_ascii_case(&owner) && sha.is_empty() {
        return Err("Open the shared project first".into());
    }
    snapshot::check_upload(&body)?;
    let mut data = json!({"message":message,"content":body});
    if !sha.is_empty() {
        data["sha"] = json!(sha)
    }
    let v = api(&file, "PUT", Some(data))?;
    Ok(json!({"sha":v["content"]["sha"]}))
}
mod progress;
fn main() {
    if updater::startup() { return; }
    tauri::Builder::default()
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
                let _ = game::end_preview();
            }
        })
        .invoke_handler(tauri::generate_handler![
            load,
            save,
            extract,
            download,
            voice::voice,
            login,
            account,
            cloud,
            game::game,
            variant_settings,
            thunder_settings,
            tools::resources,
            updater::install_update,
            tools::search_wiki,
            tools::image_inventory,
            tools::original_png,
            tools::font_file,
            spell::spell,
            history::journal,
            releases::release
        ])
        .run(tauri::generate_context!())
        .expect("Ascenso");
}
