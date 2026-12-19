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

test("rand checks delimiters without comparing translated alternatives", () => {
  const src = "{rand:Need anything?:Good deals!}";
  assert.equal(compareCodes(src, "{rand:Precisa de algo?:Boas ofertas!}").invalid, false);
  for (const bad of ["{rand:Oi}", "{rand:A:B:C}", "{rand:A:B", "A:B", "{rand:A:B} {rand:C"]) {
    assert.equal(compareCodes(src, bad).invalid, true, bad);
  }
  assert.equal(compareCodes(src, "").invalid, false);
  assert.equal(compareCodes("{rand:A:B} {rand:C:D}", "{rand:A} {rand:B:C:D}").invalid, true);
  assert.equal(compareCodes("<b>{rand:A:B}</b> {0}", "<b>{rand:X:Y}</b>").invalid, true);
  assert.equal(compareCodes("{rand:{0}:B}", "{rand:Um:Dois}").invalid, false);
});
