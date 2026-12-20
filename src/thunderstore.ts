import {strToU8} from "fflate";

export type Listing = {
  name:string; version:string; website:string; description:string;
  dependencies:string; readme:string; icon:string;
};
export const bepInEx="BepInEx-BepInExPack-5.4.2305";
export function validIcon(bytes:Uint8Array) {
  if(bytes.length<33 || bytes.slice(0,8).join()!=="137,80,78,71,13,10,26,10")return false;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  return view.getUint32(12)===0x49484452 && view.getUint32(16)===256 && view.getUint32(20)===256;
}
function dependencies(s:string) {
  return [...new Set(s.split(/[,\n]/).map(x=>x.trim()).filter(Boolean))];
}
const version=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export function problem(p:Listing) {
  if(!/^[a-zA-Z0-9_]+$/.test(p.name))return "name";
  if(!version.test(p.version))return "version";
  if(p.website) {
    try {
      const u=new URL(p.website);
      if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return "website";
    }catch{return "website"}
  }
  if(!p.description.trim()||[...p.description].length>250)return "description";
  const deps=dependencies(p.dependencies);
  if(!deps.some(x=>x.startsWith("BepInEx-BepInExPack-"))||deps.some(x=>{
    const match=/^[A-Za-z0-9_]+-[A-Za-z0-9_]+-(.+)$/.exec(x);
    return !match||!version.test(match[1]);
  }))return "dependencies";
  if(!p.readme.trim())return "readme";
  try {if(!validIcon(decode(p.icon)))return "icon"}catch{return "icon"}
}
function decode(data:string) {return Uint8Array.from(atob(data),c=>c.charCodeAt(0))}
export function thunderFiles(p:Listing) {
  const issue=problem(p);
  if(issue)throw Error("Thunderstore · "+issue);
  const manifest={name:p.name,version_number:p.version,website_url:p.website,
    description:p.description.trim(),dependencies:dependencies(p.dependencies)};
  return {
    "manifest.json":strToU8(JSON.stringify(manifest,null,2)+"\n"),
    "README.md":strToU8(p.readme),
    "icon.png":decode(p.icon),
  };
}
