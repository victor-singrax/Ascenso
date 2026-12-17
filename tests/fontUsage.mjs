import test from "node:test"
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {findUsage} from "../src/fontUsage.ts"
const hash=s=>createHash("sha256").update(s).digest("base64")
const fonts=[{name:"Menu",uses:[["PLAY",30,200,40],["SETTINGS",32,0,0]]},{name:"Panel",uses:[["SETTINGS",18,300,60]]}]
test("line fonts stay scoped and unknown text stays empty",async()=>{
assert.deepEqual((await findUsage("SETTINGS",fonts,"")).map(x=>x.name),["Menu","Panel"])
assert.deepEqual(await findUsage("Unknown",fonts,""),[])
assert.equal((await findUsage("PLAY",fonts,""))[0].size,30)
})
test("runtime measures rank first and match variable numbers only for templates",async()=>{
const raw=JSON.stringify({name:"Panel",hash:hash("Score: 20"),pattern:hash("Score: #"),size:20,width:250,height:30})+"\n{"
assert.equal((await findUsage("Score: {0}",fonts,raw))[0].width,250)
assert.deepEqual(await findUsage("Score: 21",fonts,raw),[])
assert.equal((await findUsage("Score: 20",fonts,raw))[0].live,true)
})
