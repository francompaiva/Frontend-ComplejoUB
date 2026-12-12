import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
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
  SQUAD_LIMITS,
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
import type { GoleadorResultadoDTO } from "../api/endpoints";
import { apiClient, EVENTO_SESION_EXPIRADA } from "../api/client";
import { formatTimeAgo, normalizeBookingDate } from "../utils/dateUtils";
import { errorMarcador } from "../utils/deportes";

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
  telefono?: string | null;
  inasistencias?: number;
  estado_cuenta?: string;
  suspension_hasta?: string | null;
}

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
  limpiarSesion: () => void;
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
  ) => Promise<number>;
  leaveWaitlist: (id: string) => Promise<void>;
  addCourt: (court: Omit<Court, "id" | "nextSlot">) => Promise<void>;
  updateCourt: (
    courtId: string,
    court: Omit<Court, "id" | "nextSlot" | "status">,
  ) => Promise<void>;
  deleteCourt: (courtId: string) => Promise<void>;
  toggleCourtStatus: (courtId: string) => Promise<void>;
  createTournament: (
    tourney: Omit<Tournament, "id" | "registeredTeams">,
  ) => Promise<void>;
  updateTournament: (
    tournamentId: string,
    tourney: Omit<Tournament, "id" | "registeredTeams">,
  ) => Promise<void>;
  cancelTournament: (tournamentId: string, motivo: string) => Promise<void>;
  deleteTournament: (tournamentId: string) => Promise<void>;
  removeTeam: (teamId: string) => Promise<void>;
  penalizeTeam: (
    teamId: number,
    puntos: number,
    motivo: string,
  ) => Promise<void>;
  changeMatchStatus: (
    matchId: number,
    estado: "PROGRAMADO" | "SUSPENDIDO",
  ) => Promise<void>;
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
    goleadores?: GoleadorResultadoDTO[],
  ) => Promise<void>;
  assignReferee: (matchId: number, refereeId: string) => Promise<void>;
  assignMatchSchedule: (
    matchId: number,
    courtId: string,
    courtName: string,
    date: string,
    time: string,
  ) => Promise<{ success: boolean; error?: string }>;
  markAbsence: (bookingId: string) => Promise<{ suspended: boolean }>;
  confirmarAsistencia: (
    bookingId: string,
    saldoCobrado: boolean,
  ) => Promise<void>;
  registrarSaldo: (bookingId: string) => Promise<void>;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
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
    CANCELADO: "Cancelado",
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

  // Un torneo con inscripciones abiertas deja de admitirlas el día de su inicio.
  const estadoVisible: Tournament["status"] =
    estadoOriginal !== "Inscripciones abiertas"
      ? estadoOriginal
      : fechaFin && hoy > fechaFin
        ? "Finalizado"
        : fechaInicio && hoy >= fechaInicio
          ? "Inscripciones cerradas"
          : estadoOriginal;

  let formattedDates = "Fechas a confirmar";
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
    rawStatus: t.estado,
    minPlayers: Number(t.min_jugadores_equipo) || undefined,
    maxPlayers: Number(t.max_jugadores_equipo) || undefined,
    entryFee: Number(t.costo_inscripcion) || 0,
    matchFee: Number(t.valor_partido) || 0,
    maxTeams: Number(t.max_equipos) || 8,
    registeredTeams: [],
    dates: formattedDates,
    startDate: fechaInicio || undefined,
    endDate: fechaFin || undefined,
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
    pricePerHour: Number(c.precio_hora) || 0,
    status: c.activa ? "activa" : "mantenimiento",
    nextSlot: c.activa
      ? "Habilitada para reservas"
      : "Bloqueada por mantenimiento",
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
    homeTeamId: p.fk_equipo_local_id
      ? Number(p.fk_equipo_local_id)
      : undefined,
    awayTeamId: p.fk_equipo_visitante_id
      ? Number(p.fk_equipo_visitante_id)
      : undefined,
    sport: p.torneo_deporte ? mapSportFromApi(p.torneo_deporte) : undefined,
    refereeId: p.fk_arbitro_id ? Number(p.fk_arbitro_id) : undefined,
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
    id: Number(row.id),
    penalty: Number(row.puntos_penalizacion) || 0,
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
    INASISTENCIA: "Inasistencia",
  };
  const total = Number(r.monto_total) || 0;
  const sena = Number(r.monto_sena) || 0;
  return {
    id: String(r.id),
    courtId: String(r.fk_cancha_id),
    courtName: r.cancha_nombre || `Cancha #${r.fk_cancha_id}`,
    sport: mapSportFromApi(r.deporte || r.cancha_deporte || "Futbol 5"),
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
    saldoAbonado: Boolean(Number(r.saldo_abonado ?? 0)),
    asistencia_confirmada:
      r.asistencia_confirmada !== undefined && r.asistencia_confirmada !== null
        ? Boolean(r.asistencia_confirmada)
        : null,
  };
}

