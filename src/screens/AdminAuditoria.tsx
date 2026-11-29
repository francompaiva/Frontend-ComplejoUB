import React, { useState } from "react";
import { useComplejo } from "../context/ComplejoContext";
import { type AuditLogItem } from "../data/mockData";
import "./AdminAuditoria.css";

/** "REGISTRAR_INASISTENCIA" -> "Registrar inasistencia" */
const accionLegible = (accion: string) => {
  const texto = accion.replace(/_/g, " ").toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const detalleLegible = (detalle: string) => {
  try {
    const datos = JSON.parse(detalle);
    if (!datos || typeof datos !== "object") return detalle;
    return Object.entries(datos)
      .filter(([, valor]) => valor !== null && valor !== "")
      .map(
        ([clave, valor]) =>
          `${clave
            .replace(/_/g, " ")
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .toLowerCase()}: ${
            typeof valor === "boolean" ? (valor ? "sí" : "no") : String(valor)
          }`,
      )
      .join(" · ");
  } catch {
    return detalle;
  }
};

export const AdminAuditoria: React.FC = () => {
  const { auditLogs } = useComplejo();
  const [filter, setFilter] = useState<string>("todos");

  const filteredLogs = auditLogs.filter((log) => {
    if (filter === "todos") return true;
    return log.type === filter;
  });

  // Las categorías conservan sus colores, ahora definidos en el CSS.
  const getTypeBadge = (type: AuditLogItem["type"]) => {
    switch (type) {
      case "cancha":
        return "auditoria-badge--cancha";
      case "torneo":
        return "auditoria-badge--torneo";
      case "partido":
        return "auditoria-badge--partido";
      case "sancion":
        return "auditoria-badge--sancion";
      case "reserva":
        return "auditoria-badge--reserva";
      default:
        return "auditoria-badge--default";
    }
  };

  return (
    <section className="admin-auditoria">
      <header className="auditoria-header">
        <div className="auditoria-header__intro">
          <span className="auditoria-eyebrow">
            ADMINISTRACIÓN · COMPLEJO UB
          </span>
          <h1>Registro de Auditoría</h1>
          <p>
            Historial de las operaciones administrativas realizadas en la
            plataforma.
          </p>
        </div>
        <div
          className="auditoria-header__counter"
          aria-label="Cantidad de eventos registrados"
        >
          <span>EVENTOS REGISTRADOS</span>
          <strong>{auditLogs.length}</strong>
          <small>en el historial</small>
        </div>
      </header>

      <section className="auditoria-panel" aria-label="Historial de auditoría">
        <div className="auditoria-toolbar">
          <div className="auditoria-toolbar__intro">
            <span className="auditoria-eyebrow">SEGUIMIENTO</span>
            <h2>Actividad administrativa</h2>
            <p>Consultá las operaciones registradas por tipo de evento.</p>
          </div>
          <div className="auditoria-toolbar__count" aria-live="polite">
            {filteredLogs.length}{" "}
            {filteredLogs.length === 1 ? "resultado" : "resultados"}
          </div>
        </div>

        <div
          className="auditoria-filters"
          role="group"
          aria-label="Filtrar eventos por tipo"
        >
          {["todos", "cancha", "torneo", "partido", "sancion", "reserva", "equipo", "usuario"].map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`auditoria-filter ${filter === f ? "auditoria-filter--active" : ""}`}
                aria-pressed={filter === f}
              >
                {f}
              </button>
            ),
          )}
        </div>

        <div className="auditoria-list__heading">
          <strong>Eventos registrados ({filteredLogs.length})</strong>
          <span>Orden cronológico descendente</span>
        </div>

        <div className="auditoria-list">
          {filteredLogs.length === 0 ? (
            <div className="auditoria-empty">
              <h3>No se encontraron eventos</h3>
              <p>No hay registros para el filtro seleccionado.</p>
            </div>
          ) : (
            filteredLogs.map((log) => (
              <article key={log.id} className="auditoria-event">
                <span className={`auditoria-badge ${getTypeBadge(log.type)}`}>
                  {log.type}
                </span>

                <div className="auditoria-event__body">
                  <div className="auditoria-event__headline">
                    <h3>{accionLegible(log.action)}</h3>
                    <span className="auditoria-event__admin">
                      Por: {log.adminName}
                    </span>
                  </div>
                  <p>{detalleLegible(log.detail)}</p>
                </div>

                <time className="auditoria-event__date">
                  <span aria-hidden="true">◷</span> {log.timestamp}
                </time>
              </article>
            ))
          )}
        </div>
      </section>
    </section>
  );
};

export default AdminAuditoria;
