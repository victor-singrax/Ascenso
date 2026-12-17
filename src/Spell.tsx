import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { languages, type Project } from "./model";
import { words, protectedParts } from "./review";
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
        <select
          aria-label={t("Dicionário")}
          value={lang}
          onChange={(e) => set(key + ".lang", e.target.value)}
        >
          {langs.map((k) => (
            <option key={k} value={k}>
              {languages[k]}
            </option>
          ))}
        </select>
      </div>
    ),
  };
}
export type SpellState = ReturnType<typeof useSpell>;
export async function mistakes(spell: SpellState, text: string) {
  const unique = [...new Set(words(text))].filter(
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
export function Spelling({
  spell,
  text,
  save,
}: {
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
        mistakes(spell, text)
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
  }, [text, spell.lang, spell.enabled, spell.ignore.length]);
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
                            /[\p{L}][\p{L}\p{M}]*(?:['’-][\p{L}\p{M}]+)*/gu,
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
  );
}
