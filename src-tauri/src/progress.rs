use super::{api, json, Engine, Result, Value, STANDARD};

const START: &str = "<!-- ascenso:progress -->";
const END: &str = "<!-- /ascenso:progress -->";

fn merge(old: &str, body: &str) -> Result<String> {
    let block = format!("{START}\n{body}\n{END}");
    match (old.split_once(START), old.matches(END).count()) {
        (None, 0) => Ok(format!(
            "{old}{}{block}\n",
            if old.is_empty() { "" } else { "\n\n" }
        )),
        (Some((prefix, tail)), 1) if !tail.contains(START) => {
            let (_, suffix) = tail.split_once(END).ok_or("Invalid README markers")?;
            Ok(format!("{prefix}{block}{suffix}"))
        }
        _ => Err("Invalid README markers".into()),
    }
}

pub fn publish(path: &str, file: &str, sha: &str, body: &str) -> Result<Value> {
    let current = match api(&format!("{path}/readme"), "GET", None) {
        Ok(v) => v,
        Err(e) if e.contains("HTTP 404") => Value::Null,
        Err(e) => return Err(e),
    };
    let name = current["path"].as_str().unwrap_or("README.md");
    if !name.eq_ignore_ascii_case("README.md") {
        return Err("Existing README is not a root Markdown file".into());
    }
    let old = if current.is_null() {
        String::new()
    } else {
        if current["encoding"] != "base64" || !current["sha"].is_string() {
            return Err("Cannot read README".into());
        }
        let encoded = current["content"].as_str().ok_or("Missing README")?;
        String::from_utf8(
            STANDARD
                .decode(encoded.replace('\n', ""))
                .map_err(super::err)?,
        )
        .map_err(super::err)?
    };
    let next = merge(&old, body)?;
    if old != next {
        if api(file, "GET", None)?["sha"] != sha {
            return Err("Project changed on GitHub".into());
        }
        let mut data =
            json!({"message":"Update translation progress","content":STANDARD.encode(next)});
        if !current.is_null() {
            data["sha"] = current["sha"].clone();
        }
        api(&format!("{path}/contents/{name}"), "PUT", Some(data))?;
    }
    Ok(json!({}))
}

#[test]
fn preserves_manual_content() {
    let once = merge("# Intro", "one").unwrap();
    assert_eq!(merge(&once, "one").unwrap(), once);
    let edited = merge(&(once + "footer"), "two").unwrap();
    assert_eq!(edited, format!("# Intro\n\n{START}\ntwo\n{END}\nfooter"));
    assert!(merge(START, "x").is_err());
    assert!(merge(&format!("{START}{START}{END}"), "x").is_err());
}
