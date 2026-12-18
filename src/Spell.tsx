import {ThemeSelect} from "./ThemeSelect";
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState, useLayoutEffect, useRef } from "react";
import { languages, type Project } from "./model";
import { spellingWords, protectedParts, wordPattern } from "./review";
import { t } from "./i18n";
const langs = [
  "pt-BR",
  "pt-PT",
  "en-US",
  "en-GB",
  "es-ES",
  "fr-FR",
  "it-IT",
  "de-DE",
];
export function useSpell(p: Project) {
  const key = "spell." + p.id;
  const [, refresh] = useState(0);
  const enabled = localStorage[key] === "on";
  const lang =
    localStorage[key + ".lang"] ||
    (langs.includes(p.language) ? p.language : "pt-BR");
  const except = "ignore." + lang;
  const ignore: string[] = JSON.parse(localStorage[except] || "[]");
  function set(k: string, v: string) {
    localStorage[k] = v;
    refresh((i) => i + 1);
  }
  return {
    lang,
    enabled,
    ignore,
    add: (w: string) => set(except, JSON.stringify([...ignore, w])),
    controls: (
      <div className="spellControls">
        <button
          className="auto"
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => set(key, enabled ? "off" : "on")}
        >
          <i />
          {t("Ortografia")}
        </button>
        <ThemeSelect
          aria-label={t("Dicionário")}
          value={lang}
          onChange={(e) => set(key + ".lang", e.target.value)}
        >
          {langs.map((k) => (
            <option key={k} value={k}>
              {languages[k]}
            </option>
          ))}
        </ThemeSelect>
      </div>
    ),
  };
}
export type SpellState = ReturnType<typeof useSpell>;
export async function mistakes(spell: SpellState, tokens: string[]) {
  const unique = [...new Set(tokens)].filter(
    (w) => w.length > 1 && !spell.ignore.includes(w),
  );
  const out: string[] = [];
  for (let i = 0; i < unique.length; i += 5000)
    out.push(
      ...(await invoke<string[]>("spell", {
        lang: spell.lang,
        words: unique.slice(i, i + 5000),
        suggest: false,
      })),
    );
  return out;
}
function SpellMarks({text, bad}: {text:string; bad:string[]}) {
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const overlay = layer.current!;
    const field = overlay.previousElementSibling as HTMLTextAreaElement;
    const sync = () => {
      overlay.style.width = field.clientWidth + "px";
      overlay.style.height = field.clientHeight + "px";
      overlay.scrollTop = field.scrollTop;
      overlay.scrollLeft = field.scrollLeft;
    };
    const observer = new ResizeObserver(sync);
    observer.observe(field);
    field.addEventListener("scroll", sync);
    sync();
    return () => {
      observer.disconnect();
      field.removeEventListener("scroll", sync);
    };
  }, [text, bad]);
  const errors = new Set(bad);
  return <div className="spellMarks" aria-hidden="true" ref={layer}>
    {text.split(protectedParts).map((part, index) => {
      if (index % 2) return part;
      const pieces: React.ReactNode[] = [];
      let cursor = 0;
      for (const match of part.matchAll(wordPattern)) {
        if (!errors.has(match[0])) continue;
        pieces.push(part.slice(cursor, match.index), <span key={match.index}>{match[0]}</span>);
        cursor = match.index + match[0].length;
      }
      return [...pieces, part.slice(cursor)];
    })}{text.endsWith("\n") ? "\u200b" : ""}
  </div>;
}

export function Spelling({
  children,
  source,
  spell,
  text,
  save,
}: {
  children: React.ReactElement;
  source: string;
  spell: SpellState;
  text: string;
  save: (s: string) => void;
}) {
  const [bad, list] = useState<string[]>([]),
    [word, choose] = useState(""),
    [opts, set] = useState<string[]>([]),
    [err, error] = useState("");
  useEffect(() => {
    let active = true;
    list([]);
    choose("");
    error("");
    if (!spell.enabled || !text) return;
    const timer = setTimeout(
      () =>
        mistakes(spell, spellingWords(source, text, spell.lang))
          .then((a) => {
            if (active) list(a);
          })
          .catch((e) => active && error(String(e))),
      450,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [source, text, spell.lang, spell.enabled, spell.ignore.length]);
  useEffect(() => {
    let active = true;
    set([]);
    if (word)
      invoke<string[]>("spell", {
        lang: spell.lang,
        words: [word],
        suggest: true,
      })
        .then((s) => active && set(s))
        .catch((e) => active && error(String(e)));
    return () => {
      active = false;
    };
  }, [word, spell.lang]);
  return (
    <>
    <div className="spellField">
      {children}
      {spell.enabled && bad.length > 0 && <SpellMarks text={text} bad={bad}/>}
    </div>
    <div className="spellBox">
      {spell.controls}
      {err}
      {!!bad.length && (
        <div className="miss">
          {bad.map((w) => (
            <button
              key={w}
              aria-pressed={word === w}
              onClick={() => choose(w === word ? "" : w)}
            >
              {w}
            </button>
          ))}
        </div>
      )}
      {word && (
        <div className="fix">
          {opts.map((s) => (
            <button
              key={s}
              onClick={() => {
                let changed = false;
                save(
                  text
                    .split(protectedParts)
                    .map((part, i) =>
                      i % 2 || changed
                        ? part
                        : part.replace(
                            wordPattern,
                            (v) => {
                              if (!changed && v === word) {
                                changed = true;
                                return s;
                              }
                              return v;
                            },
                          ),
                    )
                    .join(""),
                );
              }}
            >
              {s}
            </button>
          ))}
          <button onClick={() => spell.add(word)}>
            {t("Ignorar neste idioma")}
          </button>
        </div>
      )}
    </div>
    </>
  );
}
