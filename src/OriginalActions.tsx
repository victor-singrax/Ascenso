import {
  ArrowDownToLine,
  ArrowRightToLine,
  Check,
  Copy,
  AlertTriangle,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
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
export function OriginalActions({
  source,
  replace,
  sideBySide = false,
}: {
  source: string;
  replace: () => void;
  sideBySide?: boolean;
}) {
  const [feedback, setFeedback] = useState("");
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = t("Copiar original"),
    useOriginal = t("Substituir pelo original");
  return (
    <div className="flex items-center gap-1">
      <small role="status" className={feedback === "Copiado!" ? "" : "gold"}>
        {t(feedback)}
      </small>
      <button
        className="icon"
        title={useOriginal}
        aria-label={useOriginal}
        onClick={replace}
      >
        {sideBySide ? <ArrowRightToLine /> : <ArrowDownToLine />}
      </button>
      <button
        className="icon"
        title={copy}
        aria-label={copy}
        onClick={async (e) => {
          try {
            await copyText(source, e.currentTarget);
            setFeedback("Copiado!");
          } catch {
            setFeedback("Falha ao copiar");
          }
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setFeedback(""), 2200);
        }}
      >
        {feedback === "Copiado!" ? (
          <Check />
        ) : feedback ? (
          <AlertTriangle />
        ) : (
          <Copy />
        )}
      </button>
    </div>
  );
}
