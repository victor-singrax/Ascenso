import {
  ArrowDownToLine,
  ArrowRightToLine,
  Copy,
  ClipboardList,
  BookSearch,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "./i18n";

async function copyText(source: string, button: HTMLButtonElement) {
  try {
    await navigator.clipboard.writeText(source);
    return;
  } catch {
    // Some desktop webviews only expose the legacy clipboard operation.
    const field = document.createElement("textarea");
    field.value = source;
    field.readOnly = true;
    field.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    (button.closest("dialog") || document.body).append(field);
    try {
      field.focus();
      field.select();
      if (!document.execCommand("copy")) throw Error("Clipboard unavailable");
    } finally {
      field.remove();
      button.focus({ preventScroll: true });
    }
  }
}
export function TextActions({
  base,
  lineLog,
  source,
  replace,
  sideBySide = false,
}: {

  source: string;
  replace: () => void;
  sideBySide?: boolean;
} & ({ base: true; lineLog?: never } | { base?: false; lineLog: () => string })) {
  const [feedback, setFeedback] = useState("");
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const wiki = t("Pesquisar na wiki de White Knuckle");
  const query = source.replace(/<br\s*\/?>/gi, " ").replace(/<\/?[a-z][^<>]*>/gi, "").trim();
  const copy = base ? t("Copiar tradução principal") : t("Copiar original"),
    transfer = base ? t("Usar tradução principal na variante") : t("Substituir pelo original");
  return (
    <div className="flex items-center gap-1">
      <small role="status" className={feedback === "Copiado!" ? "" : "gold"}>
        {t(feedback)}
      </small>
      <button
        className="icon"
        title={transfer}
        aria-label={transfer}
        onClick={replace}
      >
        {sideBySide ? <ArrowRightToLine /> : <ArrowDownToLine />}
      </button>
      {(base ? [copy] : [copy, t("Copiar linha como log")]).map((label, index) => (
        <button
          key={label}
          className="icon"
          title={label}
          aria-label={label}
          onClick={async (e) => {
            try {
              await copyText(index && lineLog ? lineLog() : source, e.currentTarget);
              setFeedback("Copiado!");
            } catch {
              setFeedback("Falha ao copiar");
            }
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setFeedback(""), 2200);
          }}
        >
          {index ? <ClipboardList /> : <Copy />}
        </button>
      ))}
      {!base && <button
        className="icon"
        title={wiki}
        aria-label={wiki}
        disabled={!query}
        onClick={async () => {
          try {
            await invoke("search_wiki", { source: query });
          } catch {
            setFeedback("Erro ao abrir a wiki");
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setFeedback(""), 3000);
          }
        }}
      >
        <BookSearch />
      </button>}
    </div>
  );
}
