import test from "node:test";
import assert from "node:assert/strict";
import {packVariants,projectEdition} from "../src/variantPack.ts";

const project={language:"pt-BR",baseName:"Masculino",lines:[
  {source:"a",target:"ele",variants:{Feminino:{text:"ela"}}},
  {source:"b",target:"ok"},
  {source:"c",variants:{Feminino:{text:"só aqui"}}}
]};
const menu={enabled:true,preferred:"Feminino",items:{"":{label:"Escalador"},Feminino:{label:"Escaladora",icon:"png"}}};
const serialize=p=>JSON.stringify(Object.fromEntries(p.lines.filter(l=>l.target).map(l=>[l.source,l.target])));
test("menu choices restore shared and variant-only lines from either export selection",()=>{
  for(const initial of ["","Feminino"]) {
    const pack=packVariants(project,["Feminino"],menu,initial,serialize);
    assert.equal(pack.preferred,"v:Feminino");
    assert.equal(pack.choices[1].icon,"png");
    assert.deepEqual(pack.choices.map(c=>c.label),["Escalador","Escaladora"]);
    for(const index of [1,0,1]) {
      const choice=pack.choices[index];
      const result=JSON.parse(serialize(projectEdition(project,initial)));
      for(const key of choice.remove)delete result[key];
      Object.assign(result,choice.changes);
      assert.equal(Object.hasOwn(choice.changes,"b"),false);
      assert.deepEqual(result,index?{a:"ela",b:"ok",c:"só aqui"}:{a:"ele",b:"ok"});
    }
  }
});
test("single editions omit the selector",()=>{
  assert.equal(packVariants(project,[],menu,"",serialize),null);
  assert.equal(packVariants(project,["Feminino"],undefined,"",serialize),null);
});
