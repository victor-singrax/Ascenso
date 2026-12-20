import test from 'node:test';
import assert from 'node:assert/strict';
import {bepInEx,problem,thunderFiles} from '../src/thunderstore.ts';

const header=Buffer.alloc(33);
header.write('89504e470d0a1a0a0000000d494844520000010000000100','hex');
const listing={name:'wkBR',version:'1.0.0',website:'',description:'Tradução',
  readme:'# Escaladora',dependencies:bepInEx,icon:header.toString('base64')};

test('Thunderstore root files preserve Markdown and deduplicate dependencies',()=>{
  const files=thunderFiles({...listing,dependencies:bepInEx+'\n'+bepInEx});
  const read=k=>Buffer.from(files[k]).toString();
  assert.deepEqual(JSON.parse(read('manifest.json')).dependencies,[bepInEx]);
  assert.equal(read('README.md'),listing.readme);
  assert.equal(Buffer.from(files['icon.png']).toString('base64'),listing.icon);
});
test('Invalid listing fields block export',()=>{
  for(const [key,value] of Object.entries({version:'1.0',description:'a'.repeat(251),
    dependencies:'bad',icon:'',website:'file:///tmp',readme:' ',name:'wk BR'})){
    const bad={...listing,[key]:value};
    assert.equal(problem(bad),key);
    assert.throws(()=>thunderFiles(bad));
  }
});
