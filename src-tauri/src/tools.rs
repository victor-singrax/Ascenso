use super::*;
#[tauri::command]
pub async fn resources(app: tauri::AppHandle, action: String) -> Result<String> {
    if action == "version" {
        return Ok(env!("CARGO_PKG_VERSION").to_string());
    }
    if action == "latest" {
        let mut cmd = Command::new(if cfg!(windows) { "curl.exe" } else { "curl" });
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000);
        }
        let out = cmd
            .args([
                "-q",
                "-fsS",
                "--max-time",
                "10",
                "https://api.github.com/repos/victor-singrax/Ascenso/releases/latest",
            ])
            .output()
            .map_err(err)?;
        if !out.status.success() {
            return Err("GitHub unavailable".into());
        }
        let v: Value = serde_json::from_slice(&out.stdout).map_err(err)?;
        return v["tag_name"]
            .as_str()
            .map(str::to_string)
            .ok_or("Invalid version".into());
    }
    if action == "release" {
        let mut cmd = Command::new(if cfg!(windows) {
            "explorer.exe"
        } else {
            "xdg-open"
        });
        cmd.arg("https://github.com/victor-singrax/Ascenso/releases/latest")
            .spawn()
            .map_err(err)?;
        return Ok(String::new());
    }
    let dir = game::root(&app, false)?;
    if action == "fonts" {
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
                "-c",
                include_str!("../../font_preview.py"),
            ])
            .arg(dir.join("White Knuckle_Data"))
            .output()
            .map_err(err)?;
        if !out.status.success() {
            return Err(String::from_utf8_lossy(&out.stderr)
                .lines()
                .last()
                .unwrap_or("UnityPy")
                .to_string());
        }
        return String::from_utf8(out.stdout).map_err(err);
    }
    if matches!(action.as_str(),"layout"|"fontUsage"|"diagnostics"|"installed") {
        if !dir.join("BepInEx/plugins").is_dir() {
            return Ok(String::new());
        }
        for entry in fs::read_dir(dir.join("BepInEx/plugins"))
            .map_err(err)?
            .flatten()
        {
            let name=entry.file_name();
            let name=name.to_string_lossy();
            if entry.path().is_symlink() || !entry.path().is_dir(){continue;}
            let dev=name.starts_with("DEV_DO_NOT_SHIP_");
            if action=="installed" {
                let dll=entry.path().join(format!("{name}.dll"));
                if dll.is_symlink() || !fs::metadata(&dll).is_ok_and(|m|m.len()<2_000_000) ||
                    !fs::read(dll).is_ok_and(|data|data.windows(20).any(|w|w==b"ascenso.whiteknuckle")) {continue;}
            }
            if dev || action=="installed" {
                let path = entry.path().join(if action == "diagnostics" {
                    "diagnostics.jsonl"
                } else if action == "installed" {
                    "translations.json"
                } else if action == "layout" {
                    "layout.jsonl"
                } else {
                    "font-usage.jsonl"
                });
                if path.is_file() && !path.is_symlink() && path.metadata().is_ok_and(|m|m.len()<32_000_000) {
                    return fs::read_to_string(path).map_err(err);
                }
            }
        }
        return Ok(String::new());
    }
    Err("Unknown action".into())
}

