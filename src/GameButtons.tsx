import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import { Info, Play, Square, Gamepad2, LoaderCircle } from "lucide-react";
import { fontJSON, translationJSON, type Project } from "./model";
import { voiceKey } from "./Voices";
import { t, status } from "./i18n";

let writes = Promise.resolve("");
function endPreview() {
  const clear = () => invoke<string>("game", {action:"endPreview"});
  writes = writes.then(clear, clear);
  return writes;
}
export function GameButtons({
  p,
  variantPicker, bundle, options,
  info,
  notify,
  fail,
}: {
  p: Project;
  bundle:()=>unknown; options:unknown;
  variantPicker: React.ReactNode;
  info: () => void;
  notify: (s: string) => void;
  fail: (s: string) => void;
}) {
  const [running, setRunning] = useState<boolean>();
  const [waiting, wait] = useState("");
  const [live, setLive] = useState(false);
  const [pending, setPending] = useState(false);
  const [original, setOriginal] = useState(false);
  const previewActive = useRef(false);
  const last = useRef("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let timer: number;
    let cancelled=false;
    async function poll() {
      try {
        const active =
          (await invoke<string>("game", { action: "status" })) === "running";
        if (alive.current) {
          setRunning(active);
          wait((old) => (old === (active ? "play" : "stop") ? "" : old));
        }
      } catch (e) {
        if (alive.current) fail(String(e));
      } finally {
        if (!cancelled) timer = window.setTimeout(poll, document.hidden ? 10000 : 2500);
      }
    }
    poll();
    return () => {
      if (previewActive.current) void endPreview().catch(console.error);
      cancelled=true;
      alive.current = false;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(
      () => {
        wait("");
        fail(t("O jogo não respondeu. Confira a Steam e o BepInEx."));
      },
      waiting === "play" ? 45000 : 12000,
    );
    return () => clearTimeout(timer);
  }, [waiting]);
  function audioLinks() {
    return JSON.stringify(Object.fromEntries(p.lines.flatMap(row => {
      if (row.removed) return [];
      if (/^(Bilhetes|Notes)$/i.test(row.group) && /Item_Object/.test(row.context || ""))
        return [["note/"+row.key, row.source]];
      if (!row.key.startsWith("doc/")) return [];
      const clip = voiceKey(row);
      return clip ? [[clip, row.source]] : [];
    })));
  }
  async function apply(quiet = false, english = original) {
    try {
      const body = translationJSON(p);
      const fonts = fontJSON(p);
      const images = JSON.stringify(p.images || {});
      const links = audioLinks();
      const variants=JSON.stringify(bundle());
      const signature = String(english) + body + fonts + images + links + variants;
      if (quiet && signature === last.current) return true;
      setPending(true);
      const name = localStorage["plugin." + p.id] || "Ascenso";
      previewActive.current ||= english;
      const next = () =>
        invoke<string>("game", { action: "apply", project:quiet?undefined:p.id, body, name, fonts, images, variants, audioLinks: links, original: english });
      writes = writes.then(next, next);
      const installed = await writes;
      if (alive.current) {
        last.current = signature;
        previewActive.current = english;
        setOriginal(english);

        fail("");
        if (!quiet) notify(t("Mod de teste aplicado") + " · " + installed);
      }
      return true;
    } catch (e) {
      if (alive.current) {
        if (!original) setLive(false);
        fail(status(String(e)));
      }
      return false;
    } finally {
      if (alive.current) setPending(false);
    }
  }
  useEffect(() => {
    if (!live || pending) return;
    const timer = setTimeout(() => void apply(true), 1000);
    return () => clearTimeout(timer);
  }, [live, pending, original, p.lines, p.fonts, p.images, options]);
  async function toggleGame() {
    const action = running ? "stop" : "play";
    if (
      running &&
      !window.confirm(
        t("Fechar White Knuckle? O progresso não salvo pode ser perdido."),
      )
    )
      return;
    wait(action);
    try {
      if (live && !running && !(await apply(true))) {
        wait("");
        return;
      }
      await invoke("game", { action });
    } catch (e) {
      wait("");
      fail(status(String(e)));
    }
  }
  async function launchMode(action: "toolkit" | "vanilla") {
    setLive(false);
    wait(action);
    try {
      await writes.catch(() => {});
      await invoke("game", {action, audioLinks: action === "toolkit" ? audioLinks() : undefined});
      await invoke("game", {action:"play"});
    } catch (e) {
      fail(status(String(e)));
    } finally {
      wait("");
    }
  }
  const label = t(running ? "Parar" : "Jogar");
  return (
    <div className="gameButtons">
      <button
        className="icon"
        title={t("Mod de teste e mod exportado")}
        aria-label={t("Mod de teste e mod exportado")}
        onClick={info}
      >
        <Info />
      </button>
      <button
        data-apply="true"
        title={t("Aplicar mod de teste no jogo (Live)")}
        disabled={pending}
        onClick={() => void apply()}
      >
        {pending ? <LoaderCircle className="spin" /> : <Gamepad2 />}
        <span>{t("Aplicar")}</span>
      </button>
      <button
        className="auto"
        role="switch"
        disabled={pending}
        aria-checked={live}
        title={t(
          "Atualiza os textos ao vivo, mesmo com o jogo aberto, após 1 segundo sem digitar. Desativa ao sair do projeto.",
        )}
        onClick={async () => {
          if (live) {
            if (original) {
              setPending(true);
              try {
                await endPreview();
                previewActive.current = false;
                setOriginal(false);
                last.current = "";
              } catch (e) { fail(status(String(e))); return; }
              finally { setPending(false); }
            }
            setLive(false);
          }
          else if (await apply()) setLive(true);
        }}
      >
        <i />
        Live
      </button>
      {live && <button
        aria-pressed={original}
        className={original ? "primary" : ""}
        disabled={pending}
        title={original ? t("Voltar à tradução da variante selecionada") : t("Mostrar textos originais em inglês no jogo")}
        onClick={() => void apply(true, !original)}
      >{original ? t("Original · EN") : t("Tradução")}</button>}
      {variantPicker}
      {running === false && <details className="gameLaunchOptions">
        <summary>{t("Modo de teste")}</summary>
        <div>
        <button disabled={pending || !!waiting} onClick={() => void launchMode("vanilla")}>
          {t("Desaplicar e jogar sem Ascenso")}
        </button>
        <button disabled={pending || !!waiting} onClick={() => void launchMode("toolkit")}>
          {t("Jogar só com F8")}
        </button>
        </div>
      </details>}
      <button
        className={running ? "gameStop" : "gamePlay"}
        title={label}
        disabled={running === undefined || !!waiting}
        onClick={toggleGame}
      >
        {waiting ? (
          <LoaderCircle className="spin" />
        ) : running ? (
          <Square />
        ) : (
          <Play />
        )}
        <span>{label}</span>
      </button>
    </div>
  );
}
