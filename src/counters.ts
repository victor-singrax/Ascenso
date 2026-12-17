import type { Line } from "./model";
const examples = new Map([
  ["<color=grey>BANK 50 ROACHES</color>\n<color=grey>30/60</color>",
   "<color=grey>BANK {0} ROACHES</color>\n<color=grey>{1}/{2}</color>"],
  ["2 DEATHS - 1/2 SCORE", "{0} DEATHS - {1}/{2} SCORE"],
  ["Shimmer Color\n<color=grey>Standard (1/9)", "Shimmer Color\n<color=grey>Standard ({0}/{1})"],
  ["<color=red><size=24>Score: 6969</size></color>\n<color=yellow>Distance: 100.62m</color>\nRun Playtime: 69:69:69:69\nSpeed: 69m/s",
   "<color=red><size=24>Score: {0}</size></color>\n<color=yellow>Distance: {1}m</color>\nRun Playtime: {2}\nSpeed: {3}m/s"],
  ["Page 1/3", "Page {0}/{1}"],
  ["Material: 0/5", "Material: {0}/{1}"],
  ["Cost:3 Bank:0", "Cost:{0} Bank:{1}"],
  ["Cost:3 Bank:5 ", "Cost:{0} Bank:{1} "],
  ["Roaches: 5\nCost: 3", "Roaches: {0}\nCost: {1}"],
  ["<color=yellow>0/1 Disks", "<color=yellow>{0}/{1} Disks"],
  ["COST: 5", "COST: {0}"],
  ["COST: 15", "COST: {0}"],
  ["COST: 5R", "COST: {0}R"],
  ["REWARD: 2R", "REWARD: {0}R"],
  ["Lives: 3", "Lives: {0}"],
]);
const units = (prefix: string) =>
  /^(Best Distance|Highest Ascent|Total Climbed|Distance Climbed|Distance|Death Height):/.test(
    prefix,
  )
    ? " Meters"
    : /^(Average Travel Speed|Average Speed|Speed|Average Ascent Rate):/.test(
          prefix,
        )
      ? " m/s"
      : "";
const variable = /\{(?:\d+|runRoaches)\}/g;
export function invalidCounter(row: Line) {
  const slots = (s: string) => (s.match(variable) || []).sort().join("|");
  return (
    !!row.target?.trim() &&
    !!slots(row.source) &&
    slots(row.source) !== slots(row.target)
  );
}
export function convert(l: Line): Line {
  if (!l.key.startsWith("ui/") || l.source.match(variable)) return l;
  const s = l.source;
  const prefix =
    (l.group === "Estatísticas" || s === "Run Playtime: ") && /: *$/.test(s);
  let source = examples.get(s);
  if (prefix) source = s + "{0}" + units(s);
  else if (/^[A-Za-z ]+: (0|00:00)( Meters| m\/s)?$/.test(s))
    source = s.replace(/00:00|0/, "{0}");
  else if (/^(Regions|Palette|White Knuckle) \(0\/\d+\)$/.test(s))
    source = s.replace(/\d+\/\d+/, "{0}/{1}");
  if (!source) return l;
  const next = { ...l, source };
  if (l.target?.trim() && !l.target.match(variable)) {
    if (prefix) {
      if (!/\d/.test(l.target))
        next.target = l.target.trimEnd() + " {0}" + units(s);
      else if (/^[^0-9]*0\s*$/.test(l.target))
        next.target = l.target.trimEnd().replace(/0$/, "{0}") + units(s);
      if (units(s) === " Meters") next.review = true;
    } else {
      // Match sample values only outside formatting tags (e.g. size=24).
      const digits = /\d+(?:[.,:]\d+)*(?![0-9]|[^<>\n]*>)/g;
      const tokens = s.match(digits) ?? [];
      let i = 0;
      if (JSON.stringify(tokens) === JSON.stringify(l.target.match(digits)))
        next.target = l.target.replace(digits, () => "{" + i++ + "}");
    }
  }
  if (invalidCounter(next)) {
    next.review = true;
    next.old = l.old || s;
  }
  return next;
}
// Retain the original keys for rescans. Collapse unused copies of the same UI counter.
export function counters(lines: Line[]) {
  const rows = lines.map(convert);
  const first = new Map<string, Line>();
  const edited = (l: Line) =>
    l.target || l.note || l.star || l.category || l.review || l.old;
  for (const row of rows) {
    if (
      !row.key.startsWith("ui/") ||
      row.removed ||
      !row.source.match(variable)
    )
      continue;
    const prev = first.get(row.source);
    if (!prev || (!edited(prev) && edited(row))) first.set(row.source, row);
  }
  return rows.filter(
    (row) =>
      !row.key.startsWith("ui/") ||
      row.removed ||
      edited(row) ||
      !first.has(row.source) ||
      row === first.get(row.source),
  );
}
