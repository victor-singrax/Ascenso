import { useMemo, useRef } from "react";
import { plain, similar } from "./similar";
import { group, has, type Line } from "./model";
import { t } from "./i18n";

export function Similar({
  row,
  lines,
  open,
}: {
  row: Line;
  lines: Line[];
  open: (l: Line) => void;
}) {
  const panel = useRef<HTMLDetailsElement>(null);
  // Editing the current translation leaves every other line object unchanged.
  const others = lines.filter((l) => l.key !== row.key);
  const prior = useRef<Line[]>([]);
  if (
    prior.current.length !== others.length ||
    others.some((l, i) => l !== prior.current[i])
  )
    prior.current = others;
  const matches = useMemo(
    () => similar(row.source, prior.current),
    [row.source, prior.current],
  );
  if (!matches.length || row.removed) return null;
  const next = matches.find((m) => !has(m.line));
  return (
    <>
      {next && (
        <button
          className="suggestNext"
          type="button"
          title={t(group(next.line)) + " · " + plain(next.line.source)}
          onClick={() => open(next.line)}
        >
          <strong>
            {t("Sugestão")} · {next.percent}%
          </strong>
          <span className="truncate">{plain(next.line.source)}</span> →
        </button>
      )}
      <details ref={panel} className="similar">
        <summary>
          {t("Textos semelhantes")} ({matches.length}) · {matches[0].percent}%
        </summary>
        <div>
          {(next ? [next, ...matches.filter((m) => m !== next)] : matches).map(
            (m) => (
              <button
                key={m.line.key}
                type="button"
                onClick={() => {
                  panel.current!.open = false;
                  open(m.line);
                }}
              >
                <small>
                  {m === next ? t("Sugestão") + " · " : ""}
                  {m.percent}% · {t(group(m.line))} ·{" "}
                  {has(m.line) ? t("Traduzidas") : t("Pendentes")}
                </small>
                <span>{plain(m.line.source)}</span>
                {has(m.line) && <small>{plain(m.line.target!)}</small>}
              </button>
            ),
          )}
        </div>
      </details>
    </>
  );
}
