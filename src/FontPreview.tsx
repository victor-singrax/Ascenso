import {ThemeSelect} from "./ThemeSelect";
import { findUsage, type Use, type SourceFont } from "./fontUsage";
import { type Project } from "./model";
import { useMemo, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "./i18n";
type Font = SourceFont & {
  name: string;
  cap: number;
  pad: number;
  side: number;
  file?: string;
  g: Record<string, number[]>;
  image: string;
};
let fonts: Font[] = [];
type Props = {
  text: string;
  project: Project;
  setFonts: (v: Record<string, string>) => void;
  source?: string;
};
export function FontPreview(props: Props) {
  const [uses, setUses] = useState<Use[]>(),
    [index, choose] = useState(0),
    [error, fail] = useState(""),
    [reload, retry] = useState(0);
  const scoped = props.source !== undefined;
  useEffect(() => {
    let active = true;
    async function read() {
      if (!fonts.length) {
        const list = JSON.parse(
          await invoke<string>("resources", { action: "fonts" }),
        );
        if (!list.length) throw Error(t("Nenhuma fonte encontrada."));
        fonts = list;
      }
      const result = scoped
        ? await findUsage(
            props.source!,
            fonts,
            await invoke<string>("resources", { action: "fontUsage" }),
          )
        : [];
      if (active) {
        choose(0);
        setUses(result);
      }
    }
    fail("");
    setUses(undefined);
    read().catch((e) => active && fail(String(e)));
    return () => {
      active = false;
    };
  }, [props.source, reload]);
  const refresh = (
    <button onClick={() => retry(reload + 1)}>
      {t("Verificar novamente")}
    </button>
  );
  if (error)
    return (
      <>
        {error}
        {refresh}
      </>
    );
  if (!uses) return <p>{t("Lendo as fontes do jogo…")}</p>;
  if (scoped && !uses.length)
    return (
      <>
        <b>{t("Fonte ainda não identificada")}</b>
        <small>
          {t(
            "Aplique o mod de teste com o jogo fechado. Abra a tela desse texto no jogo e verifique novamente.",
          )}
        </small>
        {refresh}
      </>
    );
  const use = uses[index];
  return (
    <>
      {scoped && (
        <>
          <ThemeSelect
            aria-label={t("Fonte da entrada")}
            value={index}
            onChange={(e) => choose(+e.target.value)}
          >
            {uses.map((v, i) => (
              <option key={i} value={i}>
                {v.name} · {v.size || "?"} px · {v.width || "?"} ×{" "}
                {v.height || "?"} ·{" "}
                {v.live ? t("No jogo") : t("Arquivos do jogo")}
              </option>
            ))}
          </ThemeSelect>
          <div className="fix">
            {refresh}
            <small>
              {t(
                "Medidas ausentes aparecem com ?. A prévia usa valores aproximados nesses casos.",
              )}
            </small>
          </div>
        </>
      )}
      <Preview key={index} {...props} usage={use} />
    </>
  );
}
function Preview({ text, project, setFonts, usage }: Props & { usage?: Use }) {
  const items = fonts;
  const [error, fail] = useState(""),
    [name, select] = useState(
      usage?.name || localStorage.fontName || "Oswald-VariableFont_wght SDF",
    ),
    [size, resize] = useState(usage?.size || 32),
    [width, setWidth] = useState(Math.min(4096, usage?.width || 500)),
    [value, edit] = useState(text),
    [missing, warn] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const original = items.find((f) => f.name === name) || items[0];
  const [busy, working] = useState(false),
    [message, notice] = useState(""),
    [compare, showOriginal] = useState(false);
  const raw = project.fonts?.[original?.name];
  const custom = useMemo<Font | undefined>(
    () => (raw ? JSON.parse(raw) : undefined),
    [raw],
  );
  const font = compare ? original : custom || original;
  const current = useRef<Project | undefined>(project);
  useEffect(() => {
    current.current = project;
    return () => {
      current.current = undefined;
    };
  }, [project]);
  async function transfer(importing: boolean) {
    working(true);
    fail("");
    notice("");
    try {
      const { name, cap, pad, side } = original;
      const letters = importing
        ? [
            ...new Set([
              ...Object.keys(original.g),
              ...project.lines.flatMap((l) => [...(l.target || "")]),
            ]),
          ].join("")
        : undefined;
      const data = await invoke<string>("font_file", {
        name,
        cap,
        pad,
        side,
        letters,
      });
      if (!data || !current.current) return;
      if (importing && project.updated !== current.current.updated)
        throw Error(t("O projeto mudou. Importe a fonte novamente."));
      if (importing) {
        const pack = JSON.parse(data);
        if (pack.name !== name || !pack.glyphs.length)
          throw Error("Invalid font");
        if (custom && !confirm(t("Substituir a fonte importada?"))) return;
        setFonts({ ...project.fonts, [name]: data });
        showOriginal(false);
      } else {
        const { body, kind, ext } = JSON.parse(data);
        const saved = await invoke<boolean>("download", {
          name: name + (kind === "rebuilt" ? "-rebuilt" : "") + "." + ext,
          body,
        });
        if (saved)
          notice(
            kind === "rebuilt"
              ? t(
                  "TTF reconstruído a partir dos glifos do jogo. Os contornos podem variar.",
                )
              : t("Fonte original salva."),
          );
      }
    } catch (e) {
      fail(String(e));
    } finally {
      working(false);
    }
  }
  useEffect(() => {
    const el = canvas.current;
    if (!font || !el) return;
    const img = new Image();
    img.onload = () => {
      const ctx = el.getContext("2d")!;
      let x = 6,
        y = size * 1.4,
        color = "#ffffff",
        scale = 1;
      const absent = new Set<string>();
      const parts = value.normalize("NFC").split(/(<[^>]+>|\n)/g);
      function draw(paint: boolean) {
        x = 6;
        y = size * 1.4;
        scale = 1;
        color = "#ffffff";
        for (const part of parts) {
          if (part === "\n" || /^<br\s*\/?>$/i.test(part)) {
            x = 6;
            y += size * 1.7;
            continue;
          }
          if (part.startsWith("<") && part.endsWith(">")) {
            if (/^<color=/i.test(part))
              color = part.slice(7, -1).replace(/^["']|["']$/g, "");
            if (part === "</color>") color = "#ffffff";
            if (/^<size=/i.test(part))
              scale =
                Math.min(
                  4,
                  Math.max(
                    0.25,
                    parseFloat(part.slice(6)) /
                      (part.includes("%") ? 100 : size),
                  ),
                ) || 1;
            if (part === "</size>") scale = 1;
            continue;
          }
          const k = (scale * size) / font.cap;
          for (const run of part.split(/(\s+)/)) {
            const length = [...run].reduce(
              (a, c) => a + (font.g[c]?.[6] ?? font.cap * 0.65) * k,
              0,
            );
            if (x > 6 && x + length > width - 4) {
              x = 6;
              y += size * 1.7 * scale;
              if (!run.trim()) continue;
            }
            for (const c of run) {
              const g = font.g[c];
              if (!g) {
                absent.add(c);
                if (paint) {
                  ctx.fillStyle = "#efb365";
                  ctx.fillText("□", x, y);
                }
                x += size * 0.65;
                continue;
              }
              const [u, v, w, h, l, top, advance] = g;
              if (x > 6 && x + advance * k > width) {
                x = 6;
                y += size * 1.7 * scale;
              }
              if (paint && w && h) {
                ctx.drawImage(
                  img,
                  u,
                  v,
                  w,
                  h,
                  x + l * k,
                  y - top * k,
                  w * k,
                  h * k,
                );
                if (color !== "#ffffff") {
                  ctx.globalCompositeOperation = "source-atop";
                  ctx.fillStyle = color;
                  ctx.fillRect(x + l * k, y - top * k, w * k, h * k);
                  ctx.globalCompositeOperation = "source-over";
                }
              }
              x += advance * k;
            }
          }
        }
      }
      draw(false);
      el.width = width;
      el.height = Math.min(8000, Math.ceil(y + size));
      ctx.font = size + "px sans-serif";
      draw(true);
      warn([...absent].join(" "));
    };
    img.src = "data:image/png;base64," + font.image;
    return () => {
      img.onload = null;
    };
  }, [font, value, width, size]);
  if (!font) return <p>{error || t("Lendo as fontes do jogo…")}</p>;
  return (
    <>
      {!usage && (
        <ThemeSelect
          disabled={busy}
          aria-label={t("Fonte")}
          value={font.name}
          onChange={(e) => {
            localStorage.fontName = e.target.value;
            select(e.target.value);
            notice("");
            fail("");
            showOriginal(false);
          }}
        >
          {items.map((f) => (
            <option key={f.name}>
              {f.name}
              {project.fonts?.[f.name] ? " ✓" : ""}
            </option>
          ))}
        </ThemeSelect>
      )}
      <div className="fix">
        <button disabled={busy} onClick={() => transfer(false)}>
          {t("Baixar fonte do jogo")}
        </button>
        <button disabled={busy} onClick={() => transfer(true)}>
          {t("Importar TTF ou OTF")}
        </button>
        {custom && (
          <>
            <button disabled={busy} onClick={() => showOriginal(!compare)}>
              {compare ? t("Ver modificada") : t("Ver original")}
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (!confirm(t("Remover a fonte deste projeto?"))) return;
                const next = { ...project.fonts };
                delete next[original.name];
                setFonts(next);
                showOriginal(false);
                notice("");
              }}
            >
              {t("Remover fonte")}
            </button>
          </>
        )}
      </div>
      <small>
        {custom && (
          <b>
            {custom.file} · {compare ? t("Original") : t("Modificada")} ·{" "}
          </b>
        )}
        {t(
          "A fonte importada acompanha este projeto e o mod. Aplique com o jogo fechado.",
        )}
      </small>
      <small>
        {t(
          "Sem arquivo original, o Ascenso reconstrói um TTF aproximado. Confira a licença antes de distribuir.",
        )}
      </small>
      <small role="status">
        {busy ? t("Processando fonte…") : error || message}
      </small>
      <div className="pair">
        <label>
          {t("Altura")} · {size}px
          <input
            type="range"
            min="1"
            max={Math.max(74, usage?.size || 0)}
            value={size}
            onChange={(e) => resize(+e.target.value)}
          />
        </label>
        <label>
          {t("Largura")} · {width}px
          <input
            type="range"
            min="1"
            max={Math.min(4096, Math.max(1200, usage?.width || 0))}
            value={width}
            onChange={(e) => setWidth(+e.target.value)}
          />
        </label>
      </div>
      <textarea
        rows={3}
        aria-label={t("Texto de teste")}
        value={value}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="canvasWrap">
        <div
          style={
            usage?.height
              ? {
                  height: Math.min(4096, usage.height),
                  width,
                  outline: "1px dashed #81c8ff",
                }
              : undefined
          }
        >
          <canvas ref={canvas} />
        </div>
      </div>
      {missing && (
        <small>
          {t("Caracteres ausentes")} · {missing}
        </small>
      )}
      <small>
        {t(
          "Simulação local com fontes do jogo. Acentos, espaçamento e efeitos podem variar. O texto de teste não altera a tradução.",
        )}
      </small>
    </>
  );
}
