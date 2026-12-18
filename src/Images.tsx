import {ThemeSelect} from "./ThemeSelect";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Download, Upload, RotateCcw } from "lucide-react";
import { download, encode } from "./model";
import { t } from "./i18n";
import catalog from "./images.json";

type Pack = Record<string,string>;
const url = (data:string) => "data:image/png;base64," + data;

export function Images({images = {}, save}:{images?:Pack; save:(pack:Pack)=>void}) {
  const [query, search] = useState("");
  const [selected, select] = useState(catalog[0].key);
  const matches = catalog.filter(x => (x.name+" "+x.key).toLowerCase().includes(query.trim().toLowerCase()));
  const entry = matches.find(x => x.key===selected) || matches[0];
  const key = entry?.key;
  const [original, setOriginal] = useState("");
  const [error, fail] = useState("");
  useEffect(()=>{
    setOriginal("");
    fail("");
    if (!key) return;
    let active = true;
    const timer = window.setTimeout(()=>{
      invoke<string>("original_png",{key}).then(data=>{
        if(active) setOriginal(data);
      }).catch(e=>{if(active) fail(String(e));});
    },250);
    return ()=>{ active=false; clearTimeout(timer); };
  },[key]);
  async function importFile(file:File) {
    fail("");
    try {
      if(file.size>8*1024*1024) throw Error("Max. 8 MiB");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const view = new DataView(bytes.buffer);
      if(bytes.length<33 || view.getUint32(0)!==0x89504e47 || view.getUint32(4)!==0x0d0a1a0a ||
         view.getUint32(16)!==entry.width || view.getUint32(20)!==entry.height)
        throw Error(`PNG · ${entry.width} × ${entry.height} px`);
      const data=encode(bytes);
      const img = new Image();
      img.src=url(data);
      await img.decode();
      save({...images,[key]:data});
    } catch(e) {fail(String(e));}
  }
  return <>
    <p>{t("Importe um PNG com as dimensões originais. Feche o jogo e clique em Aplicar para testar. As imagens também entram no ZIP exportado.")}</p>
    <input type="search" placeholder={t("Pesquisar imagens")} value={query} onChange={e=>search(e.target.value)}/>
    <ThemeSelect aria-label={t("Imagens do jogo")} value={key || ""} onChange={e=>select(e.target.value)}>
      {matches.map(x=><option value={x.key} key={x.key}>{images[x.key]?"✓ ":""}{x.name}</option>)}
    </ThemeSelect>
    {!entry ? <small>{t("Nenhuma imagem encontrada.")}</small> : <>
      <small className="break-all">{entry.width} × {entry.height} px · {key}</small>
      <div className="grid grid-cols-2 gap-3">
        {[original, images[key]].map((data,i)=><div key={i}>
          <h4>{t(i?"Tradução":"Original")}</h4>
          <div className="grid h-44 place-items-center rounded-lg bg-black/40">
            {data ? <img className="max-h-44 max-w-full object-contain" src={url(data)} alt={entry.name}/> :
              <small>{i ? t("Sem substituição") : error ? "—" : t("Carregando…")}</small>}
          </div>
        </div>)}
      </div>
      {error && <small className="gold break-all">{error}</small>}
      <div className="flex flex-wrap gap-2">
        <button disabled={!original} onClick={()=>download(entry.name.replace(/[^a-zA-Z0-9_-]+/g,"-")+".png",Uint8Array.from(atob(original),c=>c.charCodeAt(0))).catch(e=>fail(String(e)))}><Download/>{t("Baixar original")}</button>
        <button disabled={!original} onClick={()=>document.getElementById("translatedPNG")?.click()}><Upload/>{t("Importar PNG")}</button>
        <input id="translatedPNG" type="file" accept="image/png" style={{display:"none"}} onChange={e=>{
          const file=e.target.files?.[0]; e.target.value=""; if(file) void importFile(file);
        }}/>
        <button disabled={!images[key]} onClick={()=>{const next={...images};delete next[key];save(next);fail("");}}><RotateCcw/>{t("Restaurar original")}</button>
      </div>
    </>}
  </>;
}
