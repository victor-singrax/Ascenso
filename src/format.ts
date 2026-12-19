// The alternatives are translatable. Keep only the delimiters of each rand block.
function randStructure(text: string, blocks: string[]) {
  let result = "", start = 0;
  for (;;) {
    const at = text.indexOf("{rand:", start);
    if (at < 0) return result + text.slice(start);
    result += text.slice(start, at);
    let depth = 1, count = 1;
    start = at + 6;
    while (start < text.length && depth) {
      const char = text[start++];
      if (char === "{") depth++;
      else if (char === "}") depth--;
      else if (char === ":") count++;
    }
    blocks.push("{rand" + ":…".repeat(count) + (depth ? "" : "}"));
    result += " ";
  }
}

export function codes(text: string) {
  const blocks: string[] = [];
  if (text.includes("{rand:")) text = randStructure(text, blocks);
  const other: string[] = (
    text.match(
      /dm\{perk:[\w.-]+:|:\}|\{[\/^]%?[\w.-]+\}|<\/?(?:[a-zA-Z#][^<>\n]*)>|\{(?:\d+|%?[A-Za-z_][\w.-]*)(?:[,:][^}\n]*)?\}/g,
    ) ?? []
  );
  return other.concat(blocks);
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
