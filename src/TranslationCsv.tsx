import { useMemo, useState } from "react";
import { unconfirmed } from "./catalog";
import { download, group, type Line, type Project } from "./model";
import { compareCodes } from "./format";
import { tr } from "./Studio";
import { readCsv, writeCsv } from "./translationCsv";

export function TranslationCsv({ project, category, update }: {
  project: Project;
  category?: string;
  update: (lines: Line[]) => void;
}) {
  const [currentOnly, setCurrentOnly] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [rows, setRows] = useState<string[][]>();
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const eligible = useMemo(() => project.lines.filter(line => !unconfirmed(line)), [project.lines]);
  const lines = currentOnly && category
    ? eligible.filter(line => group(line) === category)
    : eligible;
  const preview = useMemo(() => {
    if (!rows) return;
    const [header = [], ...data] = rows;
    const normalized = header.map(value => value.trim().toLowerCase());
    const path = normalized.findIndex(value => value === "caminho" || value === "path");
    const source = normalized.indexOf("original");
    const target = normalized.findIndex(value => value === "tradução principal" || value === "base translation");
    if (path < 0 || source < 0 || target < 0) return { error: true } as const;
    const byPath = new Map(eligible.map(line => [line.key, line]));
    const counts = new Map<string, number>();
    for (const record of data) {
      const key = record[path];
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const changes = new Map<string, string>();
    let skipped = 0, conflicts = 0, warnings = 0;
    for (const record of data) {
      const key = record[path];
      const line = byPath.get(key);
      const text = record[target];
      if (record.length !== header.length || !line || counts.get(key) !== 1 ||
          record[source].replace(/\r\n/g, "\n") !== line.source.replace(/\r\n/g, "\n")) {
        skipped++;
        continue;
      }
      if (!text.trim() || text === line.target) continue;
      if (line.target?.trim() && !overwrite) {
        conflicts++;
        continue;
      }
      changes.set(key, text);
      if (compareCodes(line.source, text).invalid) warnings++;
    }
    return { error: false, changes, skipped, conflicts, warnings } as const;
  }, [rows, eligible, overwrite]);

  async function exportFile() {
    setSaving(true);
    setMessage("");
    try {
      const rows = lines.map(line => [
        line.key, group(line), line.source, line.target ?? "",
        line.removed ? "Arquivada" : line.target?.trim() ? "Traduzida" : "Sem tradução",
        line.note ?? "",
      ]);
      const csv = writeCsv([["Caminho", "Categoria", "Original", "Tradução principal", "Status", "Notas"], ...rows]);
      const suffix = currentOnly && category ? "-" + category : "";
      const name = (project.name + suffix).replace(/[\\/:*?"<>|]/g, "-") + ".csv";
      if (await download(name, new TextEncoder().encode(csv))) {
        setMessage(tr("CSV exportado.", "CSV exported."));
      }
    } catch {
      setMessage(tr("Falha ao exportar o CSV.", "Could not export CSV."));
    } finally {
      setSaving(false);
    }
  }

  return <div className="grid gap-3">
    <h3>{tr("Exportar", "Export")}</h3>
    <label>
      <input type="checkbox" checked={currentOnly && !!category} disabled={!category}
        onChange={e => setCurrentOnly(e.target.checked)} />{" "}
      {tr("Só a categoria atual", "Current category only")}{category && " · " + category}
    </label>
    <p>{lines.length} {tr("entradas, incluindo as sem tradução", "entries, including untranslated lines")}</p>
    <div><button disabled={saving || !lines.length} onClick={exportFile}>{tr("Exportar CSV", "Export CSV")}</button></div>
    <h3>{tr("Importar", "Import")}</h3>
    <p>{tr("Edite a coluna Tradução principal. Células vazias preservam o texto já salvo.", "Edit the Base translation column. Blank cells keep the saved text.")}</p>
    <input aria-label={tr("Importar CSV", "Import CSV")} type="file" accept=".csv,text/csv" disabled={reading} onChange={async e => {
      const file = e.currentTarget.files?.[0];
      e.currentTarget.value = "";
      if (!file) return;
      setRows(undefined);
      setOverwrite(false);
      setMessage("");
      setReading(true);
      try {
        setRows(readCsv(await file.text()));
      } catch {
        setMessage(tr("Não foi possível ler o CSV. Salve o arquivo em UTF-8.", "Could not read the CSV. Save it as UTF-8."));
      } finally {
        setReading(false);
      }
    }} />
    {preview?.error && <p role="alert">{tr("O CSV precisa das colunas Caminho, Original e Tradução principal.", "The CSV needs Path, Original, and Base translation columns.")}</p>}
    {preview && !preview.error && <>
      <label><input type="checkbox" checked={overwrite} onChange={e => setOverwrite(e.target.checked)} />{" "}
        {tr("Substituir traduções existentes", "Replace existing translations")}
      </label>
      <p>{preview.changes.size} {tr("alterações", "changes")} · {preview.conflicts} {tr("traduções existentes preservadas", "existing translations kept")} · {preview.skipped} {tr("linhas sem correspondência ou duplicadas", "unmatched or duplicate rows")}</p>
      {preview.warnings > 0 && <p role="alert">{preview.warnings} {tr("alterações têm avisos de formatação.", "changes have formatting warnings.")}</p>}
      <ul>{[...preview.changes].slice(0, 10).map(([key, text]) =>
        <li key={key}><small>{key}</small><div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</div></li>)}</ul>
      <div><button className="primary" disabled={!preview.changes.size} onClick={() => {
        if (overwrite && !window.confirm(tr("Aplicar o CSV e substituir traduções existentes?", "Apply the CSV and replace existing translations?"))) return;
        update(project.lines.map(line => {
          const target = preview.changes.get(line.key);
          return target === undefined ? line : { ...line, target };
        }));
        setRows(undefined);
        setMessage(tr("Traduções aplicadas.", "Translations applied."));
      }}>{tr("Aplicar traduções", "Apply translations")}</button></div>
    </>}
    <p role="status">{message}</p>
  </div>;
}
