import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("only the development DLL references the testing toolkit and game scripts", () => {
  const dll = name => readFileSync(new URL("../" + name, import.meta.url));
  const dev = dll("Ascenso.Test.dll");
  const release = dll("Ascenso.dll");
  for (const marker of ["StartToolkit", "PauseRise", "RestoreRise", "ToggleState", "PreviewPurchaseRefresh", "App_PerkPage_Card", "CommandConsole", "Assembly-CSharp", "ToolkitUpdate"]) {
    assert.ok(dev.includes(marker), marker);
    assert.ok(!release.includes(marker), marker);
  }
});
