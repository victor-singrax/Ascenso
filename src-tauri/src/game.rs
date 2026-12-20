use super::*;
use std::path::Path;
const EXE: &str = "White Knuckle.exe";
fn valid(dir: &Path) -> bool {
    dir.join(EXE).is_file() && dir.join("White Knuckle_Data").is_dir()
}
pub(super) fn root(app: &tauri::AppHandle, pick: bool) -> Result<PathBuf> {
    let config = app
        .path()
        .app_data_dir()
        .map_err(err)?
        .join("game-path.txt");
    if !pick {
        if let Ok(s) = fs::read_to_string(&config) {
            let d = PathBuf::from(s);
            if valid(&d) {
                return Ok(d);
            }
        }
        for (var, rel) in [
            ("HOME", ".local/share/Steam"),
            ("HOME", ".steam/steam"),
            ("HOME", ".var/app/com.valvesoftware.Steam/data/Steam"),
            ("ProgramFiles(x86)", "Steam"),
            ("ProgramFiles", "Steam"),
        ] {
            if let Some(base) = std::env::var_os(var) {
                let d = PathBuf::from(base)
                    .join(rel)
                    .join("steamapps/common/White Knuckle");
                if valid(&d) {
                    return Ok(d);
                }
            }
        }
    }
    let mut d = rfd::FileDialog::new()
        .set_title("White Knuckle")
        .pick_folder()
        .ok_or("Cancelado")?;
    if d.ends_with("White Knuckle_Data") {
        d.pop();
    }
    if !valid(&d) {
        return Err("Selecione a pasta de White Knuckle.".into());
    }
    fs::write(config, d.to_string_lossy().as_bytes()).map_err(err)?;
    Ok(d)
}
#[cfg(target_os = "linux")]
fn running() -> bool {
    fs::read_dir("/proc")
        .into_iter()
        .flatten()
        .flatten()
        .any(|entry| {
            if !entry
                .file_name()
                .to_string_lossy()
                .bytes()
                .all(|c| c.is_ascii_digit())
            {
                return false;
            }
            let p = entry.path();
            if fs::read_to_string(p.join("comm"))
                .unwrap_or_default()
                .trim()
                .eq_ignore_ascii_case("White Knuckle.e")
            {
                return true;
            }
            let cmd = fs::read(p.join("cmdline")).unwrap_or_default();
            let arg = cmd.split(|&c| c == 0).next().unwrap_or_default();
            String::from_utf8_lossy(arg)
                .rsplit(['/', '\\'])
                .next()
                .is_some_and(|n| n.eq_ignore_ascii_case(EXE))
        })
}
#[cfg(windows)]
fn running() -> bool {
    use std::os::windows::process::CommandExt;
    Command::new("tasklist.exe")
        .args(["/FI", "IMAGENAME eq White Knuckle.exe", "/NH", "/FO", "CSV"])
        .creation_flags(0x08000000)
        .output()
        .is_ok_and(|v| {
            String::from_utf8_lossy(&v.stdout)
                .to_lowercase()
                .contains("white knuckle.exe")
        })
}
fn plugin(name: &str) -> Result<Vec<u8>> {
    // Keep full file names even when the BepInEx display name needs shortening.
    let mut display = name;
    if name.starts_with("DEV_DO_NOT_SHIP_") && name.len() <= 80 + DEV.len() {
        while display.len() > 80 {
            display = &display[..display.char_indices().last().unwrap().0];
        }
    }
    if display.len() > 80
        || !name.starts_with(char::is_alphanumeric)
        || name.ends_with([' ', '.'])
        || !name
            .chars()
            .all(|c| c.is_alphanumeric() || " _.-".contains(c))
    {
        return Err("Nome de plugin inválido".into());
    }
    let mut dll = include_bytes!("../../Ascenso.Test.dll").to_vec();
    let marker = format!("{:_<80}", "PLUGIN_NAME");
    let i = dll
        .windows(80)
        .position(|s| s == marker.as_bytes())
        .ok_or("Invalid plugin template")?;
    let n = display.len();
    dll[i - 25] = 32 + n as u8;
    dll[i - 1] = n as u8;
    dll[i..i + n].copy_from_slice(display.as_bytes());
    dll.copy_within(i + 80..i + 88, i + n);
    dll[i + n + 8..i + 88].fill(0);
    Ok(dll)
}
pub(super) fn put(path: &Path, data: &[u8]) -> Result<()> {
    let mut file = tempfile::NamedTempFile::new_in(path.parent().unwrap()).map_err(err)?;
    file.write_all(data).map_err(err)?;
    file.persist(path).map_err(err)?;
    Ok(())
}
const DEV: &str = "DEV_DO_NOT_SHIP_";
const TOOLKIT: &str = "DEV_DO_NOT_SHIP_AscensoToolkit";

