import { apiClient } from "./client";

export const authApi = {
  login: (email: string, contrasena: string) =>
    apiClient.post("/auth/login", { email, contrasena }),
  register: (data: {
    nombre: string;
    email: string;
    contrasena: string;
    dni: string;
    rol?: string;
    telefono?: string;
  }) => apiClient.post("/auth/register", data),
  verificarCodigo: (email: string, codigo: string) =>
    apiClient.post("/auth/verificar-codigo", { email, codigo }),
  reenviarCodigo: (email: string) =>
    apiClient.post("/auth/reenviar-codigo", { email }),
  getMe: () => apiClient.get("/auth/me"),
  solicitarRecuperacion: (email: string) =>
    apiClient.post("/auth/recuperar", { email }),
  restablecerContrasena: (email: string, codigo: string, contrasena: string) =>
    apiClient.post("/auth/restablecer", { email, codigo, contrasena }),
  cambiarContrasena: (actual: string, nueva: string) =>
    apiClient.put("/auth/contrasena", { actual, nueva }),
  actualizarPerfil: (data: { nombre: string; telefono: string }) =>
    apiClient.put("/auth/perfil", data),
  actualizarDni: (dni: string) => apiClient.put("/auth/dni", { dni }),
};

export const canchasApi = {
  getAll: (deporte?: string) =>
    apiClient.get(
      "/canchas" + (deporte ? `?deporte=${encodeURIComponent(deporte)}` : ""),
    ),
  getAllAdmin: () => apiClient.get("/canchas/admin/todas"),
  getById: (id: number) => apiClient.get(`/canchas/${id}`),
  getDisponibilidad: (id: number, fecha: string) =>
    apiClient.get(`/canchas/${id}/disponibilidad?fecha=${fecha}`),
  create: (data: any) => apiClient.post("/canchas", data),
  update: (id: number, data: any) => apiClient.put(`/canchas/${id}`, data),
  delete: (id: number) => apiClient.delete(`/canchas/${id}`),
};

export const reservasApi = {
  getMisReservas: () => apiClient.get("/reservas/mis-reservas"),
  getAll: (fecha?: string) =>
    apiClient.get("/reservas" + (fecha ? `?fecha=${fecha}` : "")),
  create: (data: { canchaId: number; fecha: string; hora: string }) =>
    apiClient.post("/reservas", data),
  getCancelacionInfo: (id: number) =>
    apiClient.get(`/reservas/${id}/cancelacion-info`),
  cancelar: (id: number, motivo?: string) =>
    apiClient.post(`/reservas/${id}/cancelar`, { motivo }),
  registrarInasistencia: (id: number) =>
    apiClient.put(`/reservas/${id}/inasistencia`),
  confirmarAsistencia: (id: number, saldoCobrado: boolean) =>
    apiClient.put(`/reservas/${id}/asistencia`, { saldoCobrado }),
  registrarSaldo: (id: number) => apiClient.put(`/reservas/${id}/saldo`),
};

export const torneosApi = {
  getAll: (estado?: string) =>
    apiClient.get("/torneos" + (estado ? `?estado=${estado}` : "")),
  getById: (id: number) => apiClient.get(`/torneos/${id}`),
  getTablaPosiciones: (id: number) =>
    apiClient.get(`/torneos/${id}/posiciones`),
  getFixture: (id: number) => apiClient.get(`/torneos/${id}/fixture`),
  create: (data: any) => apiClient.post("/torneos", data),
  generarFixture: (id: number, fechaInicio?: string) =>
    apiClient.post(`/torneos/${id}/generar-fixture`, { fechaInicio }),
  delete: (id: number) => apiClient.delete(`/torneos/${id}`),
  update: (id: number, data: any) => apiClient.put(`/torneos/${id}`, data),
  cancelar: (id: number, motivo?: string) =>
    apiClient.put(`/torneos/${id}/cancelar`, { motivo }),
  getEstadisticas: (id: number) => apiClient.get(`/torneos/${id}/estadisticas`),
};

