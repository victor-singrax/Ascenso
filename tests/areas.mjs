import assert from "node:assert/strict";
import { area } from "../src/areas.ts";

for (const [source, expected, groups] of [
  ["Best Time: N/A", "Estatísticas", ["Menu e progresso", "Estatísticas"]],
  ["Best Time: {0}", "Estatísticas", ["Interface e tutoriais", "Estatísticas"]],
  ["Controls ", "Controles", ["Menu e progresso", "Configurações"]],
  ["Jump", "Controles", ["Controles e interface", "Controles"]],
  ["<size=20>TEST</size>\n<color=grey>Unlocked</color>", "Desbloqueios", ["Menu e progresso", "Desbloqueios"]],
  ["<size=20>Fonts:</size>\n<color=grey>Example", "Créditos", ["Menu e progresso"]],
  ["LESSON #01 - STAMINA", "Tutoriais", ["Interface e tutoriais"]],
  ["Blink Eyes Added to Vendors", "Desbloqueios", ["Itens", "Desbloqueios"]],
  ["Jump", "Documentos", ["Documentos"]],
]) {
  for (const group of groups) assert.equal(area(group, source), expected, source);
}
