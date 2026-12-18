import {ThemeSelect} from "./ThemeSelect";
import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Download, Upload, RotateCcw } from "lucide-react";
import { t } from "./i18n";
import type { Line, Project } from "./model";
import clips from "../src-tauri/voices.json";

const names = Object.keys(clips) as (keyof typeof clips)[];
const lookup = new Map(names.map(k=>[k.trim().toLowerCase(),k]));
export function voiceKey(row?: Line) {
  if (!row?.key.startsWith("table/")) return;
  if (row.key === "table/recordings/dahl-01") return "dahl_sb17_warning";
  const radio = /^table\/recordings\/dahl-radio-0([1-7])$/.exec(row.key);
  if (radio) return lookup.get("dahl_recording_" + radio[1]);
  return lookup.get(row.key.split("/").pop()!.trim().toLowerCase());
}
export function listVoices(id:string):Promise<string[]> {
  return invoke<string>("voice",{id,action:"list",key:""}).then(s=>JSON.parse(s));
}
type Level = { volume:number; muted:boolean };
function Player({data,label,level,change}:{data:string;label:string;level:Level;change:(value:Level)=>void}) {
  const audio=useRef<HTMLAudioElement>(null);
  const [url,setUrl]=useState("");
  useEffect(()=>{
    const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:"audio/wav"}));
    setUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[data]);
  useEffect(()=>{
    const el=audio.current;
    if (!el) return;
    el.volume=level.volume;
    el.muted=level.muted;
  },[level,url]);
  return <div><h4>{label}</h4><audio ref={audio} onVolumeChange={e=>{
    const {volume,muted}=e.currentTarget;
    if(volume!==level.volume || muted!==level.muted) change({volume,muted});
  }} style={{width:"100%"}} controls preload="metadata" src={url || undefined} aria-label={label}/></div>;
}
export function Voices({p,row}:{p:Project;row?:Line}) {
  const [level,setLevel]=useState<Level>(()=>{
    const saved=Number(localStorage.getItem("voicePreviewVolume") ?? 1);
    return {volume:saved>=0 && saved<=1?saved:1,muted:false};
  });
  useEffect(()=>{localStorage.setItem("voicePreviewVolume",String(level.volume));},[level.volume]);
  const [query,search]=useState("");
  const [key,select]=useState(voiceKey(row) || names[0]);
  const [dubbed,setDubbed]=useState<string[]>([]);
  const [only,filter]=useState(false);
  const [busy,wait]=useState(false);
  const [error,fail]=useState("");
  const [original,setOriginal]=useState("");
  const [dub,setDub]=useState("");
  const lines=useMemo(()=>new Map(p.lines.flatMap(l=>{
    const k=voiceKey(l);
    return k && !l.removed ? [[k,l] as const] : [];
  })),[p.lines]);
  const matches=names.filter(k=>{
    const l=lines.get(k);
    return (!only || dubbed.includes(k)) && [k,l?.source,l?.target].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  const current=matches.includes(key)?key:matches[0];
  const line=lines.get(current);
  const id=p.id;
  useEffect(()=>{listVoices(id).then(setDubbed).catch(e=>fail(String(e)));},[id]);
  useEffect(()=>{
    let active=true;
    setOriginal(""); setDub(""); fail("");
    if(!current)return;
    const timer=window.setTimeout(()=>{
      const get=(action:string)=>invoke<string>("voice",{id,action,key:current});
      get("original").then(v=>{if(active)setOriginal(v)}).catch(e=>{if(active)fail(String(e))});
      if(dubbed.includes(current))get("preview").then(v=>{if(active)setDub(v)}).catch(e=>{if(active)fail(String(e))});
    },300);
    return ()=>{active=false;clearTimeout(timer)};
  },[current,id,dubbed]);
  async function change(action:string) {
    if((action==="remove" || dubbed.includes(current)) && !confirm(t("Substituir ou remover a gravação local desta fala?"))) return;
    wait(true);
    try {
      if(await invoke<string>("voice",{id,action,key:current})) setDubbed(await listVoices(id));
    } catch(e){fail(String(e));} finally {wait(false);}
  }
  return <>
    <p>{t("As gravações ficam neste computador, fora do backup e da sincronização. Aplicar e Exportar mod incluem todas as gravações locais do projeto.")}</p>
    <div className="flex gap-2 items-center">
      <input className="flex-1" type="search" disabled={busy} value={query} onChange={e=>search(e.target.value)} placeholder={t("Buscar fala, tradução ou clipe")}/>
      <button disabled={busy} aria-pressed={only} onClick={()=>filter(!only)}>{only?"✓ ":""}{t("Dubladas")} · {dubbed.length}/{names.length}</button>
    </div>
    <ThemeSelect disabled={busy} aria-label={t("Dublagem")} value={current||""} onChange={e=>select(e.target.value as typeof key)}>
      {matches.map(k=><option key={k} value={k}>{dubbed.includes(k)?"✓ ":""}{k} · {clips[k][5]} s</option>)}
    </ThemeSelect>
    {error && <small className="gold break-all">{error}</small>}
    {current ? <>
      {line ? <div className="source">
        <small className="block">{t("Original")} · {line.source.length} {t("caracteres")}</small>
        {line.source}<hr className="my-2"/>
        <small className="block">{t("Tradução")} · {line.target?.length || 0} {t("caracteres")}</small>
        {line.target || "—"}
      </div>:<small>{t("Sem texto vinculado")}</small>}
      <label className="flex gap-3 items-center">
        {t("Volume da prévia")}
        <input style={{flex:1,minWidth:60,height:20,padding:0}} type="range" min={0} max={100}
          value={level.muted?0:Math.round(level.volume*100)}
          onChange={e=>setLevel({volume:e.currentTarget.valueAsNumber/100,muted:false})}/>
        <output className="w-12 text-right">{level.muted?0:Math.round(level.volume*100)}%</output>
      </label>
      {original ? <Player level={level} change={setLevel} label={t("Original")} data={original}/> : !error && <small>{t("Carregando…")}</small>}
      {dub && <Player level={level} change={setLevel} label={t("Dublagem")} data={dub}/>}
      <div className="flex gap-2 flex-wrap">
        <button disabled={!original || busy} onClick={()=>invoke("download",{body:original,name:current.trim()+".wav"}).catch(e=>fail(String(e)))}><Download/>{t("Baixar original")}</button>
        <button className="primary" disabled={busy} onClick={()=>change("import")}><Upload/>{t("Importar WAV")}</button>
        <button disabled={busy || !dubbed.includes(current)} onClick={()=>change("remove")}><RotateCcw/>{t("Restaurar original")}</button>
      </div>
      <small>{t("Use WAV PCM de 16 bits, mono ou estéreo. Mantenha a duração próxima da original. Feche o jogo e clique em Aplicar para testar.")}</small>
    </> : <small>{t("Nenhum clipe encontrado.")}</small>}
  </>;
}
