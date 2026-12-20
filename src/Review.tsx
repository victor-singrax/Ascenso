import { Voices } from "./Voices";
import { Mic, GitBranch } from "lucide-react";
import { Images } from "./Images";
import { Images as ImagesIcon } from "lucide-react";
import {Diff} from "./Workflow";
import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Clock,
  BookCheck,
  SpellCheck,
  Replace,
  Type,
  ChartColumn,
  Archive,
  Monitor,
  Download,
  X,
} from "lucide-react";
import { type Line, type Project, restore, has } from "./model";
import { changes, inconsistent, spellingWords, words, newer, layoutIndex } from "./review";
import { t } from "./i18n";
import { type SpellState, mistakes } from "./Spell";
import { FontPreview } from "./FontPreview";
import "./review.css";
const tabs = [
  "Histórico",
  "Consistência",
  "Ortografia",
  "Buscar e substituir",
  "Prévia de fontes",
  "Cortes no jogo",
  "Estatísticas",
  "Backups",
  "Atualizações",
  "Imagens do jogo",
  "Dublagem",
  "Variantes",
  "CSV",
];
const icons = [
  Clock,
  BookCheck,
  SpellCheck,
  Replace,
  Type,
  Monitor,
  ChartColumn,
  Archive,
  Download,
  ImagesIcon,
  Mic,
  GitBranch,
  Download,
];
type Edit = [number, string, string];
type Item = { line: Line; before: string; after: string };
export type Undo = { id: string; items: Item[] };
type Props = {
  onVersion: (tag:string)=>void;
  installUpdate: (tag:string)=>void;
  variants: React.ReactNode;
  csv: React.ReactNode;
  p: Project;
  lines: Line[];
  row?: Line;
  spell: SpellState;
  close: () => void;
  open: (l: Line) => void;
  setImages: (images: Record<string,string>) => void;
  setFonts: (fonts: Record<string, string>) => void;
  update: (ls: Line[]) => void;
  copy: (p: Project) => void;
  flush: () => Promise<void>;
  lineFont: boolean;
  tab: number;
  setTab: (i: number) => void;
  undo?: Undo;
  remember: (v?: Undo) => void;
};
const resource = (action: string) => invoke<string>("resources", { action });
export async function checkUpdates() {
  const [installed, latest] = await Promise.all([
    resource("version"),
    resource("latest"),
  ]);
  if (!installed || !latest) throw Error("GitHub");
  return { installed, latest, available: newer(latest, installed) };
}
function day(n: number) {
  return new Date(n).toLocaleDateString();
}
function Stats({ lines, data }: { lines: Line[]; data: Edit[] }) {
  const counts = new Map<string, Set<string>>();
  for (const [ts, k] of data) {
    const d = day(ts);
    if (!counts.has(d)) counts.set(d, new Set());
    counts.get(d)!.add(k);
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return [day(+d), counts.get(day(+d))?.size || 0] as const;
  });
  const done = lines.filter(has).length,
    total = week.reduce((n, [, v]) => n + v, 0),
    peak = Math.max(1, ...week.map((x) => x[1]));
  const span = data.length
    ? week.findIndex(([d]) => d === day(data[data.length - 1][0]))
    : -1;
  const eta =
    done === lines.length
      ? 0
      : total
        ? Math.ceil(((lines.length - done) * (span < 0 ? 7 : 7 - span)) / total)
        : null;
  return (
    <>
      <div className="stats">
        {[
          [done + " / " + lines.length, t("Entradas traduzidas")],
          [
            lines
              .reduce((n, l) => n + words(l.target || "").length, 0)
              .toLocaleString(),
            t("Palavras traduzidas"),
          ],
          [total, t("Últimos 7 dias")],
          [eta === null ? "—" : eta + " " + t("dias"), t("Tempo estimado")],
        ].map(([n, l]) => (
          <div key={l}>
            <strong>{n}</strong>
            <small>{l}</small>
          </div>
        ))}
      </div>
      {week.map(([d, n]) => (
        <div className="day" key={d}>
          <span>{d}</span>
          <meter min={0} max={peak} value={n} />
          <b>{n}</b>
        </div>
      ))}
      <small>
        {t(
          "Conta entradas que passaram de vazias a traduzidas por dia neste computador. A estimativa usa o ritmo recente. Não há dados retroativos.",
        )}
      </small>
    </>
  );
}
export function Review({
  onVersion, installUpdate,
  variants,
  csv,
  p,
  lines,
  row,
  spell,
  close,
  open,
  update,
  setFonts,
  setImages,
  copy,
  flush,
  tab,
  setTab,
  lineFont,
  undo,
  remember,
}: Props) {
  const [q, find] = useState(""),
    [to, replace] = useState(""),
    [exact, match] = useState(false),
    [whole, full] = useState(true),
    [skip, exclude] = useState(new Set<string>()),
    [limit, more] = useState(60);
  const [history, record] = useState<Edit[]>([]),
    [dates, snap] = useState<number[]>([]),
    [hits, report] = useState<[Line, string][]>([]),
    [version, info] = useState<Awaited<ReturnType<typeof checkUpdates>>>();
  const [waiting, wait] = useState(false),
    [error, fail] = useState(""),
    [seq, reload] = useState(0),
    [auto, setAuto] = useState(localStorage.updateCheck !== "off");
  const journal = (action: string, stamp?: number) =>
    invoke<any>("journal", {
      action,
      id: p.id,
      key: action === "history" ? row?.key : undefined,
      stamp,
    });
  const batch = useMemo(
    () => (tab === 3 ? changes(lines, q, to, exact, whole) : []),
    [lines, q, to, exact, whole, tab],
  );
  const picked = batch.filter((c) => !skip.has(c.line.key) && !c.invalid);
  useEffect(() => {
    exclude(new Set());
    more(60);
  }, [q, to, whole, exact, tab]);
  useEffect(() => {
    let live = true;
    fail("");
    wait(true);
    report([]);
    record([]);
    async function read() {
      await flush();
      if ((tab === 0 && row) || tab === 6) {
        const result = await journal(tab === 6 ? "stats" : "history");
        if (live) record(result);
      }
      if (tab === 1 && live) report(inconsistent(lines, p.glossary));
      if (tab === 2 && spell.enabled) {
        const candidates = lines.map(l => spellingWords(l.source, l.target || "", spell.lang));
        const bad = new Set(await mistakes(spell, candidates.flat()));
        if (live)
          report(
            lines.flatMap((l, i) => {
              const found = candidates[i].filter(w => bad.has(w));
              return found.length
                ? [[l, [...new Set(found)].join(", ")] as [Line, string]]
                : [];
            }),
          );
      }
      if (tab === 5) {
        const raw = await resource("layout");
        const results = new Map<Line, string>();
        const lookup = layoutIndex(lines);
        for (const str of raw.split("\n")) {
          if (!str.trim()) continue;
          try {
            const d = JSON.parse(str);
            const line = lookup(d.source, d.target);
            if (line)
              results.set(
                line,
                d.element + " · " + d.width + " × " + d.height + " px",
              );
          } catch {}
        }
        if (live) report([...results]);
      }
      if (tab === 7) {
        const result = await journal("list");
        if (live) snap(result);
      }
      if (tab === 8) {
        const v = await checkUpdates();
        if (live) { info(v); onVersion(v.available ? v.latest : ""); }
      }
    }
    read()
      .catch((e) => live && fail(String(e)))
      .finally(() => live && wait(false));
    return () => {
      live = false;
    };
  }, [
    tab,
    p.id,
    p.updated,
    seq,
    spell.enabled,
    spell.lang,
    spell.ignore.length,
    row?.key,
  ]);
  function write(items: Item[], undoing = false) {
    const mapped = new Map(items.map((i) => [i.line.key, i]));
    if (
      items.some(
        (i) =>
          !lines.some(
            (l) =>
              l.key === i.line.key &&
              (l.target || "") === (undoing ? i.after : i.before),
          ),
      )
    ) {
      fail(t("Há edições mais recentes. Confira o histórico."));
      return;
    }
    update(
      p.lines.map((l) => {
        const i = mapped.get(l.key);
        return i ? { ...l, target: undoing ? i.before : i.after } : l;
      }),
    );
    remember(undoing ? undefined : { id: p.id, items });
  }
  const undoButton = undo?.id === p.id && (
    <button onClick={() => write(undo.items, true)}>
      {t("Desfazer")} · {undo.items.length}
    </button>
  );
  const refresh = (
    <button onClick={() => reload(seq + 1)}>{t("Verificar novamente")}</button>
  );
  return (
    <div className="overlay">
      <div role="dialog" aria-label={t("Ferramentas")} className="reviewPane">
        <div className="reviewHead">
          <h2>{t("Ferramentas")}</h2>
          <span className="truncate">{p.name}</span>
          <button className="icon" aria-label={t("Fechar")} onClick={close}>
            <X />
          </button>
        </div>
        <div className="reviewBody">
          <div className="reviewNav">
            {tabs.map((label, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={label}
                  aria-pressed={tab === i}
                  onClick={() => setTab(i)}
                >
                  <Icon />
                  {t(label)}
                </button>
              );
            })}
          </div>
          <div className="reviewContent" key={tab}>
            <h2>{t(tabs[tab])}</h2>
            {error && <div className="gold">{error}</div>}
            {waiting && <small>{t("Verificando…")}</small>}
            {tab === 11 && variants}
            {tab === 12 && csv}
            {tab === 10 && <Voices p={p} row={row}/>}
            {tab === 9 && <Images images={p.images} save={setImages}/> }
            {tab === 0 && (
              <>
                {row && (
                  <div className="entry">
                    {row.source}
                    <b>{row.target}</b>
                  </div>
                )}
                {undoButton}
                {!history.length && !waiting && (
                  <p>
                    {t(
                      "As versões aparecem aqui depois que você altera e salva esta tradução.",
                    )}
                  </p>
                )}
                {history.slice(0, limit).map(([ts, prev], i) => (
                  <div className="entry" key={i}>
                    <small>{new Date(ts).toLocaleString()}</small>
                    <Diff a={prev||""} b={row?.target||""}/>
                    <button
                      disabled={!row || prev === row.target}
                      onClick={() =>
                        row &&
                        write([
                          { line: row, before: row.target || "", after: prev },
                        ])
                      }
                    >
                      {t("Restaurar versão")}
                    </button>
                  </div>
                ))}
              </>
            )}
            {tab === 1 && (
              <small>
                {t(
                  "Compara originais repetidos, termos curtos já traduzidos e o glossário. Use uma regra por linha, como Perk = Vantagem. Confira possíveis variações de contexto.",
                )}
              </small>
            )}
            {tab === 2 && (
              <>
                {spell.controls}
                <small>
                  {t(
                    "A verificação usa dicionários locais. Abra uma entrada para ver sugestões.",
                  )}
                </small>
              </>
            )}
            {tab === 5 && (
              <>
                <small>
                  {t(
                    "Use Aplicar com o jogo fechado e visite as telas com o plugin de teste. O relatório mostra possíveis cortes em textos traduzidos da última sessão.",
                  )}
                </small>
                {refresh}
              </>
            )}
            {(tab === 1 || tab === 5 || (tab === 2 && spell.enabled)) &&
              !waiting && (
                <>
                  <b>
                    {hits.length} {t("entradas para conferir")}
                  </b>
                  {hits.slice(0, limit).map(([l, why]) => (
                    <button
                      key={l.key}
                      className="entry"
                      onClick={() => open(l)}
                    >
                      <small>{why}</small>
                      {l.source}
                      <b>{l.target}</b>
                    </button>
                  ))}
                </>
              )}
            {tab === 3 && (
              <>
                <div className="pair">
                  <input
                    placeholder={t("Buscar nas traduções")}
                    value={q}
                    onChange={(e) => find(e.target.value)}
                  />
                  <input
                    placeholder={t("Substituir por")}
                    value={to}
                    onChange={(e) => replace(e.target.value)}
                  />
                </div>
                <div className="fix">
                  <label>
                    <input
                      type="checkbox"
                      checked={exact}
                      onChange={() => match(!exact)}
                    />{" "}
                    {t("Diferenciar maiúsculas")}
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={whole}
                      onChange={() => full(!whole)}
                    />{" "}
                    {t("Palavras inteiras")}
                  </label>
                </div>
                <small>
                  {t(
                    "Todas as categorias. Tags e variáveis ficam protegidas. As entradas marcadas serão alteradas, inclusive nas próximas páginas.",
                  )}
                </small>
                <div className="fix">
                  <button
                    className="primary"
                    disabled={!picked.length}
                    onClick={() => {
                      if (
                        confirm(
                          t("Aplicar as substituições selecionadas?") +
                            " (" +
                            picked.length +
                            ")",
                        )
                      ) {
                        write(picked);
                        find("");
                      }
                    }}
                  >
                    {t("Substituir")} · {picked.length}
                  </button>
                  {undoButton}
                  <button
                    onClick={() =>
                      exclude(
                        skip.size
                          ? new Set()
                          : new Set(batch.map((b) => b.line.key)),
                      )
                    }
                  >
                    {skip.size ? t("Selecionar tudo") : t("Desmarcar tudo")}
                  </button>
                </div>
                {batch.slice(0, limit).map((i) => (
                  <label className="entry" key={i.line.key}>
                    <input
                      type="checkbox"
                      checked={!i.invalid && !skip.has(i.line.key)}
                      disabled={i.invalid}
                      onChange={() => {
                        const v = new Set(skip);
                        v.has(i.line.key)
                          ? v.delete(i.line.key)
                          : v.add(i.line.key);
                        exclude(v);
                      }}
                    />
                    {i.before}
                    <b>{i.invalid ? t("Alteração inválida") : i.after}</b>
                  </label>
                ))}
              </>
            )}
            {tab === 4 && (
              <FontPreview
                key={lineFont ? "line" : "all"}
                source={lineFont ? row?.source : undefined}
                project={p}
                setFonts={setFonts}
                text={row?.target || row?.source || "OPÇÕES · VÍDEO · ÁUDIO"}
              />
            )}
            {tab === 6 && <Stats data={history} lines={lines} />}
            {tab === 7 && (
              <>
                <small>
                  {t(
                    "Até 20 cópias locais. O Ascenso guarda uma versão antes de alterações em lote e a cada 30 minutos com edições. A restauração cria outro projeto sem vínculo com o GitHub.",
                  )}
                </small>
                {!dates.length && !waiting && (
                  <p>{t("O primeiro backup será criado ao salvar.")}</p>
                )}
                {dates.map((d) => (
                  <div className="entry" key={d}>
                    {new Date(d).toLocaleString()}
                    <button
                      onClick={async () => {
                        try {
                          const v = restore(await journal("restore", d));
                          copy({
                            ...v,
                            name: v.name + " · " + t("Cópia") + " " + day(d),
                          });
                        } catch (e) {
                          fail(String(e));
                        }
                      }}
                    >
                      {t("Restaurar como cópia")}
                    </button>
                  </div>
                ))}
              </>
            )}
            {tab === 8 && (
              <>
                <button
                  className="auto"
                  role="switch"
                  aria-checked={auto}
                  onClick={() => {
                    localStorage.updateCheck = auto ? "off" : "on";
                    setAuto(!auto);
                  }}
                >
                  <i />
                  {t("Verificar ao abrir o app")}
                </button>
                {version && (
                  <div className="entry">
                    Ascenso {version.installed}
                    <b>
                      {version.available
                        ? t("Nova versão disponível") + " · " + version.latest
                        : t("Você já tem a versão mais recente.")}
                    </b>
                  </div>
                )}
                {refresh}
                {version?.available && <>
                  <small>{t("O Ascenso salva seu trabalho e reinicia após a atualização.")}</small>
                  <button className="primary" onClick={()=>installUpdate(version.latest)}>{t("Atualizar agora")}</button>
                </>}
                <button
                  className={version?.available ? "" : "primary"}
                  onClick={() =>
                    resource("release").catch((e) => fail(String(e)))
                  }
                >
                  {t("Abrir release no GitHub")}
                </button>
              </>
            )}
            {(tab === 0
              ? history.length
              : tab === 3
                ? batch.length
                : hits.length) > limit && (
              <button onClick={() => more(limit + 100)}>
                {t("Mostrar mais")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
