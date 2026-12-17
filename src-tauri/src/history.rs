use super::*;
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use std::{
    collections::HashMap,
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};
fn directory(base: &Path, id: &str) -> PathBuf {
    base.join("backups")
        .join(base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(id))
}
fn snapshots(dir: &Path) -> Result<Vec<u64>> {
    if !dir.exists() {
        return Ok(vec![]);
    }
    let mut list: Vec<u64> = fs::read_dir(dir)
        .map_err(err)?
        .flatten()
        .filter_map(|e| {
            e.file_name()
                .to_str()?
                .strip_suffix(".json.gz")?
                .parse()
                .ok()
        })
        .collect();
    list.sort_unstable_by(|a, b| b.cmp(a));
    Ok(list)
}
fn snapshot(dir: &Path, now: u64, data: &Value, force: bool) -> Result<()> {
    let previous = snapshots(dir)?;
    if !force
        && previous
            .first()
            .is_some_and(|last| now.saturating_sub(*last) < 1800000)
    {
        return Ok(());
    }
    fs::create_dir_all(dir).map_err(err)?;
    let mut tmp = tempfile::NamedTempFile::new_in(dir).map_err(err)?;
    let mut gz = GzEncoder::new(&mut tmp, Compression::fast());
    let mut copy = data.clone();
    for k in ["id", "remote", "rev"] {
        copy.as_object_mut().ok_or("Invalid project")?.remove(k);
    }
    copy["format"] = json!("ascenso2");
    serde_json::to_writer(&mut gz, &copy).map_err(err)?;
    gz.finish().map_err(err)?;
    tmp.persist(dir.join(format!("{now}.json.gz")))
        .map_err(err)?;
    for old in previous.iter().skip(19) {
        let _ = fs::remove_file(dir.join(format!("{old}.json.gz")));
    }
    Ok(())
}
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
pub fn record(
    conn: &Connection,
    base: &Path,
    id: &str,
    project: &Value,
    old: &Value,
    group_history: bool,
) -> Result<()> {
    let time = now();
    let mut changes = vec![];
    if let (Some(before), Some(after)) = (old["lines"].as_array(), project["lines"].as_array()) {
        let map: HashMap<_, _> = before
            .iter()
            .filter_map(|l| Some((l["key"].as_str()?, l["target"].as_str().unwrap_or(""))))
            .collect();
        for line in after {
            let key = line["key"].as_str().unwrap_or("");
            let prev = map.get(key).copied().unwrap_or("");
            let next = line["target"].as_str().unwrap_or("");
            if prev != next {
                changes.push((key, prev, next))
            }
        }
    }
    let dir = directory(base, id);
    snapshot(
        &dir,
        time,
        if old.is_null() { project } else { old },
        changes.len() > 1 || old["fonts"] != project["fonts"] || old["images"] != project["images"],
    )?;
    write_edits(conn, id, time, changes, group_history)
}

