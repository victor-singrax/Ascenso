import {ThemeSelect} from "./ThemeSelect";
import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Download, Upload, RotateCcw } from "lucide-react";
import { t } from "./i18n";
import type { Line, Project } from "./model";
import clips from "../src-tauri/voices.json";

const names = Object.keys(clips) as (keyof typeof clips)[];
const lookup = new Map(names.map(k=>[k.trim().toLowerCase(),k]));
type Clip = keyof typeof clips;
const aliases = new Map<string, Clip>([
  ["ANN_TutorialStart", "ANN_TutorialStart_Filter"],
  ["ANN_TutorialFinish", "ANN_TutorialFinish_Filter"],
  ["ANN_Event_PressureFlowReverse", "ANN_Event_PressureFlowReverse_Take02"],
  ["ANN_T1_Generic_Reminder_AnswerQuestions", "ANN_T1_Generic_Reminder_Help"],
  ["announcement_abyss_events_processed", "ANN_Event_HatchFailure"],
  ["JAK_L1_nienoclimb", "JAK_L1_nicenoclimb"],
  ["JAK_L1_nostructuresound", "JAK_L1_notstructuresound"],
]);

// Delta has empty localization entries. Offer the corresponding Pier clip
// for comparison without sharing the WAV replacement between the two.
const related = new Map<Clip, Clip>();
for (const clip of names) {
  if (!clip.startsWith("ANN_M3_Delta_")) continue;
  const pier = lookup.get(clip.replace("_Delta_", "_HauntedPier_").toLowerCase());
  if (pier) {
    related.set(clip, pier);
    related.set(pier, clip);
  }
}

export function voiceKey(row?: Line) {
  if (row?.key.startsWith("doc/")) {
    const path = /^\s*AudioClip:([^<\r\n]+)/i.exec(row.source)?.[1];
    return path ? lookup.get(path.split("/").pop()!.trim().toLowerCase()) : undefined;
  }
  if (!row?.key.startsWith("table/")) return;
  if (row.key === "table/recordings/dahl-01") return "dahl_sb17_warning";
  const radio = /^table\/recordings\/dahl-radio-0([1-7])$/.exec(row.key);
  if (radio) return lookup.get("dahl_recording_" + radio[1]);
  const id = row.key.split("/").pop()!.trim();
  return lookup.get(id.toLowerCase()) ??
    (row.key.startsWith("table/announcements-main/") ? aliases.get(id) : undefined);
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
  const lines=useMemo(()=>{
    const index=new Map<Clip,Line[]>();
    for (const l of p.lines) {
      const k=voiceKey(l);
      if (!k || l.removed) continue;
      const group=index.get(k) || [];
      if (l.key.endsWith("/"+k)) group.unshift(l);
      else group.push(l);
      index.set(k,group);
    }
    return index;
  },[p.lines]);
  const queryText=query.trim().toLowerCase();
  const matches=names.filter(k=>{
    if (only && !dubbed.includes(k)) return false;
    if (k.toLowerCase().includes(queryText)) return true;
    const group=lines.get(k) ?? lines.get(related.get(k) ?? k);
    return group?.some(l=>[l.key,l.source,l.target].join(" ").toLowerCase().includes(queryText));
  });
  const current=matches.includes(key)?key:matches[0];
  const other=related.get(current);
  const reference=!!other && !lines.has(current) && lines.has(other);
  const group=lines.get(current) ?? (other && lines.get(other));
  const line=row && group?.some(l=>l.key===row.key) ? row : group?.[0];
  const pt=t("Configurações")==="Configurações";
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
      {other && <button disabled={busy} onClick={()=>{search("");filter(false);select(other)}}>
        {pt?"Comparar gravação":"Compare recording"} · {other}
      </button>}
      {reference && <small className="gold">{pt?"Texto de referência de HauntedPier. A transcrição de Delta está vazia no jogo.":"Reference text from HauntedPier. The game has no Delta transcript."}</small>}
      {!reference && group && group.length>1 && <small>{pt?"Linhas que compartilham esta gravação":"Lines sharing this recording"} · {group.length}</small>}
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
