export function codes(text: string) {
  return (
    text.match(
      /dm\{perk:[\w.-]+:|:\}|\{[\/^]%?[\w.-]+\}|<\/?(?:[a-zA-Z#][^<>\n]*)>|\{(?:\d+|%?[A-Za-z_][\w.-]*)(?:[,:][^}\n]*)?\}/g,
    ) ?? []
  );
}
function difference(a: string[], b: string[]) {
  const counts = new Map<string, number>();
  for (const token of b) counts.set(token, (counts.get(token) || 0) + 1);
  return a.filter((token) => {
    const count = counts.get(token) || 0;
    if (!count) return true;
    counts.set(token, count - 1);
    return false;
  });
}
export function compareCodes(source: string, target = "") {
  const original = codes(source),
    translated = codes(target);
  const missing = difference(original, translated),
    extra = difference(translated, original);
  // Positional variables can move when the target language requires it.
  const tags = (tokens: string[]) =>
    tokens.filter((k) => k.startsWith("<")).join("\n");
  const order =
    !missing.length && !extra.length && tags(original) !== tags(translated);
  return {
    original,
    missing,
    extra,
    order,
    invalid: !!target.trim() && !!(missing.length || extra.length || order),
  };
}
