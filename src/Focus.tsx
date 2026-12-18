import {Marked} from "./Workflow";
import {Spelling,type SpellState} from "./Spell";
import { TextActions } from "./OriginalActions";
import { AlertTriangle, Check, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { compareCodes } from "./format";
import { t } from "./i18n";
import type { Line } from "./model";

export function CodeNotice({ row }: { row: Line }) {
  const { original, missing, extra, order, invalid } = compareCodes(
    row.source,
    row.target,
  );
  if (!original.length && !extra.length) return null;
  const complete = !!row.target?.trim() && !invalid;
  return (
    <div className={"codeNotice " + (invalid ? "issue" : "")} role="status">
      {complete ? <Check /> : <AlertTriangle />}
      <div>
        {complete
          ? t("Códigos preservados.")
          : t(
              "Mantenha os códigos exatamente como no original. Traduza apenas o texto.",
            )}
        {!complete &&
          original.some((code) => /^\{(\d+|runRoaches)\}$/.test(code)) && (
            <div>
              {t(
                "O jogo preenche os valores. Use cada variável na tradução, sem trocar por um número fixo.",
              )}
            </div>
          )}
        {invalid && (
          <>
            {missing.length > 0 && (
              <div>
                {t("Faltando")} <code>{missing.join(" ")}</code>
              </div>
            )}
            {extra.length > 0 && (
              <div>
                {t("A mais")} <code>{extra.join(" ")}</code>
              </div>
            )}
            {order && (
              <div>
                {t("Confira a ordem de abertura e fechamento das tags.")}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function Focus({
  lineLog,
  glossary,
  spell,
  suggestions,
  basePreview,
  onEditorBlur,
  row,
  language,
  save,
  close,
  saved,
}: {
  lineLog: () => string;
  row: Line;
  spell:SpellState;
  glossary:string;
  suggestions: React.ReactNode;
  basePreview?: React.ReactNode;
  onEditorBlur: () => void;
  language: string;
  save: (v: string, field?: HTMLTextAreaElement, kind?:string) => void;
  close: () => void;
  saved: string;
}) {
  const confirm = useRef<HTMLDialogElement>(null);
  function apply() {
    save(row.source);
    confirm.current?.close();
    editor.current?.focus();
  }
  const editor = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    editor.current?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="focusView"
      ref={dialog}
      aria-label={t("Modo foco")}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="focusBar">
        <h2>{t("Modo foco")}</h2>
        <small>{t(saved)} · {row.author}</small>
        <button onClick={close}>
          <X />
          {t("Fechar")} · Esc
        </button>
      </div>
      <dialog
        ref={confirm}
        className="box replaceDialog"
        onKeyDown={(e) => {
          if (e.key === "Escape") e.stopPropagation();
        }}
        onCancel={(e) => e.stopPropagation()}
      >
        <h2>{t("Substituir tradução?")}</h2>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={() => confirm.current?.close()}>
            {t("Cancelar")}
          </button>
          <button className="primary" onClick={apply}>
            {t("Substituir pelo original")}
          </button>
        </div>
      </dialog>
      <div>{suggestions}<CodeNotice row={row} /></div>
      <div className="focusColumns">
        <div>
          <div className="focusBar">
            <div className="flex flex-wrap items-center gap-x-3">
              <h4>{t("Original")}</h4>
              <small>{row.source.length} {t("caracteres")}</small>
            </div>
            <TextActions lineLog={lineLog}
              sideBySide
              source={row.source}
              replace={() => {
                if (row.target?.trim()) confirm.current?.showModal();
                else apply();
              }}
            />
          </div>
          <div className="source" tabIndex={0}>
            <Marked text={row.source} glossary={glossary}/>
          </div>
        </div>
        <div>
          <div className="focusBar">
            <h4>
              {t("Tradução ·")} {language}
            </h4>
            <small>
              {row.target?.length || 0} {t("caracteres")}
            </small>
          </div>
          {basePreview}
          <Spelling source={row.source} spell={spell} text={row.target||""} save={save}>
          <textarea
            spellCheck={false}
            onBlur={onEditorBlur}
            data-translation=""
            ref={editor}
            aria-label={t("Tradução")}
            placeholder={t("Digite sua tradução…")}
            value={row.target || ""}
            onChange={(e) => save(e.target.value,e.currentTarget,(e.nativeEvent as InputEvent).inputType)}
          />
          </Spelling>
        </div>
      </div>
    </dialog>
  );
}
