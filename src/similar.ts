import type { Line } from "./model";

export function plain(s: string) {
  return s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[a-z#][^<>\n]*>/gi, "")
    .replace(/\{[^{}\n]*\}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function profile(source: string) {
  const text = plain(source).toLowerCase().normalize("NFC");
  const grams = new Map<string, number>();
  for (let i = 1; i < text.length; i++) {
    const pair = text.slice(i - 1, i + 1);
    grams.set(pair, (grams.get(pair) ?? 0) + 1);
  }
  return { text, grams };
}
type Profile = ReturnType<typeof profile>;
const cache = new WeakMap<Line, Profile>();
function get(l: Line) {
  let v = cache.get(l);
  if (!v) {
    v = profile(l.source);
    cache.set(l, v);
  }
  return v;
}
// Multiset Dice similarity. Repeated characters count only as often as they occur in both.
function score(a: Profile, b: Profile) {
  if (a.text === b.text) return 1;
  const total = a.text.length + b.text.length - 2;
  if (2 * (Math.min(a.text.length, b.text.length) - 1) < 0.7 * total) return 0;
  let overlap = 0;
  for (const [pair, n] of b.grams)
    overlap += Math.min(n, a.grams.get(pair) ?? 0);
  return (2 * overlap) / total;
}
export function similar(source: string, lines: Line[]) {
  const a = profile(source);
  if (!/\p{L}/u.test(a.text)) return [];
  return lines
    .flatMap((line) => {
      if (line.removed) return [];
      const b = get(line),
        ratio = score(a, b);
      if (ratio < 0.7) return [];
      return [
        {
          line,
          percent:
            a.text === b.text ? 100 : Math.min(99, Math.round(ratio * 100)),
        },
      ];
    })
    .sort((a, b) => b.percent - a.percent);
}
