import type { ReactNode } from "react";
import { ChevronRight, Cloud, RefreshCw } from "lucide-react";
import type { Project, Line } from "./model";
import { teamStats } from "./workflow";
import { t } from "./i18n";

export function Team({
  project,
  lines,
  identity,
  cloud,
  sync,
  working,
  open,
}: {
  project: Project;
  lines: Line[];
  identity: ReactNode;
  cloud: () => void;
  sync: () => void;
  working: boolean;
  open: (name: string) => void;
}) {
  const { rows, total, participants } = teamStats(lines);
  const remote = project.remote;
  return (
    <>
      <div className="teamRepo">
        <div>
          <strong>{project.name}</strong>
          <br />
          <small>
            {remote ? remote.owner + "/" + remote.repo : t("Projeto local")}
          </small>
        </div>
        <button onClick={cloud}>
          <Cloud />
          {remote ? "GitHub" : t("Vincular")}
        </button>
        {remote && (
          <button disabled={working} onClick={sync}>
            <RefreshCw className={working ? "spin" : ""} />
            {t("Sincronizar agora")}
          </button>
        )}
      </div>
      {identity}
      <details>
        <summary>{t("Como trabalhar em equipe")}</summary>
        <ol className="list-decimal pl-5 my-2 space-y-2">
          <li>
            {t(
              "O dono do repositório convida cada pessoa pelo GitHub com acesso de escrita.",
            )}
          </li>
          <li>
            {t(
              "Cada pessoa escolhe um nome distinto e entra com a própria conta no Ascenso.",
            )}
          </li>
          <li>
            {t(
              "Em GitHub, cole a URL do repositório, selecione a visibilidade correta e abra o backup.",
            )}
          </li>
        </ol>
        {remote && (
          <input
            aria-label="GitHub URL"
            readOnly
            value={"https://github.com/" + remote.owner + "/" + remote.repo}
            onFocus={(e) => e.target.select()}
          />
        )}
      </details>
      <div className="teamTotals">
        <strong>
          {t("Participantes")} · {participants}
        </strong>
        <small>
          {t("Traduções")} · {total} / {lines.length}
        </small>
      </div>
      <small>
        {t(
          "Cada linha conta para quem editou a tradução por último. A porcentagem é sobre as linhas traduzidas. Selecione um nome para ver os textos.",
        )}
      </small>
      {total > 0 ? (
        <div className="teamList">
          <div className="teamRow">
            <small>{t("Tradutor")}</small>
            <small>{t("Linhas")}</small>
            <small>{t("Revisar")}</small>
            <small>%</small>
          </div>
          {rows.map((r) => (
            <button
              className="teamRow"
              key={r.name}
              onClick={() => open(r.name)}
            >
              <span className="truncate" title={r.name}>
                {r.name || t("Sem autoria")}
                <span className="track">
                  <span style={{ width: (100 * r.count) / total + "%" }} />
                </span>
              </span>
              <b>{r.count}</b>
              <span>{r.review}</span>
              <span>{+((100 * r.count) / total).toFixed(1)}%</span>
              <ChevronRight />
            </button>
          ))}
        </div>
      ) : (
        <p>
          {t(
            "Os nomes aparecem aqui quando as primeiras traduções forem salvas ou sincronizadas.",
          )}
        </p>
      )}
    </>
  );
}
