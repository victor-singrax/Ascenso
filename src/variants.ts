import type { Project } from "./model";

// All lines participate, including archived entries that may be restored later.
export function promoteVariant(p: Project, names: string[], next: string) {
  if (!next || !names.includes(next)) throw Error("Invalid replacement variant");
  const variantNames = names.filter(n => n !== next);
  const lines = p.lines.map(line => {
    const promoted = line.variants?.[next];
    if (!promoted) return line;
    const variants = {...line.variants};
    delete variants[next];
    const previous = line.target ?? "";
    if (promoted.text !== previous) {
      for (const n of variantNames) {
        // Freeze inherited wording only where promotion would change it.
        if (!variants[n]) {
          variants[n] = {text: previous, author: line.author || "", base: promoted.text};
        }
      }
    }
    return {...line, target: promoted.text, author: promoted.author, variants};
  });
  return {baseName: next, variantNames, lines};
}
