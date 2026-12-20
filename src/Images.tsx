import { ThemeSelect } from "./ThemeSelect";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { Download, Upload, RotateCcw, RefreshCw, Maximize, ZoomIn, X } from "lucide-react";
import { download, encode } from "./model";
import { t } from "./i18n";
import reviewed from "./imageText.json";
import catalog from "./images.json";

type Pack = Record<string,string>;
type Texture = {
  key: string;
  name: string;
  width: number;
  height: number;
  format?: string;
  size?: number;
  mipmaps?: number;
  readable?: boolean;
};
type Inventory = { entries: Texture[]; errors: string[] };
const url = (data:string) => "data:image/png;base64," + data;
const label = (pt:string, en:string) => t("Configurações") === "Configurações" ? pt : en;
const identity = (key:string) => key.replace(/:-?\d+:/, ":");
const known = new Map(catalog.map(item => [identity(item.key), item]));
const fingerprint = (item: Pick<Texture, "key" | "width" | "height">) =>
  identity(item.key) + ":" + item.width + "x" + item.height;
const verified = new Map(reviewed.map(item => [fingerprint(item), item]));
// Keep the reviewed index available if the game files cannot be scanned.
const initial = reviewed.map(item => ({
  ...item, name: known.get(identity(item.key))?.name || item.key.split(":").pop() || item.key,
}));
const candidate = /poster|graffiti|logo|warning|signage|billboard|decal|banner|label|manual|newspaper|keyboard|_text\b|_key_|watermark|card-background|document|subtitle|lettering/i;

function describe(entries: Texture[], images: Pack) {
  const saved = new Map(Object.keys(images).map(key => [identity(key), key]));
  const counts = new Map<string, number>();
  const signature = (x: Texture) => x.name + ":" + x.width + "x" + x.height;
  for (const item of entries) {
    if (item.key.includes(":")) {
      const id = signature(item);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  return entries.map(item => {
    const id = identity(item.key);
    const previous = known.get(id);
    const review = verified.get(fingerprint(item));
    const kind = review?.scene ? "scene" : review ? "text" :
      previous || candidate.test(item.key) ? "possible" : "unknown";
    const file = item.key.split(/[:/]/)[0];
    const savedKey = images[item.key] ? item.key : saved.get(id) || item.key;
    const shared = item.key.includes(":") && (counts.get(signature(item)) || 0) > 1;
    return {...item, name:previous?.name || item.name, kind, sample:review?.sample, file, savedKey, shared};
  });
}

const emptyPack: Pack = {};
let cache: Inventory | undefined;
let pending: Promise<Inventory> | undefined;

function loadInventory(refresh: boolean) {
  if (!pending) {
    pending = invoke<string>("image_inventory", { refresh }).then(raw => {
      const result = JSON.parse(raw) as Inventory;
      cache = result;
      return result;
    }).finally(() => { pending = undefined; });
  }
  return pending;
}
function TexturePreview({src, name, actual, children}: {src:string; name:string; actual:boolean; children:React.ReactNode}) {
  const image = useRef<HTMLImageElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const [enabled, toggle] = useState(true);
  const [power, setPower] = useState(3);
  const magnification = useRef(3);
  useEffect(() => {
    const img = image.current!;
    const glass = lens.current!;
    const area = img.parentElement!;
    const hide = () => { glass.hidden = true; };
    hide();
    if (!enabled) return;
    const ctx = glass.getContext("2d");
    if (!ctx) return;
    const draw = (event: MouseEvent) => {
      if (!img.naturalWidth) return false;
      const box = img.getBoundingClientRect();
      // object-fit: contain centers the texture inside a larger element.
      const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
      const x = (event.clientX - box.left - box.width / 2) / scale + img.naturalWidth / 2;
      const y = (event.clientY - box.top - box.height / 2) / scale + img.naturalHeight / 2;
      if (x < 0 || y < 0 || x >= img.naturalWidth || y >= img.naturalHeight) {
        hide();
        return false;
      }
      glass.hidden = false;
      glass.style.left = event.clientX + "px";
      glass.style.top = event.clientY + "px";
      const side = glass.clientWidth / (magnification.current * scale);
      ctx.clearRect(0, 0, glass.width, glass.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, x - side/2, y - side/2, side, side, 0, 0, glass.width, glass.height);
      return true;
    };
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY || event.ctrlKey || !draw(event)) return;
      event.preventDefault();
      magnification.current = Math.min(8, Math.max(2, magnification.current - Math.sign(event.deltaY)));
      setPower(magnification.current);
      draw(event);
    };
    img.addEventListener("mousemove", draw);
    img.addEventListener("mouseleave", hide);
    img.addEventListener("wheel", wheel, {passive:false});
    area.addEventListener("scroll", hide);
    window.addEventListener("resize", hide);
    return () => {
      img.removeEventListener("mousemove", draw);
      img.removeEventListener("mouseleave", hide);
      img.removeEventListener("wheel", wheel);
      area.removeEventListener("scroll", hide);
      window.removeEventListener("resize", hide);
    };
  }, [enabled, actual]);
  return <>
    <div className="flex items-center gap-3 p-3">
      <strong className="flex-1 truncate">{name}</strong>
      <button aria-pressed={enabled} className="textureToggle" onClick={()=>toggle(!enabled)}
      title={label("Use a roda do mouse para ajustar a lupa", "Use the mouse wheel to adjust magnification")}>
      <ZoomIn/>{label("Lupa","Magnifier")}{enabled && " · "+power+"×"}
    </button>
      {children}
    </div>
    <div className="textureCanvas">
      <img ref={image} className={actual ? "actual" : ""} src={src} alt={name}/>
      <canvas ref={lens} className="textureLens" width={480} height={480} hidden aria-hidden="true"/>
    </div>
  </>;
}

