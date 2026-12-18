import { CircleCheck } from "lucide-react";
import { ThemeSelect } from "./ThemeSelect";
import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "./i18n";
import {
  type Project,
  type Line,
  has,
  warning,
  download,
  group,
} from "./model";
import { playerLine } from "./catalog";
import { clean, layoutIndex } from "./review";
import { Diff } from "./Workflow";
import "./studio.css";

export const tr = (pt: string, en: string) =>
  t("Configurações") === "Configurações" ? pt : en;
export function projectEdition(p: Project, name: string) {
  if (!name) return p;
  return {
    ...p,
    lines: p.lines.map((l) => {
      const v = l.variants?.[name];
      return v ? { ...l, target: v.text, author: v.author } : l;
    }),
  };
}
export function EditionSelect({
  compact = false,
  baseName,
  onCreate,
  names,
  name,
  set,
}: {
  compact?: boolean;
  baseName?: string;
  onCreate?: () => void;
  names: string[];
  name: string;
  set: (s: string) => void;
}) {
  const label = tr("Variante", "Variant");
  const base = baseName || (compact ? "Base" : tr("Tradução principal", "Base translation"));
  const picker = (
    <ThemeSelect
      aria-label={label}
      title={compact ? (name || base) + " · " + tr(
        "Variante usada no editor, no Live, ao aplicar e ao exportar.",
        "Variant used for editing, Live, Apply and export.",
      ) : undefined}
      value={name}
      onChange={(e) => {
        if (onCreate && e.target.selectedIndex === names.length + 1) onCreate();
        else set(e.target.value);
      }}
    >
      <option value="">{base}</option>
      {names.map((n) => (
        <option key={n}>{n}</option>
      ))}
      {onCreate && <option value="__new_variant__">+ {tr("Nova variante", "New variant")}</option>}
    </ThemeSelect>
  );
  return compact ? picker : <label>{label} {picker}</label>;
}
type Props = {
  onCreate: () => void;
  p: Project;
  row: Line;
  edit: (d: Partial<Line>) => void;
  by: string;
  names: string[];
  name: string;
  set: (s: string) => void;
};
export function Assistant({
  onCreate,
  p,
  row,
  edit,
  by,
  names,
  name,
  set,
}: Props) {
  const [panel, open] = useState(name ? "variant" : "");
  const [draft, write] = useState("");
  const [reply, to] = useState("");
  const messages = Object.entries(row.comments || {}).sort(
    (a, b) => a[1].time - b[1].time,
  );
  const threads = messages.filter(([, message]) => !message.parent);
  const allResolved =
    threads.length > 0 && threads.every(([, message]) => message.resolved);
  const tabs = [
    ["variant", tr("Variante", "Variant") + (name ? " · " + name : "")],
    [
      "comments",
      tr("Comentários", "Comments") +
        (messages.length ? " · " + messages.length : ""),
    ],
  ];
  return (
    <div className="assist">
      <div className="studioTabs">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={panel === key}
            onClick={() => open(panel === key ? "" : key)}
          >
            {label}
            {key === "comments" && allResolved && (
              <CircleCheck
                className="resolvedIcon"
                role="img"
                aria-label={tr(
                  "Todas as conversas resolvidas",
                  "All threads resolved",
                )}
              />
            )}
          </button>
        ))}
      </div>
      {panel === "variant" && (
        <div>
          <div className="variantControls">
            <EditionSelect baseName={p.baseName} {...{ names, name, set }} />
            <button onClick={onCreate}>+ {tr("Nova variante", "New variant")}</button>
          </div>
          <p>
            {tr(
              "A variante acompanha a tradução principal até você editar a linha. Restaure o texto da base para voltar a acompanhá-la.",
              "Each line follows the base translation until you edit it. Restore the base text to follow it again.",
            )}
          </p>
        </div>
      )}
      {panel === "comments" && (
        <div>
          {threads.map(([id, m]) => (
            <article key={id}>
              <div className="commentMeta">
                <b>{m.author}</b>
                <small>{new Date(m.time).toLocaleString()}</small>
                {m.resolved && (
                  <span className="resolvedBadge" role="status">
                    <CircleCheck aria-hidden="true" />
                    {tr("Resolvido", "Resolved")}
                  </span>
                )}
              </div>
              <p>{m.body}</p>
              {messages
                .filter(([, child]) => child.parent === id)
                .map(([k, child]) => (
                  <blockquote key={k}>
                    <b>{child.author}</b> {child.body}
                  </blockquote>
                ))}
              <div className="studioTabs">
                <button onClick={() => to(id)}>
                  {tr("Responder", "Reply")}
                </button>
                <button
                  onClick={() =>
                    edit({
                      comments: {
                        ...row.comments,
                        [id]: { ...m, resolved: !m.resolved },
                      },
                    })
                  }
                >
                  {m.resolved
                    ? tr("Reabrir", "Reopen")
                    : tr("Resolver", "Resolve")}
                </button>
              </div>
            </article>
          ))}
          {reply && (
            <button onClick={() => to("")}>
              ↩ {row.comments?.[reply]?.body.slice(0, 50)} ×
            </button>
          )}
          <textarea
            placeholder={tr("Comentário para a equipe", "Team comment")}
            value={draft}
            onChange={(e) => write(e.target.value)}
          />
          <button
            disabled={!draft.trim()}
            onClick={() => {
              const comments = { ...row.comments };
              if (reply && comments[reply])
                comments[reply] = { ...comments[reply], resolved: false };
              comments[crypto.randomUUID()] = {
                author: by || p.remote?.account || "Local",
                body: draft.trim(),
                time: Date.now(),
                parent: reply || undefined,
              };
              edit({ comments });
              write("");
              to("");
            }}
          >
            {tr("Comentar", "Comment")}
          </button>
        </div>
      )}
    </div>
  );
}