export const equiposApi = {
  getAll: (torneoId?: number) =>
    apiClient.get("/equipos" + (torneoId ? `?torneoId=${torneoId}` : "")),
  getById: (id: number) => apiClient.get(`/equipos/${id}`),
  inscribir: (data: {
    torneoId: number;
    nombreEquipo: string;
    players?: any[];
  }) => apiClient.post("/equipos", data),
  invitar: (
    equipoId: number,
    data: { emailUsuario?: string; dni?: string; dorsal?: number },
  ) => apiClient.post(`/equipos/${equipoId}/invitar`, data),
  getMisInvitaciones: () => apiClient.get("/equipos/mis-invitaciones"),
  penalizar: (id: number, puntos: number, motivo: string) =>
    apiClient.put(`/equipos/${id}/penalizacion`, { puntos, motivo }),
  retirar: (id: number) => apiClient.delete(`/equipos/${id}`),
  getMisPartidos: () => apiClient.get("/equipos/mis-partidos"),
  quitarJugador: (id: number, jugadorId: number) =>
    apiClient.delete(`/equipos/${id}/jugadores/${jugadorId}`),
  getMisEstadisticas: () => apiClient.get("/equipos/mis-estadisticas"),
  getMisEquipos: () => apiClient.get("/equipos/mis-equipos"),
  buscarJugadorPorDni: (dni: string) =>
    apiClient.get(`/equipos/buscar-jugador/${encodeURIComponent(dni)}`),
  responderInvitacion: (
    equipoId: number | string,
    respuesta: "ACEPTADA" | "RECHAZADA",
  ) =>
    apiClient.post(`/equipos/invitaciones/${equipoId}/responder`, {
      respuesta,
      estado: respuesta,
    }),
};

export interface TarjetaResultadoDTO {
  jugadorId: number;
  equipoId: number;
  tipo: "AMARILLA" | "ROJA";
  minuto: number;
  motivo?: string;
}

export interface GoleadorResultadoDTO {
  jugadorId: number;
  equipoId: number;
  cantidad: number;
}

export const partidosApi = {
  getAll: (torneoId?: number, arbitroId?: number, fecha?: string) => {
    const params = new URLSearchParams();
    if (torneoId) params.append("torneoId", String(torneoId));
    if (arbitroId) params.append("arbitroId", String(arbitroId));
    if (fecha) params.append("fecha", fecha);
    const qs = params.toString();
    return apiClient.get("/partidos" + (qs ? `?${qs}` : ""));
  },
  getById: (id: number) => apiClient.get(`/partidos/${id}`),
  getMisPartidosArbitro: () => apiClient.get("/partidos/arbitro/mis-partidos"),
  registrarResultado: (
    id: number,
    data: {
      golesLocal: number;
      golesVisitante: number;
      observaciones?: string;
      tarjetas?: TarjetaResultadoDTO[];
      goleadores?: GoleadorResultadoDTO[];
    },
  ) => apiClient.put(`/partidos/${id}/resultado`, data),
  asignarArbitro: (id: number, arbitroId: number) =>
    apiClient.put(`/partidos/${id}/asignar-arbitro`, { arbitroId }),
  cambiarEstado: (id: number, estado: string) =>
    apiClient.put(`/partidos/${id}/estado`, { estado }),
  reprogramar: (
    id: number,
    data: { canchaId: number; fecha: string; hora: string },
  ) => apiClient.put(`/partidos/${id}/reprogramar`, data),
};

export const listaEsperaApi = {
  unirse: (data: { canchaId: number; fecha: string; hora: string }) =>
    apiClient.post("/lista-espera", data),
  getMisEspera: () => apiClient.get("/lista-espera/mis-esperas"),
  cancelar: (id: number) => apiClient.delete(`/lista-espera/${id}`),
};

export const notificacionesApi = {
  getMisNotificaciones: () => apiClient.get("/notificaciones"),
  marcarLeida: (id: number) => apiClient.put(`/notificaciones/${id}/leida`),
  marcarTodas: () => apiClient.put("/notificaciones/marcar-todas"),
};

export const sancionesApi = {
  getAll: () => apiClient.get("/sanciones"),
  anular: (id: number) => apiClient.delete(`/sanciones/${id}`),
  create: (data: {
    usuarioId: number;
    partidoId?: number;
    tipoSancion: string;
    descripcion: string;
  }) => apiClient.post("/sanciones", data),
};

export const reportesApi = {
  getDashboard: () => apiClient.get("/reportes/dashboard"),
  getAuditoria: (limite = 200) =>
    apiClient.get(`/reportes/auditoria?limite=${limite}`),
};

export const adminApi = {
  getClientes: () => apiClient.get("/admin/clientes"),
  levantarSuspension: (id: number) =>
    apiClient.put(`/admin/clientes/${id}/levantar-suspension`),
  getAdministradores: () => apiClient.get("/admin/administradores"),
  promoverUsuario: (email: string, rol?: string) =>
    apiClient.post("/admin/promover", { email, rol }),
  crearAdministrador: (data: {
    nombre: string;
    email: string;
    contrasena: string;
    dni: string;
    telefono?: string;
    rol?: string;
  }) => apiClient.post("/admin/crear-admin", data),
  revocarAdministrador: (id: number) =>
    apiClient.delete(`/admin/revocar/${id}`),
};
