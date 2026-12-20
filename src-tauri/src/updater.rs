use super::*;
use sha2::{Digest, Sha256};
use std::{fs::File, io::Read, path::Path, time::Duration};

#[cfg(windows)]
const EXE: &str = "Ascenso.exe";
#[cfg(not(windows))]
const EXE: &str = "Ascenso";
const MODE: &str = "--ascenso-install-update";
const PREFIX: &str = ".ascenso-update-";

fn version(tag: &str) -> Result<[u32; 3]> {
    let bad = "Invalid release version";
    let mut fields = tag.trim_start_matches('v').split('.');
    let mut v = [0; 3];
    for part in &mut v {
        let value = fields.next().ok_or(bad)?;
        *part = value.parse().map_err(|_| bad)?;
        if part.to_string() != value {
            return Err(bad.into());
        }
    }
    if fields.next().is_some() {
        return Err(bad.into());
    }
    Ok(v)
}

fn fetch(url: &str, limit: u64) -> Result<Vec<u8>> {
    let mut curl = Command::new(if cfg!(windows) { "curl.exe" } else { "curl" });
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        curl.creation_flags(0x08000000);
    }
    let output = curl
        .args([
            "-q",
            "-fsSL",
            "--proto",
            "=https",
            "--connect-timeout",
            "12",
            "--max-time",
            "300",
            "--max-filesize",
            &limit.to_string(),
            url,
        ])
        .output()
        .map_err(err)?;
    if !output.status.success() || output.stdout.len() as u64 > limit {
        return Err(format!(
            "GitHub: {}",
            String::from_utf8_lossy(&output.stderr)
                .chars()
                .take(200)
                .collect::<String>()
        ));
    }
    Ok(output.stdout)
}

fn verify(bytes: &[u8], digest: &str) -> Result<()> {
    if format!(
        "sha256:{}",
        Sha256::digest(bytes)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>()
    ) != digest
    {
        return Err("SHA-256 mismatch".into());
    }
    Ok(())
}

fn download(tag: &str) -> Result<Vec<u8>> {
    let v = version(tag)?;
    if v <= version(env!("CARGO_PKG_VERSION"))? || !tag.starts_with('v') {
        return Err("Invalid update version".into());
    }
    release_asset(tag)
}

fn release_asset(tag: &str) -> Result<Vec<u8>> {
    let meta: Value = serde_json::from_slice(&fetch(
        "https://api.github.com/repos/victor-singrax/Ascenso/releases/latest",
        2_000_000,
    )?)
    .map_err(err)?;
    if meta["tag_name"] != tag {
        return Err("Release changed. Check for updates again.".into());
    }
    let platform = if cfg!(windows) { "Windows" } else { "Linux" };
    let name = format!("Ascenso-{}-{platform}.zip", &tag[1..]);
    let asset = meta["assets"]
        .as_array()
        .and_then(|a| a.iter().find(|x| x["name"] == name))
        .ok_or("Missing release ZIP")?;
    let digest = asset["digest"].as_str().ok_or("Missing SHA-256")?;
    let bytes = fetch(
        &format!("https://github.com/victor-singrax/Ascenso/releases/download/{tag}/{name}"),
        256 << 20,
    )?;
    verify(&bytes, digest)?;
    Ok(bytes)
}

fn unpack(bytes: &[u8], stage: &Path) -> Result<Vec<PathBuf>> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(err)?;
    let mut files = vec![];
    let mut budget = 512u64 << 20;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(err)?;
        let path = entry
            .name()
            .strip_prefix("Ascenso/")
            .ok_or("Invalid ZIP root")?
            .to_owned();
        if entry.is_dir() {
            continue;
        }
        if entry.is_symlink()
            || path.contains(['\\', ':'])
            || path.split('/').any(|s| matches!(s, "" | "." | ".."))
        {
            return Err("Unsafe ZIP path".into());
        }
        let target = stage.join(&path);
        fs::create_dir_all(target.parent().unwrap()).map_err(err)?;
        let mut out = File::create_new(&target).map_err(err)?;
        let size = std::io::copy(&mut entry.by_ref().take(budget + 1), &mut out).map_err(err)?;
        budget = budget.checked_sub(size).ok_or("ZIP too large")?;
        if size != entry.size() {
            return Err("Incomplete ZIP entry".into());
        }
        #[cfg(unix)]
        if matches!(path.as_str(), "Ascenso" | "gh" | "uv") {
            use std::os::unix::fs::PermissionsExt;
            out.set_permissions(fs::Permissions::from_mode(0o755))
                .map_err(err)?;
        }
        files.push(PathBuf::from(path));
    }
    for file in [
        EXE,
        "catalog.json",
        "extract.py",
        if cfg!(windows) { "gh.exe" } else { "gh" },
        if cfg!(windows) { "uv.exe" } else { "uv" },
    ] {
        if !stage.join(file).is_file() {
            return Err(format!("Missing {file}"));
        }
    }
    #[cfg(windows)]
    if !stage.join("WebView2Loader.dll").is_file() {
        return Err("Missing WebView2 loader".into());
    }
    Ok(files)
}

