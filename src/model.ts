import {thunderFiles,type Listing} from "./thunderstore";
import { namedPlugin } from "./pluginName";
import english from "./en.json";
import { counters, invalidCounter, convert } from "./counters";
import { compareCodes } from "./format";
import { t } from "./i18n";
import { origin, playerLine, unconfirmed } from "./catalog";
import { invoke } from "@tauri-apps/api/core";
import { gzipSync, gunzipSync, strToU8, strFromU8, zipSync } from "fflate";
import dll from "../Ascenso.dll?inline";

export type Line = {
  key: string;
  source: string;
  group: string;
  target?: string;
  author?: string;
  note?: string;
  star?: boolean;
  context?: string;
  variants?: Record<string, {text:string; author:string; base:string}>;
  comments?: Record<string, {body:string; author:string; time:number; parent?:string; resolved?:boolean}>;
  review?: boolean;
  old?: string;
  removed?: boolean;
  keepActive?: boolean;
  category?: string;
};
export type Remote = {
  account?: string;
  createdByAscenso?: boolean;
  owner: string;
  repo: string;
  sha: string;
  synced: number;
  base?: string;
  private?: boolean;
};
export type Project = {
  id: string;
  name: string;
  language: string;
  rev: number;
  lines: Line[];
  updated: number;
  remote?: Remote;
  glossary: string;
  baseName?: string;
  variantNames?: string[];
  images?: Record<string, string>;
  fonts?: Record<string, string>;
};
export const languages: Record<string, string> = {
  "pt-BR": "Português • Brasil",
  "pt-PT": "Português • Portugal",
  "en-US": "English • USA",
  "en-GB": "English • UK",
  "es-ES": "Español • España",
  "es-MX": "Español • México",
  "es-AR": "Español • Argentina",
  "fr-FR": "Français",
  "de-DE": "Deutsch",
  "it-IT": "Italiano",
  "pl-PL": "Polski",
  "ru-RU": "Русский",
  "uk-UA": "Українська",
  "ja-JP": "日本語",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  "ko-KR": "한국어",
  "tr-TR": "Türkçe",
  "nl-NL": "Nederlands",
  "cs-CZ": "Čeština",
  "hu-HU": "Magyar",
  "ar-SA": "العربية",
  "id-ID": "Indonesia",
  "vi-VN": "Tiếng Việt",
  "hi-IN": "हिन्दी",
  "th-TH": "ไทย",
};
export const newProject = (
  name: string,
  language: string,
  lines: Line[] = [],
): Project => ({
  name,
  language,
  lines,
  id: crypto.randomUUID(),
  rev: 0,
  updated: Date.now(),
  glossary: "",
});
export const has = (l: Line) => !!l.target?.trim();
export const group = (l: Line) => l.category || origin(l);
export const languageName = (language: string) =>
  language.startsWith("custom:") ? language.slice(7) : language;
export const languageFile = (language: string) =>
  languageName(language)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "custom";
