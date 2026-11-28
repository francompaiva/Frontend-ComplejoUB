import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import {
  type Court,
  type BookingItem,
  type Tournament,
  type FixtureMatch,
  type StandingRow,
  type Referee,
  type AuditLogItem,
  type NotificationItem,
  type WaitlistEntry,
  type SportType,
  type TeamInvitation,
  type UserTeamParticipation,
  SPORT_PRICING,
} from "../data/mockData";
import {
  authApi,
  torneosApi,
  canchasApi,
  reservasApi,
  equiposApi,
  partidosApi,
  listaEsperaApi,
  notificacionesApi,
  reportesApi,
  adminApi,
} from "../api/endpoints";
import type { TarjetaResultadoDTO } from "../api/endpoints";
import { apiClient } from "../api/client";
import { formatTimeAgo, normalizeBookingDate } from "../utils/dateUtils";

export type {
  Court,
  BookingItem,
  Tournament,
  FixtureMatch,
  StandingRow,
  Referee,
  AuditLogItem,
  NotificationItem,
  WaitlistEntry,
  SportType,
  TeamInvitation,
  UserTeamParticipation,
};

export type UserRole = "cliente" | "admin" | "arbitro" | "superadmin";

// Compatibilidad con FixtureMatch y las tarjetas de la planilla actual.
// Los IDs son obligatorios al ENVIAR una incidencia al backend.
type TarjetaConJugador = {
  team: string;
  player: string;
  minute: number;
  jugadorId?: number;
  equipoId?: number;
};
type TarjetaRojaConJugador = TarjetaConJugador & { reason: string };

export interface CurrentUser {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  token?: string;
  dni?: string | null;
  inasistencias?: number;
  estado_cuenta?: string;
  suspension_hasta?: string | null;
}

export const DEMO_EMAILS: Record<UserRole, string> = {
  cliente: "lucas@gmail.com",
  admin: "operador@complejoub.com",
  arbitro: "arbitro@complejoub.com",
  superadmin: "admin@complejoub.com",
};

export interface ComplejoContextType {
  userRole: UserRole;
  setUserRole: (role: UserRole, userToSet?: CurrentUser | null) => void;
  currentUser: CurrentUser | null;
  sessionReady: boolean;
  setCurrentUser: (user: CurrentUser | null) => void;
  courts: Court[];
  bookings: BookingItem[];
  tournaments: Tournament[];
  tournamentsLoaded: boolean;
  tournamentsError: string | null;
  fixtures: FixtureMatch[];
  standings: StandingRow[];
  referees: Referee[];
  waitlist: WaitlistEntry[];
  auditLogs: AuditLogItem[];
  notifications: NotificationItem[];
  unreadNotifsCount: number;
  userAbsences: number;
  isUserBanned: boolean;
  invitations: TeamInvitation[];
  userParticipations: UserTeamParticipation[];

  // Acciones y sincronización con API
  fetchTorneoData: (torneoId: string | number) => Promise<void>;
  refreshAllData: (currentRole?: UserRole) => Promise<void>;
  bookCourt: (
    courtId: string,
    courtName: string,
    sport: SportType,
    date: string,
    time: string,
  ) => Promise<BookingItem>;
  cancelBooking: (
    bookingId: string,
  ) => Promise<{ refunded: boolean; depositAmount: number; message: string }>;
  joinWaitlist: (
    courtName: string,
    date: string,
    time: string,
    userName: string,
    userPhone: string,
  ) => Promise<number>;
  addCourt: (court: Omit<Court, "id" | "nextSlot">) => Promise<void>;
  toggleCourtStatus: (courtId: string) => Promise<void>;
  createTournament: (
    tourney: Omit<Tournament, "id" | "registeredTeams">,
  ) => Promise<void>;
  deleteTournament: (tournamentId: string) => Promise<void>;
  registerTeam: (
    tournamentId: string,
    teamName: string,
    players: { name: string; dni: string; position: string }[],
  ) => Promise<{ success: boolean; error?: string }>;
  responderInvitacion: (
    id: string | number,
    respuesta: "ACEPTADA" | "RECHAZADA",
  ) => Promise<{ success: boolean; message?: string }>;
  saveMatchResult: (
    matchId: number,
    homeScore: number,
    awayScore: number,
    status: FixtureMatch["status"],
    yellowCards?: TarjetaConJugador[],
    redCards?: TarjetaRojaConJugador[],
    observations?: string,
  ) => Promise<void>;
  assignReferee: (matchId: number, refereeName: string) => Promise<void>;
  assignMatchSchedule: (
    matchId: number,
    courtId: string,
    courtName: string,
    date: string,
    time: string,
  ) => Promise<{ success: boolean; error?: string }>;
  markAbsence: (
    clientName: string,
    courtName: string,
    bookingId?: string,
  ) => Promise<void>;
  confirmarAsistencia: (bookingId: string) => Promise<void>;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const ComplejoContext = createContext<ComplejoContextType | undefined>(
  undefined,
);

const STORAGE_PREFIX = "complejo_ub_";

function loadOr<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(STORAGE_PREFIX + key);
    if (saved) return JSON.parse(saved);
  } catch {
    // ignore
  }
  return fallback;
}

function saveTo<T>(key: string, val: T) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

function mapSportFromApi(s: string): SportType {
  const norm = (s || "").toLowerCase();
  if (norm.includes("5")) return "Fútbol 5";
  if (norm.includes("8")) return "Fútbol 8";
  if (norm.includes("11")) return "Fútbol 11";
  if (norm.includes("padel") || norm.includes("pádel")) return "Pádel";
  if (norm.includes("tenis")) return "Tenis";
  return "Fútbol 5";
}

function obtenerPremioTorneo(t: any): string {
  const premio = String(t.premio ?? "").trim();

  if (premio) {
    return premio;
  }

  const valorAnterior = String(t.reglamento ?? "").trim();

  // Compatibilidad con torneos creados anteriormente,
  // cuando el premio se guardaba en "reglamento".
  const parecePremio = /\$|medallas?|trofeos?|órdenes? de compra/i.test(
    valorAnterior,
  );

  return parecePremio ? valorAnterior : "A confirmar";
}

