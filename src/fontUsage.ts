export type Use = {
  name: string;
  size: number;
  width: number;
  height: number;
  live: boolean;
};
export type SourceFont = {
  name: string;
  uses?: [string, number, number, number][];
};
const clean = (s: string) => s.replace(/\r\n/g, "\n").trim();
const slots = /\{(?:\d+|runRoaches)\}/g;
const shape = (s: string) =>
  s.replace(slots, "#").replace(/[+−-]?[0-9]+(?:[.,:][0-9]+)*/g, "#");
async function digest(s: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(s),
  );
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
export async function findUsage(
  source: string,
  fonts: SourceFont[],
  raw: string,
) {
  const text = clean(source),
    dynamic = text !== text.replace(slots, "#");
  const choices: Use[] = [];
  function add(u: Use) {
    if (
      !fonts.some((f) => f.name === u.name) ||
      ![u.size, u.width, u.height].every((v) => Number.isFinite(v) && v >= 0)
    )
      return;
    if (
      !choices.some(
        (v) =>
          v.name === u.name &&
          v.size === u.size &&
          v.width === u.width &&
          v.height === u.height,
      )
    )
      choices.push(u);
  }
  if (raw) {
    const hash = await digest(text),
      pattern = dynamic ? await digest(shape(text)) : null;
    for (const line of raw.split("\n").reverse()) {
      if (!line) continue;
      try {
        const d = JSON.parse(line);
        if (d.hash === hash || (dynamic && d.pattern === pattern))
          add({
            name: d.name,
            size: d.size,
            width: d.width,
            height: d.height,
            live: true,
          });
      } catch {}
    }
  }
  for (const f of fonts)
    for (const [original, size, width, height] of f.uses || []) {
      const s = clean(original);
      if (s === text || (dynamic && shape(s) === shape(text)))
        add({ name: f.name, size, width, height, live: false });
    }
  return choices;
}
