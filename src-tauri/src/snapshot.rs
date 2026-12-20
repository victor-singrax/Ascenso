use super::{json, Engine, Result, Value, STANDARD};

const LIMIT: usize = 50 * 1024 * 1024;
const TOO_BIG: &str = "Backup maior que 50 MB compactado. Faça uma cópia local.";

pub fn check_upload(body: &str) -> Result<()> {
    // The editor sends padded Base64 without line breaks.
    let padding = body.ends_with('=') as usize + body.ends_with("==") as usize;
    if body.is_empty() || body.len() % 4 != 0 {
        return Err("Invalid Base64 backup".into());
    }
    if body.len() / 4 * 3 - padding > LIMIT {
        return Err(TOO_BIG.into());
    }
    Ok(())
}

pub fn read(mut meta: Value, fetch: impl FnOnce(&str) -> Result<Vec<u8>>) -> Result<Value> {
    let size = meta["size"].as_u64().ok_or("Missing backup size")?;
    if size > LIMIT as u64 {
        return Err(TOO_BIG.into());
    }
    let sha = meta["sha"].as_str().ok_or("Missing backup revision")?;
    if sha.len() != 40 || !sha.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Invalid backup revision".into());
    }
    let body = if meta["encoding"] == "base64"
        && meta["content"].as_str().is_some_and(|s| !s.is_empty())
    {
        meta["content"].take()
    } else {
        let bytes = fetch(sha)?;
        if bytes.len() as u64 != size {
            return Err("Incomplete backup download".into());
        }
        Value::String(STANDARD.encode(bytes))
    };
    let mut reply = json!({"sha":meta["sha"]});
    reply["body"] = body;
    Ok(reply)
}

#[cfg(test)]
mod tests {
    use super::*;
    const SHA: &str = "1234567890abcdef1234567890abcdef12345678";
    #[test]
    fn inline_and_large() {
        let old = json!({"size":3,"sha":SHA,"encoding":"base64","content":"YWJj\n"});
        assert_eq!(read(old, |_| panic!()).unwrap()["body"], "YWJj\n");
        let bytes = vec![255; 2_500_000];
        let large = json!({"size":bytes.len(),"sha":SHA,"encoding":"none","content":""});
        assert!(read(large.clone(), |_| Ok(vec![])).is_err());
        let result = read(large, |id| {
            assert_eq!(id, SHA);
            Ok(bytes.clone())
        })
        .unwrap();
        assert_eq!(result["sha"], SHA);
        assert_eq!(
            STANDARD.decode(result["body"].as_str().unwrap()).unwrap(),
            bytes
        );
    }
    #[test]
    fn compressed_boundary() {
        let mut body = "A".repeat(LIMIT.div_ceil(3) * 4 - 1);
        body.push('=');
        assert!(check_upload(&body).is_ok());
        body.pop();
        body.push('A');
        assert_eq!(check_upload(&body).unwrap_err(), TOO_BIG);
        assert!(read(json!({"size":LIMIT+1,"sha":SHA}), |_| panic!()).is_err());
    }
}