function validLanguage(value: unknown) {
  return (
    typeof value === "string" &&
    (Object.hasOwn(languages, value) ||
      (value.startsWith("custom:") &&
        value.slice(7).trim().length > 0 &&
        value.length <= 87))
  );
}
export const warning = (l: Line) => compareCodes(l.source, l.target).invalid;
export function encode(data: Uint8Array) {
  let text = "";
  for (let i = 0; i < data.length; i += 16384)
    text += String.fromCharCode(...data.subarray(i, i + 16384));
  return btoa(text);
}
function decode(text: string) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
export function backup(p: Project) {
  const { remote, rev, id, ...data } = p;
  return strToU8(JSON.stringify({ ...data, format: "ascenso2" }));
}
export function restore(data: any) {
  if (
    data?.format !== "ascenso2" ||
    !validLanguage(data.language) ||
    typeof data.name !== "string" ||
    typeof data.glossary !== "string" ||
    (data.baseName !== undefined && (typeof data.baseName !== "string" ||
      !data.baseName.trim() || data.baseName.length > 60)) ||
    (data.variantNames !== undefined &&
      (!Array.isArray(data.variantNames) || data.variantNames.some((name: unknown) =>
        typeof name !== "string" || !name.trim() || name.length > 60 || name in Object.prototype))) ||
    !Array.isArray(data.lines)
  )
    throw Error("Backup incompatível.");
  function records(value: unknown, keys: string[]) {
    if (value === undefined) return true;
    return !!value && typeof value === "object" && !Array.isArray(value) &&
      Object.values(value).every(item => item && keys.every(k => typeof item[k] === "string") &&
        (!keys.includes("body") || (Number.isFinite(item.time) && (!item.parent || typeof item.parent === "string"))));
  }
  const seen = new Set();
  for (const row of data.lines) {
    if (
      !row ||
      ["key", "source", "group"].some((k) => typeof row[k] !== "string") ||
      ["target", "author", "note", "old", "category"].some(
        (k) => row[k] != null && typeof row[k] !== "string",
      ) ||
      !records(row.comments, ["body","author"]) ||
      !records(row.variants, ["text","base","author"]) ||
      (row.context != null && typeof row.context !== "string") ||
      seen.has(row.key)
    )
      throw Error("Linha inválida ou repetida.");
    seen.add(row.key);
  }
  return {
    ...newProject(data.name, data.language, counters(data.lines)),
    glossary: data.glossary,
    baseName: data.baseName,
    variantNames: data.variantNames,
    images: data.images,
    fonts: data.fonts,
  };
}
export async function download(name: string, bytes: Uint8Array, project?:string, plugin?:string) {
  return invoke<boolean>("download", { name, body: encode(bytes), project, plugin });
}
export function translationJSON(p: Project) {
  const map = new Map<string, string>();
  for (const l of p.lines.filter(
    (l) => (playerLine(l) || unconfirmed(l)) && has(l) && !l.removed,
  )) {
    if (invalidCounter(l))
      throw Error(
        t(
          "Corrija as variáveis antes de exportar.",
        ) +
          " " +
          l.source,
      );
    if (map.has(l.source) && map.get(l.source) !== l.target)
      throw Error("Traduções conflitantes para " + l.source.slice(0, 80));
    map.set(l.source, l.target!);
  }
  return JSON.stringify(Object.fromEntries(map), null, 2);
}
export function fontJSON(p: Project) {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(p.fonts || {}).map(([key, value]) => {
        const { pages, glyphs, side } = JSON.parse(value);
        return [key, { pages, glyphs, side }];
      }),
    ),
  );
}
export function mod(p: Project, name = "Ascenso", variants?:unknown, listing?:Listing) {
  return zipSync({
    ...(listing ? thunderFiles(listing) : {}),
    ...(variants ? {[`BepInEx/plugins/${name}/variants.json`]:strToU8(JSON.stringify(variants))} : {}),
    [`BepInEx/plugins/${name}/images.json`]: strToU8(JSON.stringify(p.images || {})),
    ...(Object.keys(p.fonts || {}).length
      ? { [`BepInEx/plugins/${name}/fonts.json`]: strToU8(fontJSON(p)) }
      : {}),
    [`BepInEx/plugins/${name}/${name}.dll`]: namedPlugin(
      decode(dll.split(",")[1]),
      name,
    ),
    [`BepInEx/plugins/${name}/translations.json`]: strToU8(translationJSON(p)),
  });
}
export function merge(p: Project, incoming: Line[], rescan: boolean) {
  incoming = incoming.map(convert);
  const items = new Map(p.lines.map((l) => [l.key, l]));
  const known = new Set(p.lines.map((l) => l.source));
  const keys = new Set(incoming.map((l) => l.key));
  const addedKeys = new Set<string>();
  let changed = 0,
    removed = 0;
  for (const item of incoming) {
    if (
      (!playerLine(item) && !unconfirmed(item)) ||
      !item.source.trim() ||
      (!rescan && known.has(item.source))
    )
      continue;
    const prev = items.get(item.key);
    if (!prev) {
      items.set(item.key, item);
      known.add(item.source);
      addedKeys.add(item.key);
      continue;
    }
    const line = { ...prev, context: item.context || prev.context, group: item.group, removed: false };
    if (prev.source !== item.source) {
      changed++;
      line.old = prev.source;
      line.source = item.source;
      line.review = true;
    }
    items.set(item.key, line);
  }
  if (rescan)
    for (const [key, line] of items) {
      if (
        (playerLine(line) || unconfirmed(line)) &&
        /^(table|doc|ui)\//.test(key) &&
        !line.keepActive &&
        !keys.has(key) &&
        !line.removed
      ) {
        items.set(key, { ...line, removed: true });
        removed++;
      }
    }
  const lines = counters([...items.values()]);
  const added = lines.filter((l) => addedKeys.has(l.key)).length;
  return {
    lines,
    summary:
      added +
      t(" novas · ") +
      changed +
      t(" alteradas · ") +
      removed +
      t(" removidas"),
  };
}
export function parseFile(text: string, filename: string) {
  text = text.replace(/^\uFEFF/, "");
  const result: Line[] = [];
  function collect(value: unknown, path: string[]) {
    if (typeof value === "string") {
      result.push({
        source: value,
        key: "manual/" + value,
        group: path[0] || "Captura",
      });
    } else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) collect(v, [...path, k]);
    }
  }
  if (filename.endsWith(".jsonl"))
    for (const s of text.split("\n").filter((s) => s.trim()))
      collect(JSON.parse(s), []);
  else collect(JSON.parse(text), []);
  return result;
}
import { summary, reconcile, type Choice } from "./reconcile";
function unpack(body: string) {
  return restore(JSON.parse(strFromU8(gunzipSync(decode(body)))));
}
export async function sync(
  p: Project,
  r: Remote,
  action: string,
  before?: Project,
): Promise<Project> {
  const body = action === "read" ? "" : encode(gzipSync(backup(p)));
  const reply = await invoke<{ body?: string; sha: string }>("cloud", {
    accountName: r.account || r.owner,
    owner: r.owner,
    private: r.private ?? true,
    repo: r.repo,
    sha: r.sha,
    action,
    body,
    message:
      action === "read"
        ? ""
        : summary(
            before,
            p,
            (line) => {
              const name = group(line);
              return !line.category && Object.hasOwn(english, name)
                ? english[name as keyof typeof english]
                : name;
            },
            playerLine,
          ),
  });
  if (!reply.sha) throw Error("Resposta inválida do GitHub.");
  const project = action === "read" ? unpack(reply.body!) : p;
  return {
    ...project,
    remote: {
      account: r.account || r.owner,
      createdByAscenso: action === "create" || r.createdByAscenso,
      owner: r.owner,
      private: r.private ?? true,
      repo: r.repo,
      sha: reply.sha,
      synced: project.updated,
      base: reply.body || body,
    },
  };
}
export function planSync(
  local: Project,
  github: Project,
  choices: Choice[] = [],
) {
  const r = local.remote!;
  const base =
    r.sha === github.remote!.sha
      ? github
      : r.synced === local.updated
        ? local
        : r.base
          ? unpack(r.base)
          : undefined;
  return reconcile(base, local, github, choices);
}
