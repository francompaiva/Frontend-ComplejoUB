import React, { useState, useEffect, useLayoutEffect } from "react";
import {
  ComplejoProvider,
  useComplejo,
  type UserRole,
  type CurrentUser,
  type SportType,
} from "./context/ComplejoContext";
import { apiClient } from "./api/client";
import LoginScreen from "./screens/LoginScreen";
import LandingPage from "./screens/LandingPage";
import MisReservas from "./screens/MisReservas";
import ArbitroPanel from "./screens/ArbitroPanel";
import AdminAgenda from "./screens/AdminAgenda";
import AdminOverview from "./screens/AdminOverview";
import AdminCanchas from "./screens/AdminCanchas";
import AdminTorneo from "./screens/AdminTorneo";
import AdminResultados from "./screens/AdminResultados";
import AdminReportes from "./screens/AdminReportes";
import AdminAuditoria from "./screens/AdminAuditoria";
import { AdminGestionUsuarios } from "./screens/AdminGestionUsuarios";
import AdminClientes from "./screens/AdminClientes";
import AdminLayout from "./screens/AdminLayout";
import ConfirmacionPagoModal, {
  type BookingSlotInfo,
} from "./components/ConfirmacionPagoModal";
import InscripcionTorneoModal from "./components/InscripcionTorneoModal";
import MisTorneos from "./screens/MisTorneos";
import ErrorBoundary from "./components/ErrorBoundary";
import {
  IconBall,
  IconShield,
  IconCrown,
  IconWhistle,
  IconHelp,
  IconLogout,
  IconUsers,
} from "./components/Icons";
import "./App.css";
import MiCuentaModal from "./components/MiCuentaModal";
import AyudaModal from "./components/AyudaModal";
import { useDialogo } from "./components/dialogoContext";
import SiteFooter from "./components/SiteFooter";

export type ScreenId =
  | "login"
  | "landing"
  | "mis-reservas"
  | "mis-torneos"
  | "arbitro"
  | "admin-agenda"
  | "admin-overview"
  | "admin-canchas"
  | "admin-torneo"
  | "admin-resultados"
  | "admin-reportes"
  | "admin-auditoria"
  | "admin-clientes"
  | "admin-usuarios";

interface AccountConfig {
  role: UserRole;
  name: string;
  title: string;
  badge: string;
  iconNode: React.ReactNode;
  primaryScreen: ScreenId;
  allowedScreens: ScreenId[];
  description: string;
  permissions: string[];
}

const ACCOUNTS: Record<UserRole, AccountConfig> = {
  cliente: {
    role: "cliente",
    name: "Cliente",
    title: "Cliente / Capitán",
    badge: "Cliente",
    iconNode: <IconBall size={18} className="text-[#65c556]" />,
    primaryScreen: "landing",
    allowedScreens: ["landing", "mis-reservas", "mis-torneos"],
    description:
      "Gestión personal de reservas, pago de señas, cancelaciones y nómina de torneos.",
    permissions: [
      "Reserva de turnos con seña del 30%",
      "Cancelación con reintegro (>24h)",
      "Inscripción de equipos en torneos",
      "Consulta de posiciones y fixture",
    ],
  },
  arbitro: {
    role: "arbitro",
    name: "Árbitro",
    title: "Árbitro del Complejo",
    badge: "Árbitro",
    iconNode: <IconWhistle size={18} className="text-yellow-400" />,
    primaryScreen: "arbitro",
    allowedScreens: ["arbitro", "mis-torneos"],
    description:
      "Planilla digital oficial de partidos asignados, tarjetas y actas de disciplina.",
    permissions: [
      "Planilla digital de partidos asignados",
      "Carga de marcadores finales",
      "Registro de amonestados y expulsados",
      "Consulta de fixture y posiciones",
    ],
  },
  admin: {
    role: "admin",
    name: "Administración General",
    title: "Administrador Complejo UB",
    badge: "Admin",
    iconNode: <IconShield size={18} className="text-[#65c556]" />,
    primaryScreen: "admin-agenda",
    allowedScreens: [
      "admin-agenda",
      "admin-overview",
      "admin-canchas",
      "admin-torneo",
      "admin-resultados",
      "admin-reportes",
      "admin-auditoria",
      "admin-clientes",
      "landing",
      "mis-torneos",
      "arbitro",
    ],
    description:
      "Control integral de canchas, tarifas, agenda, sanciones, reportes y auditoría.",
    permissions: [
      "Agenda operativa y control de inasistencias",
      "ABM de canchas, iluminación y precios",
      "Creación de torneos y fixture Round-Robin",
      "Métricas de facturación y logs de auditoría",
    ],
  },
  superadmin: {
    role: "superadmin",
    name: "Superadministrador",
    title: "Superadministrador",
    badge: "Superadmin",
    iconNode: <IconCrown size={18} className="text-yellow-400" />,
    primaryScreen: "admin-agenda",
    allowedScreens: [
      "admin-agenda",
      "admin-overview",
      "admin-canchas",
      "admin-torneo",
      "admin-resultados",
      "admin-reportes",
      "admin-auditoria",
      "admin-clientes",
      "admin-usuarios",
      "landing",
      "mis-torneos",
      "arbitro",
    ],
    description:
      "Control absoluto del complejo y gestión jerárquica de administradores por email.",
    permissions: [
      "Alta y creación de cuentas administrativas",
      "Promoción de usuarios registrados a Administrador",
      "Revocación de privilegios administrativos",
      "Acceso total a agenda, torneos, canchas y auditoría",
    ],
  },
};