// Replace only files supplied by the release. Preserve unrelated files and user data.
fn replace(
    root: &Path,
    tmp: &Path,
    files: &[PathBuf],
    launch: impl FnOnce() -> Result<()>,
) -> Result<()> {
    let old = tmp.join("old");
    let mut moved = Vec::new();
    let result = (|| {
        for file in files {
            let dest = root.join(file);
            let saved = old.join(file);
            let mut parent = root.to_owned();
            for part in file.parent().ok_or("Invalid path")?.iter() {
                parent.push(part);
                if parent.is_symlink() {
                    return Err("Unsafe installation path".into());
                }
                if !parent.exists() {
                    fs::create_dir(&parent).map_err(err)?
                }
            }
            if dest.is_symlink() || dest.is_dir() {
                return Err("Unexpected installation file".into());
            }
            if dest.exists() {
                fs::create_dir_all(saved.parent().unwrap()).map_err(err)?;
                // Windows can briefly retain a loaded DLL after process exit.
                for attempt in 0..20 {
                    match fs::rename(&dest, &saved) {
                        Ok(()) => break,
                        Err(e)
                            if cfg!(windows)
                                && attempt < 19
                                && matches!(e.raw_os_error(), Some(5 | 32)) =>
                        {
                            std::thread::sleep(Duration::from_millis(150))
                        }
                        Err(e) => return Err(err(e)),
                    }
                }
            }
            moved.push((dest.clone(), saved));
            fs::rename(tmp.join("new").join(file), dest).map_err(err)?;
        }
        launch()
    })();
    if result.is_err() {
        for (dest, saved) in moved.into_iter().rev() {
            if dest.exists() {
                fs::remove_file(&dest).map_err(err)?
            }
            if saved.exists() {
                fs::rename(saved, dest).map_err(err)?
            }
        }
    }
    result
}

fn handoff(root: &Path, bytes: &[u8]) -> Result<()> {
    let tmp = tempfile::Builder::new()
        .prefix(PREFIX)
        .tempdir_in(root)
        .map_err(err)?;
    let dir = tmp.path();
    let files = unpack(bytes, &dir.join("new"))?;
    fs::write(
        dir.join("files.json"),
        serde_json::to_vec(&files).map_err(err)?,
    )
    .map_err(err)?;
    let helper = dir.join(EXE);
    fs::copy(std::env::current_exe().map_err(err)?, &helper).map_err(err)?;
    #[cfg(windows)]
    fs::copy(
        root.join("WebView2Loader.dll"),
        dir.join("WebView2Loader.dll"),
    )
    .map_err(err)?;
    let lock = File::create_new(dir.join("wait")).map_err(err)?;
    lock.lock().map_err(err)?;
    game::end_preview()?;
    Command::new(helper)
        .arg(MODE)
        .current_dir(root)
        .spawn()
        .map_err(err)?;
    // The OS releases this lock on exit, even when the UI takes time to close.
    std::mem::forget(lock);
    let _ = tmp.keep();
    Ok(())
}

#[tauri::command]
pub async fn install_update(app: tauri::AppHandle, tag: String) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = folder()?;
        if !root.join(EXE).is_file() {
            return Err("Use a portable Ascenso installation".to_string());
        }
        handoff(&root, &download(&tag)?)
    })
    .await
    .map_err(err)??;
    app.exit(0);
    Ok(())
}