#[tauri::command]
pub async fn font_file(
    app: tauri::AppHandle,
    name: String,
    cap: u32,
    pad: u32,
    side: u32,
    letters: Option<String>,
) -> Result<String> {
    let importing = letters.is_some();
    let path = if importing {
        let Some(f) = rfd::AsyncFileDialog::new()
            .add_filter("TTF / OTF", &["ttf", "otf"])
            .pick_file()
            .await
        else {
            return Ok(String::new());
        };
        if fs::metadata(f.path()).map_err(err)?.len() > 32 * 1024 * 1024 {
            return Err("Max. 32 MiB".into());
        }
        f.path().to_owned()
    } else {
        game::root(&app, false)?.join("White Knuckle_Data")
    };
    tauri::async_runtime::spawn_blocking(move || {
        let script = include_str!("../../font_preview.py").replace(
            "exec(FONT_IO)",
            &format!("exec({})", json!(include_str!("../../font_io.py"))),
        );
        let mut cmd = tool("uv")?;
        cmd.args([
            "run",
            "--no-project",
            "--python",
            "3.12",
            "--with",
            "UnityPy==1.25.4",
            "--with",
            "fonttools==4.69.1",
            "--with",
            "contourpy==1.4.0",
            "--with",
            "scipy==1.18.1",
            "python",
            "-I",
            "-c",
            &script,
        ])
        .arg(path)
        .arg(if importing { "import" } else { "export" })
        .arg(name)
        .arg(cap.to_string())
        .arg(pad.to_string())
        .arg(side.to_string())
        .env("PYTHONIOENCODING", "utf-8")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::piped());
        let mut child = cmd.spawn().map_err(err)?;
        if let Some(text) = letters {
            child
                .stdin
                .take()
                .unwrap()
                .write_all(text.as_bytes())
                .map_err(err)?;
        }
        let out = child.wait_with_output().map_err(err)?;
        if !out.status.success() {
            return Err(String::from_utf8_lossy(&out.stderr)
                .lines()
                .last()
                .unwrap_or("Font error")
                .into());
        }
        String::from_utf8(out.stdout).map_err(err)
    })
    .await
    .map_err(err)?
}

fn wiki_url(source: &str) -> Result<String> {
    let query = source.split_whitespace().collect::<Vec<_>>().join(" ");
    if query.is_empty() {
        return Err("Empty search".into());
    }
    let mut url = tauri::Url::parse("https://whiteknuckle.miraheze.org/wiki/Special:Search")
        .map_err(err)?;
    url.query_pairs_mut().append_pair("search", &query);
    Ok(url.to_string())
}

#[tauri::command]
pub async fn search_wiki(source: String) -> Result<()> {
    let url = wiki_url(&source)?;
    let mut child = Command::new(if cfg!(windows) { "explorer.exe" } else { "xdg-open" })
        .arg(url)
        .spawn()
        .map_err(err)?;
    std::thread::spawn(move || { let _ = child.wait(); });
    Ok(())
}

#[test]
fn wiki_search_encodes_text() {
    assert_eq!(wiki_url(" Hands (1/3)\n& #? ").unwrap(),
        "https://whiteknuckle.miraheze.org/wiki/Special:Search?search=Hands+%281%2F3%29+%26+%23%3F");
    assert!(wiki_url(" ").is_err());
}

#[tauri::command]
pub async fn image_inventory(app: tauri::AppHandle, refresh: bool) -> Result<String> {
    let dir = app.path().app_cache_dir().map_err(err)?;
    let root = game::root(&app, false)?.join("White Knuckle_Data");
    let cache = dir.join("textures-v1.json");
    if !refresh {
        if let Ok(bytes) = fs::read(&cache) {
            if let Ok((path, inventory)) = serde_json::from_slice::<(PathBuf, Value)>(&bytes) {
                if path == root && inventory["entries"].is_array() && inventory["errors"].is_array() {
                    return Ok(inventory.to_string());
                }
            }
        }
    }
    let raw = image_reader(root.clone(), None).await?;
    let inventory: Value = serde_json::from_str(&raw).map_err(err)?;
    // Never cache image bytes or replace a good index with a failed scan.
    if inventory["entries"].as_array().is_some_and(|items| !items.is_empty()) {
        fs::create_dir_all(&dir).map_err(err)?;
        let tmp = cache.with_extension("tmp");
        fs::write(&tmp, serde_json::to_vec(&(root, inventory)).map_err(err)?).map_err(err)?;
        fs::rename(tmp, cache).map_err(err)?;
    }
    Ok(raw)
}

#[tauri::command]
pub async fn original_png(app: tauri::AppHandle, key: String) -> Result<String> {
    image_reader(game::root(&app, false)?.join("White Knuckle_Data"), Some(key)).await
}

async fn image_reader(root: PathBuf, key: Option<String>) -> Result<String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = tool("uv")?;
        cmd.args(["run", "--no-project", "--python", "3.12", "--with", "UnityPy==1.25.4",
            "python", "-I", "-c", include_str!("../../image_io.py")]).arg(root);
        if let Some(key) = key {
            cmd.arg(key);
        }
        let out = cmd.output().map_err(err)?;
        if !out.status.success() {
            return Err(String::from_utf8_lossy(&out.stderr).into_owned());
        }
        Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
    }).await.map_err(err)?
}