export function ScanPreview({
  before,
  after,
  apply,
  metadata,
}: {
  before: Project;
  after: Line[];
  apply: () => void;
  metadata: () => void;
}) {
  const previous = new Map(before.lines.map((l) => [l.key, l]));
  const changes = after.filter((l) => {
    const old = previous.get(l.key);
    return (
      playerLine(l) &&
      (!old || old.source !== l.source || !!old.removed !== !!l.removed)
    );
  });
  return (
    <div className="studio">
      <button className="primary" onClick={apply}>
        {tr("Aplicar atualização", "Apply update")}
      </button>
      <button onClick={metadata}>
        {tr("Atualizar apenas a origem dos textos", "Refresh context only")}
      </button>
      <p>
        {changes.length}{" "}
        {tr(
          "diferenças desde a última extração",
          "differences since last extraction",
        )}
      </p>
      {changes.map((l) => {
        const old = previous.get(l.key);
        return (
          <article key={l.key}>
            <small>
              {l.removed
                ? tr("Removida", "Removed")
                : !old || old.removed
                  ? tr("Nova", "Added")
                  : tr("Alterada", "Changed")}{" "}
              · {l.context || l.key}
            </small>
            {old && old.source !== l.source ? (
              <Diff a={old.source} b={l.source} />
            ) : (
              <p>{l.source}</p>
            )}
          </article>
        );
      })}
    </div>
  );
}
function html(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
const suspiciousSpaces = /^ +| +$|(?<=\S) {2,}(?=\S)/m;
function visibleSpaces(text: string) {
  return text.replace(new RegExp(suspiciousSpaces, "gm"), spaces => "·".repeat(spaces.length));
}
type DashboardProps = {
  p: Project;
  lines: Line[];
  name: string;
  jump: (l: Line) => void;
  images: () => void;
  exportMod: () => void;
};
export function Dashboard({
  p,
  lines,
  name,
  jump,
  images,
  exportMod,
}: DashboardProps) {
  const [selected, select] = useState(0);
  const [limit, expand] = useState(50);
  const [layout, setLayout] = useState<string>();
  const [notice, notify] = useState("");
  useEffect(() => {
    invoke<string>("resources", { action: "layout" })
      .then(setLayout)
      .catch(() => setLayout(""));
  }, []);
  const rows = useMemo(() => {
    const list = lines.filter(has);
    const clipped = new Set<Line>();
    const lookup = layoutIndex(lines);
    for (const record of layout?.split("\n") || []) {
      if (!record.trim()) continue;
      try {
        const d = JSON.parse(record);
        const line = lookup(d.source, d.target);
        if (line) clipped.add(line);
      } catch {
        continue;
      }
    }
    const rows: [string, Line[], ("spaces" | "clipping")?][] = [
      [tr("Pendentes", "Untranslated"), lines.filter((l) => !has(l))],
      [tr("Formatação", "Formatting"), list.filter(warning)],
      [
        tr("Idênticas ao original", "Identical to source"),
        list.filter((l) => clean(l.source) && l.target === l.source),
      ],
      [
        tr("Espaços suspeitos", "Extra spaces"),
        list.filter(l => suspiciousSpaces.test(l.target!) && !suspiciousSpaces.test(l.source)),
        "spaces",
      ],
      [
        tr("Pontuação final", "End punctuation"),
        list.filter(
          (l) =>
            /[.!?…]$/.test(clean(l.source)) &&
            !/[.!?…”"']$/.test(clean(l.target!)),
        ),
      ],
      [tr("Em revisão", "In review"), lines.filter((l) => l.review)],
      [tr("Possíveis cortes", "Possible clipping"), [...clipped], "clipping"],
      [
        tr("Comentários abertos", "Open comments"),
        lines.filter((l) =>
          Object.values(l.comments || {}).some((c) => !c.parent && !c.resolved),
        ),
      ],
      [tr("Traduzidas", "Translated"), list],
    ];
    return rows;
  }, [lines, layout]);
  const [label, items, kind] = rows[selected];
  const spaceHint = tr(
    "Cada · marca um espaço no início ou fim de uma linha ou em uma sequência de espaços entre palavras. Só são sinalizadas traduções cujo original não tem esses padrões.",
    "Each · marks a leading, trailing or repeated space. Only translations whose source has none of these patterns are flagged.",
  );
  const count = Object.keys(p.images || {}).length;
  async function report() {
    const title = html([p.name, p.language, name || p.baseName].filter(Boolean).join(" · "));
    const body = rows
      .map(
        ([label, entries, type]) =>
          "<section><h2>" +
          html(label) +
          " · " +
          entries.length +
          "</h2>" +
          (type === "spaces" ? "<p>" + html(spaceHint) + "</p>" : "") +
          entries
            .map(
              (l) =>
                "<article><small>" +
                html(t(group(l)) + " · " + l.key) +
                "</small><p>" +
                html(l.source) +
                "</p><strong>" +
                html(type === "spaces" ? visibleSpaces(l.target!) : l.target || "") +
                "</strong></article>",
            )
            .join("") +
          "</section>",
      )
      .join("");
    const document =
      '<!doctype html><meta charset="utf-8"><title>' +
      title +
      "</title><style>body{font:16px system-ui;max-width:980px;margin:3rem auto;padding:1rem;color:#143739}article{border-bottom:1px solid #bed4d5;padding:1em 0;white-space:pre-wrap;overflow-wrap:anywhere}h2{color:#006654}small{color:#506969}</style><h1>" +
      title +
      "</h1>" +
      body;
    try {
      if (
        await download(
          "Ascenso-review.html",
          new TextEncoder().encode(document),
        )
      )
        notify(tr("Relatório salvo", "Report saved"));
    } catch (e) {
      notify(String(e));
    }
  }
  return (
    <div className="studio">
      <div className="studioTabs">
        <button className="primary" onClick={exportMod}>
          {t("Exportar mod")}
        </button>
        <button onClick={report}>{tr("Relatório HTML", "HTML report")}</button>
        <small>{notice}</small>
      </div>
      <p>
        {p.name} · {name || p.baseName || tr("Tradução principal", "Base translation")} ·{" "}
        {lines.filter(has).length}/{lines.length} ·{" "}
        {Math.round(
          (100 * lines.filter(has).length) / Math.max(1, lines.length),
        )}
        %
      </p>
      <div className="studioMetrics">
        {rows.map(([label, entries, type], i) => (
          <button
            key={label}
            aria-pressed={selected === i}
            onClick={() => {
              select(i);
              expand(50);
            }}
          >
            {label}
            <b>{type === "clipping" && !layout?.trim() ? "—" : entries.length}</b>
          </button>
        ))}
        <button onClick={images}>
          {tr("Imagens substituídas", "Replaced images")}
          <b>{count}</b>
        </button>
      </div>
      <h3>{label}</h3>
      {kind === "clipping" && !layout?.trim() && (
        <p>{tr("Sem dados do plugin de teste.", "No test plugin data.")}</p>
      )}
      {kind === "spaces" && <p>{spaceHint}</p>}
      {items.slice(0, limit).map((l) => (
        <button key={l.key} className="studioRow" onClick={() => jump(l)}>
          <small>
            {t(group(l))}{l.author && " · " + l.author}
          </small>
          {l.source}
          {l.target && <b>{kind === "spaces" ? visibleSpaces(l.target) : l.target}</b>}
        </button>
      ))}
      {items.length > limit && (
        <button onClick={() => expand(limit + 50)}>
          {tr("Mostrar mais", "Show more")}
        </button>
      )}
    </div>
  );
}