// Serialize native transitions when a viewer is closed and reopened quickly.
let windowTransition = Promise.resolve();

function FullImage({data, name, kind}: {data:string; name:string; kind:string}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  const [open, setOpen] = useState(false);
  const title = label("Tela cheia", "Full screen") + " · " + kind;

  useLayoutEffect(() => {
    if (!open) return;
    // Mount the populated dialog before changing the window size. WebKit's
    // document fullscreen transition can dismiss a modal in the same top layer.
    const el = dialog.current!;
    el.showModal();
    const win = getCurrentWindow();
    let active = true;
    let restore = false;
    windowTransition = windowTransition.then(async () => {
      const alreadyFull = await win.isFullscreen();
      if (!active || alreadyFull) return;
      await win.setFullscreen(true);
      restore = true;
    }).catch(() => {}); // The dialog still fills the app if fullscreen is unavailable.
    return () => {
      active = false;
      el.close();
      windowTransition = windowTransition.then(async () => {
        if (restore) await win.setFullscreen(false);
      }).catch(console.error);
    };
  }, [open]);

  function close() {
    setOpen(false);
    setZoom(false);
  }
  return <>
    <button title={title} aria-label={title} onClick={()=>setOpen(true)}><Maximize/></button>
    {open && <dialog className="textureViewer" ref={dialog} aria-label={title}
      onKeyDown={e=>{
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); close(); }
      }}
      onCancel={e=>{e.preventDefault(); close();}}>
      <TexturePreview src={url(data)} name={kind+" · "+name} actual={zoom}>
        <button onClick={()=>setZoom(!zoom)}>{zoom ? label("Ajustar","Fit") : "100%"}</button>
        <button onClick={close}><X/>{label("Fechar","Close")} · Esc</button>
      </TexturePreview>
    </dialog>}
  </>;
}

const menuLogo = "@ascenso/menu-logo";
const menuLink = "@ascenso/menu-link";

