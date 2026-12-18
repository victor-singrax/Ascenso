import { DeleteVariant } from "./DeleteVariant";
import { promoteVariant } from "./variants";
import { useState } from "react";
import { Pencil, Trash2, ArrowLeftRight } from "lucide-react";
import { ThemeSelect } from "./ThemeSelect";
import { Diff } from "./Workflow";
import { tr } from "./Studio";
import { type Line, type Project, group } from "./model";
import { t } from "./i18n";

export function validName(value: string, names: string[], baseName?: string) {
  return !!value && value.length <= 60 && !names.includes(value) &&
    !(baseName ? [baseName] : ["Base", "Tradução principal", "Base translation"]).includes(value) &&
    !(value in Object.prototype) && value !== "__new_variant__";
}

function text(line: Line, name: string) {
  const value = name && line.variants?.[name]?.text;
  return name && value !== undefined ? value : line.target || "";
}

export function VariantManager({ p, lines, names, active, save, open }: {
  p: Project;
  lines: Line[];
  names: string[];
  active: string;
  save: (patch: Partial<Project>, next: string) => void;
  open: (name: string, line: Line) => void;
}) {
  const [left, compare] = useState("");
  const [right, select] = useState(active || names[0] || "");
  const [limit, expand] = useState(50);
  const [mode, edit] = useState<"new" | "rename" | "">("");
  const [draft, type] = useState("");
  const [deleting, warn] = useState(false);
  const base = p.baseName || tr("Tradução principal", "Base translation");
  const changed = lines.filter(l => text(l, left) !== text(l, right));
  const count = right ? p.lines.filter(l => l.variants?.[right]).length : 0;
  const name = draft.trim();
  const valid = validName(name, names, p.baseName);
  function choose(a: string, b: string) {
    compare(a);
    select(b);
    expand(50);
    edit("");
  }
  function manage(next: string, replacement?: string) {
    if (!next && !names.length) return;
    if (!right) {
      if (next) {
        save({baseName: next}, active);
        edit("");
      } else if (replacement && names.includes(replacement)) {
        const patch = promoteVariant(p, names, replacement);
        save(patch, active === replacement ? "" : active);
        choose("", patch.variantNames[0] || "");
      }
      return;
    }
    if (!names.includes(right)) return;
    const updated = p.lines.map(line => {
      const value = line.variants?.[right];
      if (!value) return line;
      const variants = { ...line.variants };
      delete variants[right];
      if (next) variants[next] = value;
      return { ...line, variants };
    });
    const variantNames = names.map(n => n === right ? next : n).filter(Boolean);
    save({ lines: updated, variantNames }, active === right ? next : active);
    choose(left === right ? "" : left, next || variantNames[0] || "");
  }
  function picker(value: string, label: string, set: (v:string)=>void) {
    return <label className="grid gap-1 min-w-0">
      <small>{label}</small>
      <ThemeSelect className="w-full min-w-0" value={value} onChange={e=>set(e.target.value)}>
        <option value="">{base}{p.baseName && tr(" (principal)", " (base)")}</option>
        {names.map(n=><option key={n}>{n}</option>)}
      </ThemeSelect>
    </label>;
  }
  return <div className="variantManager grid gap-3">
    <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
      {picker(left, tr("Referência","Reference"), v=>choose(v,right))}
      <button title={tr("Inverter lados","Swap sides")} onClick={()=>choose(right,left)}><ArrowLeftRight/></button>
      {picker(right, tr("Versão para gerenciar","Version to manage"), v=>choose(left,v))}
    </div>
    <div className="flex flex-wrap gap-2">
      <button onClick={()=>{type("");edit("new")}}>+ {tr("Nova variante","New variant")}</button>
      <button onClick={()=>{type(right || base);edit("rename")}}><Pencil/>{tr("Renomear","Rename")}</button>
      <button className="variantDelete" disabled={!names.length}
        onClick={()=>{edit("");warn(true)}}><Trash2/>{tr("Excluir","Delete")}</button>
    </div>
    {!names.length && <small>{tr("O projeto precisa manter pelo menos uma versão.", "The project must keep at least one version.")}</small>}
    {deleting && <DeleteVariant key={JSON.stringify([right,base,names,p.updated])}
      name={right} base={base} names={names} count={count} cancel={()=>warn(false)}
      remove={replacement=>{warn(false);manage("",replacement)}}/>}
    {mode && <form className="flex flex-wrap gap-2" onSubmit={e=>{
      e.preventDefault();
      if (!valid) return;
      if (mode === "rename") manage(name);
      else {
        save({variantNames:[...names,name]}, name);
        choose("",name);
      }
    }}>
      <input autoFocus maxLength={60} placeholder={tr("Nome da variante","Variant name")} value={draft} onChange={e=>type(e.target.value)}/>
      <button className="primary" disabled={!valid}>{mode==="new"?tr("Criar","Create"):tr("Salvar","Save")}</button>
      <button type="button" onClick={()=>edit("")}>{t("Cancelar")}</button>
    </form>}
    <strong>{tr("Linhas diferentes","Different lines")} · {changed.length}</strong>
    <small>{!names.length ? tr("Crie uma variante para comparar traduções.","Create a variant to compare translations.") :
      tr("A comparação inclui o texto herdado. Clique em uma linha para editar a versão da direita.",
         "Comparison includes inherited text. Click a line to edit the version on the right.")}</small>
    {changed.slice(0,limit).map(l=><button key={l.key} className="entry" onClick={()=>open(right,l)}>
      <small>{t(group(l))} · {l.key}</small>
      <b>{l.source}</b>
      <Diff a={text(l,left)} b={text(l,right)} labels={[left||base,right||base]}/>
    </button>)}
    {changed.length>limit && <button onClick={()=>expand(limit+50)}>{tr("Mostrar mais","Show more")}</button>}
  </div>;
}
