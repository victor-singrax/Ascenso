import { AlertTriangle, Check, Copy, X } from "lucide-react";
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
  row,
  language,
  save,
  close,
  saved,
}: {
  row: Line;
  language: string;
  save: (v: string) => void;
  close: () => void;
  saved: string;
}) {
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
        <small>{t(saved)}</small>
        <button onClick={close}>
          <X />
          {t("Fechar")} · Esc
        </button>
      </div>
      <CodeNotice row={row} />
      <div className="focusColumns">
        <div>
          <div className="focusBar">
            <h4>{t("Original")}</h4>
            {!row.target && (
              <button
                onClick={() => {
                  save(row.source);
                  editor.current?.focus();
                }}
              >
                <Copy />
                {t("Copiar original")}
              </button>
            )}
          </div>
          <div className="source" tabIndex={0}>
            {row.source}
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
          <textarea
            ref={editor}
            aria-label={t("Tradução")}
            placeholder={t("Digite sua tradução…")}
            value={row.target || ""}
            onChange={(e) => save(e.target.value)}
          />
        </div>
      </div>
    </dialog>
  );
}
