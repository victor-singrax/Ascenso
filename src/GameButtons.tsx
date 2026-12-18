import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import { Info, Play, Square, Gamepad2, LoaderCircle } from "lucide-react";
import { fontJSON, translationJSON, type Project } from "./model";
import { t, status } from "./i18n";

let writes = Promise.resolve("");
export function GameButtons({
  p,
  variantPicker,
  info,
  notify,
  fail,
}: {
  p: Project;
  variantPicker: React.ReactNode;
  info: () => void;
  notify: (s: string) => void;
  fail: (s: string) => void;
}) {
  const [running, setRunning] = useState<boolean>();
  const [waiting, wait] = useState("");
  const [live, setLive] = useState(false);
  const [pending, setPending] = useState(false);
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
  async function apply(quiet = false) {
    try {
      const body = translationJSON(p);
      const fonts = fontJSON(p);
      const images = JSON.stringify(p.images || {});
      if (quiet && body + fonts + images === last.current) return true;
      setPending(true);
      const name = localStorage["plugin." + p.id] || "Ascenso";
      const next = () =>
        invoke<string>("game", { action: "apply", project:quiet?undefined:p.id, body, name, fonts, images });
      writes = writes.then(next, next);
      const installed = await writes;
      if (alive.current) {
        last.current = body + fonts + images;

        fail("");
        if (!quiet) notify(t("Mod de teste aplicado") + " · " + installed);
      }
      return true;
    } catch (e) {
      if (alive.current) {
        setLive(false);
        fail(status(String(e)));
      }
      return false;
    } finally {
      if (alive.current) setPending(false);
    }
  }
  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => void apply(true), 1000);
    return () => clearTimeout(timer);
  }, [live, p.lines, p.fonts, p.images]);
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
        disabled={pending && !live}
        aria-checked={live}
        title={t(
          "Atualiza os textos ao vivo, mesmo com o jogo aberto, após 1 segundo sem digitar. Desativa ao sair do projeto.",
        )}
        onClick={async () => {
          if (live) setLive(false);
          else if (await apply()) setLive(true);
        }}
      >
        <i />
        Live
      </button>
      {variantPicker}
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
