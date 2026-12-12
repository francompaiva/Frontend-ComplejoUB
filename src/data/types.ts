// Tipos de datos del frontend y límites de jugadores por deporte.

export type SportType = 'Fútbol 5' | 'Fútbol 8' | 'Fútbol 11' | 'Pádel' | 'Tenis';

export interface Court {
  id: string;
  name: string;
  sport: SportType;
  surface: string;
  hasLighting: boolean;
  pricePerHour: number;
  status: 'activa' | 'mantenimiento';
  nextSlot: string;
}

export interface BookingItem {
  id: string;
  courtId: string;
  courtName: string;
  sport: SportType;
  date: string;
  time: string;
  totalPrice: number;
  depositPaid: number; // 30%
  remainingBalance: number; // 70%
  status: 'Confirmada' | 'Pendiente' | 'Completada' | 'Cancelada' | 'Inasistencia';
  hoursUntilMatch: number; // determinado por backend
  aplicaDevolucion?: boolean; // determinado por la API del backend
  clientName: string;
  clientEmail: string;
  rawStatus?: string;
  asistencia_confirmada?: boolean | null;
  saldoAbonado?: boolean;
}

export interface TournamentTeam {
  id: string;
  name: string;
  captain: string;
  captainEmail: string;
  playersCount: number;
  confirmedCount?: number;
  players: { name: string; dni: string; position: string }[];
}

export interface Tournament {
  id: string;
  name: string;
  sport: SportType;
  status: 'Inscripciones abiertas' | 'Inscripciones cerradas' | 'En curso' | 'Finalizado' | 'Cancelado';
  /** Estado guardado en la base, sin ajustes de visualización. */
  rawStatus?: string;
  minPlayers?: number;
  maxPlayers?: number;
  entryFee: number;
  matchFee: number;
  maxTeams: number;
  registeredTeams: TournamentTeam[];
  dates: string;
  startDate?: string;
  endDate?: string;
  prize: string;
  format: 'Liga (Todos contra todos)';
}

export interface FixtureMatch {
  id: number;
  tournamentId: string;
  tournamentName: string;
  round: string; // e.g. 'Fecha 1', 'Fecha 2'
  homeTeam: string;
  awayTeam: string;
  homeTeamId?: number;
  awayTeamId?: number;
  sport?: SportType;
  refereeId?: number;
  isFreeDate?: boolean; // Fecha libre rotativa para número impar de equipos
  freeTeamName?: string;
  date: string;
  time: string;
  court: string;
  courtId?: string;
  refereeName?: string;
  status: 'Programado' | 'Disputado' | 'Suspendido' | 'Reprogramado';
  homeScore?: number;
  awayScore?: number;
  yellowCards?: { team: string; player: string; minute: number }[];
  redCards?: { team: string; player: string; minute: number; reason: string }[];
  observations?: string;
}

export interface StandingRow {
  pos: number;
  id?: number;
  penalty?: number;
  team: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  gf: number;
  gc: number;
  pts: number;
}

export interface Referee {
  id: string;
  name: string;
  badgeNumber: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  adminName: string;
  action: string;
  detail: string;
  type: 'cancha' | 'torneo' | 'partido' | 'sancion' | 'reserva' | 'equipo' | 'usuario';
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  createdAt?: string;
  timeAgo: string;
  read: boolean;
  type: 'reserva' | 'torneo' | 'sancion' | 'info';
}

// LÍMITES DE JUGADORES POR DEPORTE
export const SQUAD_LIMITS: Record<SportType, { min: number; max: number }> = {
  'Fútbol 5': { min: 5, max: 10 },
  'Fútbol 8': { min: 8, max: 14 },
  'Fútbol 11': { min: 11, max: 18 },
  'Pádel': { min: 2, max: 2 },
  'Tenis': { min: 1, max: 2 }
};

// LISTA DE ESPERA
export interface WaitlistEntry {
  id: string;
  courtId: string;
  courtName: string;
  sport: SportType;
  pricePerHour: number;
  date: string;
  time: string;
  position: number;
  hasPriority: boolean;
}

// INVITACIONES A EQUIPOS (RF-14, RF-15)
export interface TeamInvitation {
  id: string;
  equipoId: number;
  team: string;
  captain: string;
  captainEmail?: string;
  tournament: string;
  role: string;
  status: 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA';
  createdAt?: string;
}

// HISTORIAL DE EQUIPOS Y TORNEOS DEL PERFIL
export interface UserTeamParticipation {
  id: string;
  teamId?: number | string;
  teamName: string;
  tournamentName: string;
  sport?: string;
  role: string;
  dorsal?: number;
  status: 'Activo' | 'Finalizado' | 'Cancelado';
  canEdit?: boolean;
  minPlayers?: number;
  maxPlayers?: number;
  squad?: {
    id: number;
    name: string;
    dorsal?: number | null;
    isCaptain: boolean;
    invitation: 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA';
  }[];
  isCaptain?: boolean;
  year?: string;
  subtitulo?: string;
}

