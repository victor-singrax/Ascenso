import test from "node:test";
import assert from "node:assert/strict";
import { compareCodes } from "../src/format.ts";
test("formatting, repeated placeholders and controls", () => {
  const a = "<size=24><u>Thanks</u></size> {Hand-Left} {0} {0}";
  assert.equal(compareCodes(a).invalid, false);
  assert.equal(compareCodes(a, a.replace("Thanks", "Obrigado")).invalid, false);
  assert.deepEqual(compareCodes(a, "Obrigado").missing, [
    "<size=24>",
    "<u>",
    "</u>",
    "</size>",
    "{Hand-Left}",
    "{0}",
    "{0}",
  ]);
  assert.equal(
    compareCodes(a, a.replace("</u></size>", "</size></u>")).order,
    true,
  );
  assert.equal(compareCodes("{0} {1}", "{1} {0}").invalid, false);
  assert.deepEqual(compareCodes("Hello", "<b>Oi").extra, ["<b>"]);
});