function MenuBranding({images, save}:{images:Pack; save:(pack:Pack)=>void}) {
  const storedLink = images[menuLink] ? new TextDecoder().decode(Uint8Array.from(atob(images[menuLink]),c=>c.charCodeAt(0))) : "";
  const [link, setLink] = useState(storedLink);
  const [error, setError] = useState("");
  useEffect(()=>setLink(storedLink),[storedLink]);

  async function importLogo(file:File) {
    setError("");
    try {
      if(file.size > 4*1024*1024) throw Error(label("PNG de até 4 MiB.","PNG up to 4 MiB."));
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(bytes.length<33 || ![137,80,78,71,13,10,26,10].every((byte,i)=>bytes[i]===byte))
        throw Error(label("Selecione um PNG.","Choose a PNG."));
      const dimensions=new DataView(bytes.buffer);
      if(dimensions.getUint32(16)>2048 || dimensions.getUint32(20)>2048)
        throw Error(label("Dimensão máxima de 2048 px por lado.","Maximum 2048 px per side."));
      const data=encode(bytes);
      const preview=new Image();
      preview.src=url(data);
      await preview.decode();
      save({...images,[menuLogo]:data});
    } catch(e) {setError(String(e));}
  }

  function saveLink() {
    setError("");
    try {
      const next={...images};
      if(link.trim()) {
        const parsed=new URL(link.trim());
        if(!["https:","http:"].includes(parsed.protocol) || parsed.username || parsed.password) throw Error();
        next[menuLink]=encode(new TextEncoder().encode(parsed.href));
      } else delete next[menuLink];
      save(next);
    } catch {setError(label("Use um endereço HTTP ou HTTPS válido.","Use a valid HTTP or HTTPS address."));}
  }

  return <details className="menu-branding">
    <summary>{label("Logo do mod no menu","Mod logo on the main menu")}</summary>
    <p>{label("Aparece à esquerda do Discord, junto da logo do Ascenso. Feche o jogo antes de aplicar.","Appears to the left of Discord, beside the Ascenso logo. Close the game before applying.")}</p>
    {images[menuLogo] && <img src={url(images[menuLogo])} alt={label("Logo do mod","Mod logo")} style={{width:132,height:54,objectFit:"contain"}} />}
    <div className="flex flex-wrap gap-2 items-center">
      <label>{label("Importar logo PNG","Import PNG logo")} <input type="file" accept=".png,image/png" onChange={e=>{
        const file=e.currentTarget.files?.[0];
        e.currentTarget.value="";
        if(file)void importLogo(file);
      }}/></label>
      {images[menuLogo] && <button onClick={()=>{const next={...images};delete next[menuLogo];save(next);}}>
        {label("Remover logo","Remove logo")}
      </button>}
    </div>
    <div className="flex flex-wrap gap-2 items-center">
      <input type="url" aria-label={label("Link da logo do mod","Mod logo URL")} placeholder="https://" value={link} onChange={e=>setLink(e.target.value)}/>
      <button onClick={saveLink}>{label("Salvar link","Save link")}</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </details>;
}
export function Images({images = emptyPack, save}:{images?:Pack; save:(pack:Pack)=>void}) {
  const [inventory, setInventory] = useState<Inventory | undefined>(cache);
  const [revision, rescan] = useState(0);
  const [scanning, setScanning] = useState(!cache || !!pending);
  const [scanError, setScanError] = useState("");
  const [importing, setImporting] = useState(false);
  const [query, search] = useState("");
  const [filter, setFilter] = useState("all");
  const [file, setFile] = useState("");
  const [selected, select] = useState(catalog[0].key);
  const [requested, requestPreview] = useState(false);
  useEffect(() => {
    if (cache && !pending && revision === 0) return;
    let active = true;
    setScanning(true);
    setScanError("");
    loadInventory(revision > 0).then(result => {
      if (active) setInventory(result);
    }).catch(e => { if (active) setScanError(String(e)); })
      .finally(() => { if (active) setScanning(false); });
    return () => { active = false; };
  }, [revision]);
  const all = useMemo(() => describe(inventory?.entries ?? (scanError ? initial : []), images), [inventory, images, scanError]);
  const files = useMemo(() => [...new Set(all.map(x => x.file))], [all]);
  const filters = [
    ["all", !inventory && scanError ? label("Índice parcial", "Partial index") : label("Todas", "All")],
    ["text", label("Com texto confirmado", "Confirmed text")],
    ["scene", label("Cenário com texto", "Scene text")],
    ["possible", label("Possível texto · nome", "Possible text · name")],
    ["unknown", label("Não confirmadas", "Unconfirmed")],
    ["replaced", label("Substituídas", "Replaced")],
  ];
  const accepts = (x: typeof all[number], id:string) =>
    id === "all" || id === x.kind || (id === "text" && x.kind === "scene") || (id === "replaced" && !!images[x.savedKey]);
  const needle = query.toLowerCase().trim();
  const matches = useMemo(() => all.filter(x => accepts(x,filter) && (!file || file === x.file) &&
    (!needle || [x.name, x.key, x.sample, x.format, x.width+"x"+x.height].join(" ").toLowerCase().includes(needle))), [all, filter, file, needle, images]);
  const entry = matches.find(x => x.key===selected) || matches[0];
  const position = matches.indexOf(entry);
  const pageSize = 100;
  const page = Math.floor(Math.max(0, position) / pageSize);
  const options = matches.slice(page * pageSize, (page + 1) * pageSize);
  const key = entry?.key;
  const empty = !entry?.width || !entry?.height;
  const [preview, setPreview] = useState({key:"", data:""});
  const original = preview.key === key ? preview.data : "";
  const [error, fail] = useState("");
  useEffect(()=>{
    fail("");
    if (!requested || !key || empty || scanning) return;
    let active = true;
    const timer = window.setTimeout(()=>{
      invoke<string>("original_png",{key}).then(data=>{
        if(active) setPreview({key,data});
      }).catch(e=>{if(active) fail(String(e));});
    },250);
    return ()=>{ active=false; clearTimeout(timer); };
  },[requested, key, empty, scanning, inventory]);
  function navigate(next: number) {
    requestPreview(true);
    select(matches[next].key);
  }
  async function importFile(file:File) {
    fail("");
    setImporting(true);
    try {
      if(file.size>128*1024*1024) throw Error("Max. 128 MiB");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const view = new DataView(bytes.buffer);
      if(bytes.length<33 || view.getUint32(0)!==0x89504e47 || view.getUint32(4)!==0x0d0a1a0a ||
         view.getUint32(16)!==entry.width || view.getUint32(20)!==entry.height)
        throw Error(`PNG · ${entry.width} × ${entry.height} px`);
      const data=encode(bytes);
      const img = new Image();
      img.src=url(data);
      await img.decode();
      const next = {...images};
      delete next[entry.savedKey];
      save({...next,[key]:data});
    } catch(e) {fail(String(e));} finally {setImporting(false);}
  }
  return <>
    <MenuBranding images={images} save={save}/>
    <p>{t("Importe um PNG com as dimensões originais. Feche o jogo e clique em Aplicar para testar. As imagens também entram no ZIP exportado.")}</p>
    <div className="flex flex-wrap gap-2 items-center">
      <ThemeSelect disabled={!inventory && scanning} aria-label={label("Classificação","Classification")} value={filter} onChange={e=>setFilter(e.target.value)}>
        {filters.map(([id,title])=><option key={id} value={id}>{title} · {all.filter(x=>accepts(x,id)).length}</option>)}
      </ThemeSelect>
      <ThemeSelect disabled={!inventory && scanning} aria-label={label("Arquivo","File")} value={file} onChange={e=>setFile(e.target.value)}>
        <option value="">{label("Todas as origens","All sources")}</option>
        {files.map(f=><option value={f} key={f}>{f}</option>)}
      </ThemeSelect>
      <button disabled={scanning} onClick={()=>{requestPreview(false);setFile("");setPreview({key:"",data:""});rescan(n=>n+1)}}>
        <RefreshCw/>{scanning?label("Buscando…","Scanning…"):inventory ? label("Reescanear","Rescan") : label("Buscar todas as texturas","Scan all textures")}
      </button>
    </div>
    {inventory && !scanning && <small>{label("Catálogo salvo neste dispositivo. Use Reescanear após atualizar o jogo.", "Catalog saved on this device. Rescan after updating the game.")}</small>}
    {scanning && <strong role="status" className="flex items-center gap-2">
      <RefreshCw className="animate-spin"/>
      {label("Buscando texturas do jogo…", "Scanning game textures…")}
    </strong>}
    <small>{label("Índice de OCR revisado. A busca inclui trechos de inscrições do cenário. Textos estilizados podem passar despercebidos.",
      "Reviewed OCR index. Search includes selected phrases from scene textures. Stylized text may be missed.")}</small>
    {scanError && <small className="gold break-all">{scanError}</small>}
    {!!inventory?.errors.length && <details><summary>{label("Falhas na leitura","Read errors")} · {inventory.errors.length}</summary>{inventory.errors.map((message,i)=><div key={i}>{message}</div>)}</details>}
    {(!scanning || inventory) && <>
    <input type="search" placeholder={t("Pesquisar imagens")} value={query} onChange={e=>{requestPreview(true);search(e.target.value)}}/>
    <div className="flex items-center gap-2">
      <button disabled={!page} onClick={()=>navigate((page-1)*pageSize)}>« 100</button>
      <button disabled={position<=0} onClick={()=>navigate(position-1)}>‹</button>
      <small>{position+1} / {matches.length}</small>
      <button disabled={!entry || position>=matches.length-1} onClick={()=>navigate(position+1)}>›</button>
      <button disabled={(page+1)*pageSize>=matches.length} onClick={()=>navigate((page+1)*pageSize)}>100 »</button>
    </div>
    <ThemeSelect aria-label={t("Imagens do jogo")} value={key || ""} onChange={e=>{requestPreview(true);select(e.target.value)}}>
      {options.map(x=><option value={x.key} key={x.key}>{images[x.savedKey]?"✓ ":""}{x.name} · {x.width}×{x.height} · {x.key}</option>)}
    </ThemeSelect>
    {!entry ? <small>{t("Nenhuma imagem encontrada.")}</small> : <>
      <div className="grid gap-1">
        <strong>{filters.find(([id])=>entry.kind===id)?.[1]} · {entry.width} × {entry.height} px · {entry.format}</strong>
        {entry.sample && <small>{label("Trechos", "Excerpts")} · {entry.sample}</small>}
        <small className="break-all">{key}</small>
        <small>{entry.size !== undefined && entry.size.toLocaleString()+" bytes"}
          {entry.mipmaps !== undefined && " · Texture2D · "+entry.mipmaps+" mip levels · Read/Write "+(entry.readable?"ON":"OFF")}
        </small>
        {entry.shared && <small className="gold">{label("A substituição afeta todas as texturas com este nome e dimensões.","Replacement affects all textures with this name and dimensions.")}</small>}
        {empty && <small>{label("Textura vazia gerada pelo jogo.","Empty runtime texture.")}</small>}
        {/BC6H|Half|Float/.test(entry.format || "") && <small className="gold">{label("HDR convertido para PNG de 8 bits. Pode haver perda de iluminação.","HDR converted to 8-bit PNG. Lighting may change.")}</small>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[original, images[entry.savedKey]].map((data,i)=><div key={i}>
          <div className="flex items-center justify-between mb-1">
            <h4>{t(i?"Tradução":"Original")}</h4>
            {data && <FullImage data={data} name={entry.name} kind={t(i?"Tradução":"Original")}/>}
          </div>
          <div className="grid h-44 place-items-center rounded-lg bg-black/40">
            {data ? <img className="max-h-44 max-w-full object-contain" src={url(data)} alt={entry.name}/> :
              !i && !empty && !requested ? <button disabled={scanning} onClick={()=>requestPreview(true)}>{label("Carregar prévia","Load preview")}</button> :
              <small>{i ? t("Sem substituição") : error || empty ? "—" : t("Carregando…")}</small>}
          </div>
        </div>)}
      </div>
      {error && <small className="gold break-all">{error}</small>}
      <div className="flex flex-wrap gap-2">
        <button disabled={!original} onClick={()=>download(entry.name.replace(/[^a-zA-Z0-9_-]+/g,"-")+".png",Uint8Array.from(atob(original),c=>c.charCodeAt(0))).catch(e=>fail(String(e)))}><Download/>{t("Baixar original")}</button>
        <button disabled={!original || importing} onClick={()=>document.getElementById("translatedPNG")?.click()}><Upload/>{t("Importar PNG")}</button>
        <input id="translatedPNG" type="file" accept="image/png" style={{display:"none"}} onChange={e=>{
          const file=e.target.files?.[0]; e.target.value=""; if(file) void importFile(file);
        }}/>
        <button disabled={importing || !images[entry.savedKey]} onClick={()=>{const next={...images};delete next[entry.savedKey];save(next);fail("");}}><RotateCcw/>{t("Restaurar original")}</button>
      </div>
    </>}
    </>}
  </>;
}
