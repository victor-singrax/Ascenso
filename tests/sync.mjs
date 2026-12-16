// node --experimental-strip-types --test tests/sync.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { reconcile, summary } from "../src/reconcile.ts";
const project = (patch = {}) => ({
  name: "WK",
  language: "pt-BR",
  glossary: "",
  lines: [{ key: "1", group: "Menu", source: "Play", ...patch }],
});
test("merge independent fields, including notes", () => {
  const result = reconcile(
    project(),
    project({ note: "contexto" }),
    project({ target: "Jogar" }),
  );
  assert.deepEqual(
    result.project,
    project({ note: "contexto", target: "Jogar" }),
  );
  assert.equal(result.conflicts.length, 0);
});
test("both choices preserve nonconflicting fields", () => {
  const args = [
    project(),
    project({ target: "Aqui", star: true }),
    project({ target: "Lá", note: "nota" }),
  ];
  for (const side of ["local", "github"]) {
    const result = reconcile(...args, [side]);
    assert.equal(result.conflicts.length, 1);
    assert.deepEqual(
      result.project,
      project({
        target: side === "local" ? "Aqui" : "Lá",
        note: "nota",
        star: true,
      }),
    );
  }
});
test("review translations written against an older source", () => {
  assert.ok(
    reconcile(
      project(),
      project({ source: "Start" }),
      project({ target: "Jogar" }),
    ).project.lines[0].review,
  );
});
test("legacy backup without common ancestor requires a decision", () => {
  assert.equal(
    reconcile(undefined, project({ target: "A" }), project({ target: "B" }))
      .conflicts.length,
    1,
  );
});
test("do not discard edits on delete", () => {
  assert.equal(
    reconcile(project(), { ...project(), lines: [] }, project({ target: "B" }))
      .conflicts.length,
    1,
  );
});
test("commit counts only new and modified lines", () => {
  assert.equal(
    summary(
      project(),
      project({ target: "Jogar" }),
      (l) => l.group,
      () => true,
    ),
    "1 tradução adicionada (Menu ×1)",
  );
});
