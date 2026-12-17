use super::*;
use spellbook::Dictionary;
use std::sync::Mutex;
static CACHE: Mutex<Option<(String, Dictionary)>> = Mutex::new(None);
fn dictionary(lang: &str) -> Result<Dictionary> {
    macro_rules! dict {
        ($name:literal) => {
            Dictionary::new(
                include_str!(concat!(
                    "../../node_modules/dictionary-",
                    $name,
                    "/index.aff"
                )),
                include_str!(concat!(
                    "../../node_modules/dictionary-",
                    $name,
                    "/index.dic"
                )),
            )
            .map_err(err)
        };
    }
    match lang {
        "pt-BR" => dict!("pt"),
        "pt-PT" => dict!("pt-pt"),
        "en-US" => dict!("en"),
        "en-GB" => dict!("en-gb"),
        "es-ES" => dict!("es"),
        "de-DE" => dict!("de"),
        "it-IT" => dict!("it"),
        "fr-FR" => dict!("fr"),
        _ => Err("Unknown dictionary".into()),
    }
}
#[tauri::command]
pub async fn spell(lang: String, words: Vec<String>, suggest: bool) -> Result<Vec<String>> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = CACHE.lock().map_err(err)?;
        if slot.as_ref().map(|x| &x.0) != Some(&lang) {
            *slot = Some((lang.clone(), dictionary(&lang)?));
        }
        let d = &slot.as_ref().unwrap().1;
        let mut out = vec![];
        for word in words.into_iter().filter(|w| w.len() < 80).take(50000) {
            if suggest {
                d.suggest(&word, &mut out);
                out.truncate(6);
                break;
            }
            if !d.check(&word) && !d.check(&word.to_lowercase()) {
                out.push(word)
            }
        }
        Ok(out)
    })
    .await
    .map_err(err)?
}
#[test]
fn dictionaries() {
    for (lang, w) in [
        ("pt-BR", "tradução"),
        ("pt-PT", "jogo"),
        ("en-US", "hello"),
        ("en-GB", "colour"),
        ("es-ES", "hola"),
        ("de-DE", "Haus"),
        ("it-IT", "ciao"),
        ("fr-FR", "bonjour"),
    ] {
        let d = dictionary(lang).unwrap_or_else(|e| panic!("{lang}: {e}"));
        assert!(d.check(w), "{lang}");
        assert!(!d.check("xzzzzxyy"));
        if lang == "pt-BR" {
            let mut out = vec![];
            d.suggest("traduçao", &mut out);
            println!("{out:?}");
        }
    }
}