function mapTorneoFromApi(t: any): Tournament {
  const estadoMap: Record<string, Tournament["status"]> = {
    INSCRIPCION_ABIERTA: "Inscripciones abiertas",
    EN_CURSO: "En curso",
    FINALIZADO: "Finalizado",
    CANCELADO: "Finalizado",
  };

  // Determinar el estado visible según las fechas del torneo.
  const fechaInicio = t.fecha_inicio ? String(t.fecha_inicio).slice(0, 10) : "";

  const fechaFin = t.fecha_fin ? String(t.fecha_fin).slice(0, 10) : "";

  const hoy = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const estadoOriginal = estadoMap[t.estado] || "Inscripciones abiertas";

  const estadoVisible: Tournament["status"] =
    estadoOriginal === "Finalizado" || (fechaFin && hoy > fechaFin)
      ? "Finalizado"
      : fechaInicio && hoy >= fechaInicio
        ? "En curso"
        : estadoOriginal;

  let formattedDates = "Octubre - Noviembre 2026";
  if (t.fecha_inicio && t.fecha_fin) {
    try {
      const d1 = new Date(t.fecha_inicio).toLocaleDateString("es-AR", {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
      });

      const d2 = new Date(t.fecha_fin).toLocaleDateString("es-AR", {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
      });
      formattedDates = `${d1} al ${d2}`;
    } catch {
      // fallback
    }
  }

  return {
    id: String(t.id),
    name: t.nombre,
    sport: mapSportFromApi(t.deporte),
    status: estadoVisible,
    entryFee: Number(t.costo_inscripcion) || 15000,
    matchFee: Number(t.valor_partido) || 4000,
    maxTeams: Number(t.max_equipos) || 8,
    registeredTeams: [],
    dates: formattedDates,
    prize: obtenerPremioTorneo(t),
    format: "Liga (Todos contra todos)",
  };
}

function mapCanchaFromApi(c: any): Court {
  return {
    id: String(c.id),
    name: c.nombre,
    sport: mapSportFromApi(c.deporte),
    surface: c.superficie || "Sintético",
    hasLighting: Boolean(c.iluminacion),
    pricePerHour: Number(c.precio_hora) || 15000,
    status: c.activa ? "activa" : "mantenimiento",
    nextSlot: "19:00 hs",
  };
}

export function mapPartidoFromApi(p: any, torneoNombre = ""): FixtureMatch {
  const isFree =
    !p.fk_equipo_visitante_id || p.equipo_visitante === "Fecha Libre";
  const statusMap: Record<string, FixtureMatch["status"]> = {
    PROGRAMADO: "Programado",
    DISPUTADO: "Disputado",
    SUSPENDIDO: "Suspendido",
    REPROGRAMADO: "Reprogramado",
  };

  let formattedDate = p.fecha ? String(p.fecha).split("T")[0] : "";
  let formattedTime = p.hora ? String(p.hora).slice(0, 5) + " hs" : "";

  return {
    id: Number(p.id),
    tournamentId: String(p.fk_torneo_id),
    tournamentName:
      p.torneo_nombre || torneoNombre || `Torneo #${p.fk_torneo_id}`,
    round: `Fecha ${p.numero_fecha}`,
    homeTeam: p.equipo_local || "Local",
    awayTeam: isFree ? "Fecha Libre" : p.equipo_visitante || "Visitante",
    isFreeDate: isFree,
    freeTeamName: isFree ? p.equipo_local : undefined,
    date: formattedDate,
    time: formattedTime,
    court: p.cancha_nombre || (isFree ? "Fecha Libre" : "Cancha Oficial"),
    courtId: p.fk_cancha_id ? String(p.fk_cancha_id) : undefined,
    refereeName: p.arbitro_nombre || "Sin designar",
    status: statusMap[p.estado] || "Programado",
    homeScore:
      p.goles_local !== null && p.goles_local !== undefined
        ? Number(p.goles_local)
        : undefined,
    awayScore:
      p.goles_visitante !== null && p.goles_visitante !== undefined
        ? Number(p.goles_visitante)
        : undefined,
    observations: p.observaciones || undefined,
  };
}

function mapStandingFromApi(row: any, index: number): StandingRow {
  return {
    pos: index + 1,
    team: row.nombre,
    pj: Number(row.partidos_jugados) || 0,
    pg: Number(row.partidos_ganados) || 0,
    pe: Number(row.partidos_empatados) || 0,
    pp: Number(row.partidos_perdidos) || 0,
    gf: Number(row.goles_favor) || 0,
    gc: Number(row.goles_contra) || 0,
    pts: Number(row.puntos) || 0,
  };
}

function mapReservaFromApi(r: any): BookingItem {
  const statusMap: Record<string, BookingItem["status"]> = {
    CONFIRMADA: "Confirmada",
    CANCELADA: "Cancelada",
    FINALIZADA: "Completada",
    INASISTENCIA: "Cancelada",
  };
  const total = Number(r.monto_total) || 18000;
  const sena = Number(r.monto_sena) || Math.round(total * 0.3);
  return {
    id: String(r.id),
    courtId: String(r.fk_cancha_id),
    courtName: r.cancha_nombre || `Cancha #${r.fk_cancha_id}`,
    sport: mapSportFromApi(r.cancha_deporte || "Futbol 5"),
    date: r.fecha ? String(r.fecha).split("T")[0] : "Hoy",
    time: r.hora ? String(r.hora).slice(0, 5) + " hs" : "19:00 hs",
    totalPrice: total,
    depositPaid: sena,
    remainingBalance: total - sena,
    status: statusMap[r.estado] || "Confirmada",
    hoursUntilMatch: r.horas_anticipacion ?? r.horasAnticipacion ?? 0,
    aplicaDevolucion:
      r.aplica_devolucion !== undefined
        ? Boolean(r.aplica_devolucion)
        : Boolean(r.aplicaDevolucion),
    clientName: r.usuario_nombre || "Cliente",
    clientEmail: r.usuario_email || "",
    rawStatus: r.estado,
    asistencia_confirmada:
      r.asistencia_confirmada !== undefined && r.asistencia_confirmada !== null
        ? Boolean(r.asistencia_confirmada)
        : null,
  };
}

const DEFAULT_REFEREES: Referee[] = [
  {
    id: "2",
    name: "Sebastian Norjean (Árbitro)",
    badgeNumber: "ARB-F5-091",
    sport: "Fútbol 5",
    activeMatches: 3,
  },
  {
    id: "3",
    name: "Marcos Perez del Cerro",
    badgeNumber: "ARB-PAD-042",
    sport: "Pádel",
    activeMatches: 2,
  },
];

