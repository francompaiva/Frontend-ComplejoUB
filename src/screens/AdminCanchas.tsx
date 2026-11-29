import React, { useState } from "react";
import { useComplejo } from "../context/ComplejoContext";
import type { Court, SportType } from "../data/mockData";
import "./AdminCanchas.css";
import { useDialogo } from "../components/dialogoContext";
import { createPortal } from "react-dom";

export const AdminCanchas: React.FC = () => {
  const { courts, addCourt, updateCourt, deleteCourt, toggleCourtStatus } =
    useComplejo();
  const { preguntar, avisar } = useDialogo();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [updatingCourtId, setUpdatingCourtId] = useState<string | null>(null);

  // Estados del formulario: se conserva la lógica original.
  const [courtName, setCourtName] = useState("");
  const [sport, setSport] = useState<SportType>("Fútbol 5");
  const [surface, setSurface] = useState("Césped Sintético");
  const [hasLighting, setHasLighting] = useState(true);
  const [price, setPrice] = useState("");

  const [editing, setEditing] = useState<Court | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const abrirFormulario = (court: Court | null) => {
    setEditing(court);
    setCourtName(court?.name ?? "");
    setSport(court?.sport ?? "Fútbol 5");
    setSurface(court?.surface ?? "Césped Sintético");
    setHasLighting(court?.hasLighting ?? true);
    setPrice(court ? String(court.pricePerHour) : "");
    setFormError(null);
    setIsModalOpen(true);
  };

  const cerrarFormulario = () => {
    if (!isSaving) setIsModalOpen(false);
  };

  const handleDeleteCourt = async (court: Court) => {
    if (updatingCourtId !== null) return;
    const respuesta = await preguntar({
      titulo: `Eliminar ${court.name}`,
      mensaje:
        "Dejará de estar disponible para reservas y torneos. Se conserva su historial.",
      confirmar: "Eliminar cancha",
      peligro: true,
    });
    if (!respuesta) return;
    setUpdatingCourtId(court.id);
    try {
      await deleteCourt(court.id);
    } catch (err: unknown) {
      await avisar(
        "No se pudo eliminar la cancha",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setUpdatingCourtId(null);
    }
  };

  const handleToggleCourt = async (courtId: string) => {
    if (updatingCourtId !== null) return;

    setUpdatingCourtId(courtId);

    try {
      await toggleCourtStatus(courtId);
    } catch (err: unknown) {
      await avisar(
        "No se pudo actualizar la cancha",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setUpdatingCourtId(null);
    }
  };

  const handleSubmitCourt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const pricePerHour = Number(price);
    if (!courtName.trim()) {
      setFormError("El nombre de la cancha es obligatorio.");
      return;
    }
    if (!Number.isFinite(pricePerHour) || pricePerHour <= 0) {
      setFormError("La tarifa por hora debe ser un número mayor a 0.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    const datos = { name: courtName, sport, surface, hasLighting, pricePerHour };
    try {
      if (editing) await updateCourt(editing.id, datos);
      else await addCourt({ ...datos, status: "activa" });
      setIsModalOpen(false);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : "No se pudo guardar la cancha.",
      );
    } finally {
      setIsSaving(false);
    }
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
          onClick={() => abrirFormulario(null)}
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
              <div className="admin-canchas__actions">
                <button
                  type="button"
                  className="admin-canchas__toggle admin-canchas__toggle--activate"
                  onClick={() => abrirFormulario(c)}
                  disabled={updatingCourtId === c.id}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="admin-canchas__toggle admin-canchas__toggle--maintenance"
                  onClick={() => void handleDeleteCourt(c)}
                  disabled={updatingCourtId === c.id}
                >
                  Eliminar
                </button>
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
            </div>
          </article>
        ))}
      </div>

      {isModalOpen &&
        createPortal(
          <div
            className="ub-modal-backdrop"
            onClick={(e) =>
              e.target === e.currentTarget && cerrarFormulario()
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
                  <h3 id="admin-canchas-modal-title">
                    {editing ? "Editar Cancha" : "Alta de Nueva Cancha"}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar ventana"
                  onClick={cerrarFormulario}
                  className="admin-canchas__close"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={handleSubmitCourt}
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
                    maxLength={50}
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
                      setSport(e.target.value as SportType)
                    }
                  >
                    <option value="Fútbol 5">Fútbol 5</option>
                    <option value="Fútbol 8">Fútbol 8</option>
                    <option value="Fútbol 11">Fútbol 11</option>
                    <option value="Pádel">Pádel</option>
                    <option value="Tenis">Tenis</option>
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

                <div className="admin-canchas__field">
                  <label htmlFor="admin-canchas-price">
                    Tarifa fija por hora ($)
                  </label>
                  <input
                    id="admin-canchas-price"
                    type="number"
                    required
                    min="1"
                    step="1"
                    placeholder="Ej. 18000"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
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

                {formError && (
                  <p className="ub-form-error" role="alert">
                    {formError}
                  </p>
                )}

                <div className="admin-canchas__form-actions">
                  <button
                    type="button"
                    className="admin-canchas__cancel"
                    onClick={cerrarFormulario}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="admin-canchas__submit"
                    disabled={isSaving}
                  >
                    {isSaving
                      ? "Guardando..."
                      : editing
                        ? "Guardar Cambios"
                        : "Crear Cancha"}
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