fn set_local_mode(root: &Path, mode: &str) -> Result<()> {
    let plugins = root.join("BepInEx/plugins");
    if !root.join("BepInEx/core/BepInEx.dll").is_file() {
        return Err("Instale o BepInEx 5 na pasta do jogo.".into());
    }
    fs::create_dir_all(&plugins).map_err(err)?;
    for entry in fs::read_dir(&plugins).map_err(err)? {
        let entry = entry.map_err(err)?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if !name.starts_with(DEV) || !entry.file_type().map_err(err)?.is_dir() { continue; }
        let bin = entry.path().join(format!("{name}.dll"));
        let disabled = bin.with_extension("disabled");
        let enable = mode == "translation" && name != TOOLKIT || mode == "toolkit" && name == TOOLKIT;
        let (from, to) = if enable { (disabled, bin) } else { (bin, disabled) };
        if fs::symlink_metadata(&from).is_ok_and(|metadata| metadata.is_file()) {
            if fs::symlink_metadata(&to).is_ok() { return Err("A pasta do plugin já está em uso.".into()); }
            let data = fs::read(&from).map_err(err)?;
            if data.windows(20).any(|key| key == b"ascenso.whiteknuckle") {
                fs::rename(from, to).map_err(err)?;
            }
        }
    }
    if mode == "toolkit" {
        let dir = plugins.join(TOOLKIT);
        if dir.is_symlink() { return Err("A pasta do plugin já está em uso.".into()); }
        fs::create_dir_all(&dir).map_err(err)?;
        put(&dir.join("ascenso.toolkit"), b"1")?;
        put(&dir.join(format!("{TOOLKIT}.dll")), &plugin(TOOLKIT)?)?;
    }
    Ok(())
}

