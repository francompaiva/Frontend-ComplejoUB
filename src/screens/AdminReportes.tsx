import React from "react";
import { useComplejo } from "../context/ComplejoContext";
import "./AdminReportes.css";

export const AdminReportes: React.FC = () => {
  const { bookings, courts, userAbsences, tournaments } = useComplejo();

  // Se conserva el cálculo original. Los importes de ejemplo se revisarán
  // durante la etapa de validación funcional de Reportes.
  const totalCollectedDeposits = bookings
    .filter((b) => b.status === "Confirmada" || b.status === "Completada")
    .reduce((acc, b) => acc + b.depositPaid, 0);

  const totalProjected = bookings
    .filter((b) => b.status === "Confirmada" || b.status === "Completada")
    .reduce((acc, b) => acc + b.totalPrice, 0);

  // Datos demostrativos existentes en la pantalla original.
  const occupancyStats = [
    { sport: "Fútbol 5", percentage: 92, bookingsCount: 38, revenue: 684000 },
    { sport: "Pádel", percentage: 88, bookingsCount: 26, revenue: 312000 },
    { sport: "Tenis", percentage: 65, bookingsCount: 14, revenue: 196000 },
    { sport: "Fútbol 8", percentage: 75, bookingsCount: 9, revenue: 216000 },
    { sport: "Fútbol 11", percentage: 60, bookingsCount: 6, revenue: 210000 },
  ];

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

      <section className="reportes-kpis" aria-label="Indicadores principales">
        <article className="reportes-kpi reportes-kpi--collected">
          <span className="reportes-kpi__label">Señas cobradas (30%)</span>
          <strong className="reportes-kpi__value">
            ${(totalCollectedDeposits + 345000).toLocaleString("es-AR")}
          </strong>
          <span className="reportes-kpi__detail">
            Total recaudado por reservas web
          </span>
        </article>

        <article className="reportes-kpi reportes-kpi--projected">
          <span className="reportes-kpi__label">Ingreso total proyectado</span>
          <strong className="reportes-kpi__value">
            ${(totalProjected + 1150000).toLocaleString("es-AR")}
          </strong>
          <span className="reportes-kpi__detail">
            Incluye saldo restante en complejo
          </span>
        </article>

        <article className="reportes-kpi reportes-kpi--occupancy">
          <span className="reportes-kpi__label">Tasa de ocupación</span>
          <strong className="reportes-kpi__value">84,2%</strong>
          <span className="reportes-kpi__detail">
            {courts.length} canchas registradas
          </span>
        </article>

        <article className="reportes-kpi reportes-kpi--sanctions">
          <span className="reportes-kpi__label">Sanciones activas</span>
          <strong className="reportes-kpi__value">
            {userAbsences >= 3 ? 1 : 0}{" "}
            <span className="reportes-kpi__unit">cuentas</span>
          </strong>
          <span className="reportes-kpi__detail">
            Bloqueadas por 3 faltas consecutivas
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
          <span className="reportes-panel__tag">Datos de muestra</span>
        </div>

        <div className="reportes-sports">
          {occupancyStats.map((item) => (
            <div className="reportes-sport" key={item.sport}>
              <div className="reportes-sport__header">
                <strong className="reportes-sport__name">{item.sport}</strong>
                <div className="reportes-sport__metrics">
                  <span>{item.bookingsCount} turnos reservados</span>
                  <strong className="reportes-sport__revenue">
                    ${item.revenue.toLocaleString("es-AR")}
                  </strong>
                  <span className="reportes-sport__percentage">
                    {item.percentage}%
                  </span>
                </div>
              </div>
              <progress
                className="reportes-progress"
                value={item.percentage}
                max={100}
                aria-label={`Ocupación de ${item.sport}: ${item.percentage}%`}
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
            <p>Inscripciones registradas e ingresos estimados por torneo.</p>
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
