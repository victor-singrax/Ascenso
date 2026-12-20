import {tr} from "./Studio";
import {encode} from "./model";
import type {MenuOptions} from "./variantPack";

export function VariantMenu({base,names,value,save,fail}:{
  base?:string; names:string[]; value?:MenuOptions; save:(v:MenuOptions)=>void; fail:(s:string)=>void
}) {
  const opts=value||{enabled:false,preferred:"",items:{}} as MenuOptions;
  const title=(key:string)=>key||base||"Base";
  const edit=(key:string,label:string,icon?:string)=>save({...opts,items:{...opts.items,[key]:{label,icon}}});
  async function upload(key:string,file:File) {
    try {
      if(file.size>256*1024) throw Error();
      const data=new Uint8Array(await file.arrayBuffer());
      if(data.slice(0,8).join()!=="137,80,78,71,13,10,26,10")throw Error();
      const view=new DataView(data.buffer);
      if(view.getUint32(16)>512||view.getUint32(20)>512)throw Error();
      const img=await createImageBitmap(file);img.close();
      edit(key,opts.items[key]?.label??title(key),encode(data));
    } catch {fail(tr("Use um PNG de até 512 × 512 e 256 KiB.","Use a PNG up to 512 × 512 and 256 KiB."));}
  }
  if(!names.length)return null;
  return <fieldset style={{padding:12,border:"1px solid #45566c",borderRadius:8}}>
    <legend>{tr("Variantes no menu do jogo","In-game variants")}</legend>
    <label><input type="checkbox" checked={opts.enabled} onChange={e=>save({...opts,enabled:e.target.checked})}/> {tr("Incluir todas as variantes no mesmo mod","Bundle all variants in one mod")}</label>
    {opts.enabled && <>
      <p>{tr("Escolha o padrão e personalize os nomes e ícones ao lado da logo. Configuração local deste projeto.","Pick the default and customize names and icons next to the logo. Saved locally for this project.")}</p>
      {["",...names].map(key=>{
        const item=opts.items[key];
        const active=names.includes(opts.preferred)?opts.preferred:"";
        return <div key={key} style={{display:"flex",alignItems:"center",gap:8,marginBlock:8,flexWrap:"wrap"}}>
          <label><input type="radio" name="menuDefault" checked={active===key} onChange={()=>save({...opts,preferred:key})}/> {title(key)}</label>
          <input aria-label={title(key)} placeholder={title(key)} maxLength={36} style={{width:150}} value={item?.label??title(key)} onChange={e=>edit(key,e.target.value,item?.icon)}/>
          {item?.icon && <img width="26" height="26" style={{objectFit:"contain"}} src={"data:image/png;base64,"+item.icon} alt=""/>}
          <label style={{cursor:"pointer",textDecoration:"underline"}}>{tr("Ícone PNG","PNG icon")}<input hidden type="file" accept="image/png" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(key,f)}}/></label>
          {item?.icon && <button onClick={()=>edit(key,item.label)}>{tr("Remover","Remove")}</button>}
        </div>
      })}
    </>}
  </fieldset>;
}
