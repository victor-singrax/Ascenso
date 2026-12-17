import test from "node:test";
import assert from "node:assert/strict";
import { reconcile } from "../src/reconcile.ts";
import {
  repository,
  attributed,
  matches,
  delta,
  differences,
  terms,
} from "../src/workflow.ts";
const line = {
  key: "a",
  source: "Play",
  group: "Menu",
  target: "Jogar",
  author: "Ana",
};
const project = (...lines) => ({
  lines,
  name: "White Knuckle",
  language: "pt-BR",
  glossary: "",
});
test("collaborators keep separate attribution when merging notes and targets", () => {
  const base = project(line),
    b = attributed(line, "Iniciar", "Bia");
  const next = reconcile(base, project({ ...line, note: "ok" }), project(b));
  assert.deepEqual(next.project.lines, [{ ...b, note: "ok" }]);
  assert.equal(attributed(b, "", "Bob").author, undefined);
  assert.equal(attributed(line, "Jogar", "Bob").author, "Ana");
});
test("conflict resolution selects author together with target", () => {
  const a = project(attributed(line, "Começar", "Bia")),
    b = project(attributed(line, "Iniciar", "Carlos"));
  for (const choice of ["local", "github"]) {
    const result = reconcile(project(line), a, b, [choice]);
    assert.equal(result.conflicts.length, 1);
    assert.deepEqual(
      result.project.lines,
      choice === "local" ? a.lines : b.lines,
    );
  }
});
test("equal concurrent translations converge on published credit", () => {
  const x = attributed(line, "Iniciar", "Bia"),
    y = { ...x, author: "Carlos" };
  const result = reconcile(project(line), project(x), project(y));
  assert.equal(result.changed, false);
  assert.equal(result.project.lines[0].author, "Carlos");
});
test("repository URLs and owner paths are validated", () => {
  for (const name of ["amy/game", "https://github.com/amy/game.git"])
    assert.deepEqual(repository(name, "bob"), { owner: "amy", repo: "game" });
  assert.equal(repository("game", "bob").owner, "bob");
  for (const bad of ["../a", "a/b/c", "https://evil.example/test", "a/a?x"])
    assert.equal(repository(bad, "bob"), undefined);
});
test("diagnostic source, markup, counters and unknowns", () => {
  const find = matches([line, { ...line, source: "Time: {0}" }]);
  assert.equal(find("<b>PLAY</b>")[0], line);
  assert.equal(find("Time: 3.2").length, 1);
  assert.deepEqual(find("Unknown"), []);
});
test("local export comparison and term lookup", () => {
  assert.deepEqual(
    delta({ a: "x", b: "y" }, { b: "z", c: "w" }).counts,
    [1, 1, 1],
  );
  assert.deepEqual(differences("go", "goto"), [
    ["go", "", ""],
    ["go", "to", ""],
  ]);
  assert.equal(terms("Perk = Vantagem").get("perk"), "Vantagem");
});

import { teamStats } from "../src/workflow.ts";
test("team totals include uncredited translations without inventing participants", () => {
  const result = teamStats([
    line,
    { ...line, review: true },
    { ...line, author: "Bob" },
    { ...line, author: undefined },
    { ...line, target: " " },
    { ...line, removed: true },
  ]);
  assert.equal(result.total, 4);
  assert.equal(result.participants, 2);
  assert.deepEqual(
    result.rows.map((r) => [r.name, r.count, r.review]),
    [
      ["Ana", 2, 1],
      ["Bob", 1, 0],
      ["", 1, 0],
    ],
  );
  assert.equal(teamStats([]).participants, 0);
});
