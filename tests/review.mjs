import test from "node:test";
import assert from "node:assert/strict";
import {
  changes,
  words,
  inconsistent,
  newer,
  layoutIndex,
} from "../src/review.ts";
test("batch keeps tags, variables and literal dollars", () => {
  const l = { target: "<color=red>Red red {red} redness</color>" };
  assert.equal(
    changes([l], "red", "$1", false, true)[0].after,
    "<color=red>$1 $1 {red} redness</color>",
  );
  assert.ok(changes([l], "Red", "{0}", true, false)[0].invalid);
  assert.equal(
    changes([{ ...l, removed: true }], "red", "x", false, false).length,
    0,
  );
});
test("glossary, duplicates and codes", () => {
  assert.deepEqual(words("<size=10>Ação {0} é</size>"), ["Ação", "é"]);
  assert.equal(
    inconsistent(
      [
        { source: "Run", target: "Correr" },
        { source: "RUN", target: "Jogar" },
      ],
      "",
    ).length,
    2,
  );
  assert.equal(
    inconsistent(
      [{ source: "Find the Core", target: "Ache o centro" }],
      "Core = Núcleo",
    ).length,
    1,
  );
});
test("updates use numeric versions", () => {
  assert.ok(newer("v0.10.0", "0.9.1"));
  assert.ok(!newer("v0.8.1", "0.8.1"));
});
test("layout recognizes localized counters and drops stale translations", () => {
  const line = { source: "Distance: {0}m", target: "Distância: {0}m" };
  const find = layoutIndex([line]);
  assert.equal(find("Distance: 12.3m", "Distância: 12,3m"), line);
  assert.ok(!find("Distance: 12.3m", "Dist.: 12,3m"));
});
