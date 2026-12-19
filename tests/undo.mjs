import test from "node:test";
import assert from "node:assert/strict";
import { TextUndo } from "../src/textUndo.ts";

test("undo and redo one typed word with accents, punctuation and spaces", () => {
  const undo = new TextUndo();
  const field = {};
  function set(value) {
    Object.assign(field, {value, selectionStart:value.length, selectionEnd:value.length});
  }
  set("");
  for (const c of "Olá,  mundo cruel! ") {
    const old = field.value;
    set(old+c);
    undo.record("line",old,field.value,field,"insertText");
  }
  for (const expected of ["Olá,  mundo ", "Olá,  ", ""]) {
    set(undo.step("line",field,false).text);
    assert.equal(field.value,expected);
  }
  assert.equal(undo.step("line",field,true).text,"Olá,  ");
});

test("a paste is a single operation", () => {
  const undo = new TextUndo();
  undo.record("line","","Tudo de uma vez",undefined,"insertFromPaste");
  assert.equal(undo.step("line",{value:"Tudo de uma vez"},false).text,"");
});
