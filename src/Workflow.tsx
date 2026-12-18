import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { type Line, type Project, warning, translationJSON } from "./model";
import { delta, differences, matches, terms, type Table } from "./workflow";
import { layoutIndex } from "./review";
import { plain } from "./similar";
import { t } from "./i18n";
const tr = (pt: string, en: string) =>
  t("Configurações") === "Configurações" ? pt : en;
export function Marked({ text, glossary }: { text: string; glossary: string }) {
  const map = useMemo(() => terms(glossary), [glossary]);
  if (!map.size) return <>{text}</>;
  const keys = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(
    "(<[^>]+>|(?<![\\p{L}\\p{N}_])(?:" +
      keys.join("|") +
      ")(?![\\p{L}\\p{N}_]))",
    "giu",
  );
  return (
    <>
      {text.split(re).map((s, i) =>
        i % 2 && map.has(s.toLowerCase()) ? (
          <mark key={i} title={map.get(s.toLowerCase())}>
            {s}
          </mark>
        ) : (
          s
        ),
      )}
    </>
  );
}
export function Diff({ a, b, labels }: { a: string; b: string; labels?: [string,string] }) {
  return (
    <div className="compare92">
      {differences(a, b).map(([pre, change, post], i) => (
        <div key={i}>
          <small>
            {labels?.[i] ?? (i ? tr("Atual", "Current") : tr("Anterior", "Previous"))}
          </small>
          <br />
          {pre}
          <mark>{change}</mark>
          {post}
        </div>
      ))}
    </div>
  );
}
export const defaults92 = {
  "Preparar lançamento": "Ctrl+Alt+R",
  "Próxima linha": "Ctrl+Enter",
  "Linha anterior": "Ctrl+Shift+Enter",
  Pesquisar: "Ctrl+F",
  Revisar: "Ctrl+Shift+R",
  "Modo foco": "Ctrl+Shift+M",
  Aplicar: "Ctrl+Shift+A",
  "Copiar original": "Ctrl+Shift+O",
};
export type Keys = typeof defaults92;
export function chord(e: KeyboardEvent) {
  return [
    e.ctrlKey || e.metaKey ? "Ctrl" : "",
    e.altKey ? "Alt" : "",
    e.shiftKey ? "Shift" : "",
    e.key.length === 1 ? e.key.toUpperCase() : e.key,
  ]
    .filter(Boolean)
    .join("+");
}
export function KeySettings({
  keys,
  set,
}: {
  keys: Keys;
  set: (k: Keys) => void;
}) {
  const [error, err] = useState("");
  return (
    <details>
      <summary>{tr("Atalhos de teclado", "Keyboard shortcuts")}</summary>
      <small>
        {tr(
          "Clique e pressione Ctrl ou Alt com uma tecla.",
          "Click and press Ctrl or Alt with a key.",
        )}
      </small>
      {Object.entries(keys).map(([k, v]) => (
        <button
          type="button"
          className="key92"
          key={k}
          onKeyDown={(e) => {
            if (!e.ctrlKey && !e.altKey && !e.metaKey) return;
            e.preventDefault();
            e.stopPropagation();
            if (
              ["Control", "Alt", "Shift", "Meta", "Escape", " "].includes(e.key)
            )
              return;
            const c = chord(e.nativeEvent);
            if (c !== v && Object.values(keys).includes(c))
              return err(tr("Atalho em uso", "Shortcut in use"));
            err("");
            set({ ...keys, [k]: c });
          }}
        >
          {t(k)} <kbd>{v}</kbd>
        </button>
      ))}
      <small>{error}</small>
      <button
        onClick={() => {
          err("");
          set(defaults92);
        }}
      >
        {tr("Restaurar atalhos", "Reset shortcuts")}
      </button>
    </details>
  );
}
const read = (action: string) => invoke<string>("resources", { action });
function parse(raw: string) {
  return raw.split("\n").flatMap((s) => {
    try {
      return [JSON.parse(s)];
    } catch {
      return [];
    }
  });
}
type Jump = (l: Line) => void;
export function Diagnostics({
  lines,
  jump,
  add,
}: {
  lines: Line[];
  jump: Jump;
  add: (s: string) => void;
}) {
  const [raw, put] = useState(""),
    [error, fail] = useState(""),
    [q, search] = useState("");
  useEffect(() => {
    let closed = false,
      timer = 0;
    async function tick() {
      try {
        const data = await read("diagnostics");
        if (!closed) {
          put(data);
          fail("");
        }
      } catch (e) {
        if (!closed) fail(String(e));
      } finally {
        if (!closed) timer = window.setTimeout(tick, 1500);
      }
    }
    tick();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, []);
  const lookup = useMemo(() => matches(lines), [lines]);
  const hits = useMemo(
    () =>
      parse(raw).flatMap<{ s: string; l: Line | undefined }>((s: string) => {
        if (typeof s !== "string" || !s.toLowerCase().includes(q.toLowerCase()))
          return [];
        const found = lookup(s);
        return found.length
          ? found.filter((l) => l.target !== l.source).map((l) => ({ s, l }))
          : [{ s, l: undefined }];
      }),
    [raw, q, lookup],
  );
  return (
    <>
      <small>
        {tr(
          "Somente teste · textos vistos sem substituição nesta sessão. Pode incluir nomes próprios e valores dinâmicos. Confira antes de importar.",
          "Test only · text seen without a replacement this session. May include names and dynamic values. Check before importing.",
        )}
      </small>
      <input
        placeholder={t("Pesquisar")}
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <small>
        {error ||
          hits.length +
            " · " +
            tr("Atualização automática", "Refreshing automatically")}
      </small>
      {!hits.length && (
        <p>
          {tr(
            "Com o jogo fechado, clique em Aplicar. Abra o jogo e visite as telas.",
            "Click Apply with the game closed. Start the game and visit its screens.",
          )}
        </p>
      )}
      <div className="hits92">
        {hits.map(({ s, l }, i) => (
          <button key={i} onClick={() => (l ? jump(l) : add(s))}>
            <small>
              {!l
                ? tr("+ Adicionar ao catálogo", "+ Add to catalog")
                : l.review
                  ? t("Revisar")
                  : l.target
                    ? tr("Verificar aplicação", "Check in game")
                    : tr("Traduzir", "Translate")}
            </small>
            {s}
          </button>
        ))}
      </div>
    </>
  );
}
export function snapshot(
  key: string,
  value?: Table,
): Promise<Table | undefined> {
  return new Promise((ok, bad) => {
    const req = indexedDB.open("ascenso-exports", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("versions");
    req.onerror = () => bad(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction("versions", value ? "readwrite" : "readonly"),
        s = tx.objectStore("versions"),
        op = value ? s.put(value, key) : s.get(key);
      tx.oncomplete = () => {
        db.close();
        ok(value || op.result);
      };
      tx.onabort = () => {
        db.close();
        bad(tx.error);
      };
    };
  });
}
export function changesText(a: Table, b: Table) {
  const [n, m, d] = delta(a, b).counts;
  return tr(
    `${n} novas · ${m} alteradas · ${d} removidas`,
    `${n} added · ${m} changed · ${d} removed`,
  );
}
export function ExportChecks({
  p,
  lines,
  jump,
}: {
  p: Project;
  lines: Line[];
  jump: Jump;
}) {
  const [notes, setNotes] = useState<string[]>([]),
    [fontStatus, status] = useState(""),
    [extra, setExtra] = useState<[Line, string][]>([]);
  const basic = useMemo(() => {
    const result: [Line, string][] = [];
    const seen = new Map<string, Line>();
    for (const l of lines) {
      if (warning(l))
        result.push([l, tr("Tags ou variáveis", "Tags or placeholders")]);
      const other = seen.get(l.source);
      if (other && other.target !== l.target)
        result.push([
          l,
          tr("Traduções conflitantes", "Conflicting translations"),
        ]);
      seen.set(l.source, l);
    }
    return result;
  }, [lines]);
  useEffect(() => {
    let closed = false;
    setNotes([]);
    setExtra([]);
    const log = (s: string) => {
      if (!closed) setNotes((v) => [...v, s]);
    };
    async function check() {
      try {
        const latest = await snapshot(p.id);
        if (closed) return;
        if (!latest)
          log(
            tr(
              "Sem ZIP exportado neste dispositivo.",
              "No ZIP exported on this device.",
            ),
          );
        else {
          log(
            tr("Projeto desde o ZIP · ", "Project since ZIP · ") +
              changesText(latest, JSON.parse(translationJSON(p))),
          );
          const raw = await read("installed");
          if (raw) {
            const installed = JSON.parse(raw);
            log(
              tr("Instalado → último ZIP · ", "Installed → latest ZIP · ") +
                changesText(installed, latest),
            );
            const diff = delta(installed, latest);
            const lookup = matches(lines);
            if (!closed)
              setExtra((prev) => [
                ...prev,
                ...[...diff.added, ...diff.changed, ...diff.removed].flatMap(
                  (k) =>
                    lookup(k).map<[Line, string]>((l) => [
                      l,
                      tr("Instalado ≠ ZIP", "Installed ≠ ZIP"),
                    ]),
                ),
              ]);
          } else
            log(
              tr("Mod instalado não encontrado.", "Installed mod not found."),
            );
        }
      } catch (e) {
        log(String(e));
      }
    }
    void check();
    const add = (items: [Line, string][]) => {
      if (!closed) setExtra((prev) => [...prev, ...items]);
    };
    read("layout")
      .then((raw) => {
        if (closed) return;
        const lookup = layoutIndex(lines);
        for (const d of parse(raw)) {
          const l = lookup(d.source, d.target);
          if (l) add([[l, tr("Possível corte", "Possible clipping")]]);
        }
      })
      .catch(() => log(tr("Sem dados de layout", "No layout data")));
    status(tr("Verificando fontes…", "Checking fonts…"));
    read("fonts")
      .then((raw) => {
        if (closed) return;
        const lookup = matches(lines);
        const issues: [Line, string][] = [];
        const seen = new Set<Line>();
        for (const f of JSON.parse(raw)) {
          const g = p.fonts?.[f.name] ? JSON.parse(p.fonts[f.name]).g : f.g;
          for (const [s, size, width, height] of f.uses || [])
            for (const l of lookup(s)) {
              seen.add(l);
              const rendered = plain(l.target || "");
              if (
                size > 0 &&
                width > 0 &&
                f.cap > 0 &&
                height > 0 &&
                height < 2 * size &&
                ([...rendered].reduce((w, c) => w + (g[c]?.[6] ?? 0), 0) *
                  size) /
                  f.cap >
                  width * 1.43
              )
                issues.push([
                  l,
                  tr(
                    "Possível corte · estimativa",
                    "Possible clipping · estimate",
                  ) +
                    " · " +
                    f.name,
                ]);
              const missing = [
                ...new Set(
                  [...plain(l.target || "")].filter(
                    (c) => c.trim() && !Object.hasOwn(g, c),
                  ),
                ),
              ];
              if (missing.length)
                issues.push([l, f.name + " · " + missing.join(" ")]);
            }
        }
        add(issues);
        status(
          tr("Fontes verificadas", "Font coverage") +
            " " +
            seen.size +
            " / " +
            lines.length,
        );
      })
      .catch(() => {
        if (!closed) status(tr("Fontes indisponíveis", "Fonts unavailable"));
      });
    return () => {
      closed = true;
    };
  }, [p, lines]);
  const issues = [
    ...new Map(
      [...basic, ...extra].map((x) => [x[0].key + "\n" + x[1], x]),
    ).values(),
  ];
  return (
    <details open>
      <summary>
        {tr("Verificação e versões", "Checks and versions")} · {issues.length}
      </summary>
      <small>{fontStatus}</small>
      {notes.map((n, i) => (
        <div key={i}>{n}</div>
      ))}
      <div className="hits92">
        {issues.map(([l, n], i) => (
          <button key={i} onClick={() => jump(l)}>
            <small>{n}</small>
            {l.source.slice(0, 96)}
          </button>
        ))}
      </div>
    </details>
  );
}
