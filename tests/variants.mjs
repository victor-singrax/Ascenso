import test from "node:test";
import assert from "node:assert/strict";
import { promoteVariant } from "../src/variants.ts";
import { reconcile } from "../src/reconcile.ts";

test("promotion preserves attribution, archived lines, overrides and inherited wording", () => {
  const names = ["Next", "Other", "Third"];
  const original = {text:"C", author:"Carol", base:"A"};
  const line = {target:"A",author:"Alice",removed:true,note:"N",variants:{
    Next:{text:"B",author:"Bob",base:"A"},Other:original,
  }};
  const unchanged = {target:"Unchanged"};
  const p = {lines:[line,unchanged],variantNames:names};
  const patch = promoteVariant(p,names,"Next");
  assert.equal(patch.baseName,"Next");
  assert.deepEqual(patch.variantNames,["Other","Third"]);
  assert.deepEqual(patch.lines[0],{...line,target:"B",author:"Bob",variants:{
    Other:original,Third:{text:"A",author:"Alice",base:"B"},
  }});
  assert.equal(patch.lines[1],unchanged);
  assert.equal(line.target,"A");
  assert.throws(()=>promoteVariant(p,[],"Next"));
  assert.throws(()=>promoteVariant(p,names,""));
});

test("renaming the base syncs in either direction and competing names require a choice", () => {
  const base = {lines:[]};
  const a = {...base,baseName:"A"};
  const b = {...base,baseName:"B"};
  assert.equal(reconcile(base,a,base).changed,true);
  assert.equal(reconcile(base,base,a).project.baseName,"A");
  assert.equal(reconcile(base,a,b).conflicts.length,1);
  assert.equal(reconcile(base,a,b,["github"]).project.baseName,"B");
});
