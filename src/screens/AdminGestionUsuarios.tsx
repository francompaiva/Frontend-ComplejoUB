import React, { useState, useEffect } from "react";
import { adminApi } from "../api/endpoints";
import "./AdminGestionUsuarios.css";
import {
  IconShield,
  IconUserPlus,
  IconMail,
  IconCheck,
  IconAlert,
  IconWhistle,
  IconEye,
  IconEyeOff,
} from "../components/Icons";
import { useDialogo } from "../components/dialogoContext";
import { createPortal } from "react-dom";

interface AdminUser {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  dni?: string | null;
  telefono?: string | null;
}

interface AdminResponse {
  data?: AdminUser[];
  message?: string;
  mensaje?: string;
}

export const AdminGestionUsuarios: React.FC = () => {
  const { preguntar } = useDialogo();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalErrorMsg, setModalErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Pestaña activa: 'admin' o 'arbitro'
  const [activeTab, setActiveTab] = useState<"admin" | "arbitro">("admin");

  // Modal Promover
  const [isPromoteModalOpen, setIsPromoteModalOpen] = useState(false);
  const [promoteEmail, setPromoteEmail] = useState("");
  const [promoteRole, setPromoteRole] = useState<"Administrador" | "Arbitro">(
    "Administrador",
  );
  const [isPromoting, setIsPromoting] = useState(false);

  // Modal Crear
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    nombre: "",
    email: "",
    dni: "",
    contrasena: "",
    telefono: "",
    rol: "Administrador" as "Administrador" | "Arbitro",
  });
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [revokingId, setRevokingId] = useState<number | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = (await adminApi.getAdministradores()) as
        | AdminResponse
        | AdminUser[];
      if (!Array.isArray(res) && res?.data && Array.isArray(res.data)) {
        setUsers(res.data);
      } else if (Array.isArray(res)) {
        setUsers(res);
      }
    } catch (err: any) {
      console.warn(
        "[AdminGestionUsuarios] Error al cargar usuarios:",
        err?.message,
      );
      setErrorMsg(err?.message || "Error al conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handlePromote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoteEmail.trim()) return;
    setIsPromoting(true);
    setModalErrorMsg(null);
    try {
      const res = (await adminApi.promoverUsuario(
        promoteEmail.trim(),
        promoteRole,
      )) as AdminResponse;
      setSuccessMsg(
        res?.message ||
          res?.mensaje ||
          `Usuario promovido a ${promoteRole} con éxito.`,
      );
      setIsPromoteModalOpen(false);
      setPromoteEmail("");
      await fetchUsers();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setModalErrorMsg(err?.message || "Error al promover usuario.");
    } finally {
      setIsPromoting(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanDni = newUser.dni.replace(/\D/g, "").trim();

    if (
      !newUser.nombre.trim() ||
      !newUser.email.trim() ||
      !newUser.contrasena.trim()
    ) {
      setModalErrorMsg("Nombre, email y contraseña son obligatorios.");
      return;
    }

    if (!cleanDni) {
      setModalErrorMsg(
        "El DNI es obligatorio para dar de alta autoridades y personal oficial.",
      );
      return;
    }

    if (cleanDni.length < 7 || cleanDni.length > 8) {
      setModalErrorMsg(
        "El DNI debe contener exactamente 7 u 8 dígitos numéricos.",
      );
      return;
    }

    setIsCreating(true);
    setModalErrorMsg(null);

    try {
      const res = (await adminApi.crearAdministrador({
        ...newUser,
        dni: cleanDni,
      })) as AdminResponse;

      setSuccessMsg(
        res?.message ||
          res?.mensaje ||
          `Nuevo ${newUser.rol} creado con éxito.`,
      );

      setIsCreateModalOpen(false);

      setNewUser({
        nombre: "",
        email: "",
        dni: "",
        contrasena: "",
        telefono: "",
        rol: activeTab === "arbitro" ? "Arbitro" : "Administrador",
      });

      await fetchUsers();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setModalErrorMsg(err?.message || "Error al crear usuario.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleRevoke = async (id: number, nombre: string, rol: string) => {
    const respuesta = await preguntar({
      titulo: "Revocar permisos",
      mensaje: `${nombre} dejará de ser ${rol === "Arbitro" ? "árbitro" : "administrador"} y pasará a ser cliente.`,
      confirmar: "Revocar",
      peligro: true,
    });
    if (!respuesta) return;
    setRevokingId(id);
    setErrorMsg(null);
    try {
      const res = (await adminApi.revocarAdministrador(id)) as AdminResponse;
      setSuccessMsg(res?.mensaje || "Permisos revocados con éxito.");
      await fetchUsers();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setErrorMsg(err?.message || "Error al revocar permisos.");
    } finally {
      setRevokingId(null);
    }
  };

  const adminsList = users.filter(
    (u) => u.rol === "Administrador" || u.rol === "Superadministrador",
  );
  const arbitrosList = users.filter((u) => u.rol === "Arbitro");
  const displayedList = activeTab === "admin" ? adminsList : arbitrosList;

  return (
    <div className="admin-gestion-usuarios">
      {/* Encabezado */}
      <section className="gestion-header">
        <div className="gestion-header__main">
          <div className="gestion-header__copy">
            <span className="gestion-eyebrow">ADMINISTRACIÓN DEL COMPLEJO</span>
            <div className="gestion-header__heading">
              <h1>Gestión de Personal Oficial &amp; Autoridades</h1>
              <span className="gestion-header__badge">
                Exclusivo Superadmin
              </span>
            </div>
            <p>
              Los árbitros y administradores no se registran en el portal
              público. Son dados de alta y asignados exclusivamente por la
              dirección del complejo deportivo.
            </p>
          </div>
        </div>
        <div className="gestion-header__actions">
          <button
            type="button"
            className="gestion-button gestion-button--secondary"
            onClick={() => {
              setModalErrorMsg(null);
              setPromoteRole(
                activeTab === "arbitro" ? "Arbitro" : "Administrador",
              );
              setIsPromoteModalOpen(true);
            }}
          >
            <IconMail size={16} />
            Habilitar por Email
          </button>
          <button
            type="button"
            className="gestion-button gestion-button--primary"
            onClick={() => {
              setModalErrorMsg(null);
              setNewUser((prev) => ({
                ...prev,
                rol: activeTab === "arbitro" ? "Arbitro" : "Administrador",
              }));
              setIsCreateModalOpen(true);
            }}
          >
            <IconUserPlus size={16} />
            Crear{" "}
            {activeTab === "arbitro" ? "Árbitro Oficial" : "Administrador"}
          </button>
        </div>
      </section>

      {/* Avisos existentes */}
      {successMsg && (
        <div className="gestion-notice gestion-notice--success" role="status">
          <IconCheck size={18} />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="gestion-notice gestion-notice--error" role="alert">
          <IconAlert size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Filtros por rol */}
      <nav className="gestion-tabs" aria-label="Tipos de personal">
        <button
          type="button"
          className={`gestion-tab ${activeTab === "admin" ? "gestion-tab--active" : ""}`}
          aria-current={activeTab === "admin" ? "page" : undefined}
          onClick={() => setActiveTab("admin")}
        >
          <IconShield size={17} />
          Administradores{" "}
          <span className="gestion-tab__count">{adminsList.length}</span>
        </button>
        <button
          type="button"
          className={`gestion-tab gestion-tab--referee ${activeTab === "arbitro" ? "gestion-tab--active" : ""}`}
          aria-current={activeTab === "arbitro" ? "page" : undefined}
          onClick={() => setActiveTab("arbitro")}
        >
          <IconWhistle size={17} />
          Árbitros Oficiales{" "}
          <span className="gestion-tab__count">{arbitrosList.length}</span>
        </button>
      </nav>

      {/* Indicadores de la vista */}
      <div className="gestion-metrics">
        <div className="gestion-metric">
          <div className="gestion-metric__copy">
            <span>Superadministrador titular</span>
            <strong className="gestion-metric__email">
              {users.find((u) => u.rol === "Superadministrador")?.email ?? "—"}
            </strong>
          </div>
        </div>
        <div className="gestion-metric">
          <div
            className={`gestion-metric__icon ${activeTab === "arbitro" ? "gestion-metric__icon--referee" : ""}`}
          >
            {activeTab === "admin" ? (
              <IconShield size={21} />
            ) : (
              <IconWhistle size={21} />
            )}
          </div>
          <div className="gestion-metric__copy">
            <span>
              {activeTab === "admin"
                ? "Administradores activos"
                : "Árbitros oficiales registrados"}
            </span>
            <strong>
              {displayedList.length} <small>cuentas</small>
            </strong>
          </div>
        </div>
        <div className="gestion-metric">
          <div className="gestion-metric__icon">
            <IconCheck size={21} />
          </div>
          <div className="gestion-metric__copy">
            <span>Validación de correo</span>
            <strong className="gestion-metric__verified">
              100% cuentas verificadas
            </strong>
          </div>
        </div>
      </div>

      {/* Tabla de personal */}
      <section className="gestion-panel">
        <div className="gestion-panel__header">
          <h2>
            {activeTab === "admin" ? (
              <IconShield size={19} />
            ) : (
              <IconWhistle size={19} />
            )}
            {activeTab === "admin"
              ? "Nómina de cuentas administrativas"
              : "Cuerpo arbitral del complejo"}
          </h2>
          <span>Total: {displayedList.length} cuentas con credenciales</span>
        </div>
        <div className="gestion-table-wrap">
          <table className="gestion-table">
            <thead>
              <tr>
                <th>Usuario / Nombre</th>
                <th>Correo electrónico</th>
                <th>Rol jerárquico</th>
                <th>Teléfono</th>
                <th>Estado</th>
                <th className="gestion-table__actions-heading">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="gestion-table__empty">
                    Cargando cuentas...
                  </td>
                </tr>
              ) : displayedList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="gestion-table__empty">
                    No se encontraron cuentas registradas en esta categoría.
                  </td>
                </tr>
              ) : (
                displayedList.map((user) => {
                  const isSuper = user.rol === "Superadministrador";
                  const isArbitro = user.rol === "Arbitro";
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="gestion-person">
                          <span
                            className={`gestion-person__avatar ${isSuper ? "gestion-person__avatar--super" : isArbitro ? "gestion-person__avatar--referee" : ""}`}
                          >
                            {isSuper ? "SA" : isArbitro ? "ARB" : "AD"}
                          </span>
                          <div className="gestion-person__detail">
                            <strong>{user.nombre}</strong>
                            {isSuper && (
                              <small className="gestion-person__note--super">
                                Titular máximo
                              </small>
                            )}
                            {isArbitro && (
                              <small className="gestion-person__note--referee">
                                Planilla digital
                              </small>
                            )}
                            {user.dni && <small>DNI: {user.dni}</small>}
                          </div>
                        </div>
                      </td>
                      <td className="gestion-table__email">{user.email}</td>
                      <td>
                        <span
                          className={`gestion-role ${isSuper ? "gestion-role--super" : isArbitro ? "gestion-role--referee" : "gestion-role--admin"}`}
                        >
                          {isSuper ? (
                            ""
                          ) : isArbitro ? (
                            <IconWhistle size={13} />
                          ) : (
                            <IconShield size={13} />
                          )}
                          {isSuper
                            ? "Superadministrador"
                            : isArbitro
                              ? "Árbitro oficial"
                              : "Administrador"}
                        </span>
                      </td>
                      <td className="gestion-table__muted">
                        {user.telefono || "—"}
                      </td>
                      <td>
                        <span className="gestion-status">
                          <span className="gestion-status__dot" />
                          Activa
                        </span>
                      </td>
                      <td className="gestion-table__actions">
                        {isSuper ? (
                          <span className="gestion-table__immutable">
                            Inmutable
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="gestion-button gestion-button--danger"
                            disabled={revokingId === user.id}
                            onClick={() =>
                              handleRevoke(user.id, user.nombre, user.rol)
                            }
                          >
                            {revokingId === user.id
                              ? "Revocando..."
                              : "Revocar a Cliente"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Promover una cuenta existente */}
      {isPromoteModalOpen &&
        createPortal(
          <div className="ub-modal-backdrop">
            <div
              className="ub-modal-panel gestion-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="gestion-promote-title"
            >
              <div className="gestion-modal__header">
                <div>
                  <h3 id="gestion-promote-title">Habilitar rol por email</h3>
                  <p>Promover un usuario registrado a personal oficial</p>
                </div>
              </div>
              <form onSubmit={handlePromote} className="gestion-form">
                <div className="gestion-field">
                  <label>Rol a asignar</label>
                  <div className="gestion-role-selector">
                    <button
                      type="button"
                      className={`gestion-role-option ${promoteRole === "Administrador" ? "gestion-role-option--selected" : ""}`}
                      aria-pressed={promoteRole === "Administrador"}
                      onClick={() => setPromoteRole("Administrador")}
                    >
                      Administrador
                    </button>
                    <button
                      type="button"
                      className={`gestion-role-option gestion-role-option--referee ${promoteRole === "Arbitro" ? "gestion-role-option--selected" : ""}`}
                      aria-pressed={promoteRole === "Arbitro"}
                      onClick={() => setPromoteRole("Arbitro")}
                    >
                      Árbitro oficial
                    </button>
                  </div>
                </div>
                <div className="gestion-field">
                  <label htmlFor="gestion-promote-email">
                    Correo electrónico registrado
                  </label>
                  <input
                    id="gestion-promote-email"
                    type="email"
                    required
                    placeholder="usuario@ejemplo.com"
                    value={promoteEmail}
                    onChange={(e) => setPromoteEmail(e.target.value)}
                  />
                </div>
                {modalErrorMsg && (
                  <div
                    className="gestion-notice gestion-notice--error"
                    role="alert"
                  >
                    <IconAlert size={18} />
                    <span>{modalErrorMsg}</span>
                  </div>
                )}
                <div className="gestion-form__actions">
                  <button
                    type="button"
                    className="gestion-button gestion-button--secondary"
                    onClick={() => setIsPromoteModalOpen(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="gestion-button gestion-button--primary"
                    disabled={isPromoting || !promoteEmail.trim()}
                  >
                    {isPromoting
                      ? "Promoviendo..."
                      : `Habilitar como ${promoteRole}`}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Alta de nuevo personal */}
      {isCreateModalOpen &&
        createPortal(
          <div className="ub-modal-backdrop">
            <div
              className="ub-modal-panel gestion-modal gestion-modal--wide"
              role="dialog"
              aria-modal="true"
              aria-labelledby="gestion-create-title"
            >
              <div className="gestion-modal__header">
                <div>
                  <h3 id="gestion-create-title">Alta de personal oficial</h3>
                  <p>Generar credenciales para un nuevo miembro del complejo</p>
                </div>
              </div>
              <form onSubmit={handleCreateUser} className="gestion-form">
                <div className="gestion-field">
                  <label>Rol a crear</label>
                  <div className="gestion-role-selector">
                    <button
                      type="button"
                      className={`gestion-role-option ${newUser.rol === "Administrador" ? "gestion-role-option--selected" : ""}`}
                      aria-pressed={newUser.rol === "Administrador"}
                      onClick={() =>
                        setNewUser({ ...newUser, rol: "Administrador" })
                      }
                    >
                      <IconShield size={16} /> Administrador
                    </button>
                    <button
                      type="button"
                      className={`gestion-role-option gestion-role-option--referee ${newUser.rol === "Arbitro" ? "gestion-role-option--selected" : ""}`}
                      aria-pressed={newUser.rol === "Arbitro"}
                      onClick={() => setNewUser({ ...newUser, rol: "Arbitro" })}
                    >
                      <IconWhistle size={16} /> Árbitro oficial
                    </button>
                  </div>
                </div>
                <div className="gestion-field">
                  <label htmlFor="gestion-create-name">Nombre y apellido</label>
                  <input
                    id="gestion-create-name"
                    type="text"
                    required
                    placeholder="Ej: Sebastián Norjean"
                    value={newUser.nombre}
                    onChange={(e) =>
                      setNewUser({ ...newUser, nombre: e.target.value })
                    }
                  />
                </div>
                <div className="gestion-field">
                  <label htmlFor="gestion-create-dni">
                    DNI / Documento de identidad (7 u 8 dígitos)
                  </label>
                  <input
                    id="gestion-create-dni"
                    type="text"
                    required
                    maxLength={8}
                    inputMode="numeric"
                    placeholder="Ej: 38456123"
                    value={newUser.dni}
                    onChange={(e) =>
                      setNewUser({
                        ...newUser,
                        dni: e.target.value.replace(/\D/g, "").slice(0, 8),
                      })
                    }
                  />
                </div>
                <div className="gestion-field">
                  <label htmlFor="gestion-create-email">
                    Correo electrónico oficial
                  </label>
                  <input
                    id="gestion-create-email"
                    type="email"
                    required
                    placeholder="arbitro@complejoub.com"
                    value={newUser.email}
                    onChange={(e) =>
                      setNewUser({ ...newUser, email: e.target.value })
                    }
                  />
                </div>
                <div className="gestion-form__two-col">
                  <div className="gestion-field">
                    <label htmlFor="gestion-create-pass">
                      Contraseña inicial
                    </label>
                    <div className="gestion-password-field">
                      <input
                        id="gestion-create-pass"
                        type={showNewUserPassword ? "text" : "password"}
                        required
                        minLength={6}
                        placeholder="Mínimo 6 caracteres"
                        value={newUser.contrasena}
                        onChange={(e) =>
                          setNewUser({ ...newUser, contrasena: e.target.value })
                        }
                      />
                      <button
                        type="button"
                        className="gestion-password-field__toggle"
                        onClick={() => setShowNewUserPassword((prev) => !prev)}
                        title={
                          showNewUserPassword
                            ? "Ocultar contraseña"
                            : "Ver contraseña"
                        }
                        aria-label={
                          showNewUserPassword
                            ? "Ocultar contraseña"
                            : "Ver contraseña"
                        }
                      >
                        {showNewUserPassword ? (
                          <IconEyeOff size={17} />
                        ) : (
                          <IconEye size={17} />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="gestion-field">
                    <label htmlFor="gestion-create-phone">
                      Teléfono de contacto (opcional)
                    </label>
                    <input
                      id="gestion-create-phone"
                      type="tel"
                      placeholder="+54 11 ..."
                      value={newUser.telefono}
                      onChange={(e) =>
                        setNewUser({ ...newUser, telefono: e.target.value })
                      }
                    />
                  </div>
                </div>
                {modalErrorMsg && (
                  <div
                    className="gestion-notice gestion-notice--error"
                    role="alert"
                  >
                    <IconAlert size={18} />
                    <span>{modalErrorMsg}</span>
                  </div>
                )}

                <div className="gestion-form__actions">
                  <button
                    type="button"
                    className="gestion-button gestion-button--secondary"
                    onClick={() => setIsCreateModalOpen(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="gestion-button gestion-button--primary"
                    disabled={isCreating}
                  >
                    {isCreating ? "Guardando..." : `Crear ${newUser.rol}`}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default AdminGestionUsuarios;
