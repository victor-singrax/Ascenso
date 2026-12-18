import test from "node:test";
import assert from "node:assert/strict";
import { spellingWords } from "../src/review.ts";

test("spelling excludes source words only on their own line", () => {
  const source = "<color=red>My God Simon... what have you done? Rho";
  assert.deepEqual(spellingWords(source, "Meu Deuss Simon... WHAT have you done? Rho", "pt-BR"), ["Meu", "Deuss"]);
  assert.deepEqual(spellingWords("Other", "Simon", "pt-BR"), ["Simon"]);
  assert.deepEqual(spellingWords("Simon", "Simon", "en-US"), ["Simon"]);
});
