import type { Line } from "./model";
export function attributed(line: Line, target: string, name: string) {
  if ((line.target ?? "") === target) return line;
  return {
    ...line,
    target,
    author: target.trim() ? name.trim() || undefined : undefined,
  };
}
export function repository(text: string, login: string) {
  const path = text
    .trim()
    .replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/i, "");
  const parts = path.split("/");
  if (parts.length === 1) parts.unshift(login);
  if (
    parts.length !== 2 ||
    !/^[a-z0-9-]{1,39}$/i.test(parts[0]) ||
    !/^[-\w][.\w-]{0,99}$/.test(parts[1])
  )
    return;
  return { owner: parts[0], repo: parts[1] };
}
export type Table = Record<string, string>;
export function delta(old: Table, next: Table) {
  const added: string[] = [],
    changed: string[] = [],
    removed: string[] = [];
  for (const key of Object.keys(next)) {
    if (!Object.hasOwn(old, key)) added.push(key);
    else if (old[key] !== next[key]) changed.push(key);
  }
  for (const key of Object.keys(old))
    if (!Object.hasOwn(next, key)) removed.push(key);
  return {
    added,
    changed,
    removed,
    counts: [added.length, changed.length, removed.length],
  };
}
export function matches(lines: Line[]) {
  const clean = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ");
  const shape = (s: string) =>
    s.replace(/\{(?:\d+|runRoaches)\}|[+−-]?\d+(?:[.,:]\d+)*/g, "#");
  const map = new Map<string, Line[]>();
  for (const l of lines) {
    const key = clean(l.source);
    for (const k of new Set([key, shape(key)])) {
      if (k !== key && !l.source.includes("{")) continue;
      const bucket = map.get(k) || [];
      bucket.push(l);
      map.set(k, bucket);
    }
  }
  return (s: string) => map.get(clean(s)) || map.get(shape(clean(s))) || [];
}
export function terms(glossary: string) {
  const map = new Map<string, string>();
  for (const line of glossary.split("\n")) {
    const [k, ...v] = line.split("="),
      value = v.join("=").trim();
    if (k.trim() && value) map.set(k.trim().toLowerCase(), value);
  }
  return map;
}
export function differences(a: string, b: string) {
  let start = 0,
    end = 0;
  const x = [...a],
    y = [...b],
    n = Math.min(x.length, y.length);
  while (start < n && x[start] === y[start]) start++;
  while (end < n - start && x[x.length - 1 - end] === y[y.length - 1 - end])
    end++;
  return [x, y].map((s) => [
    s.slice(0, start).join(""),
    s.slice(start, s.length - end).join(""),
    s.slice(s.length - end).join(""),
  ]);
}

export function teamStats(lines: Line[]) {
  const people = new Map<
    string,
    { name: string; count: number; review: number }
  >();
  let total = 0;
  for (const line of lines) {
    if (line.removed || !line.target?.trim()) continue;
    const name = line.author?.trim() || "";
    const person = people.get(name) ?? { name, count: 0, review: 0 };
    person.count++;
    if (line.review) person.review++;
    people.set(name, person);
    total++;
  }
  const rows = [...people.values()].sort(
    (a, b) =>
      Number(!a.name) - Number(!b.name) ||
      b.count - a.count ||
      a.name.localeCompare(b.name),
  );
  return { rows, total, participants: people.size - Number(people.has("")) };
}
