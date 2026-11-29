import React from "react";
import { useComplejo } from "../context/ComplejoContext";
import { useReporte } from "../utils/useReporte";
import "./AdminReportes.css";

const dinero = (monto?: number) =>
  monto === undefined ? "—" : `$${Math.round(monto).toLocaleString("es-AR")}`;
const NOMBRES: Record<string, string> = {
  "Futbol 5": "Fútbol 5",
  "Futbol 8": "Fútbol 8",
  "Futbol 11": "Fútbol 11",
  Padel: "Pádel",
};

export const AdminReportes: React.FC = () => {
  const { bookings, courts, tournaments } = useComplejo();
  const { reporte, error } = useReporte(bookings);

  return (
    <section className="admin-reportes">
      <header className="reportes-header">
        <div className="reportes-header__intro">
          <span className="reportes-eyebrow">ADMINISTRACIÓN · COMPLEJO UB</span>
          <h1>Reportes administrativos</h1>
          <p>
            Métricas de recaudación por señas, ocupación por deporte y control
            de inasistencias.
          </p>
        </div>
        <div
          className="reportes-header__counter"
          aria-label="Cantidad de torneos registrados"
        >
          <span>TORNEOS REGISTRADOS</span>
          <strong>{tournaments.length}</strong>
          <small>en el sistema</small>
        </div>
      </header>

      {error && (
        <p className="ub-form-error" role="alert">
          {error}
        </p>
      )}

      <section className="reportes-kpis" aria-label="Indicadores principales">
        <article className="reportes-kpi reportes-kpi--collected">
          <span className="reportes-kpi__label">Señas cobradas (30%)</span>
          <strong className="reportes-kpi__value">
            {dinero(reporte?.ingresosSenas)}
          </strong>
          <span className="reportes-kpi__detail">
            {reporte ? `${reporte.reservasVigentes} reservas vigentes · ${reporte.reservasCanceladas} canceladas` : "Cargando..."}
          </span>
        </article>

        <article className="reportes-kpi reportes-kpi--projected">
          <span className="reportes-kpi__label">Ingreso total proyectado</span>
          <strong className="reportes-kpi__value">
            {dinero(reporte?.volumenTotal)}
          </strong>
          <span className="reportes-kpi__detail">
            Saldos cobrados en el complejo:{" "}
            {dinero(reporte?.saldosCobrados)}
          </span>
        </article>

        <article className="reportes-kpi reportes-kpi--occupancy">
          <span className="reportes-kpi__label">Tasa de ocupación</span>
          <strong className="reportes-kpi__value">
            {reporte?.tasaOcupacion30Dias.replace(".", ",") ?? "—"}
          </strong>
          <span className="reportes-kpi__detail">
            Últimos 30 días · {courts.length} canchas
          </span>
        </article>

        <article className="reportes-kpi reportes-kpi--sanctions">
          <span className="reportes-kpi__label">Sanciones activas</span>
          <strong className="reportes-kpi__value">
            {reporte?.cuentasSuspendidas ?? "—"}{" "}
            <span className="reportes-kpi__unit">
              {reporte?.cuentasSuspendidas === 1 ? "cuenta" : "cuentas"}
            </span>
          </strong>
          <span className="reportes-kpi__detail">
            {reporte ? `${reporte.inasistenciasTotales} inasistencias · ${reporte.clientesRegistrados} clientes` : "Cargando..."}
          </span>
        </article>
      </section>

      <section
        className="reportes-panel"
        aria-labelledby="reportes-disciplina-title"
      >
        <div className="reportes-panel__heading">
          <div>
            <span className="reportes-eyebrow">OCUPACIÓN</span>
            <h2 id="reportes-disciplina-title">
              Ocupación y rendimiento por disciplina
            </h2>
            <p>Demanda comparativa entre deportes del complejo.</p>
          </div>
          <span className="reportes-panel__tag">Últimos 30 días</span>
        </div>

        <div className="reportes-sports">
          {(reporte?.ocupacionPorDeporte ?? []).map((item) => (
            <div className="reportes-sport" key={item.deporte}>
              <div className="reportes-sport__header">
                <strong className="reportes-sport__name">{NOMBRES[item.deporte] ?? item.deporte}
                </strong>
                <div className="reportes-sport__metrics">
                  <span>
                    {item.reservas} turnos reservados · {item.partidos} partidos
                  </span>
                  <strong className="reportes-sport__revenue">
                    {dinero(item.ingresos)}
                  </strong>
                  <span className="reportes-sport__percentage">
                    {String(item.porcentaje).replace(".", ",")}%
                  </span>
                </div>
              </div>
              <progress
                className="reportes-progress"
                value={item.porcentaje}
                max={100}
                aria-label={`Ocupación de ${item.deporte}: ${item.porcentaje}%`}
              />
            </div>
          ))}
        </div>
      </section>

      <section
        className="reportes-panel"
        aria-labelledby="reportes-torneos-title"
      >
        <div className="reportes-panel__heading">
          <div>
            <span className="reportes-eyebrow">COMPETICIONES</span>
            <h2 id="reportes-torneos-title">Resumen financiero de torneos</h2>
            <p>Inscripciones registradas e ingresos por torneo. Total vigente:{" "}
              {dinero(reporte?.ingresosInscripciones)}.</p>
          </div>
          <span className="reportes-panel__tag">
            {tournaments.length}{" "}
            {tournaments.length === 1 ? "torneo" : "torneos"}
          </span>
        </div>

        <div className="reportes-table-wrap">
          <table className="reportes-table">
            <thead>
              <tr>
                <th scope="col">Torneo</th>
                <th scope="col">Deporte</th>
                <th scope="col" className="reportes-table__center">
                  Equipos
                </th>
                <th scope="col" className="reportes-table__center">
                  Inscripción / equipo
                </th>
                <th scope="col" className="reportes-table__center">
                  Total estimado
                </th>
                <th scope="col" className="reportes-table__right">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {tournaments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="reportes-table__empty">
                    Todavía no hay torneos registrados para mostrar.
                  </td>
                </tr>
              ) : (
                tournaments.map((t) => (
                  <tr key={t.id}>
                    <td className="reportes-table__name">{t.name}</td>
                    <td>{t.sport}</td>
                    <td className="reportes-table__center reportes-table__numbers">
                      {(t.registeredTeams || []).length} / {t.maxTeams || 8}
                    </td>
                    <td className="reportes-table__center">
                      ${Number(t.entryFee || 0).toLocaleString("es-AR")}
                    </td>
                    <td className="reportes-table__center reportes-table__income">
                      $
                      {(
                        (t.registeredTeams || []).length *
                        Number(t.entryFee || 0)
                      ).toLocaleString("es-AR")}
                    </td>
                    <td className="reportes-table__right">
                      <span className="reportes-status">{t.status}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
};

export default AdminReportes;