fn scratch(path: &Path) -> bool {
    path.file_name()
        .and_then(|s| s.to_str())
        .is_some_and(|s| s.starts_with(PREFIX))
}
fn apply(tmp: &Path) -> Result<()> {
    if !scratch(tmp) {
        return Err("Invalid updater location".into());
    }
    let root = tmp.parent().ok_or("Missing installation")?;
    let files: Vec<PathBuf> =
        serde_json::from_slice(&fs::read(tmp.join("files.json")).map_err(err)?).map_err(err)?;
    if files.iter().any(|p| {
        p.components()
            .any(|c| !matches!(c, std::path::Component::Normal(_)))
    }) {
        return Err("Unsafe file".into());
    }
    let lock = File::options()
        .read(true)
        .write(true)
        .open(tmp.join("wait"))
        .map_err(err)?;
    lock.lock().map_err(err)?;
    drop(lock);
    let restart = || {
        Command::new(root.join(EXE))
            .current_dir(root)
            .env("ASCENSO_CLEAN", tmp.file_name().unwrap())
            .spawn()
            .map(|_| ())
            .map_err(err)
    };
    replace(root, tmp, &files, restart)
}

pub fn startup() -> bool {
    if std::env::args_os().nth(1).is_some_and(|arg| arg == MODE) {
        if let Ok(tmp) = folder() {
            if let Err(e) = apply(&tmp) {
                rfd::MessageDialog::new()
                    .set_title("Ascenso")
                    .set_description(format!("Update failed.\n{e}\n{}", tmp.display()))
                    .show();
                if scratch(&tmp) {
                    let _ = Command::new(tmp.parent().unwrap().join(EXE)).spawn();
                }
            }
        }
        return true;
    }
    if let (Ok(root), Some(name)) = (folder(), std::env::var_os("ASCENSO_CLEAN")) {
        let tmp = root.join(name);
        if tmp.parent() == Some(root.as_path())
            && scratch(&tmp)
            && tmp.join("wait").is_file()
            && tmp.join("files.json").is_file()
        {
            std::thread::spawn(move || {
                for _ in 0..20 {
                    if fs::remove_dir_all(&tmp).is_ok() {
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(200));
                }
            });
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rollback() {
        let root = tempfile::tempdir().unwrap();
        let dir = root.path();
        let tmp = dir.join("work");
        fs::create_dir_all(tmp.join("new")).unwrap();
        fs::write(dir.join(EXE), "old").unwrap();
        fs::write(dir.join("custom"), "personal").unwrap();
        fs::write(tmp.join("new").join(EXE), "new").unwrap();
        assert!(replace(dir, &tmp, &[EXE.into()], || Err("launch failed".into())).is_err());
        assert_eq!(fs::read(dir.join(EXE)).unwrap(), b"old");
        assert_eq!(fs::read(dir.join("custom")).unwrap(), b"personal");
    }
    #[test]
    fn integrity() {
        assert!(verify(
            b"abc",
            "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        )
        .is_ok());
        assert!(verify(
            b"abcd",
            "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        )
        .is_err());
        assert!(version("v0.10.10").unwrap() > version("v0.10.9").unwrap());
        assert!(version("../1.0.0").is_err());
    }

    #[test]
    #[ignore = "Downloads a published ZIP from GitHub"]
    fn release_roundtrip() {
        let tag = std::env::var("ASCENSO_TEST_TAG").unwrap();
        let bytes = release_asset(&tag).unwrap();
        let root = tempfile::tempdir().unwrap();
        let tmp = tempfile::tempdir_in(root.path()).unwrap();
        let files = unpack(&bytes, &tmp.path().join("new")).unwrap();
        fs::write(root.path().join(EXE), "old").unwrap();
        replace(root.path(), tmp.path(), &files, || Ok(())).unwrap();
        assert!(fs::metadata(root.path().join(EXE)).unwrap().len() > 100000);
    }

    #[test]
    fn rejects_traversal() {
        let mut z = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        z.start_file(
            "Ascenso/../outside",
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
        z.write_all(b"no").unwrap();
        let root = tempfile::tempdir().unwrap();
        assert!(unpack(&z.finish().unwrap().into_inner(), &root.path().join("new")).is_err());
        assert!(!root.path().join("outside").exists());
    }
}