const AppContent: React.FC = () => {
  const {
    userRole,
    setUserRole,
    currentUser,
    sessionReady,
    limpiarSesion,
    bookCourt,
    unreadNotifsCount,
    isUserBanned,
  } = useComplejo();
  // Mostrar de inmediato la última pantalla de la sesión guardada al pulsar F5.
  // El contexto comprueba el token contra /auth/me en segundo plano.
  const [currentScreen, setCurrentScreen] = useState<ScreenId>(() => {
    if (!apiClient.getToken() || !currentUser) return "login";

    try {
      const guardado = sessionStorage.getItem("complejo_active_screen");
      if (guardado) {
        const dato = JSON.parse(guardado) as {
          userId: number;
          screen: ScreenId;
        };
        if (
          Number(dato.userId) === Number(currentUser.id) &&
          ACCOUNTS[userRole].allowedScreens.includes(dato.screen)
        ) {
          return dato.screen;
        }
      }
    } catch {
      // Si no hay pantalla recordada, abrimos el inicio de este perfil.
    }

    return ACCOUNTS[userRole].primaryScreen;
  });
  const [adminSection, setAdminSection] = useState<string>("agenda");
  const { avisar } = useDialogo();
  const [isCuentaOpen, setIsCuentaOpen] = useState(false);
  const [isAyudaOpen, setIsAyudaOpen] = useState(false);
  const [isInscripcionOpen, setIsInscripcionOpen] = useState(false);
  const [selectedTourneyIdForModal, setSelectedTourneyIdForModal] = useState<
    string | undefined
  >(undefined);
  const [isPagoOpen, setIsPagoOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<BookingSlotInfo | null>(
    null,
  );

  // Restaurar la pantalla una vez verificada la sesión
  useLayoutEffect(() => {
    if (!sessionReady) return;

    if (!currentUser) {
      setCurrentScreen("login");
      return;
    }

    const pantallasPermitidas = ACCOUNTS[userRole].allowedScreens;
    let pantallaGuardada: ScreenId | null = null;

    try {
      const guardado = sessionStorage.getItem("complejo_active_screen");

      if (guardado) {
        const dato = JSON.parse(guardado) as {
          userId: number;
          screen: ScreenId;
        };

        if (
          Number(dato.userId) === Number(currentUser.id) &&
          pantallasPermitidas.includes(dato.screen)
        ) {
          pantallaGuardada = dato.screen;
        }
      }
    } catch {
      // Si hay datos inválidos, utilizamos la pantalla principal.
    }

    setCurrentScreen((pantallaActual) => {
      if (
        pantallaActual === "login" ||
        !pantallasPermitidas.includes(pantallaActual)
      ) {
        return pantallaGuardada ?? ACCOUNTS[userRole].primaryScreen;
      }

      return pantallaActual;
    });

    // Mantener sincronizada la sección del administrador
    if (pantallaGuardada?.startsWith("admin-")) {
      setAdminSection(pantallaGuardada.replace("admin-", ""));
    }
  }, [sessionReady, currentUser?.id, userRole]);

  // Recordar la sección actual para recuperarla con F5
  useEffect(() => {
    if (!sessionReady || !currentUser || currentScreen === "login") {
      return;
    }

    sessionStorage.setItem(
      "complejo_active_screen",
      JSON.stringify({
        userId: currentUser.id,
        screen: currentScreen,
      }),
    );
  }, [sessionReady, currentUser?.id, currentScreen]);

  // Volver arriba al entrar o cambiar de pantalla
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [currentScreen]);

  // Evitar que el navegador restaure un scroll anterior
  useEffect(() => {
    const anterior = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    return () => {
      window.history.scrollRestoration = anterior;
    };
  }, []);

  // Control de accesos por cuenta: Si la pantalla actual no está permitida para el rol activo, redirigir
  useEffect(() => {
    if (currentScreen === "login") return;
    const allowed = ACCOUNTS[userRole].allowedScreens;
    if (!allowed.includes(currentScreen)) {
      setCurrentScreen(ACCOUNTS[userRole].primaryScreen);
    }
  }, [userRole, currentScreen]);

  const handleOpenInscripcion = (tourneyId?: string) => {
    setSelectedTourneyIdForModal(tourneyId);
    setIsInscripcionOpen(true);
  };

  // Login handler

  const handleLogin = async (role: UserRole) => {
    const raw = localStorage.getItem("complejo_user");
    let usuarioAutenticado: CurrentUser | null = null;

    try {
      usuarioAutenticado = raw ? (JSON.parse(raw) as CurrentUser) : null;
    } catch {
      usuarioAutenticado = null;
    }

    if (!apiClient.getToken() || !usuarioAutenticado?.id) {
      void avisar("No se pudo verificar el inicio de sesión", "Intentá nuevamente.");
      return;
    }

    await setUserRole(role, usuarioAutenticado);

    if (role === "admin" || role === "superadmin") {
      setCurrentScreen("admin-agenda");
      setAdminSection("agenda");
    } else if (role === "arbitro") {
      setCurrentScreen("arbitro");
    } else {
      setCurrentScreen("landing");
    }
  };

  // Cierre de sesión y retorno a pantalla de login con purga atómica de tokens
  const handleLogout = () => {
    limpiarSesion();
    setIsPagoOpen(false);
    setIsInscripcionOpen(false);
    setCurrentScreen("login");
  };

  // Admin section switcher
  const handleAdminNavigate = (section: string) => {
    setAdminSection(section);
    if (section === "agenda") setCurrentScreen("admin-agenda");
    else if (section === "overview") setCurrentScreen("admin-overview");
    else if (section === "canchas") setCurrentScreen("admin-canchas");
    else if (section === "torneo") setCurrentScreen("admin-torneo");
    else if (section === "resultados") setCurrentScreen("admin-resultados");
    else if (section === "reportes") setCurrentScreen("admin-reportes");
    else if (section === "clientes") setCurrentScreen("admin-clientes");
    else if (section === "auditoria") setCurrentScreen("admin-auditoria");
    else if (section === "usuarios") setCurrentScreen("admin-usuarios");
  };

  const handleOpenPago = (slotData: BookingSlotInfo) => {
    if (isUserBanned) {
      void avisar(
        "Cuenta suspendida",
        "No podés realizar reservas por acumulación de inasistencias.",
      );
      return;
    }
    setSelectedSlot(slotData);
    setIsPagoOpen(true);
  };

  const handleConfirmPago = async () => {
    if (selectedSlot) {
      await bookCourt(
        selectedSlot.courtId || "",
        selectedSlot.court,
        selectedSlot.sport as SportType,
        selectedSlot.date,
        selectedSlot.time,
      );
      setIsPagoOpen(false);
      setSelectedSlot(null);
      setCurrentScreen("mis-reservas");
    }
  };

  const isAdminOrSuper = userRole === "admin" || userRole === "superadmin";

  return (
    <div className="size-full min-h-screen bg-[#293827] flex flex-col font-['Inter',sans-serif]">
      {/* Encabezado global (no se muestra en el acceso): el diseño está en App.css */}
      {currentScreen !== "login" && (
        <header className="app-header">
          <div className="app-header__identity">
            <button
              type="button"
              className="app-header__brand"
              onClick={() => {
                if (isAdminOrSuper) setCurrentScreen("admin-agenda");
                else if (userRole === "arbitro") setCurrentScreen("arbitro");
                else setCurrentScreen("landing");
              }}
              title="Complejo Deportivo UB - Ir al inicio"
            >
              <img
                src="/logo-ub.png"
                alt="Logo Complejo Deportivo UB"
                className="app-header__logo"
              />
              <span className="app-header__brand-name">
                Complejo Deportivo <strong>UB</strong>
              </span>
            </button>
          </div>

          <nav className="app-header__nav" aria-label="Navegación principal">
            {/* Cliente */}
            {userRole === "cliente" && (
              <>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "landing" ? "is-active" : ""}`}
                  onClick={() => setCurrentScreen("landing")}
                  aria-current={
                    currentScreen === "landing" ? "page" : undefined
                  }
                >
                  <span>Canchas &amp; Turnos</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "mis-reservas" ? "is-active" : ""}`}
                  onClick={() => setCurrentScreen("mis-reservas")}
                  aria-current={
                    currentScreen === "mis-reservas" ? "page" : undefined
                  }
                >
                  <span>Mis Reservas</span>
                  {unreadNotifsCount > 0 && (
                    <span className="app-header__notification-count">
                      {unreadNotifsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "mis-torneos" ? "is-active" : ""}`}
                  onClick={() => setCurrentScreen("mis-torneos")}
                  aria-current={
                    currentScreen === "mis-torneos" ? "page" : undefined
                  }
                >
                  <span>Torneos &amp; Fixture</span>
                </button>
              </>
            )}

            {/* Árbitro */}
            {userRole === "arbitro" && (
              <>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "arbitro" ? "is-active" : ""}`}
                  onClick={() => setCurrentScreen("arbitro")}
                  aria-current={
                    currentScreen === "arbitro" ? "page" : undefined
                  }
                >
                  <span>Planilla Arbitral</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "mis-torneos" ? "is-active" : ""}`}
                  onClick={() => setCurrentScreen("mis-torneos")}
                  aria-current={
                    currentScreen === "mis-torneos" ? "page" : undefined
                  }
                >
                  <span>Fixture y Posiciones</span>
                </button>
              </>
            )}

            {/* Administrador / Superadministrador */}
            {isAdminOrSuper && (
              <>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-agenda" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("agenda")}
                  aria-current={
                    currentScreen === "admin-agenda" ? "page" : undefined
                  }
                >
                  <span>Agenda</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-overview" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("overview")}
                  aria-current={
                    currentScreen === "admin-overview" ? "page" : undefined
                  }
                >
                  <span>Dashboard</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-canchas" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("canchas")}
                  aria-current={
                    currentScreen === "admin-canchas" ? "page" : undefined
                  }
                >
                  <span>Canchas</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-torneo" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("torneo")}
                  aria-current={
                    currentScreen === "admin-torneo" ? "page" : undefined
                  }
                >
                  <span>Torneos</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-resultados" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("resultados")}
                  aria-current={
                    currentScreen === "admin-resultados" ? "page" : undefined
                  }
                >
                  <span>Resultados</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-reportes" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("reportes")}
                  aria-current={
                    currentScreen === "admin-reportes" ? "page" : undefined
                  }
                >
                  <span>Reportes</span>
                </button>
                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-auditoria" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("auditoria")}
                  aria-current={
                    currentScreen === "admin-auditoria" ? "page" : undefined
                  }
                >
                  <span>Auditoría</span>
                </button>

                <button
                  type="button"
                  className={`app-header__nav-button ${currentScreen === "admin-clientes" ? "is-active" : ""}`}
                  onClick={() => handleAdminNavigate("clientes")}
                  aria-current={
                    currentScreen === "admin-clientes" ? "page" : undefined
                  }
                >
                  <span>Clientes</span>
                </button>

                {userRole === "superadmin" && (
                  <button
                    type="button"
                    className={`app-header__nav-button app-header__nav-button--superadmin ${currentScreen === "admin-usuarios" ? "is-active" : ""}`}
                    onClick={() => handleAdminNavigate("usuarios")}
                    aria-current={
                      currentScreen === "admin-usuarios" ? "page" : undefined
                    }
                  >
                    <span>Gestión Admins</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`app-header__nav-button app-header__nav-button--portal ${currentScreen === "landing" ? "is-active" : ""}`}
                  onClick={() => setCurrentScreen("landing")}
                  aria-current={
                    currentScreen === "landing" ? "page" : undefined
                  }
                  title="Ver portal como cliente"
                >
                  <span>Vista Portal</span>
                </button>
              </>
            )}
          </nav>

          <div className="app-header__actions">
            <button
              type="button"
              className="app-header__account"
              onClick={() => setIsAyudaOpen(true)}
              title="Preguntas frecuentes"
              aria-label="Preguntas frecuentes"
            >
              <IconHelp size={16} />
            </button>
            <button
              type="button"
              className="app-header__account"
              onClick={() => setIsCuentaOpen(true)}
              title="Mi cuenta"
              aria-label="Mi cuenta"
            >
              <IconUsers size={16} />
            </button>
            <button
              type="button"
              className="app-header__logout"
              onClick={handleLogout}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <IconLogout size={15} />
              <span className="app-header__logout-label">Cerrar Sesión</span>
            </button>
          </div>
        </header>
      )}

      {/* Main Screen Rendering */}
      <ErrorBoundary>
        <main className="flex-1 flex flex-col">
          {currentScreen === "login" && (
            <LoginScreen
              onLogin={handleLogin}
              onAyuda={() => setIsAyudaOpen(true)}
            />
          )}

          {currentScreen === "landing" && (
            <LandingPage
              onOpenInscripcion={handleOpenInscripcion}
              onOpenPago={handleOpenPago}
            />
          )}

          {currentScreen === "mis-reservas" && (
            <MisReservas
              onNavigate={(screen) => setCurrentScreen(screen as ScreenId)}
              onOpenPago={handleOpenPago}
            />
          )}

          {currentScreen === "mis-torneos" && (
            <MisTorneos
              onNavigate={(screen) => setCurrentScreen(screen as ScreenId)}
              onOpenInscripcion={handleOpenInscripcion}
            />
          )}

          {currentScreen === "arbitro" && (
            <ArbitroPanel
              onNavigate={(screen) => setCurrentScreen(screen as ScreenId)}
            />
          )}

          {currentScreen === "admin-agenda" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminAgenda />
            </AdminLayout>
          )}

          {currentScreen === "admin-overview" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminOverview onNavigate={handleAdminNavigate} />
            </AdminLayout>
          )}

          {currentScreen === "admin-canchas" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminCanchas />
            </AdminLayout>
          )}

          {currentScreen === "admin-torneo" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminTorneo />
            </AdminLayout>
          )}

          {currentScreen === "admin-resultados" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminResultados />
            </AdminLayout>
          )}

          {currentScreen === "admin-reportes" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminReportes />
            </AdminLayout>
          )}

          {currentScreen === "admin-auditoria" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminAuditoria />
            </AdminLayout>
          )}

          {currentScreen === "admin-clientes" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminClientes />
            </AdminLayout>
          )}

          {currentScreen === "admin-usuarios" && (
            <AdminLayout
              activeSection={adminSection}
              onNavigate={handleAdminNavigate}
            >
              <AdminGestionUsuarios />
            </AdminLayout>
          )}
        </main>
      </ErrorBoundary>

      {/* Footer compartido en todas las pantallas con sesión iniciada */}
      {currentScreen !== "login" && (
        <SiteFooter
          userRole={userRole}
          onNavigate={(screen) => setCurrentScreen(screen)}
          onAyuda={() => setIsAyudaOpen(true)}
        />
      )}

      {/* Global Modals */}
      {isAyudaOpen && (
        <AyudaModal
          perfil={currentScreen === "login" ? "visita" : userRole}
          onClose={() => setIsAyudaOpen(false)}
        />
      )}
      {isCuentaOpen && currentUser && (
        <MiCuentaModal onClose={() => setIsCuentaOpen(false)} />
      )}
      <InscripcionTorneoModal
        isOpen={isInscripcionOpen}
        tournamentId={selectedTourneyIdForModal}
        onClose={() => {
          setIsInscripcionOpen(false);
          setSelectedTourneyIdForModal(undefined);
        }}
      />

      <ConfirmacionPagoModal
        isOpen={isPagoOpen}
        slot={selectedSlot}
        onClose={() => {
          setIsPagoOpen(false);
          setSelectedSlot(null);
        }}
        onConfirm={handleConfirmPago}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ComplejoProvider>
      <AppContent />
    </ComplejoProvider>
  );
};

export default App;
