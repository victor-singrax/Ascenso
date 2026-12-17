import type { Project, Line } from "./model";
export type Conflict = { label: string; local: string; github: string };
export type Choice = "local" | "github";
const labels = {
  source: "Original",
  group: "Grupo",
  target: "Tradução",
  note: "Nota",
  category: "Categoria",
  star: "Favorito",
  review: "Revisão",
  old: "Original anterior",
  removed: "Arquivada",
  name: "Nome",
  language: "Idioma",
  glossary: "Glossário",
};
const fields = [
  "source",
  "group",
  "target",
  "note",
  "category",
  "star",
  "review",
  "old",
  "removed",
] as const;
function same(a?: Line, b?: Line) {
  return a === b || (!!a && !!b && a.author === b.author && fields.every((k) => a[k] === b[k]));
}
export function reconcile(
  base: Project | undefined,
  local: Project,
  github: Project,
  choices: Choice[] = [],
) {
  const conflicts: Conflict[] = [];
  function choose<T>(label: string, b: T, l: T, g: T): T {
    if (l === g || (base && g === b)) return l;
    if (base && l === b) return g;
    const display = (v: unknown) =>
      label.startsWith("PNG · ") && typeof v === "string"
        ? `PNG · ${Math.ceil(v.length * 0.75 / 1024)} KiB`
        :
      label.startsWith("Font · ") && typeof v === "string"
        ? JSON.parse(v).file
        : typeof v === "boolean"
          ? v
            ? "Sim"
            : "Não"
          : typeof v === "object"
            ? JSON.stringify(v)
            : String(v ?? "—");
    const index =
      conflicts.push({ label, local: display(l), github: display(g) }) - 1;
    return choices[index] === "github" ? g : l;
  }
  const index = (p?: Project) => new Map(p?.lines.map((l) => [l.key, l]));
  const b = index(base),
    l = index(local),
    g = index(github);
  const lines: Line[] = [];
  for (const key of new Set([...l.keys(), ...g.keys()])) {
    const x = b.get(key),
      y = l.get(key),
      z = g.get(key);
    if (y && z && y.target === z.target && y.author !== z.author) {
      // Identical concurrent wording converges on the already published attribution.
      if (fields.every(k => y[k] === z[k])) { lines.push(z); continue; }
    }
    if (same(y, z) || (base && same(x, z))) {
      if (y) lines.push(y);
      continue;
    }
    if (base && same(x, y)) {
      if (z) lines.push(z);
      continue;
    }
    if (!y || !z) {
      const kept = choose(key, x, y, z);
      if (kept) lines.push(kept);
      continue;
    }
    const row = { ...y };
    for (const k of fields) {
      const who = k === "target" ? " · " + (y.author || "Local") + " ↔ " + (z.author || "GitHub") : "";
      const value = choose(y.source + " · " + labels[k] + who, x?.[k], y[k], z[k]);
      if (k === "target") {
        const author = value === z.target ? z.author : y.author;
        if (value && author) row.author = author;
        else delete row.author;
      }
      if (value === undefined) delete row[k];
      else Object.assign(row, { [k]: value });
    }
    if (
      row.target &&
      ((row.target === y.target && row.source !== y.source) ||
        (row.target === z.target && row.source !== z.source))
    )
      row.review = true;
    lines.push(row);
  }
  const project = { ...local, lines };
  for (const k of ["name", "language", "glossary"] as const)
    project[k] = choose(labels[k], base?.[k], local[k], github[k])!;
  if (local.images || github.images || base?.images) {
    project.images = {};
    for (const name of new Set([
      ...Object.keys(local.images || {}),
      ...Object.keys(github.images || {}),
      ...Object.keys(base?.images || {}),
    ])) {
      const v = choose(
        "PNG · " + name,
        base?.images?.[name],
        local.images?.[name],
        github.images?.[name],
      );
      if (v) project.images[name] = v;
    }
  }
  if (local.fonts || github.fonts || base?.fonts) {
    project.fonts = {};
    for (const name of new Set([
      ...Object.keys(local.fonts || {}),
      ...Object.keys(github.fonts || {}),
      ...Object.keys(base?.fonts || {}),
    ])) {
      const v = choose(
        "Font · " + name,
        base?.fonts?.[name],
        local.fonts?.[name],
        github.fonts?.[name],
      );
      if (v) project.fonts[name] = v;
    }
  }
  const changed =
    JSON.stringify(project.images || {}) !== JSON.stringify(github.images || {}) ||
    JSON.stringify(project.fonts || {}) !==
      JSON.stringify(github.fonts || {}) ||
    project.name !== github.name ||
    project.language !== github.language ||
    project.glossary !== github.glossary ||
    lines.length !== g.size ||
    lines.some((row) => !same(row, g.get(row.key)));
  return { project, conflicts, changed };
}
export function summary(
  before: Project | undefined,
  after: Project,
  category: (l: Line) => string,
  visible: (l: Line) => boolean,
) {
  const old = new Map(before?.lines.map((l) => [l.key, l]));
  const counts = new Map<string, Map<string, number>>();
  function add(kind: string, row: Line) {
    if (!visible(row)) return;
    const map = counts.get(kind) ?? new Map<string, number>();
    const name = category(row).replace(/\s+/g, " ").slice(0, 64);
    map.set(name, (map.get(name) || 0) + 1);
    counts.set(kind, map);
  }
  for (const row of after.lines) {
    const prev = old.get(row.key);
    old.delete(row.key);
    if (same(prev, row)) continue;
    if (row.removed && !prev?.removed) add("line removed", row);
    else if (row.target?.trim() && !prev?.target?.trim())
      add("translation added", row);
    else if (!prev) add("line added", row);
    else add("line changed", row);
  }
  for (const row of old.values()) add("line removed", row);
  const parts = Array.from(counts, ([kind, m]) => {
    const n = [...m.values()].reduce((a, b) => a + b, 0);
    const label = n === 1 ? kind : kind.replace(" ", "s ");
    const categories = Array.from(m, ([name, num]) => name + " ×" + num);
    return `${n} ${label} (${categories.join(", ")})`;
  });
  if (before?.glossary !== after.glossary && (before || after.glossary))
    parts.push("Glossary updated");
  const active = after.lines.filter((line) => !line.removed && visible(line));
  const translated = active.filter((line) => line.target?.trim()).length;
  const percent = active.length
    ? Number(((translated / active.length) * 100).toFixed(2))
    : 0;
  const changes = parts.join(" · ") || "Project updated";
  return `${changes} · Progress: ${percent}% (${translated}/${active.length})`;
}
