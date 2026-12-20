import {Thunderstore} from "./ThunderstorePanel";
import {VariantMenu} from "./VariantMenu";
import {packVariants,type MenuOptions} from "./variantPack";
let menuWrites=Promise.resolve();
import { TranslationCsv } from "./TranslationCsv";
import { VariantManager, validName } from "./VariantManager";
import {ThemeSelect} from "./ThemeSelect";
import {Assistant,Dashboard,EditionSelect,ScanPreview,projectEdition,tr} from "./Studio";
import { TextUndo } from "./textUndo";
import { voiceKey, listVoices } from "./Voices";
import { Mic } from "lucide-react";
import { Team } from "./Team";
import { Users } from "lucide-react";
import { publishProgress } from "./progress";
import {Review,checkUpdates,type Undo} from "./Review";
import {Spelling,useSpell} from "./Spell";
import {Wrench} from "lucide-react";
import { GameButtons } from "./GameButtons";
import { validPlugin } from "./pluginName";
import { SaveQueue } from "./saveQueue";
import { Similar } from "./SimilarPanel";
import { counters } from "./counters";
import { TextActions } from "./OriginalActions";
import { Focus, CodeNotice } from "./Focus";
import { Maximize2 } from "lucide-react";
import { initialLocale, setLocale, t, status, type Locale } from "./i18n";
import { Settings } from "lucide-react";
const themes = [
  ["dark", "Escuro"],
  ["light", "Claro"],
  ["graphite", "Cinza"],
  ["amoled", "AMOLED"],
  ["gray", "Monocromático"],
  ["blue", "Oceano"],
  ["purple", "Ameixa"],
  ["amber", "Âmbar"],
];
type Visibility = { id: number; private: boolean };
function inspect(owner: string, repo: string, privacy = true, id?: number) {
  return invoke<Visibility>("cloud", {
    action: id ? "visibility" : "inspect",
    owner,
    repo,
    private: privacy,
    sha: id ? String(id) : "",
    message: "",
    body: "",
  });
}
import { reconcile, type Choice, type Conflict } from "./reconcile";
import { RefreshCw } from "lucide-react";
import {
  origin,
  playerLine, optionalCategory, unconfirmed,
  preferences,
  defaults,
  orderOptions,
  topicOptions,
  stateOptions,
  organize,
  summarize,
} from "./catalog";
import {Marked, Diagnostics, ExportChecks, KeySettings, defaults92, chord, snapshot,changesText} from "./Workflow";
import {attributed,repository,delta} from "./workflow";
import {translationJSON} from "./model";
import { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import {
  Globe2,
  SlidersHorizontal,
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  FileUp,
  Folder,
  FolderOpen,
  History,
  List,
  MonitorDown,
  Moon,
  Plus,
  Search,
  Star,
  Sun,
  X,
} from "lucide-react";
import {
  newProject,
  languages,
  languageName,
  languageFile,
  has,
  group,
  warning,
  merge,
  restore,
  parseFile,
  mod,
  backup,
  planSync,
  encode,
  download,
  sync,
  type Project,
  type Line,
} from "./model";
import { skyline } from "./art";
import "flag-icons/css/flag-icons.min.css";
import "./style.css";

function Flag({ language }: { language: string }) {
  if (!Object.hasOwn(languages, language))
    return <Globe2 aria-label={t("Idioma personalizado")} />;
  return <span className={"fi fi-" + language.split("-")[1].toLowerCase()} />;
}
const initial = newProject("White Knuckle", "pt-BR");
const dbRevision = new Map<string, number>();
const queue = new SaveQueue();
function App() {
  const [projects, setProjects] = useState<Project[]>([initial]);
  const [id, setId] = useState(initial.id);
  const p = projects.find((x) => x.id === id)!;
  const [translator,rename]=useState<string>(localStorage.translator||"");
  const [compact,density]=useState(localStorage.compact==="true");
  const [keys,bind]=useState<typeof defaults92>(()=>({...defaults92,...JSON.parse(localStorage.shortcuts92||"{}")}));
  const [changeLog,setLog]=useState("");
  const by=translator.trim()||p.remote?.account||p.remote?.owner||"";
  const spell=useSpell(p)
  const [tab,setTab]=useState(0)
  const [undo,remember]=useState<Undo>()
  const [dismissed,dismissUpdate]=useState(false)
  const [available,availableVersion]=useState("")
  useEffect(()=>{
    if(localStorage.updateCheck!=="off")checkUpdates().then(v=>{if(v.available)availableVersion(v.latest)}).catch(()=>{})
  },[])
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState(localStorage.theme || "dark");
  const [locale, changeLocale] = useState(initialLocale);
  const [privacy, setPrivacy] = useState(true);
  const [visibility, setVisibility] = useState<Visibility>();
  const [confirmPrivate, setConfirmPrivate] = useState<boolean | null>(null);

  const [saved, setSaved] = useState("Abrindo banco…");
  const [error, setError] = useState("");
  const [message, msg] = useState("");
  const [busy, setBusy] = useState("");
  const [modal, show] = useState("");
  const [query, search] = useState("");
  const [notesOnly, setNotesOnly] = useState(false);
  const [filter, filterBy] = useState("Todos");
  const [section, choose] = useState("Catálogo");
  const [selected, pick] = useState("");
  const [pinned, pin] = useState("");
  const [unsavedExit, exitWarning] = useState(false);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("pt-BR");
  const [customName, setCustomName] = useState("");
  const languageValue =
    language === "custom" ? "custom:" + customName.trim() : language;
  const [prefs, setPrefs] = useState(() => preferences(initial.id));
  const [editingPrefs, setEditingPrefs] = useState(defaults);
  const [repo, setRepo] = useState("");
  const [owner, setOwner] = useState("");
  const [code, setCode] = useState("");
  const [pluginName, setPluginName] = useState("Ascenso");
  const [draft, setDraft] = useState("");
  const [page, setPage] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);
  const failed = useRef(new Map<string, Project>());
  const [failedCount, setFailedCount] = useState(0);
  const [cloudError, setCloudError] = useState("");
  const [mode, setMode] = useState("");
  const [selection,selectEdition]=useState({id:"",name:""});
  const names = useMemo(() => Array.from(new Set([
    ...(p.variantNames || []),
    ...p.lines.flatMap(line => Object.keys(line.variants || {})),
  ])), [p.lines, p.variantNames]);
  const editionName = selection.id === p.id && names.includes(selection.name) ? selection.name : "";
  const setEdition = (editionName: string, patch?: Partial<Project>) => {
    // Promoting a variant preserves each translator's attribution.
    if (patch) store({ ...p, ...patch, updated: Math.max(Date.now(), p.updated + 1) });
    else if (editionName && !p.variantNames?.includes(editionName)) {
      update({ variantNames: [...new Set([...names, editionName])] });
    }
    setPublished("");
    setLog("");
    selectEdition({ id: p.id, name: editionName });
    setPreviewRelease(undefined);
  };
  const edition=useMemo(()=>projectEdition(p,editionName),[p,editionName]);
  const [menus,setMenus]=useState<Record<string,MenuOptions>>({});
  const options=menus[p.id];
  function saveMenu(next:MenuOptions) {
    const all={...menus,[p.id]:next};
    setMenus(all);
    menuWrites=menuWrites.then(()=>invoke<void>("variant_settings",{data:all})).catch(e=>setError(String(e)));
  }
  const bundle=()=>packVariants(p,names,options,editionName,translationJSON);
  const newVariantTitle = tr("Nova variante", "New variant");
  const createVariant = () => { setDraft(""); show(newVariantTitle); };
  const validVariant = validName(draft.trim(), names, p.baseName);
  const catalog = useMemo(()=>edition.lines.filter(playerLine),[edition.lines]);
  const optional = useMemo(()=>edition.lines.filter(l=>!l.removed && unconfirmed(l)),[edition.lines]);
  const viewingOptional = section === "/" + optionalCategory;
  const pool = viewingOptional ? optional : catalog;
  const editionLines = useMemo(()=>catalog.filter(l=>!l.removed),[catalog]);
  const active = useMemo(()=>p.lines.filter(l=>playerLine(l)&&!l.removed),[p.lines]);
  const done = editionLines.filter(has).length;
  const cats = useMemo(()=>summarize(editionLines),[editionLines]);
  const ordered = organize(cats, prefs);
  const filtered =
    prefs.topic !== defaults.topic || prefs.state !== defaults.state;
  const preview =
    modal === "Organizar categorias" ? organize(cats, editingPrefs) : [];
  function applyPreferences(next: typeof defaults) {
    setPrefs(next);
    localStorage.setItem("categories." + id, JSON.stringify(next));
    if (
      section.startsWith("/") &&
      !organize(cats, next).some((c) => "/" + c.name === section)
    )
      reset();
    show("");
  }
  const [lineFont,scopeFont]=useState(false)
  function tools(i:number){scopeFont(i===4);setTab(i);show("Ferramentas")}
  const [regex,toggleRegex]=useState(false);
  const [exact,toggleCase]=useState(false);
  const [matchKeys,setMatches]=useState(new Set<string>());
  const [searchError,setSearchError]=useState("");
  const q=regex?query:(exact?query:query.toLowerCase()).trim();
  useEffect(()=>{
    setSearchError("");
    if(!regex||!q)return;
    try{new RegExp(q,exact?"u":"iu")}catch{
      setSearchError(tr("Expressão inválida","Invalid expression"));setMatches(new Set());return
    }
    const worker=new Worker(new URL("./search.worker.ts",import.meta.url),{type:"module"});
    const timer=setTimeout(()=>{worker.terminate();setMatches(new Set());setSearchError(tr("Busca excedeu o tempo limite","Search timed out"))},1800);
    worker.onmessage=e=>{clearTimeout(timer);setMatches(new Set(e.data));worker.terminate()};
    worker.postMessage({lines:pool,pattern:q,exact,notes:notesOnly});
    return ()=>{clearTimeout(timer);worker.terminate()}
  },[regex,q,exact,notesOnly,pool]);
  const [incoming,setIncoming]=useState<Line[]>([]);
  const studioTitle=tr("Preparar lançamento","Release review");
  const scanTitle=tr("Comparar versões","Compare versions");
  const lines = useMemo(()=>pool.filter((l) => {
    const matches=(text?:string)=>text!==undefined&&(exact?text:text.toLowerCase()).includes(q);
    if (section === "Arquivadas")
      return l.removed && (regex&&q?matchKeys.has(l.key):notesOnly?!!l.note?.trim()&&matches(l.note):matches(l.source));
    if (
      l.removed ||
      (section.startsWith("@") && l.key!==pinned && (!has(l) || (l.author?.trim()||"")!==section.slice(1))) ||
      (section === "Favoritas" && !l.star) ||
      (section === "Alteradas" && !l.old) ||
      (section.startsWith("/") && group(l) !== section.slice(1))
    )
      return false;
    if (l.key === pinned) return true;
    if (
      (filter === "Pendentes" && has(l)) ||
      (filter === "Traduzidas" && !has(l)) ||
      (filter === "Revisar" && !l.review) ||
      (filter === "Alertas" && !warning(l))
    )
      return false;
    if(regex&&q)return matchKeys.has(l.key);
    if (notesOnly) return !!l.note?.trim() && matches(l.note);
    return (
      !q ||
      [l.source, l.target, l.key, l.note,l.author].some((t) =>
        matches(t),
      )
    );
  }),[pool,section,pinned,filter,q,notesOnly,regex,exact,matchKeys]);
  const archived = section === "Arquivadas";
  const [checkedKeys, setCheckedKeys] = useState(new Set<string>());
  useEffect(() => setCheckedKeys(new Set()), [id, section, query, notesOnly, exact, regex]);
  const checkedRows = archived ? lines.filter(l => checkedKeys.has(l.key)) : [];
  function unarchive(rows: Line[]) {
    const keys = new Set(rows.map(l => l.key));
    update({lines:p.lines.map(l => l.removed && keys.has(l.key)
      ? {...l, removed:false, keepActive:true} : l)});
    setCheckedKeys(new Set());
    pin("");
    pick("");
    setPage(currentPage);
  }
  const per = 50;
  const index = lines.findIndex((l) => l.key === selected);
  const currentPage = Math.min(
    index >= 0 ? Math.floor(index / per) : page,
    Math.max(0, Math.ceil(lines.length / per) - 1),
  );
  const displayed =
    lines[
      index >= 0 && Math.floor(index / per) === currentPage
        ? index
        : currentPage * per
    ];
  const pos = lines.indexOf(displayed);
  const row = editionName && displayed
    ? p.lines.find(l => l.key === displayed.key)!
    : displayed;
  const variant = editionName ? row?.variants?.[editionName] : undefined;
  const editKey = JSON.stringify([p.id, row?.key, editionName]);
  // Keep a cleared field editable until blur, even though the saved line already inherits.
  const [cleared, setCleared] = useState("");
  useEffect(() => setCleared(""), [editKey]);
  const editorRow = displayed && cleared === editKey ? {...displayed, target: ""} : displayed;
  const editionLabel = editionName || p.baseName ? " · " + (editionName || p.baseName) : "";
  const basePreview = row && editionName && (
    <div className="basePreview">
      <div className="flex items-center justify-between">
        <h4>{p.baseName || tr("Tradução principal", "Base translation")}</h4>
        {has(row) && (
          <TextActions
            base
            key={editKey}
            source={row.target!}
            replace={() => {
              if (has(editorRow) && editorRow.target !== row.target &&
                  !window.confirm(t("Substituir o texto da variante pela tradução principal?"))) return;
              if (variant || editorRow.target !== row.target) edit({ target: row.target });
              const field = document.querySelector<HTMLTextAreaElement>("dialog[open] [data-translation]") || input.current;
              field?.focus();
            }}
          />
        )}
      </div>
      {row.target || <small>{tr("Ainda sem tradução", "No translation yet")}</small>}
      {variant && variant.base !== (row.target || "") && (
        <div className="gold">{tr("Tradução principal alterada", "Base translation changed")}</div>
      )}
    </div>
  );
  function lineLog() {
    return [
      `ID: #${String(pos + 1).padStart(4, "0")}`,
      `${t("Caminho")}: ${row.key}`,
      `${t("Categoria")}: ${t(group(row))}`,
      "",
      `${t("Original")} · ${row.source.length} ${t("caracteres")}:`,
      row.source,
      "",
      `${t("Tradução")} (${p.language})${editionLabel} · ${editorRow.target?.length || 0} ${t("caracteres")}:`,
      editorRow.target ?? "",
    ].join("\n");
  }
  const restoreScroll=useRef<number|null>(null);
  useEffect(()=>{
    if(!ready||!list.current)return;
    const el=list.current;
    if(restoreScroll.current!==null){el.scrollTop=restoreScroll.current;restoreScroll.current=null}
    let timer=0;
    const save=()=>{try{localStorage["session."+id]=JSON.stringify({section,query,filter,selected:row?.key,page:currentPage,pinned,top:el.scrollTop})}catch{}};
    const scroll=()=>{clearTimeout(timer);timer=window.setTimeout(save,180)};
    save();el.addEventListener("scroll",scroll);
    return ()=>{clearTimeout(timer);el.removeEventListener("scroll",scroll)};
  },[ready,id,section,query,filter,row?.key,currentPage,pinned]);
  function reset(s = "Catálogo") {
    setNotesOnly(false);toggleRegex(false);toggleCase(false);
    pin("");
    choose(s);
    search("");
    filterBy("Todos");
    setPage(0);
    pick("");
  }
  function switchTo(next: Project) {
    setId(next.id);
    setPrefs(preferences(next.id));
    localStorage.last = next.id;
    reset();
    try{
      const v=JSON.parse(localStorage["session."+next.id]||"null");
      if(v&&next.lines.some(l=>l.key===v.selected)){
        choose(v.section);search(v.query);filterBy(v.filter);pick(v.selected);setPage(v.page);pin(v.pinned);restoreScroll.current=v.top;
      }
    }catch{}
    show("");
    msg("");
    setCloudError("");
  }
  const lastTyping = useRef<{id:string; key:string; author:string} | null>(null);
  function store(next: Project, typingKey?: string) {
    latest.current.projects = [
      next,
      ...latest.current.projects.filter((x) => x.id !== next.id),
    ];
    setProjects((prev) => [next, ...prev.filter((x) => x.id !== next.id)]);
    const n = ++sequence.current;
    setSaved("Salvando…");
    queue.schedule(next.id, async () => {
      try {
        const last = lastTyping.current;
        const groupHistory = !!typingKey && last?.id === next.id && last.key === typingKey && last.author === by;
        const rev = await invoke<number>("save", {
          groupHistory,
          project: next,
          rev: dbRevision.get(next.id) || 0,
        });
        lastTyping.current = typingKey ? {id:next.id,key:typingKey,author:by} : null;
        dbRevision.set(next.id, rev);
        failed.current.delete(next.id);
        if (sequence.current === n) setSaved("Salvo no dispositivo");
      } catch (e) {
        failed.current.set(next.id, next);
        setError(String(e));
        setSaved("Falha ao salvar");
      }
      setFailedCount(failed.current.size);
    });
  }
  function update(data: Partial<Project>) {
    if(data.lines && data.lines.length===p.lines.length){
      const before=new Map(p.lines.map(l=>[l.key,l]));
      data.lines=data.lines.map(l=>{
        const old=before.get(l.key);
        if(!old||old.target===l.target)return l;
        return {...l,author:attributed(old,l.target||"",by).author};
      });
    }
    store({ ...p, ...data, updated: Math.max(Date.now(), p.updated + 1) });
  }
  const [typing] = useState(() => new TextUndo());
  function edit(data: Partial<Line>, field?: HTMLTextAreaElement, kind?: string, replay=false) {
    if (row && data.target !== undefined) {
      if (!replay) typing.record(editKey, editorRow.target || "", data.target, field, kind);
      if (editionName) {
        const { target, ...rest } = data;
        const variants = { ...row.variants };
        setCleared(target ? "" : editKey);
        if (target && target !== row.target) variants[editionName] = { text: target, author: by, base: row.target || "" };
        else delete variants[editionName];
        data = { ...rest, variants };
      }
    }
    if (row && (data.target !== undefined || data.note !== undefined || data.variants || data.comments))
      pin(row.key);
    if (row)
      store({...p,updated:Math.max(Date.now(),p.updated+1),
        lines:p.lines.map(l=>l!==row?l:{...(data.target===undefined?l:attributed(l,data.target,by)),...data})
      }, data.target !== undefined ? row.key : undefined);
  }
  function openSimilar(line: Line) {
    const i = lines.findIndex(l => l.key === line.key);
    if (i >= 0) return go(i);
    reset();
    pick(line.key);
    requestAnimationFrame(() => {
      list.current
        ?.querySelector(".selected")
        ?.scrollIntoView({ block: "nearest" });
      input.current?.focus();
    });
  }
  function go(i: number) {
    if (!lines[i]) return;
    pin("");
    pick(lines[i].key);
    setPage(Math.floor(i / per));
    requestAnimationFrame(() => {
      list.current
        ?.querySelector(".selected")
        ?.scrollIntoView({ block: "nearest" });
      input.current?.focus();
    });
  }
  useEffect(() => {
    skyline();
    invoke<Record<string,MenuOptions>>("variant_settings").then(setMenus).catch(e=>setError(String(e)));
    invoke<Project[]>("load")
      .then((data) => {
        data = data.map((project) => ({
          ...project,
          lines: counters(project.lines),
        }));
        for (const project of data) dbRevision.set(project.id, project.rev);
        if (data.length) {
          setProjects(data);
          switchTo(data.find((x) => x.id === localStorage.last) || data[0]);
          setSaved("Salvo no dispositivo");
        } else store(initial);
        setReady(true);
      })
      .catch((e) => setError(String(e)));
    const close = getCurrentWindow().onCloseRequested(async (event) => {
      event.preventDefault();
      await exitRef.current();
    });
    const listener = listen<string>("device-code", (e) => setCode(e.payload));
    return () => {
      close.then((stop) => stop());
      listener.then((stop) => stop());
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    setLocale(locale);
    localStorage.theme = theme;
  }, [theme, locale]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) show("");
      if(e.isComposing||e.defaultPrevented||busy||(modal&&modal!=="Modo foco"))return;
      const field=e.target;
      const key=e.key.toLowerCase();
      if (row && field instanceof HTMLTextAreaElement && field.hasAttribute("data-translation")
          && (e.ctrlKey || e.metaKey) && !e.altKey && (key==="z" || key==="y")) {
        e.preventDefault();
        const next=typing.step(editKey,field,key==="y" || e.shiftKey);
        if (next) {
          edit({target:next.text},undefined,undefined,true);
          queueMicrotask(()=>field.setSelectionRange(next.start,next.end));
        }
        return;
      }
      const c=chord(e);
      if(!Object.values(keys).includes(c))return;
      e.preventDefault();
      if(c===keys["Preparar lançamento"])show(studioTitle);
      else if(c===keys.Pesquisar){show("");document.querySelector<HTMLInputElement>("#search")?.focus()}
      else if(c===keys.Aplicar)document.querySelector<HTMLButtonElement>("[data-apply]")?.click();
      else if(row){
        if(c===keys["Próxima linha"])go(pos+1);
        if(c===keys["Linha anterior"])go(pos-1);
        if(c===keys.Revisar)edit({review:!row.review});
        if(c===keys["Modo foco"])show(modal?"":"Modo foco");
        if(c===keys["Copiar original"]&&(!has(editorRow)||confirm(t("Substituir tradução?"))))edit({target:row.source});
      }
    };
    window.addEventListener("keydown", handler);
    window.addEventListener("beforeinput",typing.capture,true);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("beforeinput",typing.capture,true);
    };
  });
  async function task(label: string, action: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    setError("");
    msg("");
    try {
      await action();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy("");
    }
  }
  function ingest(incoming: Line[], scan = false) {
    if (!incoming.length) throw Error("Nenhum texto encontrado.");
    const result = merge(p, incoming, scan);
    update({ lines: result.lines });
    reset();
    show("");
    msg(result.summary);
  }
  function scan() {
    task("Lendo arquivos do jogo…", async () =>
      {const next=JSON.parse(await invoke<string>("extract"));
       if(!p.lines.length)ingest(next,true);
       else if(next.length){setIncoming(next);show(scanTitle)}
       else throw Error("Nenhum texto encontrado.")},
    );
  }
  function openProject(create: boolean) {
    setName(create ? "" : p.name);
    const custom = !create && p.language.startsWith("custom:");
    setCustomName(custom ? languageName(p.language) : "");
    setLanguage(create ? "pt-BR" : custom ? "custom" : p.language);
    show(create ? "Novo projeto" : "Editar projeto");
  }
  function selectFile(type: string) {
    setMode(type);
    file.current!.value = "";
    file.current!.click();
  }
  async function read(f: File) {
    const text = await f.text();
    if (mode === "restore") {
      const obj = JSON.parse(text);
      if (obj.version === 1 && obj.changes) {
        const imported: Line[] = [];
        for (const [key, data] of Object.entries<any>(obj.changes)) {
          const path = JSON.parse(key),
            source = path.at(-1);
          if (typeof source !== "string") continue;
          imported.push({
            source,
            key: "legacy/" + key,
            group: path[0] || "Anterior",
            target: data.target,
            note: data.notes,
            category: data.category,
            star: data.star,
            review: true,
          });
        }
        const next = restore({
          format: "ascenso2",
          name: "White Knuckle • anterior",
          language: "pt-BR",
          lines: imported,
          glossary: "",
        });
        store(next);
        switchTo(next);
        msg(
          "Edições antigas importadas para revisão. O backup anterior só contém as linhas editadas.",
        );
        return;
      }
      const next = restore(obj);
      store(next);
      switchTo(next);
      return;
    }
    ingest(parseFile(text, f.name));
  }
  function openCloud() {
    setVisibility(undefined);
    setPrivacy(true);
    setConfirmPrivate(null);
    setCode("");
    setOwner("");
    setRepo(
      p.remote?.repo ||
        "Ascenso-" +
          p.name.replace(/[^a-zA-Z0-9_-]/g, "-") +
          "-" +
          languageFile(p.language),
    );
    show("GitHub");
    task("Verificando conta…", async () => {
      try {
        setOwner(await invoke("account"));
      } catch {
        setOwner("");
      }
    });
  }
  useEffect(() => {
    let cancelled = false;
    if (modal === "GitHub" && owner && p.remote?.owner === owner) {
      inspect(owner, p.remote.repo)
        .then((result) => {
          if (!cancelled) setVisibility(result);
        })
        .catch((e) => {
          if (!cancelled) setError(String(e));
        });
    }
    return () => {
      cancelled = true;
    };
  }, [modal, owner, p.remote?.repo]);
  async function updateProgress(project: Project) {
    try { await publishProgress(project); }
    catch (e) { setCloudError(t("Projeto sincronizado, mas o README não foi atualizado.") + " " + String(e)); }
  }
  async function send(action: string) {
    const address=repository(repo,owner);
    if(!address)throw Error(t("Use dono/repositório ou a URL do GitHub."));

    const remote = p.remote || {
      ...address,
      account:owner,
      sha: "",
      synced: 0,
      private: privacy,
    };
    if(action!=="read"&&address.owner.toLowerCase()!==owner.toLowerCase())throw Error(t("Para entrar na equipe, abra o backup do GitHub."));
    const next = await sync(p, remote, action);
    if(action==="read"&&projects.some(x=>x.remote?.repo===remote.repo&&x.remote?.owner===remote.owner))throw Error(t("Projeto já vinculado."));
    store(next);
    switchTo(next);
    msg("Sincronizado com " + remote.owner + "/" + remote.repo);
    if(action!=="read"||next.remote?.owner===owner)await updateProgress(next);
  }
  const [auto, setAuto] = useState(() => localStorage.autoSync !== "off");
  const [working, setWorking] = useState(false);
  const [pending, setPending] = useState<{
    local: Project;
    github: Project;
    conflicts: Conflict[];
    exit: boolean;
  }>();
  const [choices, setChoices] = useState<Choice[]>([]);
  const [releaseRepo, setReleaseRepo] = useState("");
  const [previewRelease, setPreviewRelease] = useState<{
    full: string;
    version: string;
    private: boolean;
  }>();
  const [published, setPublished] = useState("");
  const latest = useRef({ projects, busy, modal, auto, id });
  latest.current = { projects, busy, modal, auto, id };
  const running = useRef<Promise<boolean> | null>(null);
  const closing = useRef(false);
  const current = (key: string) =>
    latest.current.projects.find((x) => x.id === key);
  async function drain() {
    await queue.flush();
    if (failed.current.size)
      throw Error("Há alterações sem salvar neste dispositivo.");
  }
  async function installUpdate(tag:string) {
    if (closing.current || busy || !ready) return;
    closing.current=true;
    setError("");
    show("Atualizações");
    setBusy("Salvando antes de sair…");
    try {
      if (running.current) await running.current;
      await drain();
      setBusy("Baixando e verificando a atualização…");
      await invoke("install_update",{tag});
    } catch(e) {
      closing.current=false;
      setBusy("");
      setError(t("Não foi possível atualizar.")+" "+String(e));
    }
  }
  async function exchange(
    key: string,
    manual = false,
    exit = false,
    resolution?: typeof pending,
  ) {
    await drain();
    const start = current(key);
    if (!start?.remote) return true;
    const github =
      resolution?.github ?? (await sync(start, start.remote, "read"));
    const local = current(key);
    if (
      !local?.remote ||
      local.remote !== start.remote ||
      (resolution && resolution.local !== local)
    )
      throw Error("O projeto mudou. Sincronize novamente.");
    if (!manual && !latest.current.auto) return true;
    if (
      !exit &&
      !manual &&
      latest.current.modal &&
      latest.current.id === key &&
      latest.current.modal !== "GitHub"
    ) {
      if (local.remote.sha !== github.remote!.sha)
        setCloudError(
          "Há alterações no GitHub. Sincronize ao terminar esta tarefa.",
        );
      return true;
    }
    if(!manual && !resolution && local.remote.sha===github.remote?.sha && local.updated===local.remote.synced)return true;
    const { project, conflicts, changed } = planSync(
      local,
      github,
      resolution ? choices : [],
    );
    if (conflicts.length && !resolution) {
      if (!exit && !manual && latest.current.modal)
        throw Error("Conflito no GitHub. Clique em Sincronizar agora.");
      setPending({ local, github, conflicts, exit });
      setChoices([]);
      setError("");
      show("Resolver conflitos");
      return false;
    }
    if (changed) await drain();
    if (current(key) !== local)
      throw Error("Novas edições pendentes. Sincronize novamente.");
    const result = changed
      ? await sync(
          { ...project, updated: Date.now() },
          github.remote!,
          "push",
          github,
        )
      : { ...project, updated: github.updated, remote: github.remote };
    const now = current(key);
    if (now?.remote !== local.remote) return true;
    if (now !== local) {
      // Preserve typing that happened while the PUT was in flight.
      const extra = reconcile(local, now, result);
      if (extra.conflicts.length)
        throw Error("Edição simultânea. Sincronize novamente para comparar.");
      store({
        ...extra.project,
        remote: result.remote,
        updated: Math.max(Date.now(), result.updated + 1),
      });
    } else if (
      changed ||
      local.remote.sha !== github.remote!.sha ||
      !local.remote.base ||
      local.updated !== local.remote.synced
    ) {
      store(result);
    }
    await drain();
    if (manual || changed) await updateProgress(result);
    if (manual || changed || local.remote.sha !== github.remote!.sha)
      msg(local.name + " • Sincronizado com o GitHub");
    if (
      manual &&
      ["GitHub", "Resolver conflitos"].includes(latest.current.modal)
    )
      show("");
    return true;
  }
  function runSync(
    keys: string[],
    manual = false,
    exit = false,
    resolution?: typeof pending,
  ) {
    if (running.current) return running.current;
    setCloudError("");
    setWorking(true);
    const job = (async () => {
      for (const key of keys) {
        try {
          if (!(await exchange(key, manual, exit, resolution))) return false;
        } catch (e) {
          const reason = (current(key)?.name || "Projeto") + " • " + String(e);
          setCloudError(reason);
          if (manual || exit) setError(reason);
          if (exit) show("Sincronização pendente");
          if (manual || exit) return false;
        }
      }
      return true;
    })().finally(() => {
      running.current = null;
      setWorking(false);
    });
    running.current = job;
    return job;
  }
  function manualSync() {
    if (!p.remote) return openCloud();
    setError("");
    void runSync([id], true);
  }
  async function finish() {
    try {
      await drain();
      await getCurrentWindow().destroy();
    } catch (e) {
      setError(String(e));
      exitWarning(true);
      show("Falha ao salvar");
    }
  }
  async function onExit() {
    if (closing.current || latest.current.busy) return;
    setError("");
    closing.current = true;
    setBusy("Salvando antes de sair…");
    try {
      await drain();
      if (
        latest.current.auto &&
        latest.current.projects.some((x) => x.remote)
      ) {
        setBusy("Sincronizando antes de sair…");
        if (running.current) await running.current;
        const keys = latest.current.projects
          .filter((x) => x.remote)
          .map((x) => x.id);
        if (keys.length && !(await runSync(keys, false, true))) return;
      }
      await finish();
    } catch (e) {
      setError(String(e));
      exitWarning(true);
      show("Falha ao salvar");
    } finally {
      closing.current = false;
      setBusy("");
    }
  }
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  useEffect(() => {
    if (!ready || !auto || !p.remote) return;
    let cancelled = false;
    void (async () => {
      if (running.current) await running.current;
      if (!cancelled && !closing.current) await runSync([id]);
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, id, auto]);
  useEffect(() => {
    if (!auto || !ready) return;
    const timer = setInterval(() => {
      const state = latest.current;
      if (!running.current && !state.busy && !state.modal && !closing.current)
        void runSync(state.projects.filter((x) => x.remote).map((x) => x.id));
    }, 300000);
    return () => clearInterval(timer);
  }, [auto, ready]);
  const nav = (s: string, count: number | string, icon: React.ReactNode) => (
    <button
      key={s}
      title={t(s.replace(/^\//, ""))}
      className={section === s ? "active" : ""}
      onClick={() => reset(s)}
    >
      {icon}
      <span className="truncate">{t(s.replace(/^\//, ""))}</span>
      <small>{count}</small>
    </button>
  );
  function openExport() {
    setPreviewRelease(undefined);
    setPublished("");setLog("");
    setReleaseRepo(localStorage["release." + p.id] || (p.remote?.account && p.remote.account!==p.remote.owner?"":p.remote?.repo) || "");
    setPluginName(localStorage["plugin." + p.id] || "Ascenso");
    show("Exportar mod");
  }
  const identity=<label>{t("Nome do tradutor")}<input maxLength={60} placeholder={p.remote?.account||owner||t("Seu nome")} value={translator} onChange={e=>{rename(e.target.value);localStorage.translator=e.target.value}}/><small>{t("Visível no projeto compartilhado. Sem nome, usamos sua conta vinculada.")}</small></label>;
  const jump=(l:Line)=>{show("");reset();pick(l.key);pin(l.key)};
  const notice = error || cloudError || message;
  const [voiceCount,countVoices]=useState(0);
  useEffect(()=>{
    let active=true;
    countVoices(0);
    if(modal==="Exportar mod")listVoices(p.id).then(x=>{if(active)countVoices(x.length)}).catch(e=>setError(String(e)));
    return ()=>{active=false};
  },[modal,p.id]);
  const readyLines = useMemo(()=>modal==="Exportar mod"?editionLines.filter((l) => has(l)):[],[editionLines,modal]);
  const percent = active.length
    ? Number(((done / active.length) * 100).toFixed(2))
    : 0;
  return (
    <div className={"shell"+(compact?" compact92":"")}>
      <aside>
        <div className="brand">
          <img
            src={new URL("../src-tauri/icons/icon.png", import.meta.url).href}
          />
          Ascenso
        </div>
        <canvas width="248" height="98" />
        <section>
          <button className="project" onClick={() => show("Projetos")}>
            <Flag language={p.language} />
            <span className="truncate">{p.name}</span>
            <ChevronDown />
          </button>
          <div className="track">
            <div
              style={{
                width: (active.length ? (done / active.length) * 100 : 0) + "%",
              }}
            />
          </div>
          <div className="flex justify-between">
            <small>
              {done} {t("de")} {active.length} {t("traduzidas")}{" "}
            </small>
            <strong>{percent}%</strong>
          </div>
        </section>
        <nav>
          <h4>{t("Biblioteca")}</h4>
          {nav("Catálogo", active.length, <List />)}
          {nav("Favoritas", active.filter((l) => l.star).length, <Star />)}
          {nav("Alteradas", active.filter((l) => l.old).length, <History />)}
          {nav("Arquivadas", catalog.length - active.length, <Folder />)}
          <button className="reviewLink" onClick={()=>show("Diagnóstico ao vivo")}><MonitorDown/>{t("Diagnóstico ao vivo")}</button>
          <button className="reviewLink" onClick={()=>tools(available?8:1)}><Wrench/>{t("Ferramentas")}{available&&<small>{available}</small>}</button>
          <button className="reviewLink" onClick={()=>show(studioTitle)}><List/>{studioTitle}</button>
          <div className="catHeading">
            <h4>{t("Categorias")}</h4>
            <button
              className={
                filtered || prefs.order !== defaults.order
                  ? "sorting marked"
                  : "sorting"
              }
              aria-label={t("Organizar categorias")}
              title={t("Ordenar e filtrar categorias")}
              onClick={() => {
                setEditingPrefs(prefs);
                show("Organizar categorias");
              }}
            >
              <SlidersHorizontal />
              {t("Filtros")}{" "}
            </button>
          </div>
          {filtered && (
            <button
              className="catReset"
              title={t("Limpar filtros")}
              onClick={() =>
                applyPreferences({
                  ...prefs,
                  topic: defaults.topic,
                  state: defaults.state,
                })
              }
            >
              <span className="truncate">
                {[
                  prefs.topic !== defaults.topic ? prefs.topic : "",
                  prefs.state !== defaults.state ? prefs.state : "",
                ]
                  .filter(Boolean)
                  .map(t)
                  .join(" · ")}
              </span>
              <X />
            </button>
          )}
          {optional.length > 0 && nav("/"+optionalCategory, optional.length, <Folder />)}
          {ordered.map((c) =>
            nav(
              "/" + c.name,
              `${c.done}/${c.total}`,
              c.name === "Solar Knight" ? (
                <span title={t("Possivelmente não utilizado")}>⚠</span>
              ) : (
                <Folder />
              ),
            ),
          )}
          {!ordered.length && filtered && (
            <small className="block p-3">
              {t("Nenhuma categoria neste filtro.")}
            </small>
          )}
        </nav>
        <footer>
          <button onClick={()=>show("Equipe")}><Users/>{t("Equipe")}</button>
          <button onClick={() => show("Glossário")}>
            <BookOpen />
            {t("Glossário")}{" "}
          </button>
          <button onClick={openCloud}>
            <Cloud />
            GitHub
            <small>
              {p.remote
                ? p.updated === p.remote.synced
                  ? t("Em dia")
                  : t("Pendente")
                : t("Vincular")}
            </small>
          </button>
        </footer>
      </aside>
      <main>
        <header>
          <button onClick={() => show("Projetos")}>
            <FolderOpen />
            {t("Projetos")}{" "}
          </button>
          <button onClick={() => show("Textos do jogo")}>
            <MonitorDown />
            {t("Textos")}{" "}
          </button>
          <button
            role="switch"
            aria-checked={auto}
            className="auto"
            title={t(
              "Sincroniza o projeto atual com o GitHub ao abrir o projeto ou ativar o Auto-sync. A cada 5 minutos, se o app estiver livre e sem diálogos abertos, sincroniza todos os projetos vinculados. Ao sair, envia as alterações pendentes.",
            )}
            onClick={() => {
              localStorage.autoSync = auto ? "off" : "on";
              setAuto(!auto);
            }}
          >
            <i />
            Auto-sync
          </button>
          <button
            className="syncNow"
            title={t("Sincronizar agora")}
            disabled={working}
            onClick={manualSync}
          >
            <RefreshCw className={working ? "spin" : ""} />
            <span>
              {working ? t("Sincronizando…") : t("Sincronizar agora")}
            </span>
          </button>
          <span className="ml-auto text-xs truncate">
            {t(failedCount ? "Alterações sem salvar" : saved)}
          </span>
          {ready && <GameButtons bundle={bundle} options={options} info={() => show("Mod de teste e mod exportado")} key={p.id} p={edition} notify={msg} fail={setError}
            variantPicker={(
              <EditionSelect baseName={p.baseName} compact onCreate={createVariant} names={names} name={editionName} set={setEdition}/>
            )}
          />}
          <button
            className="icon"
            title={t("Aparência e idioma")}
            onClick={() => show("Aparência e idioma")}
          >
            <Settings />
          </button>
          <button
            className="primary"
            onClick={openExport}
          >
            <ArrowDownToLine />
            {t("Exportar mod")}{" "}
          </button>
        </header>
        {notice && !modal && (
          <div className="notice">
            {status(notice)}
            <button
              className="icon"
              onClick={() => {
                msg("");
                setError("");
                setCloudError("");
              }}
            >
              <X />
            </button>
          </div>
        )}
        <div className="tools">
          <h1 className="truncate">{section.startsWith("@") ? t("Equipe")+" · "+(section.slice(1)||t("Sem autoria")) : t(section.replace(/^\//, ""))}</h1>
          <small className="pill">{lines.length}</small>
          {viewingOptional && <small title={tr("Entradas para consulta. Excluídas do CSV.", "Reference entries. Excluded from CSV.")}>{tr("Fora do progresso", "Excluded from progress")}</small>}
          {section === "/Solar Knight" && (
            <small>{t("Possivelmente não utilizado")}</small>
          )}
          <div className="relative ml-auto">
            <Search className="absolute top-3 left-3" />
            <input
              id="search"
              placeholder={t(notesOnly ? "Buscar nas notas…" : "Buscar texto ou nota…")}
              value={query}
              onChange={(e) => {
                pin("");
                search(e.target.value);
                setPage(0);
                pick("");
              }}
            />
          </div>
          {searchError&&<small role="alert" className="gold">{searchError}</small>}
          <button aria-pressed={exact} title={tr("Diferenciar maiúsculas","Match case")} className={exact?"primary":""} onClick={()=>{toggleCase(!exact);pin("");pick("");setPage(0)}}>Aa</button>
          <button aria-pressed={regex} title={tr("Expressão regular","Regular expression")} className={regex?"primary":""} onClick={()=>{toggleRegex(!regex);pin("");pick("");setPage(0)}}>.*</button>
          <button
            type="button"
            className={notesOnly ? "primary" : ""}
            aria-pressed={notesOnly}
            onClick={() => {
              setNotesOnly(!notesOnly);
              pin("");
              setPage(0);
              pick("");
            }}
          >
            {t("Só notas")}
          </button>
          <ThemeSelect
            value={filter}
            onChange={(e) => {
              pin("");
              filterBy(e.target.value);
              setPage(0);
              pick("");
            }}
          >
            {["Todos", "Pendentes", "Traduzidas", "Revisar", "Alertas"].map(
              (s) => (
                <option key={s} value={s}>
                  {t(s === "Todos" ? "Todos os estados" : s)}
                </option>
              ),
            )}
          </ThemeSelect>
        </div>
        {!pool.length ? (
          <div className="empty">
            <div>
              <MonitorDown />
              <h2>{ready ? t("Comece pelo texto original") : t("Abrindo…")}</h2>
              <p>
                {t(
                  "Escolha a pasta de White Knuckle ou importe um arquivo de textos.",
                )}{" "}
              </p>
              <div className="flex justify-center gap-3">
                <button className="primary" onClick={scan}>
                  {t("Ler pasta do jogo")}{" "}
                </button>
                <button onClick={() => selectFile("import")}>
                  {t("Importar JSON")}{" "}
                </button>
              </div>
              <button className="icon mt-4" onClick={() => openProject(true)}>
                <Plus />
                {t("Novo projeto")}{" "}
              </button>
            </div>
          </div>
        ) : (
          <article>
            <div className="left">
              <div className="cap">
                {archived ? <>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" disabled={!lines.length}
                      checked={!!lines.length && checkedRows.length === lines.length}
                      onChange={e=>setCheckedKeys(new Set(e.target.checked ? lines.map(l=>l.key) : []))}/>
                    {tr("Todos os resultados","All results")}
                  </label>
                  <button className="primary" disabled={!checkedRows.length}
                    onClick={()=>unarchive(checkedRows)}>
                    {tr("Desarquivar","Unarchive")} · {checkedRows.length}
                  </button>
                </> : <h4>{t("Textos")}</h4>}
                <small hidden={archived}>
                  {lines.filter(has).length} {t("traduzidas")}
                </small>
              </div>
              <div className="overflow-auto flex-1" ref={list} key={id}>
                {lines
                  .slice(currentPage * per, currentPage * per + per)
                  .map((l, i) => (
                    <div key={l.key} className={archived ? "flex items-center pl-3 gap-2" : "contents"}>
                    {archived && <input type="checkbox" aria-label={l.source}
                      checked={checkedKeys.has(l.key)} onChange={e=>{
                        const next = new Set(checkedKeys);
                        if(e.target.checked) next.add(l.key); else next.delete(l.key);
                        setCheckedKeys(next);
                      }}/>}
                    <button
                      className={"item min-w-0 " + (l === displayed ? "selected" : "")}
                      key={l.key}
                      onClick={() => {
                        pin("");
                        pick(l.key);
                      }}
                    >
                      <i
                        className={l.review ? "review" : has(l) ? "done" : ""}
                      />
                      <span className="truncate">{l.source}</span>
                      {l.star ? (
                        <Star className="gold" />
                      ) : (
                        <small>
                          #{String(currentPage * per + i + 1).padStart(4, "0")}
                        </small>
                      )}
                      <small className="truncate col-start-2 col-span-2">
                        {l.author&&<b className="by92">{l.author} · </b>}{l.target || t(group(l))}
                      </small>
                    </button>
                    </div>
                  ))}
              </div>
              <div className="cap">
                <button
                  className="icon"
                  disabled={!currentPage}
                  onClick={() => go((currentPage - 1) * per)}
                >
                  <ChevronLeft />
                </button>
                <small>
                  {t("Página")} {currentPage + 1} {t("de")}{" "}
                  {Math.max(1, Math.ceil(lines.length / per))}
                </small>
                <button
                  className="icon"
                  disabled={(currentPage + 1) * per >= lines.length}
                  onClick={() => go((currentPage + 1) * per)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
            {!row ? (
              <div className="p-8">{t("Nenhuma linha neste filtro.")}</div>
            ) : (
              <div className="right">
                <div className="cap">
                  <span className="pill">
                    #{String(pos + 1).padStart(4, "0")}
                  </span>
                  <small className="truncate mr-auto" title={[row.key,row.context].filter(Boolean).join("\n")}>
                    {row.key}
                  </small>
                  <button
                    className="openFocus"
                    onClick={() => show("Modo foco")}
                  >
                    <Maximize2 />
                    {t("Modo foco")}
                  </button>
                  <button
                    title={t("Favoritar")}
                    className={"icon " + (row.star ? "gold" : "")}
                    onClick={() => edit({ star: !row.star })}
                  >
                    <Star />
                  </button>
                </div>
                <div className="editor" key={row.key}>
                  {row.removed ? <div className="flex items-center gap-3 mb-3">
                    <button className="primary" onClick={()=>unarchive([row])}>{tr("Desarquivar","Unarchive")}</button>
                    <small>{tr("A linha continuará ativa mesmo se não aparecer nas próximas varreduras.","This entry will stay active even if future scans miss it.")}</small>
                  </div> : row.keepActive && <button className="mb-3" onClick={()=>edit({keepActive:false})}>
                    {tr("Permitir arquivamento automático","Allow automatic archiving")}
                  </button>}
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-x-3">
                      <h4>{t("Original")}</h4>
                      <small>{row.source.length} {t("caracteres")}</small>
                    </div>
                    <TextActions
                      lineLog={lineLog}
                      source={row.source}
                      replace={() => {
                        if (has(editorRow)) show("Substituir tradução?");
                        else edit({ target: row.source });
                      }}
                    />
                  </div>
                  <div className="source"><Marked text={row.source} glossary={p.glossary}/></div>
                  {editorRow.author&&<small className="by92">{t("Última tradução")} · {editorRow.author}</small>}
                  <Assistant onCreate={createVariant} key={JSON.stringify([p.id,row.key])} {...{row:editorRow,p,by,edit,names,name:editionName,set:setEdition}}/>
                  <Similar row={row} lines={active} open={openSimilar} />
                  {row.old && (
                    <details>
                      <summary>{t("Ver original anterior")}</summary>
                      {row.old}
                    </details>
                  )}
                  {basePreview}
                  <div className="flex items-center justify-between">
                    <h4>
                      <Flag language={p.language} /> {t("Tradução ·")}{" "}
                      {languageName(p.language)}{editionLabel}
                    </h4>
                    <small>
                      {editorRow.target?.length || 0} {t("caracteres")}
                    </small>
                  </div>
                  <div className="fix">{!editionName && <button className="historyLink" onClick={()=>tools(0)}><History/>{t("Histórico")}</button>}<button className="historyLink" onClick={()=>tools(4)}>{t("Prévia de fontes")}</button>{voiceKey(row)&&<button className="historyLink" onClick={()=>tools(10)}><Mic/>{t("Dublagem")}</button>}</div>
                  <CodeNotice row={editorRow} />
                  <Spelling source={row.source} spell={spell} text={editorRow.target||""} save={target=>edit({target})}>
                  <textarea
                    onBlur={() => setCleared("")}
                    data-translation=""
                    ref={input}
                    spellCheck={false}
                    className="target"
                    rows={4}
                    placeholder={t("Digite sua tradução…")}
                    value={editorRow.target || ""}
                    onChange={(e) => edit({ target: e.target.value },e.currentTarget,(e.nativeEvent as InputEvent).inputType)}
                  />
                  </Spelling>
                  <label className="flex gap-2 items-center">
                    <input
                      type="checkbox"
                      checked={!!row.review}
                      onChange={(e) => edit({ review: e.target.checked })}
                    />
                    {t("Revisar depois")}{" "}
                  </label>
                  <h4>{t("Categoria")}</h4>
                  <div className="flex gap-2">
                    <ThemeSelect
                      className="flex-1"
                      disabled={viewingOptional}
                      value={group(row)}
                      onChange={(e) => edit({ category: e.target.value })}
                    >
                      {[
                        ...new Set([...cats.keys(), origin(row), group(row)]),
                      ].map((c) => (
                        <option key={c} value={c}>
                          {t(c)}
                        </option>
                      ))}
                    </ThemeSelect>
                    <button
                      disabled={viewingOptional}
                      title={t("Nova categoria")}
                      onClick={() => {
                        setDraft("");
                        show("Nova categoria");
                      }}
                    >
                      <Plus />
                    </button>
                  </div>
                  <h4>{t("Notas")}</h4>
                  <textarea
                    placeholder={t("Contexto, termos ou dúvidas…")}
                    rows={2}
                    value={row.note || ""}
                    onChange={(e) => edit({ note: e.target.value })}
                  />
                </div>
                <div className="cap">
                  <button disabled={pos <= 0} onClick={() => go(pos - 1)}>
                    <ChevronLeft />
                    {t("Anterior")}{" "}
                  </button>
                  <button
                    className="primary"
                    disabled={pos === lines.length - 1}
                    onClick={() => go(pos + 1)}
                    title="Ctrl + Enter"
                  >
                    {t("Próxima linha")} <ArrowRight />
                  </button>
                </div>
              </div>
            )}
          </article>
        )}
      </main>
      <input
        hidden
        type="file"
        accept=".json,.jsonl"
        ref={file}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) task("Importando…", () => read(f));
        }}
      />
      {ready && available && !dismissed && !modal && !busy && (
        <section className="updateNotice" role="status">
          <div className="flex justify-between items-center"><strong>{t("Nova versão disponível")} · {available}</strong>
            <button className="icon" aria-label={t("Fechar")} onClick={()=>dismissUpdate(true)}><X/></button>
          </div>
          <small>{t("O Ascenso salva seu trabalho e reinicia após a atualização.")}</small>
          <div className="flex gap-2">
            <button className="primary" onClick={()=>installUpdate(available)}>{t("Atualizar agora")}</button>
            <button onClick={()=>tools(8)}>{t("Detalhes")}</button>
          </div>
        </section>
      )}
      {modal === "Ferramentas" && !busy ? (
        <Review onVersion={availableVersion} installUpdate={installUpdate} csv={<TranslationCsv key={p.id} project={p} category={!viewingOptional && section.startsWith("/") ? section.slice(1) : undefined} update={lines=>update({lines})}/>} variants={<VariantManager p={p} lines={active} names={names} active={editionName}
          save={(patch, name) => setEdition(name, patch)}
          open={(name, line) => { setEdition(name); jump(line); }}/>} setImages={images=>update({images})} lineFont={lineFont} setFonts={fonts=>update({fonts})} p={p} lines={active} row={tab === 4 && variant?.text.trim() ? editorRow : row} spell={spell} tab={tab} setTab={i=>{scopeFont(false);setTab(i)}} undo={undo} remember={remember}
          flush={()=>queue.flush()} close={()=>show("")} update={lines=>update({lines})} copy={v=>{store(v);switchTo(v)}}
          open={line=>{show("");openSimilar(line)}}/>
      ) : modal === "Modo foco" && row && !busy ? (
        <Focus lineLog={lineLog} glossary={p.glossary} spell={spell}
          suggestions={<Similar row={row} lines={active} open={openSimilar} />}
          row={editorRow}
          onEditorBlur={() => setCleared("")}
          basePreview={basePreview}
          language={languageName(p.language) + editionLabel}
          saved={failedCount ? "Alterações sem salvar" : saved}
          close={() => show("")}
          save={(target,field,kind) => edit({ target },field,kind)}
        />
      ) : (
        (modal || busy || !ready) && (
          <div className="overlay">
            <div className={modal==="Equipe"?"box teamBox":modal===studioTitle||modal===scanTitle?"box studioBox":"box"} role="dialog">
              <div className="flex justify-between items-center">
                <h2>{t(modal || busy || "Abrindo banco de dados")}</h2>
                {!busy && ready && (
                  <button
                    className="icon"
                    onClick={() => {
                      show("");
                      setError("");
                    }}
                  >
                    <X />
                  </button>
                )}
              </div>
              {error && <p className="gold">{status(error)}</p>}
              {busy && <p>{t(busy)}</p>}
              {modal==="Atualizações" && !busy && <button onClick={()=>tools(8)}>{t("Atualizações")}</button>}
              {code && modal === "GitHub" && (
                <p>
                  {t("Digite")} <b className="select-all">{code}</b>{" "}
                  {t("em github.com/login/device no navegador.")}{" "}
                </p>
              )}
              <fieldset disabled={!!busy}>
                {modal === newVariantTitle && (
                  <form className="grid gap-3" onSubmit={e => {
                    e.preventDefault();
                    if (!validVariant) return;
                    setEdition(draft.trim());
                    show("");
                    requestAnimationFrame(() => input.current?.focus());
                  }}>
                    <input autoFocus maxLength={60} value={draft}
                      aria-label={tr("Nome da variante", "Variant name")}
                      placeholder={tr("Nome da variante", "Variant name")}
                      onChange={e => setDraft(e.target.value)} />
                    <small>{tr("As linhas acompanham a tradução principal até você editá-las.", "Lines follow the base translation until you edit them.")}</small>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => show("")}>{t("Cancelar")}</button>
                      <button className="primary" disabled={!validVariant}>{tr("Criar", "Create")}</button>
                    </div>
                  </form>
                )}
                {modal===scanTitle&&<ScanPreview before={p} after={merge(p,incoming,true).lines} apply={()=>ingest(incoming,true)} metadata={()=>{
                  const contexts=new Map(incoming.map(l=>[l.key,l]));
                  update({lines:p.lines.map(l=>{
                    const next=contexts.get(l.key);
                    return next?.context && next.source===l.source?{...l,context:next.context}:l;
                  })});
                  show("");
                }}/>}
                {modal===studioTitle&&<>
                 <EditionSelect baseName={p.baseName} names={names} name={editionName} set={setEdition}/>
                 <Dashboard p={p} lines={editionLines} name={editionName} jump={jump} images={()=>tools(9)} exportMod={openExport}/>
                </>}
                {modal==="Equipe"&&<Team project={p} lines={active} identity={identity} cloud={openCloud} sync={manualSync} working={working} open={name=>{reset("@"+name);show("");if(list.current)list.current.scrollTop=0}}/>}
                {modal==="Diagnóstico ao vivo"&&<Diagnostics lines={active} jump={jump} add={s=>{
                  const key="manual/"+s;
                  ingest([{source:s,key,group:"Interface"}]);pick(key)
                }}/>}
                {modal === "Aparência e idioma" && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <button onClick={()=>tools(8)}>{t("Atualizações")}</button>
                      {available && <>
                        <strong>{available}</strong>
                        <button className="primary" onClick={()=>installUpdate(available)}>{t("Atualizar agora")}</button>
                        <small>{t("O Ascenso salva seu trabalho e reinicia após a atualização.")}</small>
                      </>}
                    </div>
                    {identity}
                    <button role="switch" aria-checked={compact} onClick={()=>{density(!compact);localStorage.compact=String(!compact)}}>{compact?"✓ ":""}{t("Modo compacto")}</button>
                    <KeySettings keys={keys} set={v=>{bind(v);localStorage.shortcuts92=JSON.stringify(v)}}/>
                    <label>
                      {t("Idioma do aplicativo")}
                      <ThemeSelect
                        value={locale}
                        onChange={(e) => {
                          const next = e.target.value as Locale;
                          setLocale(next);
                          changeLocale(next);
                        }}
                      >
                        <option value="pt-BR">Português (Brasil)</option>
                        <option value="en">English</option>
                      </ThemeSelect>
                    </label>
                    <h4>{t("Tema")}</h4>
                    <div className="themes">
                      {themes.map(([value, label]) => (
                        <button
                          key={value}
                          data-theme={value}
                          aria-pressed={theme === value}
                          onClick={() => setTheme(value)}
                        >
                          <i />
                          {t(label)}
                          {theme === value && <Check />}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {modal === "Sincronização pendente" && (
                  <>
                    <p>
                      {t(
                        "O projeto continua salvo neste computador. Ao sair, as alterações pendentes serão comparadas na próxima sincronização.",
                      )}{" "}
                    </p>
                    <button onClick={onExit}>{t("Tentar novamente")}</button>
                    <button onClick={finish}>
                      {t("Sair sem sincronizar")}
                    </button>
                  </>
                )}
                {modal === "Resolver conflitos" && pending && (
                  <>
                    <p>
                      {pending.local.name} · {pending.conflicts.length}{" "}
                      {t(
                        "diferenças. As demais alterações serão combinadas automaticamente.",
                      )}{" "}
                    </p>
                    <div className="flex gap-2">
                      {(["local", "github"] as const).map((side) => (
                        <button
                          key={side}
                          onClick={() =>
                            setChoices(pending.conflicts.map(() => side))
                          }
                        >
                          {side === "local"
                            ? t("Usar todas deste PC")
                            : t("Usar todas do GitHub")}
                        </button>
                      ))}
                    </div>
                    <div className="diffs">
                      {pending.conflicts.map((c, i) => (
                        <div key={i}>
                          <strong>
                            {c.label
                              .split(" · ")
                              .map((part, i, parts) =>
                                i === parts.length - 1 ? t(part) : part,
                              )
                              .join(" · ")}
                          </strong>
                          {(["local", "github"] as const).map((side) => (
                            <button
                              key={side}
                              aria-pressed={choices[i] === side}
                              onClick={() =>
                                setChoices((prev) => {
                                  const next = prev.slice();
                                  next[i] = side;
                                  return next;
                                })
                              }
                            >
                              <small>
                                {side === "local" ? t("Este PC") : "GitHub"}
                              </small>
                              {c[side] || t("Em branco")}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                    <button
                      className="primary"
                      disabled={
                        working || pending.conflicts.some((_, i) => !choices[i])
                      }
                      onClick={async () => {
                        if (
                          (await runSync(
                            [pending.local.id],
                            true,
                            false,
                            pending,
                          )) &&
                          pending.exit
                        )
                          await onExit();
                      }}
                    >
                      {t("Aplicar escolhas e sincronizar")}{" "}
                    </button>
                    {pending.exit && (
                      <button disabled={working} onClick={finish}>
                        {t("Sair sem sincronizar")}{" "}
                      </button>
                    )}
                  </>
                )}
                {unsavedExit && modal === "Falha ao salvar" && (
                  <>
                    <p>
                      {t(
                        "Há edições sem salvar. Use Projetos para baixar uma cópia antes de fechar.",
                      )}{" "}
                    </p>
                    <button onClick={() => show("Projetos")}>
                      {t("Ver projetos")}
                    </button>
                    <button onClick={() => getCurrentWindow().destroy()}>
                      {t("Fechar e descartar alterações não salvas")}{" "}
                    </button>
                  </>
                )}
                {modal === "Organizar categorias" && (
                  <>
                    <div className="sortInfo">
                      {t(
                        "Organize a lista lateral deste projeto. O progresso geral inclui todas as categorias.",
                      )}{" "}
                    </div>
                    <label className="sortLabel">
                      {t("Ordenar por")}{" "}
                      <ThemeSelect
                        value={editingPrefs.order}
                        onChange={(e) =>
                          setEditingPrefs({
                            ...editingPrefs,
                            order: e.target.value,
                          })
                        }
                      >
                        {orderOptions.map((o) => (
                          <option key={o} value={o}>
                            {t(o)}
                          </option>
                        ))}
                      </ThemeSelect>
                    </label>
                    <label className="sortLabel">
                      {t("Tipo de conteúdo")}{" "}
                      <ThemeSelect
                        value={editingPrefs.topic}
                        onChange={(e) =>
                          setEditingPrefs({
                            ...editingPrefs,
                            topic: e.target.value,
                          })
                        }
                      >
                        {topicOptions.map((o) => (
                          <option key={o} value={o}>
                            {t(o)}
                          </option>
                        ))}
                      </ThemeSelect>
                    </label>
                    <label className="sortLabel">
                      {t("Progresso da categoria")}{" "}
                      <ThemeSelect
                        value={editingPrefs.state}
                        onChange={(e) =>
                          setEditingPrefs({
                            ...editingPrefs,
                            state: e.target.value,
                          })
                        }
                      >
                        {stateOptions.map((o) => (
                          <option key={o} value={o}>
                            {t(o)}
                          </option>
                        ))}
                      </ThemeSelect>
                    </label>
                    <div className="sortPreview">
                      <h4>
                        {preview.length} {t("de")} {cats.size}{" "}
                        {t("categorias")}{" "}
                      </h4>
                      {preview.slice(0, 3).map((c) => (
                        <div className="previewRow" key={c.name}>
                          <Folder />
                          <span className="truncate">{t(c.name)}</span>
                          <small>
                            {editingPrefs.order.includes("palavras")
                              ? c.words + t(" palavras")
                              : editingPrefs.order === "Mais revisões"
                                ? c.review + t(" para revisar")
                                : c.done + " / " + c.total}
                          </small>
                        </div>
                      ))}
                      {!preview.length && (
                        <small>
                          {t("Nenhuma categoria corresponde aos filtros.")}
                        </small>
                      )}
                    </div>
                    <div className="flex justify-between gap-2">
                      <button onClick={() => setEditingPrefs(defaults)}>
                        {t("Restaurar padrão")}{" "}
                      </button>
                      <button
                        className="primary"
                        onClick={() => applyPreferences(editingPrefs)}
                      >
                        {t("Aplicar")}{" "}
                      </button>
                    </div>
                  </>
                )}
                {modal === "Projetos" && (
                  <>
                    {projects.map((x) => (
                      <button
                        key={x.id}
                        onClick={() => {
                          switchTo(x);
                          if (x.id === id && auto && x.remote)
                            void runSync([x.id]);
                        }}
                      >
                        <Flag language={x.language} />
                        <span className="truncate">{x.name}</span>
                        <small className="truncate">
                          {languageName(x.language)}
                        </small>
                        {id === x.id && <Check className="ml-auto" />}
                      </button>
                    ))}
                    <button
                      className="primary"
                      onClick={() => openProject(true)}
                    >
                      <Plus />
                      {t("Novo projeto")}{" "}
                    </button>
                    <button onClick={() => openProject(false)}>
                      {t("Editar projeto atual")}{" "}
                    </button>
                    <button
                      onClick={() =>
                        task("Salvando…", async () => {
                          await download(
                            "Ascenso-" + languageFile(p.language) + ".json",
                            backup(p),
                          );
                        })
                      }
                    >
                      {t("Baixar backup")}{" "}
                    </button>
                    <button onClick={() => selectFile("restore")}>
                      {t("Restaurar como novo projeto")}{" "}
                    </button>
                  </>
                )}
                {(modal === "Novo projeto" || modal === "Editar projeto") && (
                  <>
                    <label>
                      {t("Nome do projeto")}{" "}
                      <input
                        value={name}
                        placeholder={t("Nome da tradução")}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    <div className="flex gap-3 items-center">
                      <Flag language={language} />
                      <ThemeSelect
                        className="flex-1"
                        aria-label={t("Idioma")}
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                      >
                        {Object.entries(languages).map(([key, value]) => (
                          <option key={key} value={key}>
                            {value}
                          </option>
                        ))}
                        <option value="custom">{t("Personalizado…")}</option>
                      </ThemeSelect>
                    </div>
                    {language === "custom" && (
                      <label>
                        {t("Nome do idioma")}{" "}
                        <input
                          value={customName}
                          maxLength={80}
                          autoFocus
                          placeholder={t("Ex. Galego")}
                          onChange={(e) => setCustomName(e.target.value)}
                        />
                      </label>
                    )}
                    <button
                      className="primary"
                      disabled={
                        !name.trim() ||
                        (language === "custom" && !customName.trim())
                      }
                      onClick={() => {
                        const next =
                          modal === "Novo projeto"
                            ? newProject(name.trim(), languageValue)
                            : {
                                ...p,
                                name: name.trim(),
                                language: languageValue,
                                updated: Math.max(Date.now(), p.updated + 1),
                              };
                        store(next);
                        switchTo(next);
                      }}
                    >
                      {modal === "Novo projeto"
                        ? t("Criar projeto")
                        : t("Salvar alterações")}
                    </button>
                  </>
                )}
                {modal === "Textos do jogo" && (
                  <>
                    <p>
                      {t(
                        "Escolha a pasta de White Knuckle. Na primeira leitura, o uv baixa Python e UnityPy automaticamente. Projetos de outros jogos podem importar JSON.",
                      )}{" "}
                    </p>
                    <button className="primary" onClick={scan}>
                      {t("Ler ou atualizar White Knuckle")}{" "}
                    </button>
                    <button onClick={() => selectFile("import")}>
                      <FileUp />
                      {t("Adicionar JSON ou captura JSONL")}{" "}
                    </button>
                    <button
                      onClick={() => {
                        setDraft("");
                        show("Nova linha");
                      }}
                    >
                      {t("Adicionar linha")}{" "}
                    </button>
                    <p>
                      {t(
                        "Entradas alteradas vão para revisão. As ausentes ficam arquivadas. Textos de interface podem incluir exemplos e telas antigas.",
                      )}{" "}
                    </p>
                  </>
                )}
                {modal === "Substituir tradução?" && (
                  <button
                    onClick={() => {
                      edit({ target: row.source });
                      show("");
                    }}
                  >
                    {t("Substituir pelo original")}{" "}
                  </button>
                )}
                {modal === "Glossário" && (
                  <textarea
                    rows={12}
                    placeholder={t("Use uma regra por linha, como Perk = Vantagem.")}
                    value={p.glossary}
                    onChange={(e) => update({ glossary: e.target.value })}
                  />
                )}
                {(modal === "Nova linha" || modal === "Nova categoria") && (
                  <>
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={
                        modal === "Nova linha"
                          ? t("Original")
                          : t("Nome da categoria")
                      }
                    />
                    <button
                      className="primary"
                      disabled={!draft.trim()}
                      onClick={() => {
                        if (modal === "Nova linha")
                          ingest([
                            {
                              key: "manual/" + draft,
                              source: draft,
                              group: "Manuais",
                            },
                          ]);
                        else {
                          edit({ category: draft.trim() });
                          reset("/" + draft.trim());
                          show("");
                        }
                      }}
                    >
                      {t("Adicionar")}{" "}
                    </button>
                  </>
                )}
                {modal === "GitHub" && (
                  <>
                    {identity}
                    <small>{t("Equipe · cada pessoa entra na própria conta com permissão de escrita. Cole a URL do projeto e abra o backup com a visibilidade correta.")}</small>
                    <p>
                      {owner
                        ? t("Conta ativa • ") + owner
                        : t(
                            "Autorize pelo navegador. O GitHub CLI gerencia suas credenciais.",
                          )}
                    </p>
                    <button
                      onClick={() =>
                        task("Aguardando autorização no GitHub…", async () => {
                          setCode("");
                          try {
                            setOwner(await invoke("login"));
                          } finally {
                            setCode("");
                          }
                        })
                      }
                    >
                      {owner ? t("Conectar outra conta") : t("Conectar GitHub")}
                    </button>
                    {p.remote ? (
                      <>
                        <p>
                          {p.remote.owner}/{p.remote.repo} ·{" "}
                          {p.updated === p.remote.synced
                            ? t("Em dia")
                            : t("Alterações pendentes")}
                        </p>
                        {visibility && owner === p.remote.owner && (
                          <>
                            <p>
                              {t("Visibilidade do repositório")} ·{" "}
                              <b>
                                {t(visibility.private ? "Privado" : "Público")}
                              </b>
                            </p>
                            {confirmPrivate === null ? (
                              <>
                                <button
                                  disabled={working}
                                  onClick={() =>
                                    setConfirmPrivate(!visibility.private)
                                  }
                                >
                                  {t(
                                    visibility.private
                                      ? "Tornar público"
                                      : "Tornar privado",
                                  )}
                                </button>
                                {visibility.private !==
                                  (p.remote.private ?? true) && (
                                  <button
                                    disabled={working}
                                    onClick={() =>
                                      setConfirmPrivate(visibility.private)
                                    }
                                  >
                                    {t("Confirmar visibilidade atual")}
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="privacyAlert">
                                  <b>
                                    {p.remote.owner}/{p.remote.repo} →{" "}
                                    {t(confirmPrivate ? "Privado" : "Público")}
                                  </b>
                                  <p>
                                    {t(
                                      confirmPrivate
                                        ? "Cópias públicas anteriores continuarão acessíveis a quem as baixou."
                                        : "Qualquer pessoa poderá ler os textos originais, traduções, notas, glossário e o histórico deste repositório.",
                                    )}
                                  </p>
                                </div>
                                <button
                                  className="primary"
                                  disabled={working}
                                  onClick={() =>
                                    task("Alterar visibilidade", async () => {
                                      const next = await inspect(
                                        owner,
                                        p.remote!.repo,
                                        confirmPrivate,
                                        visibility.id,
                                      );
                                      store({
                                        ...p,
                                        remote: {
                                          ...p.remote!,
                                          private: next.private,
                                        },
                                      });
                                      setVisibility(next);
                                      setConfirmPrivate(null);
                                      setCloudError("");
                                      msg(t("Visibilidade atualizada."));
                                      show("");
                                    })
                                  }
                                >
                                  {t("Confirmar alteração")}
                                </button>
                                <button onClick={() => setConfirmPrivate(null)}>
                                  {t("Cancelar")}
                                </button>
                              </>
                            )}
                          </>
                        )}
                        <button
                          className="primary"
                          disabled={
                            working || !owner || (p.remote.account||p.remote.owner) !== owner
                          }
                          onClick={manualSync}
                        >
                          {t("Sincronizar agora")}{" "}
                        </button>
                        <button
                          disabled={(p.remote.account||p.remote.owner) !== owner}
                          onClick={() =>
                            task("Lendo cópia…", async () => {
                              const copy: Project = await sync(
                                p,
                                p.remote!,
                                "read",
                              );
                              delete copy.remote;
                              copy.name += " (cópia)";
                              store(copy);
                              switchTo(copy);
                            })
                          }
                        >
                          {t("Abrir versão remota como cópia local")}{" "}
                        </button>
                        <button
                          onClick={() => {
                            update({ remote: undefined });
                            show("");
                          }}
                        >
                          {t("Desvincular este projeto")}{" "}
                        </button>
                      </>
                    ) : (
                      <>
                        <label>
                          {t("Nome do repositório")}{" "}
                          <input
                            placeholder="owner/repo" value={repo}
                            onChange={(e) => setRepo(e.target.value)}
                          />
                        </label>
                        <label>
                          {t("Visibilidade do repositório")}
                          <ThemeSelect
                            value={privacy ? "private" : "public"}
                            onChange={(e) =>
                              setPrivacy(e.target.value === "private")
                            }
                          >
                            <option value="private">{t("Privado")}</option>
                            <option value="public">{t("Público")}</option>
                          </ThemeSelect>
                        </label>
                        {!privacy && (
                          <div className="privacyAlert">
                            {t(
                              "Qualquer pessoa poderá ler os textos originais, traduções, notas, glossário e o histórico deste repositório.",
                            )}
                          </div>
                        )}
                        <button
                          className="primary"
                          disabled={!owner || !repo}
                          onClick={() =>
                            task("Criando repositório…", () => send("create"))
                          }
                        >
                          {t("Criar e enviar projeto")}{" "}
                        </button>
                        <button
                          disabled={!owner || !repo}
                          onClick={() =>
                            task("Conectando…", () => send("push"))
                          }
                        >
                          {t("Vincular repositório sem backup")}{" "}
                        </button>
                        <button
                          disabled={!owner || !repo}
                          onClick={() =>
                            task("Baixando projeto…", () => send("read"))
                          }
                        >
                          {t("Abrir backup do GitHub")}{" "}
                        </button>
                      </>
                    )}
                    <p>
                      {t(
                        "Com o Auto-sync ligado, o Ascenso busca e envia mudanças ao abrir o projeto e a cada 5 minutos. Ao sair, envia as pendências. Você escolhe como resolver conflitos.",
                      )}{" "}
                    </p>
                  </>
                )}
                {modal === "Mod de teste e mod exportado" && (
                  <>
                    <section className="buildInfo">
                      <strong>{t("Aplicar · Uso local")}</strong>
                      <code>DEV_DO_NOT_SHIP_</code>
                      <p>{t("Aplicar instala a versão de teste com Live. Ela detecta alterações no arquivo e atualiza os textos com o jogo aberto. Não distribua essa pasta.")}</p>
                    </section>
                    <section className="buildInfo">
                      <strong>{t("Exportar · Para jogadores")}</strong>
                      <p>{t("Compartilhe o ZIP exportado. Ele usa o nome escolhido, carrega as traduções ao iniciar e não inclui o monitor de arquivos. Os jogadores precisam do BepInEx 5, mas não do Ascenso.")}</p>
                    </section>
                    <button className="primary" onClick={openExport}><ArrowDownToLine />{t("Exportar mod")}</button>
                  </>
                )}
                {modal === "Exportar mod" && (
                  <>
                    <button onClick={async()=>{try{const path=await invoke<string>("game",{action:"folder"});show("");msg(path)}catch(e){setError(String(e))}}}>{t("Selecionar pasta do jogo")}</button>
                    <label>
                      {t("Nome do plugin")}
                      <input
                        value={pluginName}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPluginName(v);
                          if (validPlugin(v))
                            localStorage["plugin." + p.id] = v;
                        }}
                      />
                    </label>
                    {!validPlugin(pluginName) && (
                      <small>
                        {t(
                          "Use um nome de arquivo válido de até 80 bytes, começando com letra ou número.",
                        )}
                      </small>
                    )}
                    {pluginName !== "Ascenso" && (
                      <small>
                        {t(
                          "Ao trocar o nome, remova a pasta anterior do plugin antes de instalar.",
                        )}
                      </small>
                    )}
                    {voiceCount>0 && <p>{t("Dubladas")} · {voiceCount}</p>}
                    <EditionSelect baseName={p.baseName} names={names} name={editionName} set={setEdition}/>
                    <button onClick={()=>show(studioTitle)}>{studioTitle}</button>
                    <VariantMenu base={p.baseName} names={names} value={options} save={saveMenu} fail={setError}/>
                    <ExportChecks p={edition} lines={readyLines} jump={jump}/>
                    <p>
                      {readyLines.length} {t("traduções prontas ·")}{" "}
                      {readyLines.filter(warning).length}{" "}
                      {t(
                        "alertas de formatação. Linhas traduzidas em revisão entram no pacote.",
                      )}{" "}
                    </p>
                    <button
                      className="primary"
                      disabled={(!readyLines.length && !voiceCount && !Object.keys(p.images||{}).length) || !validPlugin(pluginName)}
                      onClick={() =>
                        task("Gerando ZIP…", async () => {
                          if (
                            await download(
                              pluginName +
                                "-" +
                                languageFile(p.language) + (editionName && !options?.enabled ? "-"+languageFile(editionName) : "") +
                                ".zip",
                              mod(edition, pluginName, bundle()), p.id, pluginName,
                            )
                          ) {
                            show("");
                            await snapshot(p.id,JSON.parse(translationJSON(edition))).catch(()=>setError(t("ZIP salvo sem histórico local.")));
                            msg("Pacote exportado.");
                          }
                        })
                      }
                    >
                      {t("Baixar mod para White Knuckle")}{" "}
                    </button>
                    <p>
                      {t(
                        "Requer BepInEx 5. Extraia na pasta do jogo. O mod exportado carrega as traduções ao iniciar, sem Live ou controle de saída.",
                      )}{" "}
                    </p>
                    <Thunderstore key={p.id} id={p.id} plugin={pluginName}
                      disabled={!!busy || (!readyLines.length && !voiceCount && !Object.keys(p.images||{}).length) || !validPlugin(pluginName)}
                      save={listing=>task("Gerando ZIP…",async()=>{
                        if(await download(listing.name+"-"+listing.version+".zip",
                          mod(edition,pluginName,bundle(),listing),p.id,pluginName)){
                          show("");
                          await snapshot(p.id,JSON.parse(translationJSON(edition))).catch(()=>setError(t("ZIP salvo sem histórico local.")));
                          msg("Pacote exportado.");
                        }
                      })}/>
                    <button
                      onClick={() =>
                        task("Exportando…", async () => {
                          await download(
                            languageFile(p.language) + ".json",
                            new TextEncoder().encode(
                              JSON.stringify(readyLines.map(({variants,comments,...line})=>line), null, 2),
                            ),
                          );
                        })
                      }
                    >
                      {t("Exportar lista JSON")}{" "}
                    </button>
                    <hr />
                    <h4>{t("GitHub Releases")}</h4>
                    <label>
                      {t("Repositório de publicação na sua conta")}{" "}
                      <input
                        placeholder={t("Nome do repositório existente")}
                        value={releaseRepo}
                        onChange={(e) => {
                          setReleaseRepo(e.target.value.trim());
                          setPreviewRelease(undefined);
                          setPublished("");
                        }}
                      />
                    </label>
                    <button
                      disabled={(!readyLines.length && !voiceCount && !Object.keys(p.images||{}).length) || !releaseRepo}
                      onClick={() =>
                        task("Consultando versões…", async () => {
                          setPreviewRelease(undefined);
                          setPublished("");
                          const last=await snapshot("release/"+p.id+"/"+releaseRepo);
                          setLog(last?changesText(last,JSON.parse(translationJSON(edition))):t("Primeiro registro local"));
                          setPreviewRelease(
                            await invoke("release", { repo: releaseRepo }),
                          );
                        })
                      }
                    >
                      {t("Conferir próxima versão")}{" "}
                    </button>
                    {previewRelease && <small>{changeLog}</small>}
                    {previewRelease && (
                      <>
                        <p>
                          <b>{previewRelease.full}</b> ·{" "}
                          {previewRelease.private
                            ? t("Privado • acesso restrito")
                            : t("Público • qualquer pessoa poderá baixar")}
                          <br />
                          {t(
                            "O ZIP inclui o plugin e as traduções prontas. O GitHub também disponibiliza o código do repositório nessa versão.",
                          )}{" "}
                        </p>
                        <button
                          className="primary"
                          disabled={!validPlugin(pluginName)}
                          onClick={() =>
                            task("Publicando pacote…", async () => {
                              const key="release/"+p.id+"/"+releaseRepo;
                              const previous=await snapshot(key);
                              const table=JSON.parse(translationJSON(edition));
                              const url = await invoke<string>("release", {
                                changes:previous?delta(previous,table).counts:null,
                                repo: releaseRepo,
                                expected: previewRelease,
                                pluginName,
                                project:p.id, body: encode(mod(edition, pluginName, bundle())),
                              });
                              localStorage["release." + p.id] = releaseRepo;
                              await Promise.all([snapshot(key,table),snapshot(p.id,table)]).catch(()=>setError(t("ZIP salvo sem histórico local.")));
                              setPublished(url);
                              setPreviewRelease(undefined);
                            })
                          }
                        >
                          {t("Publicar")} {previewRelease.version}{" "}
                          {t("no GitHub")}{" "}
                        </button>
                      </>
                    )}
                    {published && (
                      <label>
                        {t("Publicado · link do lançamento")}{" "}
                        <input
                          readOnly
                          onFocus={(e) => e.target.select()}
                          value={published}
                        />
                      </label>
                    )}
                  </>
                )}
              </fieldset>
            </div>
          </div>
        )
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