#[cfg(test)]
fn install(root: &Path, name: &str, body: &str, active: bool) -> Result<String> {
    install_fonts(root, name, body, active, "{}")
}
#[cfg(test)]
fn install_fonts(root: &Path, name: &str, body: &str, active: bool, fonts: &str) -> Result<String> {
    install_pack(root,name,body,active,fonts,"{}")
}
fn install_pack(root: &Path, name: &str, body: &str, active: bool, fonts: &str, images: &str) -> Result<String> {
    let _: std::collections::HashMap<String, String> = serde_json::from_str(images).map_err(err)?;
    let _: std::collections::HashMap<String, Value> = serde_json::from_str(fonts).map_err(err)?;
    plugin(name)?;
    let _: std::collections::HashMap<String, String> = serde_json::from_str(body).map_err(err)?;
    let bep = root.join("BepInEx");
    if !bep.join("core/BepInEx.dll").is_file() {
        return Err("Instale o BepInEx 5 na pasta do jogo.".into());
    }
    let plugins = bep.join("plugins");
    fs::create_dir_all(&plugins).map_err(err)?;
    let mut selected = name.to_string();
    let mut found = false;
    for entry in fs::read_dir(&plugins).map_err(err)?.flatten() {
        let path = entry.path();
        let n = entry.file_name().to_string_lossy().into_owned();
        if !path.is_dir() {
            continue;
        }
        if let Ok(bytes) = fs::read(path.join(format!("{n}.dll"))) {
            if bytes.windows(20).any(|s| s == b"ascenso.whiteknuckle") {
                if found {
                    return Err("Há mais de um plugin Ascenso instalado.".into());
                }
                found = true;
                selected = n;
            }
        }
    }
    let old = plugins.join(&selected);
    let base = selected.strip_prefix(DEV).unwrap_or(&selected);
    let selected_dev = format!("{DEV}{base}");
    let dir = plugins.join(&selected_dev);
    let migrate = found && old != dir;
    if old.is_symlink() || dir.is_symlink() || ((!found || migrate) && dir.exists()) {
        return Err("A pasta do plugin já está em uso.".into());
    }
    let bin = dir.join(format!("{selected_dev}.dll"));
    let json = dir.join("translations.json");
    let data = plugin(&selected_dev)?;
    if migrate {
        if active {
            return Err("Feche o jogo para atualizar o plugin uma vez.".into());
        }
        let from = old.join(format!("{selected}.dll"));
        let to = old.join(format!("{selected_dev}.dll"));
        if to.exists() || from.is_symlink() || to.is_symlink() {
            return Err("A pasta do plugin já está em uso.".into());
        }
        fs::rename(&from, &to).map_err(err)?;
        if let Err(e) = fs::rename(&old, &dir) {
            fs::rename(&to, &from).map_err(err)?;
            return Err(err(e));
        }
    }
    let selected = selected_dev;
    if fs::read(&bin).ok().as_ref() != Some(&data) {
        if active {
            return Err("Feche o jogo para atualizar o plugin uma vez.".into());
        }
        fs::create_dir_all(&dir).map_err(err)?;
        if let Ok(old) = fs::read(&bin) {
            put(&dir.join("plugin.bak"), &old)?;
        }
        put(&bin, &data)?;
    }
    let png = dir.join("images.json");
    if png.is_symlink() { return Err("Invalid images.json".into()); }
    let changed = png.exists() && fs::read_to_string(&png).map_err(err)? != images
        || !png.exists() && images != "{}";
    if changed && active { return Err("Feche o jogo para aplicar as imagens.".into()); }
    let path = dir.join("fonts.json");
    if path.is_symlink() {
        return Err("Invalid fonts.json".into());
    }
    let previous = if path.exists() {
        fs::read_to_string(&path).map_err(err)?
    } else {
        "{}".to_string()
    };
    if previous != fonts {
        if active {
            return Err("Feche o jogo para aplicar as fontes.".into());
        }
        put(&path, fonts.as_bytes())?;
    }
    if changed { put(&png, images.as_bytes())?; }
    if let Ok(old) = fs::read(&json) {
        if old == body.as_bytes() {
            return Ok(selected);
        }
        put(&dir.join("translations.json.bak"), &old)?;
    }
    put(&json, body.as_bytes())?;
    Ok(selected)
}
static PREVIEW: std::sync::Mutex<Option<PathBuf>> = std::sync::Mutex::new(None);

fn preview_marker(path: &Path, enabled: bool) -> Result<()> {
    if enabled {
        put(path, b"original")
    } else {
        match fs::remove_file(path) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(err(e)),
        }
    }
}

pub(super) fn end_preview() -> Result<()> {
    let mut marker = PREVIEW.lock().unwrap();
    if let Some(path) = marker.as_ref() {
        preview_marker(path, false)?;
        *marker = None;
    }
    Ok(())
}

