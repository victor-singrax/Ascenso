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
    "1 translation added (Menu ×1) · Progress: 100% (1/1)",
  );
});

test("commit progress excludes archived and hidden lines", () => {
  const done = project({ target: "Jogar" }).lines[0];
  const after = {
    ...project(),
    lines: [
      done,
      { ...done, key: "pending", target: "" },
      { ...done, key: "archived", removed: true },
      { ...done, key: "hidden" },
    ],
  };
  const message = summary(
    after,
    after,
    (l) => l.group,
    (l) => l.key !== "hidden",
  );
  assert.equal(message, "Project updated · Progress: 50% (1/2)");
});
test("PNG overrides merge by asset and support removal", () => {
  const base = {...project(), images:{A:"abc"}};
  const local = {...project(), images:{A:"abc",B:"xyz"}};
  const github = {...project(), images:{}};
  const result = reconcile(base,local,github);
  assert.deepEqual(result.project.images,{B:"xyz"});
  assert.equal(result.changed,true);
});

test("empty variants survive simultaneous project edits", () => {
  const base = project();
  const local = { ...base, variantNames: ["Feminino"] };
  const remote = { ...base, variantNames: ["Formal"] };
  const result = reconcile(base, local, remote);
  assert.deepEqual(result.project.variantNames, ["Formal", "Feminino"]);
  assert.equal(result.changed, true);
  assert.equal(reconcile(base, local, result.project).changed, false);
});

test("variant deletion and same-size rename propagate in either direction", () => {
  const base = {...project(), variantNames: ["Old"]};
  for (const variantNames of [[], ["New"]]) {
    const edited = {...base, variantNames};
    const push = reconcile(base, edited, base);
    assert.equal(push.changed, true);
    assert.deepEqual(push.project.variantNames, variantNames);
    const pull = reconcile(base, base, edited);
    assert.equal(pull.changed, false);
    assert.deepEqual(pull.project.variantNames, variantNames);
  }
});

test("a new override from a teammate survives concurrent removal of an empty variant", () => {
  const base = {...project(), variantNames: ["Formal"]};
  const variants = {Formal: {text: "Jogue", base: "Jogar", author: "A"}};
  const remote = {...project({variants}), variantNames: ["Formal"]};
  const result = reconcile(base, {...base, variantNames: []}, remote);
  assert.deepEqual(result.project.variantNames, ["Formal"]);
  assert.deepEqual(result.project.lines[0].variants, variants);
});
