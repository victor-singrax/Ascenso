use super::*;
use std::collections::BTreeMap;
use std::io::{Read, Seek};
use std::path::Path;
use std::sync::LazyLock;
use zip::{write::SimpleFileOptions, ZipWriter};

static CLIPS: LazyLock<BTreeMap<String, Value>> =
    LazyLock::new(|| serde_json::from_str(include_str!("../voices.json")).unwrap());
fn store(app: &tauri::AppHandle, id: &str) -> Result<PathBuf> {
    if id.is_empty() || id.len() > 100 {
        return Err("Invalid project".into());
    }
    Ok(app
        .path()
        .app_data_dir()
        .map_err(err)?
        .join("voices")
        .join(base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(id)))
}
fn filename(key: &str) -> String {
    format!(
        "{}.wav",
        base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(key)
    )
}
fn check(bytes: &[u8]) -> Result<()> {
    let bad = "Use PCM 16-bit WAV (mono/stereo, 8–96 kHz, max 128 MiB)";
    if bytes.len() < 44
        || bytes.len() > 128 * 1024 * 1024
        || &bytes[..4] != b"RIFF"
        || &bytes[8..12] != b"WAVE"
    {
        return Err(bad.into());
    }
    let mut i = 12;
    let mut frame = 0;
    while i + 8 <= bytes.len() {
        let n = u32::from_le_bytes(bytes[i + 4..i + 8].try_into().unwrap()) as usize;
        let chunk = bytes.get(i + 8..i + 8 + n).ok_or(bad)?;
        match &bytes[i..i + 4] {
            b"fmt " if n >= 16 => {
                if chunk[..2] != [1, 0]
                    || chunk[14..16] != [16, 0]
                    || !matches!(&chunk[2..4], [1, 0] | [2, 0])
                    || !(8000..=96000)
                        .contains(&u32::from_le_bytes(chunk[4..8].try_into().unwrap()))
                {
                    return Err(bad.into());
                }
                frame = 2 * chunk[2] as usize;
            }
            b"data" if frame > 0 && n > 0 && n % frame == 0 => return Ok(()),
            _ => {}
        }
        i += 8 + n + n % 2;
    }
    Err(bad.into())
}
#[tauri::command]
pub async fn voice(
    app: tauri::AppHandle,
    id: String,
    action: String,
    key: String,
) -> Result<String> {
    let dir = store(&app, &id)?;
    if action == "list" {
        return Ok(json!(CLIPS
            .keys()
            .filter(|k| dir.join(filename(k)).is_file())
            .collect::<Vec<_>>())
        .to_string());
    }
    let spec = CLIPS.get(&key).ok_or("Unknown clip")?;
    let file = dir.join(filename(&key));
    match action.as_str() {
        "original" => {
            let root = game::root(&app, false)?.join("White Knuckle_Data");
            let cache = app.path().app_cache_dir().map_err(err)?;
            tauri::async_runtime::spawn_blocking(move || {
                let out = tool("uv")?
                    .args([
                        "run",
                        "--quiet",
                        "--no-project",
                        "--python",
                        "3.12",
                        "--with",
                        "UnityPy==1.25.4",
                        "python",
                        "-I",
                        "-c",
                        include_str!("../../audio_io.py"),
                    ])
                    .arg(root)
                    .arg(spec.to_string())
                    .arg(key)
                    .arg(cache)
                    .output()
                    .map_err(err)?;
                if !out.status.success() {
                    return Err(String::from_utf8_lossy(&out.stderr).into_owned());
                }
                Ok(String::from_utf8_lossy(&out.stdout).trim().to_owned())
            })
            .await
            .map_err(err)?
        }
        "preview" => Ok(STANDARD.encode(fs::read(file).map_err(err)?)),
        "remove" => {
            fs::remove_file(file).map_err(err)?;
            Ok(String::new())
        }
        "import" => {
            let Some(f) = rfd::AsyncFileDialog::new()
                .add_filter("WAV", &["wav"])
                .pick_file()
                .await
            else {
                return Ok(String::new());
            };
            if fs::metadata(f.path()).map_err(err)?.len() > 128 * 1024 * 1024 {
                return Err("Max. 128 MiB".into());
            }
            let bytes = fs::read(f.path()).map_err(err)?;
            check(&bytes)?;
            fs::create_dir_all(&dir).map_err(err)?;
            game::put(&file, &bytes)?;
            Ok("ok".into())
        }
        _ => Err("Unknown voice action".into()),
    }
}
fn entries(dir: &Path) -> BTreeMap<String, String> {
    CLIPS
        .keys()
        .filter_map(|key| {
            let f = filename(key);
            dir.join(&f).is_file().then(|| (key.clone(), f))
        })
        .collect()
}
pub fn apply(app: &tauri::AppHandle, id: &str, target: &Path, active: bool) -> Result<()> {
    let dir = store(app, id)?;
    let map = entries(&dir);
    let dest = target.join("Voices");
    if dest.is_symlink() {
        return Err("Invalid voice directory".into());
    }
    let manifest = target.join("voices.json");
    if active {
        let old = match fs::read_to_string(&manifest) {
            Ok(s) => s,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => "{}".into(),
            Err(e) => return Err(err(e)),
        };
        if old != json!(map).to_string()
            || map
                .values()
                .any(|f| fs::read(dir.join(f)).ok() != fs::read(dest.join(f)).ok())
        {
            return Err("Feche o jogo para aplicar a dublagem.".into());
        }
        return Ok(());
    }
    if !map.is_empty() {
        fs::create_dir_all(&dest).map_err(err)?;
    }
    for file in map.values() {
        let data = fs::read(dir.join(file)).map_err(err)?;
        check(&data)?;
        game::put(&dest.join(file), &data)?;
    }
    game::put(
        &target.join("voices.json"),
        json!(map).to_string().as_bytes(),
    )
}
fn append<W: Write + Seek + Read>(out: W, dir: &Path, name: &str) -> Result<()> {
    if name.contains(['/', '\\', ':']) || name.starts_with('.') {
        return Err("Invalid plugin".into());
    }
    let map = entries(dir);
    let mut z = ZipWriter::new_append(out).map_err(err)?;
    let opt = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
    let prefix = format!("BepInEx/plugins/{name}");
    for file in map.values() {
        z.start_file(format!("{prefix}/Voices/{file}"), opt)
            .map_err(err)?;
        let data = fs::read(dir.join(file)).map_err(err)?;
        check(&data)?;
        z.write_all(&data).map_err(err)?;
    }
    z.start_file(format!("{prefix}/voices.json"), opt)
        .map_err(err)?;
    z.write_all(json!(map).to_string().as_bytes())
        .map_err(err)?;
    z.finish().map_err(err)?;
    Ok(())
}
pub fn package(
    app: &tauri::AppHandle,
    id: &str,
    path: &Path,
    name: &str,
    data: Vec<u8>,
) -> Result<()> {
    let mut temp =
        tempfile::NamedTempFile::new_in(path.parent().ok_or("Invalid path")?).map_err(err)?;
    temp.write_all(&data).map_err(err)?;
    append(temp.as_file_mut(), &store(app, id)?, name)?;
    temp.persist(path).map_err(err)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn voice_pack() {
        let dir = tempfile::tempdir().unwrap();
        let key = "ANN_M6_Core_HI_ItWillStopYou";
        let path = dir.path().join(filename(key));
        let wav=b"RIFF&\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x44\xac\0\0\x88\x58\x01\0\x02\0\x10\0data\x02\0\0\0\xff\x7f";
        check(wav).unwrap();
        assert!(check(&wav[..45]).is_err());
        fs::write(&path, wav).unwrap();
        let mut buf = std::io::Cursor::new(Vec::new());
        ZipWriter::new(&mut buf).finish().unwrap();
        append(&mut buf, dir.path(), "Check").unwrap();
        let mut z = zip::ZipArchive::new(buf).unwrap();
        assert_eq!(z.len(), 2);
        let mut data = Vec::new();
        z.by_name(&format!("BepInEx/plugins/Check/Voices/{}", filename(key)))
            .unwrap()
            .read_to_end(&mut data)
            .unwrap();
        assert_eq!(data, wav);
        fs::remove_file(path).unwrap();
        assert!(entries(dir.path()).is_empty());
    }
}
