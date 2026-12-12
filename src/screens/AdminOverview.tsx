import React from "react";
import { useComplejo } from "../context/ComplejoContext";
import { fechaCorta } from "../utils/dateUtils";
import { useReporte } from "../utils/useReporte";
import "./AdminOverview.css";

export interface AdminOverviewProps {
  onNavigate: (section: string) => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  onNavigate,
}) => {
  const { courts, tournaments, bookings, auditLogs, fixtures } = useComplejo();

  const { reporte, error } = useReporte(bookings);
  const sinResultado = reporte?.partidosSinResultado ?? [];

  const activeCourts = courts.filter((c) => c.status === "activa").length;
  const maintenanceCourts = courts.filter(
    (c) => c.status === "mantenimiento",
  ).length;
  const kpis = [
    {
      title: "Canchas operativas",
      value: `${activeCourts} / ${courts.length}`,
      sub: `${maintenanceCourts} en mantenimiento`,
      variant: "courts",
    },
    {
      title: "Torneos activos",
      value: String(reporte?.torneosActivos ?? "—"),
      sub: `${reporte?.torneosEnCurso ?? "—"} en curso · ${tournaments.length} en total`,
      variant: "tournaments",
    },
    {
      title: "Reservas del día",
      value: String(reporte?.reservasHoy ?? "—"),
      sub: reporte
        ? `${reporte.tasaOcupacionHoy.replace(".", ",")} de ocupación hoy`
        : (error ?? "Cargando..."),
      variant: "bookings",
    },
    {
      title: "Acciones auditadas",
      value: String(auditLogs.length),
      sub: "Últimos eventos registrados",
      variant: "audit",
    },
  ];

  return (
    <section className="admin-overview">
      <header className="overview-header">
        <div className="overview-header__intro">
          <span className="overview-header__eyebrow">
            ADMINISTRACIÓN · COMPLEJO UB
          </span>
          <h1>Panel general de control</h1>
          <p>Visión unificada de canchas, torneos y actividad reciente.</p>
        </div>
        <div className="overview-header__actions">
          <button
            type="button"
            className="overview-button overview-button--secondary"
            onClick={() => onNavigate("canchas")}
          >
            Configurar canchas
          </button>
        </div>
      </header>

      {sinResultado.length > 0 && (
        <aside className="overview-alert" role="status">
          <div className="overview-alert__text">
            <strong>
              {sinResultado.length === 1
                ? "1 partido sin resultado"
                : `${sinResultado.length} partidos sin resultado`}
            </strong>
            <p>
              Ya se jugaron y falta cargar el marcador o suspenderlos. Mientras
              tanto, su torneo no puede finalizar.
            </p>
            <ul>
              {sinResultado.slice(0, 3).map((p) => (
                <li key={p.id}>
                  {fechaCorta(p.fecha)} {p.hora} · {p.local} vs {p.visitante}{" "}
                  <span>({p.torneo})</span>
                </li>
              ))}
              {sinResultado.length > 3 && (
                <li>y {sinResultado.length - 3} más</li>
              )}
            </ul>
          </div>
          <button
            type="button"
            className="overview-button overview-button--secondary"
            onClick={() => onNavigate("resultados")}
          >
            Cargar resultados
          </button>
        </aside>
      )}

      <div className="overview-kpis" aria-label="Resumen de indicadores">
        {kpis.map((kpi) => (
          <article
            key={kpi.title}
            className={`overview-kpi overview-kpi--${kpi.variant}`}
          >
            <span className="overview-kpi__label">{kpi.title}</span>
            <strong className="overview-kpi__value">{kpi.value}</strong>
            <span className="overview-kpi__detail">{kpi.sub}</span>
          </article>
        ))}
      </div>

      <div className="overview-content">
        <section className="overview-panel">
          <div className="overview-panel__header">
            <div>
              <span className="overview-panel__eyebrow">COMPETICIONES</span>
              <h2>Partidos oficiales del fixture</h2>
              <p>Próximos cruces y estado de los encuentros.</p>
            </div>
            <button
              type="button"
              className="overview-panel__link"
              onClick={() => onNavigate("torneo")}
            >
              Ver fixture completo <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className="overview-match-list">
            {fixtures.length === 0 ? (
              <div className="overview-empty">
                Todavía no hay partidos registrados en el fixture.
              </div>
            ) : (
              fixtures.slice(0, 4).map((f) => (
                <article key={f.id} className="overview-match">
                  <div className="overview-match__main">
                    <div className="overview-match__meta">
                      <span>{f.round}</span>
                      <span>{f.court}</span>
                    </div>
                    <strong>
                      {f.isFreeDate
                        ? `Fecha libre: ${f.freeTeamName}`
                        : `${f.homeTeam} vs ${f.awayTeam}`}
                    </strong>
                  </div>
                  <div className="overview-match__aside">
                    <span className="overview-match__status">{f.status}</span>
                    <time>{fechaCorta(f.date)}</time>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>

        <section className="overview-panel">
          <div className="overview-panel__header">
            <div>
              <span className="overview-panel__eyebrow">ACTIVIDAD</span>
              <h2>Auditoría reciente</h2>
              <p>Últimos movimientos registrados en el sistema.</p>
            </div>
            <button
              type="button"
              className="overview-panel__link"
              onClick={() => onNavigate("auditoria")}
            >
              Ver todo <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className="overview-audit-list">
            {auditLogs.length === 0 ? (
              <div className="overview-empty">
                Todavía no hay movimientos registrados.
              </div>
            ) : (
              auditLogs.slice(0, 4).map((log) => (
                <article key={log.id} className="overview-audit-item">
                  <div className="overview-audit-item__header">
                    <strong>{log.action.replace(/_/g, " ")}</strong>
                    <span>{log.timestamp}</span>
                  </div>
                  <p>{log.detail}</p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </section>
  );
};

export default AdminOverview;
