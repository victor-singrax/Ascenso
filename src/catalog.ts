import { area } from "./areas";
import rules from "../catalog.json";
import type { Line } from "./model";

const hidden = new RegExp(rules.exclude.join("|"), "i");
function fingerprint(text: string) {
  let value = 2166136261;
  for (const byte of new TextEncoder().encode(text))
    value = Math.imul(value ^ byte, 16777619);
  return (value >>> 0).toString(16);
}
const literalGroups: Record<string, string> = rules.literals;
export const optionalCategory = "Não confirmadas / Não traduzir";
const optionalKeys = new Set(rules.unconfirmedKeys);
const optionalIds = new Set(rules.unconfirmed);
export function unconfirmed(line: Line) {
  return !playerLine(line) && (line.key.startsWith("ui/literal/")
    ? optionalIds.has(fingerprint(line.key.slice("ui/literal/".length)))
    : optionalKeys.has(fingerprint(line.key)));
}
const labels: Record<string, string> = rules.groupNames;
const visibility = new WeakMap<Line, boolean>();

// Apply the scanner rules to projects saved by earlier releases as well.
export function playerLine(line: Line) {
  const cached = visibility.get(line);
  if (cached !== undefined) return cached;
  const code =
    line.key.startsWith("ui/literal/") || line.group === "Código · conferir";
  const text = line.source
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const allowed =
    (!code ||
      Object.hasOwn(
        literalGroups,
        fingerprint(
          line.key.startsWith("ui/literal/")
            ? line.key.slice("ui/literal/".length)
            : line.source,
        ),
      )) &&
    !/^(?:console|command console|developer console|debug|comandos|diagnósticos)$/i.test(
      line.group,
    ) &&
    !(line.group === "Modos" && / (test|playtest)$/i.test(text)) &&
    !hidden.test(text);
  visibility.set(line, allowed);
  return allowed;
}
const origins = new WeakMap<Line, string>();
export function origin(line: Line) {
  const cached = origins.get(line);
  if (cached) return cached;
  const name = unconfirmed(line) ? optionalCategory : area(sourceGroup(line), line.source);
  origins.set(line, name);
  return name;
}
function sourceGroup(line: Line) {
  if (line.key.startsWith("ui/literal/") || line.group === "Código · conferir")
    return (
      literalGroups[
        fingerprint(
          line.key.startsWith("ui/literal/")
            ? line.key.slice("ui/literal/".length)
            : line.source,
        )
      ] || "Avisos"
    );
  return Object.hasOwn(labels, line.group) ? labels[line.group] : line.group;
}
const ui = [
  "Créditos",
  "Menu e progresso",
  "Configurações",
  "Controles",
  "Pausa e partida",
  "Interface",
  "Tutoriais",
  "Controles e interface",
  "Avisos",
  "Interface • avisos",
  "Confirmações",
  "Interface de desafios",
  "Interações",
  "QuietOS",
];
const narrative = [
  "Bilhetes",
  "Documentos",
  "Gravações",
  "Comunicados",
  "Mother",
  "Registros de armazenamento",
  "Mensagens",
  "Mensagens animadas",
  "Eventos",
  "Portas gravadas",
  "Mercador de baratas",
  "Baratas",
  "Legendas de sons",
  "Núcleo",
];
const gameplay = [
  "Objetivos",
  "Dicas",
  "Desafios",
  "Itens",
  "Descrições de itens",
  "Vantagens",
  "Modos",
  "Itens e criaturas",
  "Regiões",
  "Fases",
  "Mensagens de morte",
  "Contadores",
  "Solar Knight",
  "Impressora",
  "Impressora de itens",
];
const progress = [
  "Recompensas",
  "Desbloqueios",
  "Melhorias",
  "Amuletos",
  "Loja",
  "Conquistas",
  "Classificação",
  "Estatísticas",
  "Anúncios de loja",
  "Cosméticos",
];
const priority = [
  "Menu e progresso",
  "Configurações",
  "Controles",
  "Pausa e partida",
  "Interface",
  "Tutoriais",
  "Objetivos",
  "Dicas",
  "Avisos",
  "Interações",
  "Descrições de itens",
  "Itens",
  "Vantagens",
  "Mensagens de morte",
  "Modos",
  "Desbloqueios",
  "Melhorias",
  "Legendas de sons",
  "Comunicados",
  "Gravações",
  "Documentos",
  "Bilhetes",
];
const topics: Record<string, string[]> = {
  "Interface e controles": ui,
  "Narrativa e áudio": narrative,
  Jogabilidade: gameplay,
  "Progressão e loja": progress,
};
export const orderOptions = [
  "Prioridade para jogar",
  "Mais linhas",
  "Menos linhas",
  "Interface primeiro",
  "Narrativa primeiro",
  "Jogabilidade primeiro",
  "Mais pendências",
  "Mais revisões",
  "Maior progresso",
  "Menor progresso",
  "Mais palavras",
  "Menos palavras",
  "Nome A–Z",
  "Nome Z–A",
  "Ordem de origem",
];
export const topicOptions = [
  "Todas",
  ...Object.keys(topics),
  "Personalizadas",
  "Outras",
];
export const stateOptions = [
  "Qualquer progresso",
  "Com pendências",
  "Não iniciadas",
  "Em andamento",
  "Concluídas",
  "Para revisar",
  "Com favoritos",
];
export const defaults = {
  order: orderOptions[0],
  topic: topicOptions[0],
  state: stateOptions[0],
};
export type Preferences = typeof defaults;
export function preferences(id: string): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem("categories." + id) || "{}");
    return {
      order: orderOptions.includes(value.order) ? value.order : defaults.order,
      topic: topicOptions.includes(value.topic) ? value.topic : defaults.topic,
      state: stateOptions.includes(value.state) ? value.state : defaults.state,
    };
  } catch {
    return defaults;
  }
}
export type Category = {
  name: string;
  total: number;
  done: number;
  review: number;
  stars: number;
  words: number;
  custom: boolean;
};
const sizes = new WeakMap<Line, number>();
export function summarize(lines: Line[]) {
  const cats = new Map<string, Category>();
  for (const l of lines) {
    const name = l.category || origin(l);
    const c = cats.get(name) || {
      name,
      total: 0,
      done: 0,
      review: 0,
      stars: 0,
      words: 0,
      custom: false,
    };
    c.total++;
    if (l.target?.trim()) c.done++;
    if (l.review) c.review++;
    if (l.star) c.stars++;
    if (l.category && l.category !== origin(l)) c.custom = true;
    if (!sizes.has(l))
      sizes.set(
        l,
        l.source.replace(/<[^>]+>/g, " ").match(/\S+/g)?.length || 0,
      );
    c.words += sizes.get(l)!;
    cats.set(name, c);
  }
  return cats;
}
function matches(c: Category, p: Preferences) {
  const topic =
    Object.entries(topics).find(([, names]) => names.includes(c.name))?.[0] ||
    "Outras";
  if (
    p.topic === "Personalizadas"
      ? !c.custom
      : p.topic !== "Todas" && topic !== p.topic
  )
    return false;
  switch (p.state) {
    case "Com pendências":
      return c.done < c.total;
    case "Não iniciadas":
      return !c.done;
    case "Em andamento":
      return c.done > 0 && c.done < c.total;
    case "Concluídas":
      return c.done === c.total;
    case "Para revisar":
      return c.review > 0;
    case "Com favoritos":
      return c.stars > 0;
    default:
      return true;
  }
}
function score(c: Category, order: string) {
  const rank = (arr: string[]) =>
    arr.includes(c.name) ? arr.indexOf(c.name) : arr.length;
  switch (order) {
    case "Prioridade para jogar":
      return rank(priority);
    case "Mais linhas":
      return -c.total;
    case "Menos linhas":
      return c.total;
    case "Mais palavras":
      return -c.words;
    case "Menos palavras":
      return c.words;
    case "Interface primeiro":
      return rank(ui);
    case "Narrativa primeiro":
      return rank(narrative);
    case "Jogabilidade primeiro":
      return rank(gameplay);
    case "Mais pendências":
      return c.done - c.total;
    case "Mais revisões":
      return -c.review;
    case "Maior progresso":
      return -c.done / c.total;
    case "Menor progresso":
      return c.done / c.total;
    default:
      return 0;
  }
}
export function organize(cats: Map<string, Category>, prefs: Preferences) {
  const result = [...cats.values()].filter((c) => matches(c, prefs));
  if (prefs.order === "Ordem de origem") return result;
  return result.sort(
    (a, b) =>
      score(a, prefs.order) - score(b, prefs.order) ||
      a.name.localeCompare(b.name, "pt-BR") *
        (prefs.order === "Nome Z–A" ? -1 : 1),
  );
}
