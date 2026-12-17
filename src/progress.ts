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
  const pt = /^pt(-|$)/i.test(p.language);
  const cats = [...summarize(p.lines.filter(l => !l.removed && playerLine(l))).values()];
  const total = cats.reduce((n,c) => n+c.total,0);
  const done = cats.reduce((n,c) => n+c.done,0);
  const review = cats.reduce((n,c) => n+c.review,0);
  const complete = cats.filter(c => c.done === c.total).length;
  const label = (c: typeof cats[number]) => plain(pt || c.custom || !Object.hasOwn(english,c.name)
    ? c.name : english[c.name as keyof typeof english]);
  cats.sort((a,b) => label(a).localeCompare(label(b),pt ? "pt" : "en"));
  return [
    "## 🌐 " + plain(p.name) + " · " + plain(languages[p.language] || languageName(p.language)),
    "",
    meter(done,total) + "　" + (pt ? "**"+done+" de "+total+" textos traduzidos**" : "**"+done+" of "+total+" entries translated**"),
    "",
    pt ? `**${total-done}** pendentes　·　**${review}** para revisão　·　**${complete}/${cats.length}** categorias traduzidas`
       : `**${total-done}** remaining　·　**${review}** flagged for review　·　**${complete}/${cats.length}** categories translated`,
    "",
    pt ? "| Categoria | Progresso | Traduzidos | Revisão |" : "| Category | Progress | Translated | Review |",
    "| :--- | :--- | ---: | ---: |",
    ...cats.map(c => `| ${c.done===c.total ? "🟢" : c.done ? "🔵" : "⚪"} ${label(c)} | ${meter(c.done,c.total)} | ${c.done} / ${c.total} | ${c.review} |`),
    "",
    (pt ? "_Progresso atualizado por " : "_Progress tracked by ")+"[Ascenso](https://github.com/victor-singrax/Ascenso)._",
  ].join("\n");
}
export async function publishProgress(p: Project) {
  const r = p.remote!;
  await invoke("cloud", {action:"progress", owner:r.owner, repo:r.repo,
    private:r.private ?? true, sha:r.sha, body:progress(p), message:"Update translation progress"});
}
