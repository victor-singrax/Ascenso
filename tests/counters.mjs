import test from "node:test";
import assert from "node:assert/strict";
import { counters, invalidCounter } from "../src/counters.ts";
const sample = {
  key: "ui/Runs: 0",
  source: "Runs: 0",
  group: "Interface · level2",
};
const prefix = {
  key: "ui/field/Runs: ",
  source: "Runs: ",
  group: "Estatísticas",
};
test("upgrade counters without losing existing edits", () => {
  const rows = counters([
    { ...sample, target: "Tentativas: 0", note: "nota" },
    prefix,
  ]);
  assert.deepEqual(rows, [
    { ...sample, source: "Runs: {0}", target: "Tentativas: {0}", note: "nota" },
  ]);
  assert.deepEqual(counters(rows), rows);
  assert.equal(
    counters([sample, { ...prefix, target: "Tentativas: " }])[0].target,
    "Tentativas: {0}",
  );
  assert.equal(
    counters([
      { ...sample, target: "A" },
      { ...prefix, target: "B" },
    ]).length,
    2,
  );
  assert.ok(counters([{ ...sample, target: "Tentativas: 42" }])[0].review);
});
test("avoid changing fixed numbers and detect omitted values", () => {
  for (const source of [
    "Pipeworks Tier 1",
    "Bank 50 Roaches.",
    "10mm Ammo",
    "LOCKER 02",
  ])
    assert.equal(counters([{ ...sample, source }])[0].source, source);
  assert.ok(invalidCounter({ source: "Page {0}/{1}", target: "Página {0}/3" }));
  assert.ok(
    !invalidCounter({ source: "Page {0}/{1}", target: "Total {1}, atual {0}" }),
  );
});
