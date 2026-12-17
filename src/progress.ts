import { categoryNames } from "./reportCategories";
import { reportLocale } from "./reportLocale";
import { invoke } from "@tauri-apps/api/core";
import { playerLine, summarize } from "./catalog";
import { languageName, languages, type Project } from "./model";
import english from "./en.json";

function plain(s: string) {
  return s.replace(/\s+/g, " ").trim().replace(/[&<>|\\*_~`[\]@#!]/g, c => "&#" + c.charCodeAt(0) + ";");
}
function meter(done: number, total: number) {
  const ratio = total ? done / total : 0;
  const n = ratio === 1 ? 12 : Math.floor(12 * ratio);
  return "`" + "█".repeat(n) + "░".repeat(12 - n) + "` **" +
    (Math.floor(1000 * ratio) / 10) + "%**";
}
export function progress(p: Project) {
  const t = reportLocale(p.language, p.remote?.createdByAscenso);
  const pt = t.locale.startsWith("pt");
  const names = categoryNames(t.locale);
  const cats = [...summarize(p.lines.filter(l => !l.removed && playerLine(l))).values()];
  const total = cats.reduce((n,c) => n+c.total,0);
  const done = cats.reduce((n,c) => n+c.done,0);
  const review = cats.reduce((n,c) => n+c.review,0);
  const complete = cats.filter(c => c.done === c.total).length;
  const label = (c: typeof cats[number]) => plain(pt || c.custom
    ? c.name : names.get(c.name) ?? (Object.hasOwn(english,c.name) ? english[c.name as keyof typeof english] : c.name));
  cats.sort((a,b) => label(a).localeCompare(label(b),t.locale));
  return [
    "## 🌐 " + plain(p.name) + " · " + plain(languages[p.language] || languageName(p.language)),
    "",
    `![${t.progress}](https://img.shields.io/badge/${encodeURIComponent(t.translated.replace(/-/g,"--"))}-${total?Math.floor(100*done/total):0}%25-${done===total&&total?"2da44e":"287ac2"})`,
    "",
    t.intro,
    "",
    meter(done,total) + "　**" + t.translated + " " + done + " / " + total + "**",
    "",
    `${t.remaining} **${total-done}**　·　${t.review} **${review}**　·　${t.completed} **${complete}/${cats.length}**`,
    "",
    `| ${t.category} | ${t.progress} | ${t.translated} | ${t.review} |`,
    "| :--- | :--- | ---: | ---: |",
    ...cats.map(c => `| ${c.done===c.total ? "🟢" : c.done ? "🔵" : "⚪"} ${label(c)} | ${meter(c.done,c.total)} | ${c.done} / ${c.total} | ${c.review} |`),
  ].join("\n");
}
export async function publishProgress(p: Project) {
  const r = p.remote!;
  await invoke("cloud", {action:"progress", accountName:r.account||r.owner, owner:r.owner, repo:r.repo,
    private:r.private ?? true, sha:r.sha, body:progress(p), message:"Update translation progress"});
}
