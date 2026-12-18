import type { Line } from "./model";
import { compareCodes } from "./format.ts";
export const protectedParts = /(<[^>]*>|dm\{perk:[\w.-]+:|:\}|\{[^{}]*\})/gu;
export const clean = (s: string) =>
  s.replace(protectedParts, " ").replace(/\s+/gu, " ").trim();
export const wordPattern = /[\p{L}][\p{L}\p{M}]*(?:['’-][\p{L}\p{M}]+)*/gu;
export const words = (s: string) => clean(s).match(wordPattern) || [];
export function spellingWords(source: string, target: string, language: string) {
  const tokens = words(target);
  if (language.startsWith("en-")) return tokens;
  const original = new Set(words(source).map(w => w.toLowerCase()));
  return tokens.filter(w => !original.has(w.toLowerCase()));
}
const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function pattern(q: string, exact: boolean, whole: boolean) {
  const edge = "[\\p{L}\\p{M}\\d_]";
  return new RegExp(
    (whole ? "(?<!" + edge + ")" : "") +
      escape(q) +
      (whole ? "(?!" + edge + ")" : ""),
    exact ? "gu" : "giu",
  );
}
export function changes(
  lines: Line[],
  q: string,
  to: string,
  exact: boolean,
  whole: boolean,
) {
  if (!q) return [];
  const re = pattern(q, exact, whole);
  return lines.flatMap((line) => {
    const before = line.target || "";
    const after = before
      .split(protectedParts)
      .map((s, i) => (i % 2 ? s : s.replace(re, () => to)))
      .join("");
    return before !== after && !line.removed
      ? [
          {
            line,
            before,
            after,
            invalid: compareCodes(before, after).invalid || !after.trim(),
          },
        ]
      : [];
  });
}
export function inconsistent(lines: Line[], glossary: string) {
  const entries = lines
    .filter((l) => l.target?.trim() && !l.removed)
    .map((l) => ({
      l,
      s: clean(l.source).toLowerCase(),
      t: clean(l.target!).toLowerCase(),
    }));
  const variants = new Map<string, Set<string>>();
  const hits = new Map<Line, string>();
  for (const { s, t } of entries) {
    if (!s || !t) continue;
    if (!variants.has(s)) variants.set(s, new Set());
    variants.get(s)!.add(t);
  }
  const terms = new Map<string, string>();
  for (const [s, v] of variants)
    if (v.size === 1 && s.length >= 4 && s.split(" ").length <= 3)
      terms.set(s, [...v][0]);
  for (const rule of glossary.split("\n")) {
    const [a, b] = rule.split(/\s*(?:=>|→|=|:|\t)\s*/, 2);
    if (a?.trim() && b?.trim())
      terms.set(a.trim().toLowerCase(), b.trim().toLowerCase());
  }
  const index = new Map<string, { s: string; t: string; re: RegExp }[]>();
  for (const [s, t] of terms) {
    const first = words(s)[0];
    if (!first) continue;
    if (!index.has(first)) index.set(first, []);
    index.get(first)!.push({ s, t, re: pattern(s, true, true) });
  }
  for (const { l, s, t } of entries) {
    const v = variants.get(s);
    if (v && v.size > 1) {
      hits.set(l, [...v].join(" / "));
      continue;
    }
    for (const token of new Set(words(s))) {
      for (const term of index.get(token) || []) {
        term.re.lastIndex = 0;
        if (term.re.test(s) && !t.includes(term.t)) {
          hits.set(l, term.s + " → " + term.t);
          break;
        }
      }
      if (hits.has(l)) break;
    }
  }
  return [...hits];
}
export function newer(version: string, installed: string) {
  const parse = (s: string) =>
    /^v?\d+\.\d+\.\d+$/.test(s)
      ? s.replace(/^v/, "").split(".").map(Number)
      : [];
  const a = parse(version),
    b = parse(installed);
  if (!a.length || !b.length) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

// Match captured values only when both the original and translation agree.
export function layoutIndex(lines: Line[]) {
  const exact = new Map<string, Line>();
  const variable = new Map<string, Line | null>();
  const key = (s: string, t: string) =>
    JSON.stringify([s.trim().toLowerCase(), t.trim().toLowerCase()]);
  const signature = (s: string) =>
    s.replace(/\{(?:\d+|runRoaches)\}|[+-]?\d+(?:[.,]\d+)?/g, "#");
  for (const line of lines) {
    if (!line.target) continue;
    const k = key(line.source, line.target);
    exact.set(k, line);
    const sk = signature(k);
    if (variable.has(sk)) variable.set(sk, null);
    else if (/\{(?:\d+|runRoaches)\}/.test(line.source)) variable.set(sk, line);
  }
  return (source: string, target: string) => {
    const k = key(source, target);
    return exact.get(k) ?? variable.get(signature(k));
  };
}
