import React, { useState } from "react";
import { useComplejo } from "../context/ComplejoContext";
import { type SportType, SPORT_PRICING } from "../data/mockData";
import "./AdminCanchas.css";
import { createPortal } from "react-dom";

export const AdminCanchas: React.FC = () => {
  const { courts, addCourt, toggleCourtStatus } = useComplejo();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [updatingCourtId, setUpdatingCourtId] = useState<string | null>(null);

  // Estados del formulario: se conserva la lógica original.
  const [courtName, setCourtName] = useState("");
  const [sport, setSport] = useState<SportType>("Fútbol 5");
  const [surface, setSurface] = useState("Césped Sintético");
  const [hasLighting, setHasLighting] = useState(true);
  const [price, setPrice] = useState(SPORT_PRICING["Fútbol 5"]);

  const handleToggleCourt = async (courtId: string) => {
    if (updatingCourtId !== null) return;

    setUpdatingCourtId(courtId);

    try {
      await toggleCourtStatus(courtId);
    } catch (err: unknown) {
      window.alert(
        err instanceof Error ? err.message : "No se pudo actualizar la cancha.",
      );
    } finally {
      setUpdatingCourtId(null);
    }
  };

  const handleSportChange = (s: SportType) => {
    setSport(s);
    setPrice(SPORT_PRICING[s]);
  };

  const handleCreateCourt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courtName.trim()) return;

    addCourt({
      name: courtName,
      sport,
      surface,
      hasLighting,
      pricePerHour: price,
      status: "activa",
    });

    setCourtName("");
    setIsModalOpen(false);
  };

  return (
    <section className="admin-canchas">
      <header className="admin-canchas__header">
        <div className="admin-canchas__intro">
          <span className="admin-canchas__eyebrow">
            INSTALACIONES · COMPLEJO UB
          </span>
          <h1>Gestión de Canchas</h1>
          <p>
            Alta, baja, tarifas fijas y estado de mantenimiento de las
            instalaciones deportivas.
          </p>
        </div>

        <button
          type="button"
          className="admin-canchas__new-button"
          onClick={() => setIsModalOpen(true)}
        >
          <span className="admin-canchas__plus" aria-hidden="true">
            +
          </span>
          Nueva Cancha
        </button>
      </header>

      <div className="admin-canchas__section-heading">
        <div>
          <span className="admin-canchas__eyebrow">
            DISPONIBILIDAD Y ESTADO
          </span>
          <h2>Canchas registradas</h2>
        </div>
        <span className="admin-canchas__count">
          {courts.length} {courts.length === 1 ? "cancha" : "canchas"}
        </span>
      </div>

      <div className="admin-canchas__grid">
        {courts.length === 0 && (
          <div className="admin-canchas__empty">
            Todavía no hay canchas registradas. Usá «Nueva Cancha» para agregar
            una.
          </div>
        )}
        {courts.map((c) => (
          <article key={c.id} className="admin-canchas__card">
            <div className="admin-canchas__card-body">
              <div className="admin-canchas__card-top">
                <div className="admin-canchas__card-identity">
                  <span className="admin-canchas__sport">{c.sport}</span>
                  <h3>{c.name}</h3>
                </div>
                <span
                  className={`admin-canchas__status ${
                    c.status === "activa"
                      ? "admin-canchas__status--active"
                      : "admin-canchas__status--maintenance"
                  }`}
                >
                  {c.status === "activa"
                    ? "● Operativa"
                    : "⚠️ En Mantenimiento"}
                </span>
              </div>

              <dl className="admin-canchas__details">
                <div className="admin-canchas__detail-row">
                  <dt>Superficie</dt>
                  <dd>{c.surface}</dd>
                </div>
                <div className="admin-canchas__detail-row">
                  <dt>Iluminación LED</dt>
                  <dd>{c.hasLighting ? "Sí (Apta noche)" : "No"}</dd>
                </div>
                <div className="admin-canchas__detail-row">
                  <dt>Tarifa fija / hora</dt>
                  <dd className="admin-canchas__price">
                    ${c.pricePerHour.toLocaleString("es-AR")}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="admin-canchas__card-footer">
              <span className="admin-canchas__next-slot">{c.nextSlot}</span>
              <button
                type="button"
                onClick={() => void handleToggleCourt(c.id)}
                disabled={updatingCourtId === c.id}
                className={`admin-canchas__toggle ${
                  c.status === "activa"
                    ? "admin-canchas__toggle--maintenance"
                    : "admin-canchas__toggle--activate"
                }`}
              >
                {c.status === "activa"
                  ? "Poner en Mantenimiento"
                  : "Habilitar Cancha"}
              </button>
            </div>
          </article>
        ))}
      </div>

      {isModalOpen &&
        createPortal(
          <div
            className="ub-modal-backdrop"
            onClick={(e) =>
              e.target === e.currentTarget && setIsModalOpen(false)
            }
          >
            <div
              className="ub-modal-panel admin-canchas__modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-canchas-modal-title"
            >
              <div className="admin-canchas__modal-header">
                <div>
                  <span className="admin-canchas__eyebrow">INSTALACIONES</span>
                  <h3 id="admin-canchas-modal-title">Alta de Nueva Cancha</h3>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar ventana"
                  onClick={() => setIsModalOpen(false)}
                  className="admin-canchas__close"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={handleCreateCourt}
                className="admin-canchas__form"
              >
                <div className="admin-canchas__field">
                  <label htmlFor="admin-canchas-name">
                    Nombre de la Cancha
                  </label>
                  <input
                    id="admin-canchas-name"
                    type="text"
                    required
                    placeholder="Ej. Cancha 5 – Fútbol 5 Sintético"
                    value={courtName}
                    onChange={(e) => setCourtName(e.target.value)}
                  />
                </div>

                <div className="admin-canchas__field">
                  <label htmlFor="admin-canchas-sport">
                    Disciplina / Deporte
                  </label>
                  <select
                    id="admin-canchas-sport"
                    value={sport}
                    onChange={(e) =>
                      handleSportChange(e.target.value as SportType)
                    }
                  >
                    <option value="Fútbol 5">Fútbol 5 ($18.000 / h)</option>
                    <option value="Fútbol 8">Fútbol 8 ($24.000 / h)</option>
                    <option value="Fútbol 11">Fútbol 11 ($35.000 / h)</option>
                    <option value="Pádel">Pádel ($12.000 / h)</option>
                    <option value="Tenis">Tenis ($14.000 / h)</option>
                  </select>
                </div>

                <div className="admin-canchas__field">
                  <label htmlFor="admin-canchas-surface">
                    Tipo de Superficie
                  </label>
                  <input
                    id="admin-canchas-surface"
                    type="text"
                    value={surface}
                    onChange={(e) => setSurface(e.target.value)}
                    placeholder="Ej. Polvo de ladrillo, Sintético monofilamento"
                  />
                </div>

                <div className="admin-canchas__checkbox-row">
                  <input
                    type="checkbox"
                    id="admin-canchas-light"
                    checked={hasLighting}
                    onChange={(e) => setHasLighting(e.target.checked)}
                  />
                  <label htmlFor="admin-canchas-light">
                    Cuenta con reflectores LED para turnos nocturnos
                  </label>
                </div>

                <div className="admin-canchas__form-actions">
                  <button
                    type="button"
                    className="admin-canchas__cancel"
                    onClick={() => setIsModalOpen(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="admin-canchas__submit">
                    Crear Cancha
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
};

export default AdminCanchas;
