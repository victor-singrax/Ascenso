import {categoryNames} from "../src/reportCategories.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reportLocale} from "../src/reportLocale.ts";
test("each preset has complete report text in the target language",()=>{
  const model = readFileSync(new URL("../src/model.ts",import.meta.url),"utf8");
  const presets = [...model.matchAll(/^  "([a-z]{2}-[A-Z]{2})":/gm)];
  assert.ok(presets.length >= 26);
  for(const [,code] of presets){
    const t=reportLocale(code);
    assert.equal(t.locale.slice(0,2),code.slice(0,2));
    assert.ok(Object.values(t).every(Boolean));
    if (!/^(en|pt)/.test(code)) assert.ok([...categoryNames(t.locale).values()].every(Boolean),code);
    assert.notEqual(t.intro,reportLocale(code,true).intro);
    assert.match(t.intro,/White Knuckle/);
  }
});
test("regional and custom language variants",()=>{
  assert.match(reportLocale("pt-BR",true).intro,/criou este repositório automaticamente/);
  assert.match(reportLocale("pt-PT").intro,/guardar/);
  assert.equal(reportLocale("custom:es").category,"Categoría");
  assert.equal(reportLocale("custom:Klingon").locale,"en");
  assert.notEqual(reportLocale("zh-CN").progress,reportLocale("zh-TW").progress);
});
