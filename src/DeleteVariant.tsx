import { useEffect, useRef, useState } from "react";
import { TriangleAlert, Trash2 } from "lucide-react";
import { tr } from "./Studio";
import { t } from "./i18n";

export function DeleteVariant({name, base, names, count, cancel, remove}: {
  name: string;
  base: string;
  names: string[];
  count: number;
  cancel: () => void;
  remove: (replacement: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [next, choose] = useState(names[0]);
  const [seconds, tick] = useState(5);
  const deadline = useRef(Infinity);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    deadline.current = performance.now() + 5000;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000));
      tick(left);
      if (!left) clearInterval(timer);
    }, 100);
    return () => { clearInterval(timer); el.close(); };
  }, []);
  const allowed = names.length > 0 && names.includes(name || next);
  return <dialog ref={dialog} className="variantWarning" aria-labelledby="deleteVariantTitle"
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();cancel();}}>
    <div className="grid gap-4">
      <h2 id="deleteVariantTitle"><TriangleAlert/>{name
        ? tr("Excluir variante?", "Delete variant?")
        : tr("Excluir a tradução principal?", "Delete the base translation?")}</h2>
      <strong>{name || base}</strong>
      {name ? <p>{tr(
        `Você perderá as traduções próprias desta variante, inclusive as arquivadas (${count} no total). A tradução principal e as outras variantes serão mantidas.`,
        `This removes all custom translations in this variant, including archived entries (${count} total). The base and other variants will be kept.`
      )}</p> : <>
        <p>{tr(
          "Você vai remover a versão que serve de base para todas as variantes. O texto da substituta passará a ser o principal, inclusive nas linhas arquivadas. As outras variantes manterão seus textos atuais.",
          "You are removing the version all variants inherit from. The replacement becomes the new base, including for archived lines. Other variants will keep their current wording."
        )}</p>
        <fieldset>
          <legend>{tr("Escolha a nova principal", "Choose the new base")}</legend>
          {names.map(n=><label key={n}><input type="radio" name="replacement" checked={next===n} onChange={()=>choose(n)}/>{n}</label>)}
        </fieldset>
      </>}
      <b>{tr("Esta ação não pode ser desfeita.", "This action cannot be undone.")}</b>
      <div className="flex flex-wrap justify-end gap-2">
        <button autoFocus onClick={cancel}>{t("Cancelar")}</button>
        <button className="confirmDelete" disabled={!!seconds || !allowed}
          onClick={()=>{ if (allowed && performance.now() >= deadline.current) remove(next); }}>
          <Trash2/>{name ? tr("Excluir variante","Delete variant") : tr("Excluir principal","Delete base")}
          {seconds > 0 && ` (${seconds}s)`}
        </button>
      </div>
    </div>
  </dialog>;
}