fn write_edits(
    conn: &Connection,
    id: &str,
    time: u64,
    changes: Vec<(&str, &str, &str)>,
    group_history: bool,
) -> Result<()> {
    // Keep the first timestamp and previous text so continued typing cannot
    // postpone the next checkpoint indefinitely.
    if group_history && changes.len() == 1 {
        let (key, prev, next) = changes[0];
        let grouped = conn.execute(
            "UPDATE edits SET next=?1 WHERE rowid=(
                SELECT rowid FROM edits WHERE project=?2 AND k=?3 ORDER BY rowid DESC LIMIT 1
             ) AND next=?4 AND stamp<=?5 AND stamp>?6",
            params![next, id, key, prev, time, time.saturating_sub(30_000)],
        ).map_err(err)?;
        if grouped == 1 {
            return Ok(());
        }
    }
    let mut stmt = conn
        .prepare("INSERT INTO edits(project,k,stamp,prev,next) VALUES(?,?,?,?,?)")
        .map_err(err)?;
    for (key, prev, next) in changes {
        stmt.execute(params![id, key, time, prev, next])
            .map_err(err)?;
    }
    Ok(())
}
#[tauri::command]
pub async fn journal(
    app: tauri::AppHandle,
    id: String,
    action: String,
    key: Option<String>,
    stamp: Option<u64>,
) -> Result<Value> {
    let base = app.path().app_data_dir().map_err(err)?;
    let dir = directory(&base, &id);
    match action.as_str() {
        "list" => Ok(json!(snapshots(&dir)?)),
        "restore" => {
            let f = fs::File::open(dir.join(format!("{}.json.gz", stamp.ok_or("Missing time")?)))
                .map_err(err)?;
            serde_json::from_reader(GzDecoder::new(f)).map_err(err)
        }
        "stats" | "history" => {
            let conn = db(&app)?;
            let mut st=conn.prepare(if action=="stats"{"SELECT stamp,k,'' FROM edits WHERE project=?1 AND ?2='' AND trim(prev)='' AND trim(next)<>'' ORDER BY rowid DESC"}else{"SELECT stamp,prev,next FROM edits WHERE project=?1 AND k=?2 ORDER BY rowid DESC"}).map_err(err)?;
            let rows = st
                .query_map(params![id, key.unwrap_or_default()], |r| {
                    Ok(json!([
                        r.get::<_, u64>(0)?,
                        r.get::<_, String>(1)?,
                        r.get::<_, String>(2)?
                    ]))
                })
                .map_err(err)?;
            Ok(Value::Array(
                rows.collect::<std::result::Result<Vec<_>, _>>()
                    .map_err(err)?,
            ))
        }
        _ => Err("Invalid request".into()),
    }
}
#[test]
fn recovery() {
    let dir = tempfile::tempdir().unwrap();
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE edits(project,k,stamp,prev,next)")
        .unwrap();
    let old = json!({"id":"p","remote":{"secret":1},"lines":[{"key":"1","target":"A"}]});
    record(
        &db,
        dir.path(),
        "p",
        &json!({"lines":[{"key":"1","target":"B"}]}),
        &old,
        false,
    )
    .unwrap();
    assert_eq!(
        db.query_row("SELECT prev FROM edits", [], |r| r.get::<_, String>(0))
            .unwrap(),
        "A"
    );
    let path = directory(dir.path(), "p");
    let s = snapshots(&path).unwrap()[0];
    let data: Value = serde_json::from_reader(GzDecoder::new(
        fs::File::open(path.join(format!("{s}.json.gz"))).unwrap(),
    ))
    .unwrap();
    assert!(data.get("remote").is_none());
    assert_eq!(data["lines"][0]["target"], "A");
    for t in 1..25 {
        snapshot(&path, s + t, &old, true).unwrap()
    }
    assert_eq!(snapshots(&path).unwrap().len(), 20);
}

#[test]
fn typing_checkpoints() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE edits(project TEXT,k TEXT,stamp INTEGER,prev TEXT,next TEXT)").unwrap();
    let edit = |time, before, after, group| {
        write_edits(&db, "p", time, vec![("k",before,after)], group).unwrap();
    };
    edit(100_000,"A","B",false);
    edit(102_000,"B","C",true);
    edit(129_999,"C","D",true);
    edit(130_000,"D","E",true);
    edit(131_000,"E","A",false); // explicit restore
    edit(132_000,"unrelated","Z",true); // broken continuity
    let rows = db.prepare("SELECT prev,next FROM edits ORDER BY rowid").unwrap()
        .query_map([],|r|Ok(format!("{}-{}",r.get::<_,String>(0)?,r.get::<_,String>(1)?)))
        .unwrap().collect::<std::result::Result<Vec<_>,_>>().unwrap();
    assert_eq!(rows,["A-D","D-E","E-A","unrelated-Z"]);
}