function mapEsperaFromApi(l: any): WaitlistEntry {
  return {
    id: String(l.id),
    courtId: String(l.fk_cancha_id),
    courtName: l.cancha_nombre,
    sport: mapSportFromApi(l.deporte),
    pricePerHour: Number(l.precio_hora) || 0,
    date: String(l.fecha).slice(0, 10),
    time: String(l.hora).slice(0, 5) + " hs",
    position: Number(l.posicion) || 1,
    hasPriority: Boolean(Number(l.prioridad_vigente)),
  };
}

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
  const [referees, setReferees] = useState<Referee[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [userParticipations, setUserParticipations] = useState<
    UserTeamParticipation[]
  >([]);

  // Torneo cuyo fixture se muestra: una recarga general no debe cambiarlo.
  const torneoActivoRef = useRef<number | null>(null);
  const consultaTorneoRef = useRef(0);

  // Carga de fixture y tabla de posiciones para un torneo desde la BD
  const fetchTorneoData = useCallback(async (torneoId: string | number) => {
    const numId =
      typeof torneoId === "number"
        ? torneoId
        : parseInt(String(torneoId).replace(/\D/g, ""), 10);
    if (isNaN(numId) || numId <= 0) return;
    torneoActivoRef.current = numId;
    const consulta = ++consultaTorneoRef.current;

    try {
      const [fixData, standData] = await Promise.all([
        torneosApi.getFixture(numId),
        torneosApi.getTablaPosiciones(numId),
      ]);

      // Descartar respuestas viejas si se cambió de torneo mientras cargaba.
      if (consulta !== consultaTorneoRef.current) return;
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
        const conSesion = Boolean(apiClient.getToken());
        // Ante un error se conserva lo que ya está en pantalla (null = sin cambios).
        const privado = (consulta: () => Promise<any>): Promise<any> =>
          conSesion
            ? consulta().catch((error: unknown) => {
                console.warn("[ComplejoContext] Consulta fallida:", error);
                return null;
              })
            : Promise.resolve([]);
        const [
          canchas,
          torneos,
          resReservas,
          notifs,
          logs,
          rawInvs,
          rawEquipos,
          rawAdmins,
          rawEquiposTorneos,
          rawEsperas,
          perfil,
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
          privado(() =>
            isRoleAdmin
              ? reservasApi.getAll()
              : reservasApi.getMisReservas(),
          ),
          privado(() => notificacionesApi.getMisNotificaciones()),
          isRoleAdmin
            ? privado(() => reportesApi.getAuditoria())
            : Promise.resolve([]),
          privado(() => equiposApi.getMisInvitaciones()),
          privado(() => equiposApi.getMisEquipos()),
          isRoleAdmin
            ? privado(() => adminApi.getAdministradores())
            : Promise.resolve([]),
          equiposApi.getAll().catch(() => null),
          currentRole === "cliente"
            ? privado(() => listaEsperaApi.getMisEspera())
            : Promise.resolve([]),
          currentRole === "cliente" && conSesion
            ? authApi.getMe().catch(() => null)
            : Promise.resolve(null),
        ]);

        // Mantener al día las inasistencias y la suspensión del cliente.
        if (perfil?.id) {
          setCurrentUser((prev) =>
            prev && Number(prev.id) === Number(perfil.id)
              ? { ...prev, ...perfil }
              : prev,
          );
        }
        if (Array.isArray(rawEsperas)) {
          setWaitlist(rawEsperas.map(mapEsperaFromApi));
        }

        if (Array.isArray(canchas)) {
          setCourts(canchas.map(mapCanchaFromApi));
        }

        if (Array.isArray(torneos)) {
          setTournamentsError(null);
          // Enriquecer torneos con sus equipos inscriptos reales desde MySQL
          const mappedTorneos = torneos.map((t: any) => {
            const base = mapTorneoFromApi(t);
            base.registeredTeams = (
              Array.isArray(rawEquiposTorneos) ? rawEquiposTorneos : []
            )
              .filter((eq: any) => Number(eq.fk_torneo_id) === Number(t.id))
              .map((eq: any) => ({
                id: String(eq.id),
                name: eq.nombre,
                captain: eq.capitan_nombre || "Capitán",
                captainEmail: eq.capitan_email || "",
                playersCount: eq.jugadores?.length ?? 0,
                confirmedCount: (eq.jugadores ?? []).filter(
                  (j: any) => j.estado_invitacion === "ACEPTADA",
                ).length,
                players: eq.jugadores || [],
              }));
            return base;
          });

          setTournaments(mappedTorneos);

          // Seleccionar por defecto el torneo en curso (ej. Copa Verano) para mostrar fixtures y posiciones reales
          const defaultActive =
            mappedTorneos.find(
              (t) => Number(t.id) === torneoActivoRef.current,
            ) ||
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
                ? new Date(l.created_at).toLocaleString("es-AR", {
                    timeZone: "America/Argentina/Buenos_Aires",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                  }) + " hs"
                : "",
              adminName: l.admin_nombre || "Usuario no disponible",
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
                eq.torneo_estado === "FINALIZADO"
                  ? "Finalizado"
                  : eq.torneo_estado === "CANCELADO"
                    ? "Cancelado"
                    : "Activo",
              canEdit:
                Boolean(Number(eq.es_capitan)) &&
                eq.torneo_estado === "INSCRIPCION_ABIERTA",
              minPlayers: Number(eq.min_jugadores_equipo) || undefined,
              maxPlayers: Number(eq.max_jugadores_equipo) || undefined,
              squad: Array.isArray(eq.plantel)
                ? eq.plantel.map((j: any) => ({
                    id: Number(j.id),
                    name: j.nombre,
                    dorsal: j.dorsal,
                    isCaptain: Boolean(Number(j.es_capitan)),
                    invitation: j.estado_invitacion,
                  }))
                : [],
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
          {
            const mappedReferees: Referee[] = arbitrosDb.map((u: any): Referee => ({
              id: String(u.id),
              name: u.nombre,
              badgeNumber: `ARB-${String(u.id).padStart(3, "0")}`,
              sport: "Fútbol 11",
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
        setCurrentUser(null);
      }
      // Purgar estado específico de usuario anterior para evitar mezcla de perfiles
      setUserParticipations([]);
      setInvitations([]);
      await refreshAllData(newRole);
    },
    [refreshAllData],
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

  // Si el servidor rechaza el token, cerrar la sesión y limpiar los datos del usuario.
  const limpiarSesion = useCallback(() => {
    apiClient.setToken(null);
    localStorage.removeItem("complejo_user");
    sessionStorage.removeItem("complejo_active_screen");
    setCurrentUser(null);
    setUserRoleState("cliente");
    saveTo("userRole", "cliente");
    setBookings([]);
    setNotifications([]);
    setAuditLogs([]);
    setInvitations([]);
    setUserParticipations([]);
    setWaitlist([]);
  }, []);

  useEffect(() => {
    window.addEventListener(EVENTO_SESION_EXPIRADA, limpiarSesion);
    return () =>
      window.removeEventListener(EVENTO_SESION_EXPIRADA, limpiarSesion);
  }, [limpiarSesion]);

  const userAbsences = Number(currentUser?.inasistencias ?? 0);

  // La suspensión rige hasta su vencimiento, igual que en el servidor.
  const isUserBanned = Boolean(
    currentUser?.estado_cuenta === "Suspendida" &&
      (!currentUser.suspension_hasta ||
        new Date(currentUser.suspension_hasta) > new Date()),
  );

  /** Recarga los datos; si falla, la operación ya confirmada por el servidor no se altera. */
  const recargar = async () => {
    try {
      await refreshAllData();
    } catch (error) {
      console.warn("[ComplejoContext] Falló la recarga de datos:", error);
    }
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
      throw new Error(msg);
    }

    const numCanchaId = Number(courtId);
    if (!Number.isInteger(numCanchaId) || numCanchaId <= 0) {
      throw new Error("No se pudo identificar la cancha seleccionada.");
    }

    const cleanDate = normalizeBookingDate(date);
    const cleanHour = time.replace(/\s*hs\.?$/i, "").trim();
    const inicio = Date.parse(`${cleanDate}T${cleanHour}:00-03:00`);
    if (!(inicio > Date.now())) {
      throw new Error(
        "No es posible reservar un turno para una fecha u horario que ya ha transcurrido.",
      );
    }

    const apiRes: any = await reservasApi.create({
      canchaId: numCanchaId,
      fecha: cleanDate,
      hora: cleanHour,
    });
    if (!apiRes?.id) {
      throw new Error("El servidor no confirmó la reserva.");
    }

    // Los importes son los que confirmó el servidor, según la tarifa de la cancha.
    const totalPrice = Number(apiRes.montoTotal) || 0;
    const depositPaid = Number(apiRes.montoSena) || 0;
    const horasHastaTurno = (inicio - Date.now()) / (60 * 60 * 1000);

    const newBooking: BookingItem = {
      id: String(apiRes.id),
      courtId,
      courtName,
      sport,
      date: cleanDate,
      time,
      totalPrice,
      depositPaid,
      remainingBalance: totalPrice - depositPaid,
      status: "Confirmada",
      hoursUntilMatch: Math.max(0, Math.round(horasHastaTurno)),
      aplicaDevolucion: horasHastaTurno > 24,
      clientName: currentUser?.nombre || "Cliente",
      clientEmail: currentUser?.email || "",
      rawStatus: "CONFIRMADA",
      asistencia_confirmada: null,
    };

    setBookings((prev) => [
      newBooking,
      ...prev.filter((b) => b.id !== newBooking.id),
    ]);
    await recargar();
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

    await recargar();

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
    const respuesta: { id?: number; posicion?: number } = await listaEsperaApi.unirse({
      canchaId,
      fecha,
      hora: hora.length === 5 ? `${hora}:00` : hora,
    });

    if (!respuesta?.id) {
      throw new Error(
        "El servidor no confirmó la inscripción en la lista de espera.",
      );
    }

    await recargar();
    return Number(respuesta.posicion) || 1;
  };

  const leaveWaitlist = async (id: string): Promise<void> => {
    await listaEsperaApi.cancelar(Number(id));
    setWaitlist((prev) => prev.filter((w) => w.id !== id));
    await recargar();
  };

  // Gestión de canchas en MySQL
  const datosCancha = (c: Omit<Court, "id" | "nextSlot" | "status">) => ({
    nombre: c.name.trim(),
    deporte: c.sport,
    superficie: c.surface.trim() || "Sintético",
    iluminacion: c.hasLighting,
    precio_hora: c.pricePerHour,
  });

  const addCourt = async (courtData: Omit<Court, "id" | "nextSlot">) => {
    const created = await canchasApi.create(datosCancha(courtData));
    if (!created?.id) {
      throw new Error("El servidor no confirmó el alta de la cancha.");
    }
    await recargar();
  };

  const updateCourt = async (
    courtId: string,
    courtData: Omit<Court, "id" | "nextSlot" | "status">,
  ) => {
    await canchasApi.update(Number(courtId), datosCancha(courtData));
    await recargar();
  };

  const deleteCourt = async (courtId: string) => {
    await canchasApi.delete(Number(courtId));
    await recargar();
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
                  ? "Habilitada para reservas"
                  : "Bloqueada por mantenimiento",
              }
            : c,
        ),
      );

      await recargar();
    } catch (err: unknown) {
      console.error("[toggleCourtStatus] Error al guardar en MySQL:", err);

      throw err;
    }
  };

  const datosTorneo = (t: Omit<Tournament, "id" | "registeredTeams">) => ({
    nombre: t.name.trim(),
    costo_inscripcion: t.entryFee,
    valor_partido: t.matchFee,
    max_equipos: t.maxTeams,
    fecha_inicio: t.startDate,
    fecha_fin: t.endDate,
    premio: t.prize,
  });

  // Creación de torneos en MySQL (sin fallback ficticio)
  const createTournament = async (
    tourneyData: Omit<Tournament, "id" | "registeredTeams">,
  ): Promise<void> => {
    const limits = SQUAD_LIMITS[tourneyData.sport];

    const created = await torneosApi.create({
      ...datosTorneo(tourneyData),
      deporte: tourneyData.sport,
      min_jugadores_equipo: limits?.min,
      max_jugadores_equipo: limits?.max,
    });

    if (!created || !created.id) {
      throw new Error("El servidor no confirmó la creación del torneo.");
    }
    await recargar();
  };

  const updateTournament = async (
    tournamentId: string,
    tourneyData: Omit<Tournament, "id" | "registeredTeams">,
  ): Promise<void> => {
    await torneosApi.update(Number(tournamentId), datosTorneo(tourneyData));
    await recargar();
  };

  const cancelTournament = async (
    tournamentId: string,
    motivo: string,
  ): Promise<void> => {
    await torneosApi.cancelar(Number(tournamentId), motivo);
    await recargar();
  };

  const removeTeam = async (teamId: string): Promise<void> => {
    await equiposApi.retirar(Number(teamId));
    await recargar();
  };

  const penalizeTeam = async (
    teamId: number,
    puntos: number,
    motivo: string,
  ): Promise<void> => {
    await equiposApi.penalizar(teamId, puntos, motivo);
    await recargar();
  };

  const changeMatchStatus = async (
    matchId: number,
    estado: "PROGRAMADO" | "SUSPENDIDO",
  ): Promise<void> => {
    await partidosApi.cambiarEstado(matchId, estado);
    await recargar();
  };

  // Eliminación de torneos en MySQL
  const deleteTournament = async (tournamentId: string): Promise<void> => {
    const target = tournaments.find((t) => t.id === tournamentId);
    if (!target) {
      throw new Error("No se encontró el torneo seleccionado.");
    }

    const numericId = parseInt(tournamentId.replace(/\D/g, ""), 10);
    if (Number.isNaN(numericId) || numericId <= 0) {
      throw new Error("El torneo no tiene un identificador numérico válido.");
    }

    await torneosApi.delete(numericId);

    if (torneoActivoRef.current === numericId) torneoActivoRef.current = null;
    await recargar();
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

    await recargar();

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

    if (!targetEquipoId || isNaN(targetEquipoId)) {
      throw new Error("No se pudo identificar la invitación.");
    }

    // Si el servidor no confirma la respuesta, el error se muestra y nada cambia.
    await equiposApi.responderInvitacion(targetEquipoId, respuesta);
    setInvitations((prev) =>
      prev.filter((i) => i.id !== String(id) && i.equipoId !== targetEquipoId),
    );

    const teamName = invItem?.team || "Equipo";
    const msg =
      respuesta === "ACEPTADA"
        ? `¡Aceptaste la invitación para sumarte a "${teamName}"!`
        : `Rechazaste la invitación para sumarte a "${teamName}".`;

    await recargar();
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
    goleadores?: GoleadorResultadoDTO[],
  ): Promise<void> => {
    if (status !== "Disputado") {
      throw new Error(
        "Para guardar el resultado, seleccioná el estado Disputado.",
      );
    }
    const errorValidacion = errorMarcador(
      fixtures.find((f) => f.id === matchId)?.sport,
      homeScore,
      awayScore,
    );
    if (errorValidacion) throw new Error(errorValidacion);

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
            `No se pudo identificar al jugador ${card.player}. Volvé a seleccionarlo.`,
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

    // Esta solicitud debe completarse correctamente para considerar el acta guardada.
    // Si la API falla, el error se propaga al formulario y no se modifica el fixture local.
    // Sin observaciones nuevas, el servidor conserva las ya registradas.
    await partidosApi.registrarResultado(matchId, {
      golesLocal: homeScore,
      golesVisitante: awayScore,
      ...(observations?.trim() ? { observaciones: observations.trim() } : {}),
      tarjetas,
      ...(goleadores ? { goleadores } : {}),
    });

    setFixtures((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? { ...m, homeScore, awayScore, status: "Disputado" }
          : m,
      ),
    );
    await recargar();
  };

  // Asignación de árbitros conectada a MySQL
  const assignReferee = async (
    matchId: number,
    refereeId: string,
  ): Promise<void> => {
    const arbitroId = Number(refereeId);
    if (!Number.isInteger(arbitroId) || arbitroId <= 0) {
      throw new Error("Seleccioná un árbitro válido.");
    }
    await partidosApi.asignarArbitro(matchId, arbitroId);
    await recargar();
  };

  // Asignación manual de cancha, día y rango horario para partidos de torneo
  const assignMatchSchedule = async (
    matchId: number,
    courtId: string,
    _courtName: string,
    date: string,
    time: string,
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      await partidosApi.reprogramar(matchId, {
        canchaId: Number(courtId),
        fecha: date,
        hora: time.replace(/\s*hs\.?$/i, "").trim(),
      });
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || "Error al asignar cancha y horario",
      };
    }
    await recargar();
    return { success: true };
  };

  // Control de inasistencias en MySQL
  const markAbsence = async (
    bookingId: string,
  ): Promise<{ suspended: boolean }> => {
    const res: any = await reservasApi.registrarInasistencia(Number(bookingId));
    if (res?.estado !== "INASISTENCIA") {
      throw new Error("El servidor no confirmó la inasistencia.");
    }
    await recargar();
    return { suspended: Boolean(res.cuentaSuspendida) };
  };

  const confirmarAsistencia = async (
    bookingId: string,
    saldoCobrado: boolean,
  ): Promise<void> => {
    await reservasApi.confirmarAsistencia(Number(bookingId), saldoCobrado);
    await recargar();
  };

  const registrarSaldo = async (bookingId: string): Promise<void> => {
    await reservasApi.registrarSaldo(Number(bookingId));
    await recargar();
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
        limpiarSesion,
        fetchTorneoData,
        refreshAllData,
        bookCourt,
        cancelBooking,
        joinWaitlist,
        leaveWaitlist,
        addCourt,
        updateCourt,
        deleteCourt,
        toggleCourtStatus,
        createTournament,
        updateTournament,
        cancelTournament,
        deleteTournament,
        removeTeam,
        penalizeTeam,
        changeMatchStatus,
        registerTeam,
        responderInvitacion,
        saveMatchResult,
        assignReferee,
        assignMatchSchedule,
        markAbsence,
        confirmarAsistencia,
        registrarSaldo,
        markNotificationRead,
        markAllNotificationsRead,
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
