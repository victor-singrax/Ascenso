import {useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {Package,Download} from "lucide-react";
import {tr} from "./Studio";
import {encode} from "./model";
import {type Listing,problem,validIcon,bepInEx} from "./thunderstore";
import "./thunderstore.css";

let writes=Promise.resolve();
export function Thunderstore({id,plugin,disabled,save}:{
  id:string;plugin:string;disabled:boolean;save:(p:Listing)=>void
}) {
  const [draft,set]=useState<Listing>();
  const [error,fail]=useState("");
  const [state,status]=useState("");
  const current=useRef<Listing|undefined>(undefined);
  useEffect(()=>{
    let active=true;
    writes.then(()=>invoke<Listing|null>("thunder_settings",{id})).then(data=>{
      if(active && data && !current.current){current.current=data;set(data)}
    }).catch(e=>fail(String(e)));
    return ()=>{active=false};
  },[id]);
  const p=draft??{name:plugin.replace(/[^a-zA-Z0-9_]/g,"_"),version:"1.0.0",website:"",
    description:"",dependencies:bepInEx,readme:"",icon:""};
  function edit(change:Partial<Listing>){
    const next={...(current.current??p),...change};
    current.current=next;set(next);
    status(tr("Salvando…","Saving…"));
    writes=writes.then(async()=>{
      if(next!==current.current)return;
      await invoke("thunder_settings",{id,data:next});
      if(next===current.current)status(tr("Salvo neste dispositivo","Saved on this device"));
    }).catch(e=>status(String(e)));
  }
  const messages={
    name:tr("Use letras sem acento, números e sublinhados.","Use letters A–Z, digits and underscores."),
    version:tr("Use uma versão como 1.0.0.","Use a version like 1.0.0."),
    website:tr("Insira uma URL HTTP ou HTTPS válida.","Enter a valid HTTP or HTTPS URL."),
    description:tr("Escreva uma descrição de até 250 caracteres.","Enter a description up to 250 characters."),
    dependencies:tr("Inclua o BepInExPack. Use Autor-Pacote-1.0.0 por linha.","Include BepInExPack. Use Author-Package-1.0.0 per line."),
    readme:tr("Preencha o README em Markdown.","Enter a Markdown README."),
    icon:tr("Escolha um PNG de 256 × 256 pixels.","Choose a 256 × 256 PNG."),
  };
  async function upload(file:File){
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(!validIcon(bytes))throw Error();
      const image=new Image();
      const data=encode(bytes);
      image.src="data:image/png;base64,"+data;
      await image.decode();
      if(image.naturalWidth!==256||image.naturalHeight!==256)throw Error();
      edit({icon:data});fail("");
    }catch{fail(messages.icon)}
  }
  const issue=problem(p);
  return <details className="tsExport">
    <summary><Package size={17}/> Thunderstore <small>{tr("Preparar ZIP","Prepare ZIP")}</small></summary>
    <div className="tsFields">
      <small>{tr("Usa o plugin e as variantes selecionados acima. O envio é manual.","Uses the plugin and variants above. Upload manually.")}</small>
      <div className="tsHead">
        <div className="tsIcon">{p.icon?<img src={"data:image/png;base64,"+p.icon} alt="Thunderstore"/>:<Package/>}</div>
        <div><strong>{p.name} · {p.version}</strong>
          <label>{tr("Ícone PNG","PNG icon")} · 256 × 256
            <input type="file" accept="image/png" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(f)}}/>
          </label>
        </div>
      </div>
      {error&&<small role="alert">{error}</small>}
      <div className="tsPair">
        <label>{tr("Nome do pacote","Package name")}<input value={p.name} onChange={e=>edit({name:e.target.value})}/></label>
        <label>{tr("Versão","Version")}<input value={p.version} onChange={e=>edit({version:e.target.value})}/></label>
      </div>
      <label>{tr("Descrição curta","Short description")} · {[...p.description].length}/250
        <textarea rows={3} value={p.description} onChange={e=>edit({description:e.target.value})}/>
      </label>
      <label>{tr("Site (opcional)","Website (optional)")}<input type="url" placeholder="https://" value={p.website} onChange={e=>edit({website:e.target.value.trim()})}/></label>
      <label>{tr("Dependências · uma por linha","Dependencies · one per line")}<textarea rows={2} value={p.dependencies} onChange={e=>edit({dependencies:e.target.value})}/></label>
      <label>README.md · Markdown<textarea rows={10} value={p.readme} onChange={e=>edit({readme:e.target.value})}/></label>
      <small>{state}</small>
      {issue&&<small>{messages[issue]}</small>}
      <button className="primary" disabled={disabled||!!issue} onClick={()=>save(p)}><Download size={16}/>{tr("Exportar ZIP para Thunderstore","Export Thunderstore ZIP")}</button>
    </div>
  </details>;
}
