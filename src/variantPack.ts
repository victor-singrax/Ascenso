import type {Project} from "./model";

export type MenuOptions = {
  enabled:boolean;
  preferred:string;
  items:Record<string,{label:string; icon?:string}>;
};

export function projectEdition(p: Project, name: string) {
  if (!name) return p;
  return {...p,lines:p.lines.map(l=>{
    const v=l.variants?.[name];
    return v ? {...l,target:v.text,author:v.author} : l;
  })};
}

export function packVariants(p:Project, names:string[], options:MenuOptions|undefined,
  selected:string, serialize:(edition:Project)=>string) {
  if (!options?.enabled || !names.length) return null;
  const original:Record<string,string>=JSON.parse(serialize(projectEdition(p,selected)));
  const choices=["",...names].map(name=>{
    const item=options.items[name];
    const label=item?.label.trim() || name || p.baseName || "Base";
    const map:Record<string,string>=JSON.parse(serialize(projectEdition(p,name)));
    const changes=Object.fromEntries(Object.keys(map).filter(k=>original[k]!==map[k]).map(k=>[k,map[k]]));
    const remove=Object.keys(original).filter(k=>!Object.hasOwn(map,k));
    return {id:name ? "v:"+name : "@base",label,icon:item?.icon,changes,remove};
  });
  return {language:p.language,editor:selected?"v:"+selected:"@base",preferred:names.includes(options.preferred)?"v:"+options.preferred:"@base",choices};
}
