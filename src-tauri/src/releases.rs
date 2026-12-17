use super::*;
fn next_version(tags: impl Iterator<Item = String>) -> Result<String> {
    let top = tags
        .filter_map(|tag| {
            let mut parts = tag.trim_start_matches('v').split('.');
            let v: [u64; 3] = [
                parts.next()?.parse().ok()?,
                parts.next()?.parse().ok()?,
                parts.next()?.parse().ok()?,
            ];
            parts.next().is_none().then_some(v)
        })
        .max();
    match top {
        None => Ok("v1.0.0".into()),
        Some([a, b, c]) => Ok(format!(
            "v{a}.{b}.{}",
            c.checked_add(1).ok_or("Versão fora do limite")?
        )),
    }
}

#[tauri::command]
pub async fn release(app:tauri::AppHandle, project:Option<String>, repo: String, expected: Option<Value>, body: Option<String>, plugin_name: Option<String>, changes: Option<[usize;3]>) -> Result<Value> {
    if repo.is_empty()
        || repo.len() > 100
        || repo.starts_with('.')
        || !repo
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
    {
        return Err("Informe apenas o nome do repositório da sua conta.".into());
    }
    let owner = account().await?;
    let full = format!("{owner}/{repo}");
    let path = format!("repos/{full}");
    let meta = api(&path, "GET", None)?;
    if meta["owner"]["login"] != owner
        || meta["permissions"]["push"] != true
        || meta["archived"] == true
    {
        return Err("Escolha um repositório editável da sua conta.".into());
    }
    let mut tags = Vec::new();
    for (resource, key) in [("tags", "name"), ("releases", "tag_name")] {
        for page in 1.. {
            let rows = api(
                &format!("{path}/{resource}?per_page=100&page={page}"),
                "GET",
                None,
            )?;
            let rows = rows.as_array().ok_or("Resposta inesperada do GitHub.")?;
            tags.extend(
                rows.iter()
                    .filter_map(|r| r[key].as_str().map(str::to_string)),
            );
            if rows.len() < 100 {
                break;
            }
        }
    }
    let version = next_version(tags.into_iter())?;
    let preview = json!({"full":full,"version":version,"private":meta["private"],"id":meta["id"]});
    let Some(data) = body else { return Ok(preview) };
    if expected.as_ref() != Some(&preview) {
        return Err("A conta, o destino ou a versão mudou. Confira a versão novamente.".into());
    }
    let dir = tempfile::tempdir().map_err(err)?;
    let name = plugin_name.as_deref().unwrap_or("Ascenso");
    if name.len()>80 || !name.starts_with(char::is_alphanumeric) || name.contains(['/', '\\', ':', '\0', '#', '\n', '\r']) {
        return Err("Invalid plugin name".into());
    }
    let file = format!("{name}-{version}.zip");
    voice::package(&app,project.as_deref().ok_or("Project")?,&dir.path().join(&file),name,STANDARD.decode(data).map_err(err)?)?;
    let out = tool("gh")?
        .current_dir(dir.path())
        .args([
            "release",
            "create",
            &version,
            &file,
            "--repo",
            &full,
            "--title",
            &format!("{name} {version}"),
            "--notes",
            &format!("White Knuckle • Requires BepInEx 5. Extract the ZIP into the game folder.{}", changes.map(|[a,b,c]|format!("\n\nTranslation entries since the previous local release snapshot • {a} added · {b} updated · {c} removed")).unwrap_or_default()),
        ])
        .output()
        .map_err(err)?;
    if !out.status.success() {
        return Err(format!(
            "Confira os releases e rascunhos antes de tentar de novo. {}",
            String::from_utf8_lossy(&out.stderr)
                .chars()
                .take(300)
                .collect::<String>()
        ));
    }
    Ok(json!(format!(
        "https://github.com/{full}/releases/tag/{version}"
    )))
}
#[test]
fn versions() {
    assert_eq!(next_version(std::iter::empty()).unwrap(), "v1.0.0");
    assert_eq!(
        next_version(
            ["v1.9.9", "1.10.12", "v2.0.0-beta", "other"]
                .into_iter()
                .map(String::from)
        )
        .unwrap(),
        "v1.10.13"
    );
}