fn write_audio_links(dir: &Path, links: Option<&str>) -> Result<()> {
    if let Some(body) = links {
        let _: std::collections::HashMap<String, String> = serde_json::from_str(body).map_err(err)?;
        let path = dir.join("audio-links.json");
        if fs::read_to_string(&path).ok().as_deref() != Some(body) {
            put(&path, body.as_bytes())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn game(
    app: tauri::AppHandle,
    action: String,
    name: Option<String>,
    body: Option<String>,
    fonts: Option<String>,
    images: Option<String>,
    project: Option<String>,
    original: Option<bool>,
    audio_links: Option<String>,
    variants: Option<String>,
) -> Result<String> {
    if action == "endPreview" { end_preview()?; return Ok(String::new()); }
    let active = running();
    match action.as_str() {
        "status" => Ok(if active { "running" } else { "closed" }.into()),
        "folder" => Ok(root(&app, true)?.display().to_string()),
        "apply" => {
            let game_root = root(&app, false)?;
            if !active {
                set_local_mode(&game_root, "translation")?;
            } else if game_root.join("BepInEx/plugins").join(TOOLKIT)
                .join(format!("{TOOLKIT}.dll")).is_file() {
                return Err("Feche o jogo para trocar do painel F8 para o mod de tradução.".into());
            }
            let selected = install_pack(
            &game_root,
            name.as_deref().ok_or("Plugin")?,
            body.as_deref().ok_or("JSON")?,
            active,
            fonts.as_deref().unwrap_or("{}"),
            images.as_deref().unwrap_or("{}"),
        )?;
            let dir = game_root.join("BepInEx/plugins").join(&selected);
            let variant_path = dir.join("variants.json");
            if variant_path.is_symlink() { return Err("Invalid variants.json".into()); }
            let data = variants.as_deref().unwrap_or("null");
            if fs::read_to_string(&variant_path).unwrap_or_else(|_| "null".into()) != data {
                put(&variant_path, data.as_bytes())?;
            }
            write_audio_links(&dir, audio_links.as_deref())?;
            if let Some(id) = project { voice::apply(&app, &id, &dir, active)?; }
            let path = dir.join("ascenso.original");
            let mut marker = PREVIEW.lock().unwrap();
            if let Some(old) = marker.as_ref().filter(|old| **old != path) {
                preview_marker(old, false)?;
            }
            if original.unwrap_or(false) {
                if !path.is_file() { preview_marker(&path, true)?; }
                *marker = Some(path);
            } else {
                preview_marker(&path, false)?;
                *marker = None;
            }
            Ok(selected)
        },
        "toolkit" | "vanilla" if !active => {
            let game_root = root(&app, false)?;
            set_local_mode(&game_root, &action)?;
            if action == "toolkit" {
                write_audio_links(&game_root.join("BepInEx/plugins").join(TOOLKIT), audio_links.as_deref())?;
            }
            Ok(String::new())
        }
        "play" if !active => {
            #[cfg(windows)]
            let mut cmd = Command::new("explorer.exe");
            #[cfg(target_os = "linux")]
            let mut cmd = Command::new("xdg-open");
            cmd.arg("steam://rungameid/3195790").spawn().map_err(err)?;
            Ok(String::new())
        }
        "stop" if active => {
            let plugins = root(&app, false)?.join("BepInEx/plugins");
            for entry in fs::read_dir(plugins).map_err(err)?.flatten() {
                let n = entry.file_name().to_string_lossy().into_owned();
                if !entry.path().is_symlink()
                    && plugin(&n).is_ok_and(|dll| {
                        fs::read(entry.path().join(format!("{n}.dll"))).ok() == Some(dll)
                    })
                {
                    put(&entry.path().join("ascenso.quit"), b"quit")?;
                    return Ok(String::new());
                }
            }
            Err("Feche o jogo e aplique o mod para ativar o botão Parar.".into())
        }
        _ => Err("O estado do jogo mudou.".into()),
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn local_modes_keep_project_files() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let core = root.join("BepInEx/core");
        fs::create_dir_all(&core).unwrap();
        fs::write(core.join("BepInEx.dll"), []).unwrap();
        let project = install(root, "Local", "{}", false).unwrap();
        let plugins = root.join("BepInEx/plugins");
        let dir = plugins.join(&project);
        let dll = dir.join(format!("{project}.dll"));
        let toolkit = plugins.join(TOOLKIT).join(format!("{TOOLKIT}.dll"));
        set_local_mode(root, "toolkit").unwrap();
        assert!(toolkit.is_file());
        assert!(!dll.exists());
        set_local_mode(root, "vanilla").unwrap();
        assert!(!toolkit.exists());
        assert!(dir.join("translations.json").is_file());
        set_local_mode(root, "translation").unwrap();
        assert!(dll.is_file());
        assert!(!toolkit.exists());
    }

    #[test]
    fn live_original_preview() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join("ascenso.original");
        preview_marker(&path, true).unwrap();
        assert!(path.is_file());
        preview_marker(&path, false).unwrap();
        preview_marker(&path, false).unwrap();
        assert!(!path.exists());
    }
    #[test]
    fn project_images() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let core = root.join("BepInEx/core");
        fs::create_dir_all(&core).unwrap();
        fs::write(core.join("BepInEx.dll"), []).unwrap();
        let pack = r#"{"card":"YWJj"}"#;
        let name = install_pack(root, "Test", "{}", false, "{}", pack).unwrap();
        let path = root.join("BepInEx/plugins").join(name).join("images.json");
        install_pack(root, "Test", "{}", true, "{}", pack).unwrap();
        assert!(install(root, "Test", "{}", true).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), pack);
        install(root, "Test", "{}", false).unwrap();
        assert_eq!(fs::read_to_string(path).unwrap(), "{}");
    }
    #[test]
    fn project_fonts() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let core = root.join("BepInEx/core");
        fs::create_dir_all(&core).unwrap();
        fs::write(core.join("BepInEx.dll"), []).unwrap();
        let pack = r#"{"Ticketing SDF":{"pages":[]}}"#;
        let name = install_fonts(root, "Test", "{}", false, pack).unwrap();
        let path = root.join("BepInEx/plugins").join(name).join("fonts.json");
        assert!(install(root, "Test", "{}", true).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), pack);
        install_fonts(root, "Test", r#"{"Play":"Jogar"}"#, true, pack).unwrap();
        install(root, "Test", "{}", false).unwrap();
        assert_eq!(fs::read_to_string(path).unwrap(), "{}");
    }
    #[test]
    fn live() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let core = root.join("BepInEx/core");
        fs::create_dir_all(&core).unwrap();
        fs::write(core.join("BepInEx.dll"), []).unwrap();
        assert!(install(root, "../x", "{}", false).is_err());
        assert!(install(root, "Local", "{}", true).is_err());
        let old = root.join("BepInEx/plugins/Local");
        fs::create_dir_all(&old).unwrap();
        fs::write(old.join("Local.dll"), plugin("Local").unwrap()).unwrap();
        fs::write(old.join("capture.jsonl"), "keep").unwrap();
        assert!(install(root, "Local", "{}", true).is_err());
        assert!(old.join("Local.dll").exists());
        install(root, "Local", "{}", false).unwrap();
        assert!(!old.exists());
        let new = root.join("BepInEx/plugins/DEV_DO_NOT_SHIP_Local");
        assert_eq!(
            fs::read_to_string(new.join("capture.jsonl")).unwrap(),
            "keep"
        );
        assert_eq!(
            fs::read(new.join("DEV_DO_NOT_SHIP_Local.dll")).unwrap(),
            plugin("DEV_DO_NOT_SHIP_Local").unwrap()
        );
        assert!(!new.join("Local.dll").exists());
        assert_eq!(
            install(root, "Other", r#"{"Play":"Jogar"}"#, true).unwrap(),
            "DEV_DO_NOT_SHIP_Local"
        );
        let dir = root.join("BepInEx/plugins/DEV_DO_NOT_SHIP_Local");
        assert_eq!(
            fs::read_to_string(dir.join("translations.json.bak")).unwrap(),
            "{}"
        );
        assert!(install(root, "Local", "bad", true).is_err());
        assert_eq!(
            fs::read_to_string(dir.join("translations.json")).unwrap(),
            r#"{"Play":"Jogar"}"#
        );
    }
}