export const ComplejoProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [userRole, setUserRoleState] = useState<UserRole>(() =>
    loadOr("userRole", "cliente"),
  );
  const [sessionReady, setSessionReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(() => {
    try {
      const stored = localStorage.getItem("complejo_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  // Evitar mostrar canchas y torneos ficticios antes de la respuesta de MySQL.
  const [courts, setCourts] = useState<Court[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [tournamentsLoaded, setTournamentsLoaded] = useState(false);
  const [tournamentsError, setTournamentsError] = useState<string | null>(null);
  const [fixtures, setFixtures] = useState<FixtureMatch[]>([]);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [referees, setReferees] = useState<Referee[]>(DEFAULT_REFEREES);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [userAbsences, setUserAbsences] = useState<number>(0);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [userParticipations, setUserParticipations] = useState<
    UserTeamParticipation[]
  >([]);

  // Helper para autenticar automáticamente según el rol activo SOLO si no hay usuario en sesión
  const authenticateRole = useCallback(async (role: UserRole) => {
    const storedUserRaw = localStorage.getItem("complejo_user");
    const token = apiClient.getToken();
    if (storedUserRaw && token) {
      try {
        const parsed = JSON.parse(storedUserRaw);
        const parsedRole = (parsed.rol || "").toLowerCase();
        const roleMatches =
          (role === "cliente" && parsedRole === "cliente") ||
          (role === "arbitro" && parsedRole === "arbitro") ||
          (role === "admin" &&
            (parsedRole === "administrador" || parsedRole === "admin")) ||
          (role === "superadmin" &&
            (parsedRole === "superadministrador" ||
              parsedRole === "superadmin"));

        if (roleMatches) {
          setCurrentUser(parsed);
          return;
        }
      } catch {
        // ignore
      }
    }

    const demoPassword = import.meta.env.VITE_DEMO_PASSWORD || "";
    if (demoPassword) {
      try {
        const email = DEMO_EMAILS[role];
        const res: any = await authApi.login(email, demoPassword);
        if (res && res.token && res.user) {
          apiClient.setToken(res.token);
          localStorage.setItem("complejo_user", JSON.stringify(res.user));
          setCurrentUser(res.user);
        }
      } catch (err: any) {
        console.warn("[markAbsence] API error:", err?.message);
        throw new Error(
          err?.message || "No se pudo registrar la inasistencia en MySQL.",
        );
      }
    }
  }, []);

  // Carga de fixture y tabla de posiciones para un torneo desde la BD
  const fetchTorneoData = useCallback(async (torneoId: string | number) => {
    const numId =
      typeof torneoId === "number"
        ? torneoId
        : parseInt(String(torneoId).replace(/\D/g, ""), 10);
    if (isNaN(numId) || numId <= 0) return;

    try {
      const [fixData, standData] = await Promise.all([
        torneosApi.getFixture(numId),
        torneosApi.getTablaPosiciones(numId),
      ]);

      if (Array.isArray(fixData)) {
        setFixtures(fixData.map((p: any) => mapPartidoFromApi(p)));
      }
      if (Array.isArray(standData)) {
        setStandings(
          standData.map((s: any, idx: number) => mapStandingFromApi(s, idx)),
        );
      }
    } catch (err: any) {
      console.warn(
        `[ComplejoContext] Error al cargar detalles del torneo #${numId}:`,
        err?.message,
      );
    }
  }, []);

  // Carga y sincronización con la API backend (Base de Datos MySQL)
  const refreshAllData = useCallback(
    async (currentRole = userRole) => {
      try {
        const isRoleAdmin =
          currentRole === "admin" || currentRole === "superadmin";
        const [
          canchas,
          torneos,
          resReservas,
          notifs,
          logs,
          rawInvs,
          rawEquipos,
          rawAdmins,
        ] = await Promise.all([
          (isRoleAdmin ? canchasApi.getAllAdmin() : canchasApi.getAll()).catch(
            (error: unknown) => {
              console.warn(
                "[ComplejoContext] No se pudieron cargar canchas:",
                error,
              );
              return null;
            },
          ),
          torneosApi.getAll().catch((error: unknown) => {
            console.warn(
              "[ComplejoContext] No se pudieron cargar torneos:",
              error,
            );
            return null;
          }),
          (isRoleAdmin
            ? reservasApi.getAll()
            : reservasApi.getMisReservas()
          ).catch(() => []),
          notificacionesApi.getMisNotificaciones().catch(() => []),
          (isRoleAdmin
            ? reportesApi.getAuditoria()
            : Promise.resolve([])
          ).catch(() => []),
          equiposApi.getMisInvitaciones().catch(() => []),
          equiposApi.getMisEquipos().catch(() => []),
          (isRoleAdmin
            ? adminApi.getAdministradores()
            : Promise.resolve([])
          ).catch(() => []),
        ]);

        if (Array.isArray(canchas)) {
          setCourts(canchas.map(mapCanchaFromApi));
        }

        if (Array.isArray(torneos)) {
          setTournamentsError(null);
          // Enriquecer torneos con sus equipos inscriptos reales desde MySQL
          const mappedTorneos = await Promise.all(
            torneos.map(async (t: any) => {
              const base = mapTorneoFromApi(t);
              try {
                const equipos = await equiposApi.getAll(t.id);
                if (Array.isArray(equipos)) {
                  base.registeredTeams = equipos.map((eq: any) => ({
                    id: String(eq.id),
                    name: eq.nombre,
                    captain: eq.capitan_nombre || "Capitán",
                    captainEmail: eq.capitan_email || "capitan@gmail.com",
                    playersCount: eq.jugadores?.length || 5,
                    players: eq.jugadores || [],
                  }));
                }
              } catch {
                // fallback
              }
              return base;
            }),
          );

          setTournaments(mappedTorneos);

          // Seleccionar por defecto el torneo en curso (ej. Copa Verano) para mostrar fixtures y posiciones reales
          const defaultActive =
            mappedTorneos.find((t) => t.status === "En curso") ||
            mappedTorneos[0];
          if (defaultActive) {
            await fetchTorneoData(defaultActive.id);
          }
        } else {
          setTournamentsError(
            "No se pudieron cargar los torneos. Revisá la conexión.",
          );
        }

        if (Array.isArray(resReservas)) {
          setBookings(resReservas.map(mapReservaFromApi));
        }

        if (Array.isArray(notifs)) {
          setNotifications(
            notifs.map((n: any) => {
              const rawDate = n.created_at || n.createdAt;
              return {
                id: String(n.id),
                title: n.titulo,
                message: n.mensaje,
                createdAt: rawDate
                  ? new Date(rawDate).toISOString()
                  : new Date().toISOString(),
                timeAgo: formatTimeAgo(rawDate),
                read: Boolean(n.leida),
                type: n.tipo?.toLowerCase().includes("sancion")
                  ? "sancion"
                  : n.tipo?.toLowerCase().includes("torneo")
                    ? "torneo"
                    : "reserva",
              };
            }),
          );
        }

        if (Array.isArray(logs)) {
          setAuditLogs(
            logs.map((l: any) => ({
              id: String(l.id),
              timestamp: l.created_at
                ? new Date(l.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  }) + " hs"
                : "Hoy",
              adminName: l.usuario_nombre || "Administrador General",
              action: l.accion,
              detail:
                typeof l.detalles === "string"
                  ? l.detalles
                  : JSON.stringify(l.detalles || {}),
              type: l.entidad_afectada as any,
            })),
          );
        }

        if (Array.isArray(rawInvs)) {
          setInvitations(
            rawInvs.map((inv: any) => ({
              id: String(inv.equipo_id || inv.fk_equipo_id || inv.id),
              equipoId: Number(inv.equipo_id || inv.fk_equipo_id || inv.id),
              team: inv.equipo_nombre || inv.nombre || "Equipo",
              captain: inv.capitan_nombre || "Capitán",
              captainEmail: inv.capitan_email || "",
              tournament: inv.torneo_nombre || "Torneo Oficial",
              role: inv.dorsal ? `Dorsal #${inv.dorsal}` : "Plantel Oficial",
              status: inv.estado_invitacion || "PENDIENTE",
              createdAt: inv.fecha_alta,
            })),
          );
        }

        if (Array.isArray(rawEquipos)) {
          const apiParts: UserTeamParticipation[] = rawEquipos.map(
            (eq: any) => ({
              id: "part-" + (eq.equipo_id || eq.id),
              teamId: eq.equipo_id || eq.id,
              teamName: eq.equipo_nombre || eq.nombre || "Equipo",
              tournamentName: eq.torneo_nombre || "Torneo Oficial",
              sport: eq.deporte,
              role: eq.es_capitan
                ? "Capitán"
                : eq.dorsal
                  ? `Dorsal #${eq.dorsal}`
                  : "Jugador Registrado",
              dorsal: eq.dorsal,
              status:
                eq.torneo_estado === "FINALIZADO" ? "Finalizado" : "Activo",
              isCaptain: Boolean(eq.es_capitan),
              year: eq.fecha_alta
                ? new Date(eq.fecha_alta).getFullYear().toString()
                : "2026",
            }),
          );
          setUserParticipations(apiParts);
        }

        if (rawAdmins) {
          const adminList = Array.isArray((rawAdmins as any)?.data)
            ? (rawAdmins as any).data
            : Array.isArray(rawAdmins)
              ? rawAdmins
              : [];
          const arbitrosDb = adminList.filter((u: any) => u.rol === "Arbitro");
          if (arbitrosDb.length > 0) {
            const mappedReferees: Referee[] = arbitrosDb.map((u: any) => ({
              id: String(u.id),
              name: `${u.nombre} (Árbitro)`,
              badgeNumber: `ARB-${String(u.id).padStart(3, "0")}`,
              sport: "Fútbol Oficial",
              activeMatches: 0,
            }));
            setReferees(mappedReferees);
          }
        }
      } catch (err: any) {
        console.warn(
          "[ComplejoContext] Error en sincronización general con API:",
          err?.message,
        );
        setTournamentsError(
          "No se pudieron cargar los torneos. Revisá la conexión.",
        );
      } finally {
        setTournamentsLoaded(true);
      }
    },
    [fetchTorneoData, userRole],
  );

  // Cambio de rol con autenticación instantánea en backend
  const setUserRole = useCallback(
    async (newRole: UserRole, userToSet?: CurrentUser | null) => {
      setUserRoleState(newRole);
      saveTo("userRole", newRole);
      if (userToSet) {
        setCurrentUser(userToSet);
        localStorage.setItem("complejo_user", JSON.stringify(userToSet));
      } else {
        await authenticateRole(newRole);
      }
      // Purgar estado específico de usuario anterior para evitar mezcla de perfiles
      setUserParticipations([]);
      setInvitations([]);
      await refreshAllData(newRole);
    },
    [authenticateRole, refreshAllData],
  );

  // Inicialización en montaje: si hay usuario previo en localStorage, restaurarlo; si no, esperar login
  // Al iniciar, verificar la identidad contra el token, sin confiar en
  // el usuario o rol que hayan quedado en localStorage.
  useEffect(() => {
    let activo = true;

    const inicializarSesion = async () => {
      localStorage.removeItem("complejo_userParticipations");
      localStorage.removeItem("complejo_invitations");
      const tokenInicial = apiClient.getToken();

      if (!tokenInicial) {
        localStorage.removeItem("complejo_user");
        if (activo) {
          setCurrentUser(null);
          setUserRoleState("cliente");
          saveTo("userRole", "cliente");
          setSessionReady(true);
          await refreshAllData("cliente");
        }
        return;
      }

      try {
        const perfil = (await authApi.getMe()) as CurrentUser;
        if (!activo || apiClient.getToken() !== tokenInicial) return;

        if (!perfil || !Number.isInteger(Number(perfil.id)) || !perfil.rol) {
          throw new Error("El servidor devolvió un perfil inválido.");
        }

        const rolVerificado: UserRole =
          perfil.rol === "Arbitro"
            ? "arbitro"
            : perfil.rol === "Administrador"
              ? "admin"
              : perfil.rol === "Superadministrador"
                ? "superadmin"
                : "cliente";

        setCurrentUser(perfil);
        localStorage.setItem("complejo_user", JSON.stringify(perfil));
        setUserRoleState(rolVerificado);
        saveTo("userRole", rolVerificado);
        setSessionReady(true);
        await refreshAllData(rolVerificado);
      } catch (error: unknown) {
        // El cliente elimina el token automáticamente ante un 401.
        // No confundir eso con un inicio de sesión nuevo en otra cuenta.
        const tokenActual = apiClient.getToken();
        if (!activo || (tokenActual && tokenActual !== tokenInicial)) return;
        const estado = (error as { statusCode?: number })?.statusCode;
        if (estado === 401 || estado === 403) {
          apiClient.setToken(null);
          localStorage.removeItem("complejo_user");
          setCurrentUser(null);
          setUserRoleState("cliente");
          saveTo("userRole", "cliente");
        } else {
          console.warn(
            "[ComplejoContext] No se pudo verificar la sesión:",
            error,
          );
          setCurrentUser(null);
        }
        setSessionReady(true);
        await refreshAllData("cliente");
      }
    };

    void inicializarSesion();
    return () => {
      activo = false;
    };
  }, []);

  // Sincronizar faltas acumuladas con el usuario en sesión
  useEffect(() => {
    if (currentUser && currentUser.inasistencias !== undefined) {
      setUserAbsences(Number(currentUser.inasistencias));
    }
  }, [currentUser]);

  const isUserBanned = Boolean(
    currentUser?.estado_cuenta === "Suspendida" ||
    (currentUser?.inasistencias !== undefined &&
      Number(currentUser.inasistencias) >= 3) ||
    userAbsences >= 3,
  );

  const logAudit = (
    action: string,
    detail: string,
    type: AuditLogItem["type"],
  ) => {
    const newLog: AuditLogItem = {
      id: "aud-" + Date.now(),
      timestamp:
        "Hoy, " +
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }) +
        " hs",
      adminName:
        userRole === "admin" ? "Administrador General" : "Sistema Automático",
      action,
      detail,
      type,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  const addNotification = (
    title: string,
    message: string,
    type: NotificationItem["type"],
  ) => {
    const nowIso = new Date().toISOString();
    const newNotif: NotificationItem = {
      id: "notif-" + Date.now(),
      title,
      message,
      createdAt: nowIso,
      timeAgo: "Recién",
      read: false,
      type,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  // Reserva de turnos con seña del 30% en MySQL
  const bookCourt = async (
    courtId: string,
    courtName: string,
    sport: SportType,
    date: string,
    time: string,
  ): Promise<BookingItem> => {
    if (isUserBanned) {
      const msg =
        "Tu cuenta se encuentra suspendida temporalmente por acumulación de inasistencias. No puedes realizar nuevas reservas.";
      alert(msg);
      throw new Error(msg);
    }

    const totalPrice = SPORT_PRICING[sport] || 18000;
    const depositPaid = Math.round(totalPrice * 0.3);
    const remainingBalance = totalPrice - depositPaid;
    const numCanchaId = parseInt(courtId.replace(/\D/g, ""), 10) || 1;

    const cleanDate = normalizeBookingDate(date);
    const cleanHour =
      time.replace(" hs", "").trim() +
      (time.includes(":")
        ? time.split(":").length === 2
          ? ":00"
          : ""
        : ":00:00");

    // Validación Docente: No permitir turnos en fechas u horarios concluidos
    const cleanTimeFormatted =
      cleanHour.length === 5 ? `${cleanHour}:00` : cleanHour;
    const targetTurnoDate = new Date(
      `${cleanDate}T${cleanTimeFormatted}-03:00`,
    );
    const toleranciaGraciaMs = 5 * 60 * 1000;

    if (targetTurnoDate.getTime() + toleranciaGraciaMs <= Date.now()) {
      const msg =
        "No es posible reservar un turno para una fecha u horario que ya ha transcurrido.";
      throw new Error(msg);
    }

    let createdId = "res-" + Date.now();
    try {
      const apiRes: any = await reservasApi.create({
        canchaId: numCanchaId,
        fecha: cleanDate,
        hora: cleanHour,
      });
      if (apiRes && apiRes.id) {
        createdId = String(apiRes.id);
        await refreshAllData();
      }
    } catch (err: any) {
      console.warn("[bookCourt] Error al guardar en MySQL:", err?.message);
      throw new Error(
        err?.message || "Error al persistir turno en la base de datos.",
      );
    }

    // Calcular la anticipación real de la reserva.
    const horasHastaTurno =
      (targetTurnoDate.getTime() - Date.now()) / (60 * 60 * 1000);

    const newBooking: BookingItem = {
      id: createdId,
      courtId,
      courtName,
      sport,
      date: cleanDate,
      time,
      totalPrice,
      depositPaid,
      remainingBalance,
      status: "Confirmada",
      hoursUntilMatch: Math.max(0, Math.round(horasHastaTurno)),
      aplicaDevolucion: horasHastaTurno > 24,
      clientName: currentUser?.nombre || "Cliente",
      clientEmail: currentUser?.email || "",
    };

    setBookings((prev) => [
      newBooking,
      ...prev.filter((b) => b.id !== createdId),
    ]);
    addNotification(
      "¡Turno Reservado con Éxito!",
      `Cancha ${courtName} para el ${cleanDate} a las ${time}. Seña abonada: $${depositPaid.toLocaleString()}. Saldo en complejo: $${remainingBalance.toLocaleString()}.`,
      "reserva",
    );
    logAudit(
      "Nueva Reserva de Cancha",
      `Cliente reservó ${courtName} (${sport}) para el ${cleanDate} a las ${time}. Seña 30%: $${depositPaid}.`,
      "reserva",
    );
    return newBooking;
  };

  // Cancelación de reservas: solo actualizar si el backend confirma.
  const cancelBooking = async (bookingId: string) => {
    const numId = Number(bookingId);

    if (!Number.isInteger(numId) || numId <= 0) {
      throw new Error("No se pudo identificar la reserva.");
    }

    // Si el backend falla, la excepción se propaga al componente.
    const res: {
      estado?: string;
      aplicaDevolucion?: boolean;
      montoSenaDevuelto?: number | string;
      mensaje?: string;
    } = await reservasApi.cancelar(
      numId,
      "Cancelado por solicitud del cliente",
    );

    if (!res || res.estado !== "CANCELADA") {
      throw new Error("El servidor no confirmó la cancelación de la reserva.");
    }

    // Utilizamos los datos reales devueltos por el backend.
    const isRefundable = Boolean(res.aplicaDevolucion);
    const depositToReturn = Number(res.montoSenaDevuelto ?? 0);

    const msg = res.mensaje || "La reserva se canceló correctamente.";

    // Recién ahora actualizamos la pantalla.
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: "Cancelada",
              aplicaDevolucion: isRefundable,
            }
          : b,
      ),
    );

    addNotification("Reserva Cancelada", msg, "reserva");

    logAudit(
      "Cancelación de Reserva",
      `Reserva #${bookingId} cancelada. Reintegro: $${depositToReturn}.`,
      "reserva",
    );

    return {
      refunded: isRefundable,
      depositAmount: depositToReturn,
      message: msg,
    };
  };

  // Lista de espera: registrar solo si el backend confirma.
  const joinWaitlist = async (
    courtName: string,
    date: string,
    time: string,
    userName: string,
    userPhone: string,
  ): Promise<number> => {
    const cancha = courts.find(
      (c) => c.name.toLowerCase() === courtName.toLowerCase(),
    );

    if (!cancha) {
      throw new Error("No se encontró la cancha seleccionada.");
    }

    const canchaId = Number(cancha.id);

    if (!Number.isInteger(canchaId) || canchaId <= 0) {
      throw new Error("La cancha no tiene un identificador válido.");
    }

    const fecha =
      date === "Hoy"
        ? new Intl.DateTimeFormat("sv-SE", {
            timeZone: "America/Argentina/Buenos_Aires",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(new Date())
        : date;

    const hora = time.replace(/\s*hs\.?$/i, "").trim();

    // Si la API falla, el error se propaga al modal.
    const respuesta: { id?: number } = await listaEsperaApi.unirse({
      canchaId,
      fecha,
      hora: hora.length === 5 ? `${hora}:00` : hora,
    });

    if (!respuesta?.id) {
      throw new Error(
        "El servidor no confirmó la inscripción en la lista de espera.",
      );
    }

    // Esta posición es solo una referencia local.
    // No representa la posición oficial en MySQL.
    const position = waitlist.length + 1;

    const entry: WaitlistEntry = {
      id: String(respuesta.id),
      courtName,
      date: fecha,
      time,
      userName,
      userPhone,
      position,
    };

    setWaitlist((prev) => [...prev, entry]);

    addNotification(
      "Anotado en Lista de Espera",
      `Tu inscripción para ${courtName}, ${fecha} a las ${time}, fue registrada.`,
      "info",
    );

    return position;
  };

  // Gestión de canchas en MySQL
  const addCourt = async (courtData: Omit<Court, "id" | "nextSlot">) => {
    try {
      const created = await canchasApi.create({
        nombre: courtData.name,
        deporte: courtData.sport.replace("ú", "u").replace("á", "a"),
        superficie: courtData.surface,
        iluminacion: courtData.hasLighting,
        precio_hora: courtData.pricePerHour,
      });
      if (created) {
        await refreshAllData();
        logAudit(
          "Cancha Creada",
          `Admin dio de alta ${courtData.name} (${courtData.sport}) en base de datos.`,
          "cancha",
        );
        addNotification(
          "Nueva Cancha Habilitada",
          `${courtData.name} disponible para reservas.`,
          "info",
        );
        return;
      }
    } catch (err: any) {
      console.warn("[ComplejoContext] canchasApi.create falló:", err?.message);
      alert(
        `Error al crear cancha en MySQL: ${err?.message || "Permiso denegado"}`,
      );
      throw err;
    }
  };

  const toggleCourtStatus = async (courtId: string): Promise<void> => {
    const target = courts.find((c) => c.id === courtId);

    if (!target) {
      throw new Error("No se encontró la cancha seleccionada.");
    }

    const numId = Number(courtId);

    if (!Number.isInteger(numId) || numId <= 0) {
      throw new Error("La cancha no tiene un identificador válido.");
    }

    const nextActiva = target.status !== "activa";

    try {
      const updated = await canchasApi.update(numId, {
        activa: nextActiva,
      });

      if (!updated || Boolean(updated.activa) !== nextActiva) {
        throw new Error(
          "El servidor no confirmó el cambio de estado de la cancha.",
        );
      }

      setCourts((prev) =>
        prev.map((c) =>
          c.id === courtId
            ? {
                ...c,
                status: nextActiva ? "activa" : "mantenimiento",
                nextSlot: nextActiva
                  ? "Libre próximo turno"
                  : "Bloqueada por mantenimiento",
              }
            : c,
        ),
      );

      logAudit(
        "Cambio Estado de Cancha",
        `${target.name} pasó a estado: ${
          nextActiva ? "Operativa" : "En Mantenimiento"
        }.`,
        "cancha",
      );
    } catch (err: unknown) {
      console.error("[toggleCourtStatus] Error al guardar en MySQL:", err);

      throw err;
    }
  };

  // Creación de torneos en MySQL
  const createTournament = async (
    tourneyData: Omit<Tournament, "id" | "registeredTeams">,
  ) => {
    try {
      const created = await torneosApi.create({
        nombre: tourneyData.name,
        deporte: tourneyData.sport.replace("ú", "u").replace("á", "a"),
        costo_inscripcion: tourneyData.entryFee,
        valor_partido: tourneyData.matchFee,
        max_equipos: tourneyData.maxTeams,
        fecha_inicio: tourneyData.startDate,
        fecha_fin: tourneyData.endDate,
        reglamento: tourneyData.prize,
      });
      if (created) {
        await refreshAllData();
        logAudit(
          "Torneo Creado",
          `Se creó el torneo "${created.nombre || tourneyData.name}" (${tourneyData.sport}) en base de datos.`,
          "torneo",
        );
        addNotification(
          "Nuevo Torneo Abierto",
          `Inscripciones abiertas para "${created.nombre || tourneyData.name}".`,
          "torneo",
        );
        return;
      }
    } catch (err: any) {
      console.warn(
        "[ComplejoContext] torneosApi.create falló, usando guardado local:",
        err?.message,
      );
      const newId = "t-" + (tournaments.length + 1);
      const newT: Tournament = {
        ...tourneyData,
        id: newId,
        registeredTeams: [],
      };
      setTournaments((prev) => [newT, ...prev]);
      logAudit(
        "Torneo Creado (Local)",
        `Se creó el torneo "${tourneyData.name}" (${tourneyData.sport}).`,
        "torneo",
      );
      addNotification(
        "Nuevo Torneo Abierto",
        `Inscripciones abiertas para "${tourneyData.name}".`,
        "torneo",
      );
    }
  };

  // Eliminación de torneos en MySQL
  const deleteTournament = async (tournamentId: string) => {
    const target = tournaments.find((t) => t.id === tournamentId);
    if (!target) return;

    const numericId = parseInt(tournamentId.replace(/\D/g, ""), 10);
    if (!isNaN(numericId)) {
      try {
        await torneosApi.delete(numericId);
        await refreshAllData();
        logAudit(
          "Torneo Eliminado",
          `Se eliminó el torneo "${target.name}" de la base de datos.`,
          "torneo",
        );
        addNotification(
          "Torneo Eliminado",
          `Se eliminó "${target.name}".`,
          "info",
        );
      } catch (err: any) {
        console.warn(
          "[ComplejoContext] torneosApi.delete falló:",
          err?.message,
        );
        alert(`Error al eliminar torneo de MySQL: ${err?.message}`);
      }
    }
  };

  // La inscripción solo se confirma si el backend la registra.
  const registerTeam = async (
    tournamentId: string,
    teamName: string,
    players: { name: string; dni: string; position: string }[],
  ): Promise<{ success: boolean; error?: string }> => {
    const numTorneoId = parseInt(tournamentId.replace(/\D/g, ""), 10);

    if (Number.isNaN(numTorneoId)) {
      return {
        success: false,
        error: "El torneo seleccionado no es válido.",
      };
    }

    try {
      await equiposApi.inscribir({
        torneoId: numTorneoId,
        nombreEquipo: teamName,
        players: players.map((p) => ({
          name: p.name,
          dni: p.dni,
          position: p.position,
        })),
      });
    } catch (err: any) {
      return {
        success: false,
        error:
          err?.message ||
          "No se pudo inscribir el equipo. Comprobá la conexión y volvé a intentarlo.",
      };
    }

    try {
      await refreshAllData();
      await fetchTorneoData(numTorneoId);
    } catch (err) {
      console.warn(
        "[registerTeam] El equipo se registró, pero falló la actualización de la pantalla:",
        err,
      );
    }

    logAudit(
      "Inscripción de Equipo",
      `Equipo "${teamName}" inscripto con éxito (${players.length} jugadores registrados).`,
      "torneo",
    );

    addNotification(
      "Equipo Inscripto",
      `Tu equipo "${teamName}" fue admitido en el torneo.`,
      "torneo",
    );

    return { success: true };
  };

  // RF-15: Aceptación o rechazo asíncrono de invitaciones a equipos
  const responderInvitacion = async (
    id: string | number,
    respuesta: "ACEPTADA" | "RECHAZADA",
  ): Promise<{ success: boolean; message?: string }> => {
    const invItem = invitations.find(
      (i) => i.id === String(id) || i.equipoId === Number(id),
    );
    const targetEquipoId =
      invItem?.equipoId ||
      (typeof id === "number"
        ? id
        : parseInt(String(id).replace(/\D/g, ""), 10));

    if (targetEquipoId && !isNaN(targetEquipoId)) {
      try {
        await equiposApi.responderInvitacion(targetEquipoId, respuesta);
      } catch (err: any) {
        // Si el backend retornó un error de validación de negocio (ej: 400, 404, 409), propagar para que no se sume al historial
        if (err?.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
          throw new Error(
            err.message || "Error de validación al responder la invitación",
          );
        }
        console.warn(
          "[responderInvitacion] API backend no disponible, actualizando estado local:",
          err?.message,
        );
      }
    }

    // Actualización reactiva instantánea del estado global de invitaciones
    setInvitations((prev) =>
      prev.filter((i) => i.id !== String(id) && i.equipoId !== targetEquipoId),
    );

    // Si la invitación fue ACEPTADA, agregar inmediatamente a las participaciones del historial
    if (respuesta === "ACEPTADA" && invItem) {
      setUserParticipations((prev) => {
        const alreadyExists = prev.some(
          (p) =>
            (p.teamId && p.teamId === invItem.equipoId) ||
            (p.teamName.trim().toLowerCase() ===
              invItem.team.trim().toLowerCase() &&
              p.tournamentName.trim().toLowerCase() ===
                invItem.tournament.trim().toLowerCase()),
        );
        if (alreadyExists) return prev;

        const newParticipation: UserTeamParticipation = {
          id: "part-" + (invItem.equipoId || Date.now()),
          teamId: invItem.equipoId,
          teamName: invItem.team,
          tournamentName: invItem.tournament,
          role: invItem.role || "Jugador Registrado",
          status: "Activo",
          isCaptain: false,
          year: new Date().getFullYear().toString(),
        };
        return [newParticipation, ...prev];
      });
    }

    const teamName = invItem?.team || "Equipo";
    const msg =
      respuesta === "ACEPTADA"
        ? `¡Aceptaste la invitación para sumarte a "${teamName}"!`
        : `Rechazaste la invitación para sumarte a "${teamName}".`;

    logAudit("Invitación a Equipo", msg, "torneo");
    addNotification("Invitación Respondida", msg, "torneo");
    await refreshAllData();
    return { success: true, message: msg };
  };

  // Guardado del resultado: no confirmar ni modificar localmente si falla el servidor.
  const saveMatchResult = async (
    matchId: number,
    homeScore: number,
    awayScore: number,
    status: FixtureMatch["status"],
    yellowCards?: TarjetaConJugador[],
    redCards?: TarjetaRojaConJugador[],
    observations?: string,
  ): Promise<void> => {
    if (status !== "Disputado") {
      throw new Error(
        "Para guardar el resultado, seleccioná el estado Disputado.",
      );
    }
    if (
      !Number.isInteger(homeScore) ||
      !Number.isInteger(awayScore) ||
      homeScore < 0 ||
      awayScore < 0 ||
      homeScore > 99 ||
      awayScore > 99
    ) {
      throw new Error("Los goles deben ser números enteros entre 0 y 99.");
    }

    // Las tarjetas se envían como registros independientes, no como texto del informe.
    const tarjetas: TarjetaResultadoDTO[] = [
      ...(yellowCards ?? []).map((card) => ({
        ...card,
        tipo: "AMARILLA" as const,
      })),
      ...(redCards ?? []).map((card) => ({ ...card, tipo: "ROJA" as const })),
    ]
      .map((card) => {
        if (
          !Number.isInteger(card.jugadorId) ||
          !Number.isInteger(card.equipoId)
        ) {
          throw new Error(
            `Falta identificar en MySQL al jugador ${card.player}. Volvé a seleccionarlo.`,
          );
        }
        return {
          jugadorId: Number(card.jugadorId),
          equipoId: Number(card.equipoId),
          tipo: card.tipo,
          minuto: card.minute,
          ...(card.tipo === "ROJA"
            ? { motivo: card.reason?.trim() || "" }
            : {}),
        };
      })
      .sort((a, b) => a.minuto - b.minuto);

    const finalObs =
      observations?.trim() ||
      "Resultado registrado oficialmente por el árbitro.";

    // Esta solicitud debe completarse correctamente para considerar el acta guardada.
    // Si la API falla, el error se propaga al formulario y no se modifica el fixture local.
    await partidosApi.registrarResultado(matchId, {
      golesLocal: homeScore,
      golesVisitante: awayScore,
      observaciones: finalObs,
      tarjetas,
    });

    setFixtures((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? {
              ...m,
              homeScore,
              awayScore,
              status: "Disputado",
              observations: finalObs,
              yellowCards,
              redCards,
            }
          : m,
      ),
    );

    // Una falla posterior de sincronización no debe confundirse con un fallo de guardado.
    try {
      const targetMatch = fixtures.find((f) => f.id === matchId);
      if (targetMatch?.tournamentId) {
        await fetchTorneoData(targetMatch.tournamentId);
      }
      await refreshAllData();

      logAudit(
        "Resultado Oficial Registrado en BD",
        `Partido #${matchId} finalizado ${homeScore}-${awayScore}.`,
        "partido",
      );
      addNotification(
        "Resultado Guardado",
        `Partido #${matchId} actualizado: ${homeScore} a ${awayScore}.`,
        "torneo",
      );
    } catch (error) {
      console.warn(
        "[saveMatchResult] El servidor confirmó el resultado, pero falló la actualización de pantalla:",
        error,
      );
    }
  };

  // Asignación de árbitros conectada a MySQL
  const assignReferee = async (
    matchId: number,
    refereeNameOrId: string,
  ): Promise<void> => {
    const ref =
      referees.find(
        (r) =>
          r.id === refereeNameOrId ||
          r.name.toLowerCase().includes(refereeNameOrId.toLowerCase()),
      ) || referees[0];
    const arbitroId = ref ? parseInt(ref.id, 10) : 2;
    const displayName = ref?.name || refereeNameOrId;

    try {
      await partidosApi.asignarArbitro(matchId, arbitroId);
      const targetMatch = fixtures.find((f) => f.id === matchId);
      if (targetMatch && targetMatch.tournamentId) {
        await fetchTorneoData(targetMatch.tournamentId);
      }
      await refreshAllData();
      logAudit(
        "Designación Arbitral",
        `Árbitro ${displayName} asignado al partido ID #${matchId} en base de datos.`,
        "torneo",
      );
    } catch (err: any) {
      console.warn("[assignReferee] API error:", err?.message);
      setFixtures((prev) =>
        prev.map((m) =>
          m.id === matchId ? { ...m, refereeName: displayName } : m,
        ),
      );
    }
  };

  // Asignación manual de cancha, día y rango horario para partidos de torneo
  const assignMatchSchedule = async (
    matchId: number,
    courtId: string,
    courtName: string,
    date: string,
    time: string,
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const numCanchaId = parseInt(courtId, 10);
      try {
        await partidosApi.reprogramar(matchId, {
          canchaId: numCanchaId,
          fecha: date,
          hora: time.replace(" hs", "").trim(),
        });
        const targetMatch = fixtures.find((f) => f.id === matchId);
        if (targetMatch && targetMatch.tournamentId) {
          await fetchTorneoData(targetMatch.tournamentId);
        }
        await refreshAllData();
      } catch (apiErr: any) {
        if (
          apiErr?.statusCode &&
          apiErr.statusCode >= 400 &&
          apiErr.statusCode < 500
        ) {
          return {
            success: false,
            error: apiErr.message || "Error de asignación de cancha y horario",
          };
        }
        console.warn("[assignMatchSchedule] Fallback local:", apiErr?.message);
      }

      setFixtures((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                court: courtName,
                courtId,
                date,
                time: time.includes("hs") ? time : `${time} hs`,
                status: m.status === "Disputado" ? "Disputado" : "Programado",
              }
            : m,
        ),
      );

      logAudit(
        "Asignación de Partido",
        `Partido #${matchId} programado en ${courtName} para el ${date} a las ${time}.`,
        "partido",
      );
      addNotification(
        "Partido Programado",
        `Encuentro programado en ${courtName} (${date} ${time}).`,
        "torneo",
      );
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || "Error al asignar cancha y horario",
      };
    }
  };

  // Control de inasistencias en MySQL
  const markAbsence = async (
    clientName: string,
    courtName: string,
    bookingId?: string,
  ): Promise<void> => {
    let targetBookingId = bookingId;
    if (!targetBookingId) {
      const b = bookings.find(
        (item) =>
          item.status !== "Cancelada" &&
          (item.clientName?.toLowerCase().includes(clientName.toLowerCase()) ||
            clientName.toLowerCase().includes(item.clientName?.toLowerCase())),
      );
      if (b) targetBookingId = b.id;
    }
    if (!targetBookingId && bookings.length > 0) {
      const b =
        bookings.find((item) => item.status !== "Cancelada") || bookings[0];
      targetBookingId = b.id;
    }

    if (targetBookingId) {
      const numId = parseInt(targetBookingId.replace(/\D/g, ""), 10);
      if (!isNaN(numId)) {
        try {
          await reservasApi.registrarInasistencia(numId);
          await refreshAllData();
        } catch (err: any) {
          console.warn("[markAbsence] API error:", err?.message);
        }
      }
    }

    setUserAbsences((prev) => {
      const next = prev + 1;
      if (next >= 3) {
        addNotification(
          "⚠️ SANCIÓN APLICADA: Suspensión por Inasistencias",
          `El usuario ${clientName} ha acumulado 3 inasistencias consecutivas. Cuenta suspendida por 2 semanas en MySQL.`,
          "sancion",
        );
        return 0; // Se resetea el contador tras aplicar la suspensión (corrección docente)
      } else {
        addNotification(
          "Inasistencia Registrada",
          `Se registró una inasistencia a ${clientName} en ${courtName}. Acumula ${next}/3 faltas consecutivas.`,
          "sancion",
        );
        return next;
      }
    });
  };

  const confirmarAsistencia = async (bookingId: string): Promise<void> => {
    const numId = parseInt(bookingId.replace(/\D/g, ""), 10);
    if (!isNaN(numId)) {
      try {
        await reservasApi.confirmarAsistencia(numId);
        await refreshAllData();
      } catch (err: any) {
        console.warn("[confirmarAsistencia] API error:", err?.message);
        throw new Error(
          err?.message ||
            "Error al persistir confirmación de asistencia en el servidor.",
        );
      }
    }
    setUserAbsences(0); // Resetea contador consecutivo de inasistencias al asistir
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: "Completada",
              asistencia_confirmada: true,
              rawStatus: "FINALIZADA",
            }
          : b,
      ),
    );
    addNotification(
      "Asistencia Confirmada",
      "Se confirmó la asistencia y se restableció a 0 el contador de inasistencias consecutivas.",
      "reserva",
    );
  };

  const markNotificationRead = (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
    );
    const numId = parseInt(notifId.replace(/\D/g, ""), 10);
    if (!isNaN(numId)) {
      notificacionesApi.marcarLeida(numId).catch(() => {});
    }
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    notificacionesApi.marcarTodas().catch(() => {});
  };

  const resetDemoData = () => {
    localStorage.clear();
    refreshAllData();
    addNotification(
      "Datos Sincronizados",
      "Se recargaron los registros de la base de datos MySQL.",
      "info",
    );
  };

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  return (
    <ComplejoContext.Provider
      value={{
        userRole,
        setUserRole,
        currentUser,
        sessionReady,
        setCurrentUser,
        courts,
        bookings,
        tournaments,
        tournamentsLoaded,
        tournamentsError,
        fixtures,
        standings,
        referees,
        waitlist,
        auditLogs,
        notifications,
        unreadNotifsCount,
        userAbsences,
        isUserBanned,
        invitations,
        userParticipations,
        fetchTorneoData,
        refreshAllData,
        bookCourt,
        cancelBooking,
        joinWaitlist,
        addCourt,
        toggleCourtStatus,
        createTournament,
        deleteTournament,
        registerTeam,
        responderInvitacion,
        saveMatchResult,
        assignReferee,
        assignMatchSchedule,
        markAbsence,
        confirmarAsistencia,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
      }}
    >
      {children}
    </ComplejoContext.Provider>
  );
};

export const useComplejo = (): ComplejoContextType => {
  const context = useContext(ComplejoContext);
  if (!context) {
    throw new Error("useComplejo must be used within a ComplejoProvider");
  }
  return context;
};
