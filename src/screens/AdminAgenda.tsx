import React, { useState, useMemo } from "react";
import "./AdminAgenda.css";
import {
  useComplejo,
  mapPartidoFromApi,
  type BookingItem,
  type FixtureMatch,
} from "../context/ComplejoContext";

import { partidosApi } from "../api/endpoints";
import { IconCalendar, IconCheck, IconAlert } from "../components/Icons";
import {
  getTodayBuenosAires,
  formatDateSpanish,
  fechaCorta,
} from "../utils/dateUtils";
import { useDialogo } from "../components/dialogoContext";
import { ALL_HOURS } from "../utils/horarios";
import { dinero } from "../utils/formato";
import type { SportType } from "../data/types";

const DEPORTES: SportType[] = [
  "Fútbol 5",
  "Fútbol 8",
  "Fútbol 11",
  "Pádel",
  "Tenis",
];

export const AdminAgenda: React.FC = () => {
  const {
    courts,
    bookings,
    userRole,
    refreshAllData,
    confirmarAsistencia,
    markAbsence,
    cancelBooking,
    registrarSaldo,
  } = useComplejo();

  const { preguntar } = useDialogo();

  // Filtros: fecha (hoy en Argentina) y un deporte por vez
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayBuenosAires(),
  );
  const [selectedSport, setSelectedSport] = useState<SportType>(DEPORTES[0]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [agendaFixtures, setAgendaFixtures] = useState<FixtureMatch[]>([]);
  const [estadoPartidos, setEstadoPartidos] = useState<
    "cargando" | "listo" | "error"
  >("cargando");
  const [toastMsg, setToastMsg] = useState<{
    text: string;
    type: "success" | "warn";
  } | null>(null);
  const notify = (text: string, type: "success" | "warn" = "warn") => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3800);
  };

  const cargarPartidosAgenda = React.useCallback(async () => {
    setEstadoPartidos("cargando");

    try {
      const data = await partidosApi.getAll();

      if (!Array.isArray(data)) {
        throw new Error("No se pudieron obtener los partidos");
      }

      setAgendaFixtures(data.map((p: any) => mapPartidoFromApi(p)));

      setEstadoPartidos("listo");
    } catch (error) {
      setEstadoPartidos("error");
      throw error;
    }
  }, []);

  React.useEffect(() => {
    cargarPartidosAgenda().catch((error) => {
      console.error("Error al cargar partidos de la agenda:", error);
      notify(
        "No se pudieron cargar los partidos de torneos en la agenda.",
        "warn",
      );
    });
  }, [cargarPartidosAgenda]);

  // Formato en español para el título
  const formattedSelectedDate = useMemo(
    () => formatDateSpanish(selectedDate),
    [selectedDate],
  );

  // Canchas del deporte elegido
  const filteredCourts = useMemo(
    () => courts.filter((c) => c.sport === selectedSport),
    [courts, selectedSport],
  );

  // Siempre se muestran todos los horarios de atención
  const displayedHours = ALL_HOURS;

  // Etiqueta de cada deporte en la lista, con la tarifa de sus canchas
  const etiquetaDeporte = (sport: SportType) => {
    const precios = courts
      .filter((court) => court.sport === sport)
      .map((court) => Number(court.pricePerHour))
      .filter((precio) => Number.isFinite(precio) && precio > 0);
    if (precios.length === 0) return sport;
    const desde = new Set(precios).size > 1 ? "desde " : "";
    return `${sport} (${desde}$${Math.min(...precios).toLocaleString("es-AR")}/h)`;
  };

  // Sincronización manual en vivo con MySQL
  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshAllData(userRole);
      await cargarPartidosAgenda();
      notify("Agenda actualizada.", "success");
    } catch (err: any) {
      notify("Error al sincronizar con el servidor.", "warn");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Confirmar asistencia en MySQL
  const handleConfirmAttendance = async (booking: BookingItem) => {
    const saldo = booking.remainingBalance.toLocaleString("es-AR");
    const respuesta = await preguntar({
      titulo: "Confirmar asistencia",
      mensaje: `${booking.clientName} asistió a su turno de ${booking.time} en ${booking.courtName}.`,
      casilla: `Se cobró el saldo del 70%: $${saldo}`,
      confirmar: "Confirmar asistencia",
    });
    if (!respuesta) return;
    try {
      await confirmarAsistencia(booking.id, respuesta.casilla);
      notify(
        `Asistencia confirmada para ${booking.clientName}. Se resetean inasistencias consecutivas.`,
        "success",
      );
    } catch (err: any) {
      notify(
        `Error al registrar asistencia: ${err?.message || "Error inesperado"}`,
        "warn",
      );
    }
  };

  // Registrar inasistencia en MySQL
  const handleMarkAbsent = async (booking: BookingItem) => {
    const respuesta = await preguntar({
      titulo: "Registrar inasistencia",
      mensaje: `${booking.clientName} no asistió a su turno de ${booking.time}. A la tercera falta consecutiva la cuenta se suspende por dos semanas.`,
      confirmar: "Registrar inasistencia",
      peligro: true,
    });
    if (!respuesta) return;
    try {
      const { suspended } = await markAbsence(booking.id);
      notify(
        suspended
          ? `Inasistencia registrada. ${booking.clientName} quedó con la cuenta suspendida.`
          : `Inasistencia registrada para ${booking.clientName}.`,
        "warn",
      );
    } catch (err: any) {
      notify(
        `Error al registrar inasistencia: ${err?.message || "Error inesperado"}`,
        "warn",
      );
    }
  };

  // Instante de inicio del turno, en horario argentino
  const inicioReserva = (booking: BookingItem) =>
    Date.parse(`${booking.date}T${booking.time.slice(0, 5)}:00-03:00`);

  const handleCobrarSaldo = async (booking: BookingItem) => {
    const respuesta = await preguntar({
      titulo: "Registrar cobro del saldo",
      mensaje: `${booking.clientName} abonó ${dinero(booking.remainingBalance)} en el complejo.`,
      confirmar: "Registrar cobro",
    });
    if (!respuesta) return;
    try {
      await registrarSaldo(booking.id);
      notify("Saldo registrado como cobrado.", "success");
    } catch (err: any) {
      notify(`No se pudo registrar el saldo: ${err?.message || ""}`, "warn");
    }
  };

  // Cancelación de una reserva por la administración
  const handleCancelBooking = async (booking: BookingItem) => {
    const respuesta = await preguntar({
      titulo: "Cancelar reserva",
      mensaje: `Reserva de ${booking.clientName} en ${booking.courtName}, ${fechaCorta(booking.date)} a las ${booking.time}. Al cancelarla el complejo, se le avisa al cliente y se le devuelve la seña.`,
      confirmar: "Cancelar reserva",
      peligro: true,
    });
    if (!respuesta) return;
    try {
      const { message } = await cancelBooking(booking.id);
      notify(message, "success");
    } catch (err: any) {
      notify(
        `Error al cancelar la reserva: ${err?.message || "Error inesperado"}`,
        "warn",
      );
    }
  };

  // Verificación de disponibilidad de cada celda
  const getSlotDetails = (courtId: string, hour: string) => {
    const cleanHour = hour.replace(" hs", "").trim();

    // 1. Torneo Oficial asignado a esta cancha y hora en MySQL (todos los torneos)
    const matchOnCourt = agendaFixtures.find(
      (m) =>
        !m.isFreeDate &&
        m.date === selectedDate &&
        m.time?.slice(0, 5) === cleanHour &&
        m.status !== "Suspendido" &&
        m.courtId === courtId,
    );

    if (matchOnCourt) {
      return {
        type: "tournament" as const,
        title: `🏆 ${matchOnCourt.homeTeam} vs ${matchOnCourt.awayTeam}`,
        subtitle: `${matchOnCourt.round || "Torneo Oficial"} • Árb: ${matchOnCourt.refereeName || "Sin designar"}`,
        match: matchOnCourt,
      };
    }

    // 2. Reserva registrada en MySQL para esta cancha y hora
    const bookingOnCourt = bookings.find(
      (b) =>
        b.date === selectedDate &&
        b.time?.slice(0, 5) === cleanHour &&
        b.courtId === courtId &&
        b.status !== "Cancelada",
    );

    if (bookingOnCourt) {
      return {
        type: "booking" as const,
        booking: bookingOnCourt,
        isAttended:
          bookingOnCourt.asistencia_confirmada === true ||
          bookingOnCourt.rawStatus === "FINALIZADA" ||
          bookingOnCourt.status === "Completada",
        isAbsent:
          bookingOnCourt.asistencia_confirmada === false ||
          bookingOnCourt.rawStatus === "INASISTENCIA",
      };
    }

    // 3. Celda libre y disponible
    return {
      type: "free" as const,
      title: "Disponible",
    };
  };

  // Métricas rápidas del día
  const dayStats = useMemo(() => {
    let bookedCount = 0;
    let tournamentCount = 0;
    let freeCount = 0;

    for (const court of filteredCourts) {
      for (const h of displayedHours) {
        const slot = getSlotDetails(court.id, h);
        if (slot.type === "booking") bookedCount++;
        else if (slot.type === "tournament") tournamentCount++;
        else freeCount++;
      }
    }
    return {
      bookedCount,
      tournamentCount,
      freeCount,
      total: filteredCourts.length * displayedHours.length,
    };
  }, [filteredCourts, displayedHours, selectedDate, bookings, agendaFixtures]);

  return (
    <div className="agenda-page">
      {toastMsg && (
        <div
          className={`agenda-toast ${toastMsg.type === "success" ? "agenda-toast--success" : "agenda-toast--warning"}`}
          role="status"
          aria-live="polite"
        >
          {toastMsg.type === "success" ? (
            <IconCheck size={18} />
          ) : (
            <IconAlert size={18} />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}

      <header className="agenda-header">
        <div className="agenda-header__intro">
          <div className="agenda-header__icon" aria-hidden="true">
            <IconCalendar size={24} />
          </div>
          <div>
            <span className="agenda-header__eyebrow">CENTRO DE CONTROL</span>
            <h1>Agenda de reservas</h1>
            <p>
              {formattedSelectedDate} · Consultá turnos, partidos y
              disponibilidad de las canchas.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="agenda-refresh"
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          title="Actualizar reservas y fixtures desde el servidor"
        >
          <svg
            className={`agenda-refresh__icon ${isRefreshing ? "is-spinning" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
            <path d="M8 16H3v5" />
          </svg>
          {isRefreshing ? "Actualizando..." : "Actualizar agenda"}
        </button>
      </header>

      <section className="agenda-stats" aria-label="Resumen de la agenda">
        <div className="agenda-stat">
          <span className="agenda-stat__label">Canchas</span>
          <strong>{filteredCourts.length}</strong>
          <span className="agenda-stat__foot">
            {displayedHours.length} horarios por cancha
          </span>
        </div>
        <div className="agenda-stat agenda-stat--reserved">
          <span className="agenda-stat__label">Reservas</span>
          <strong>
            {estadoPartidos === "listo" ? dayStats.bookedCount : "—"}
          </strong>
          <span className="agenda-stat__foot">
            Turnos ocupados por clientes
          </span>
        </div>
        <div className="agenda-stat agenda-stat--tournament">
          <span className="agenda-stat__label">Partidos oficiales</span>
          <strong>
            {estadoPartidos === "listo" ? dayStats.tournamentCount : "—"}
          </strong>
          <span className="agenda-stat__foot">En las canchas de la lista</span>
        </div>
        <div className="agenda-stat agenda-stat--free">
          <span className="agenda-stat__label">Horarios libres</span>
          <strong>
            {estadoPartidos === "listo" ? dayStats.freeCount : "—"}
          </strong>
          <span className="agenda-stat__foot">
            De {dayStats.total} turnos posibles
          </span>
        </div>
      </section>

      <section className="agenda-filters" aria-label="Filtros de agenda">
        <label className="agenda-field">
          <span className="agenda-field__label">Deporte</span>
          <select
            className="agenda-field__control"
            value={selectedSport}
            onChange={(e) => setSelectedSport(e.target.value as SportType)}
          >
            {DEPORTES.map((sport) => (
              <option key={sport} value={sport}>
                {etiquetaDeporte(sport)}
              </option>
            ))}
          </select>
        </label>
        <label className="agenda-field">
          <span className="agenda-field__label">Fecha</span>
          <input
            type="date"
            className="agenda-field__control"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
          />
        </label>
      </section>

      <section
        className="agenda-board"
        aria-label="Agenda por horario y cancha"
      >
        <div className="agenda-board__heading">
          <div>
            <h2>Disponibilidad por cancha</h2>
            <p>
              {selectedSport} · Reservas y partidos programados para la fecha
              elegida.
            </p>
          </div>
          <span className="agenda-board__date">{formattedSelectedDate}</span>
        </div>

        {estadoPartidos !== "listo" ? (
          <div
            className="agenda-board__empty"
            role={estadoPartidos === "error" ? "alert" : "status"}
          >
            {estadoPartidos === "cargando"
              ? "Consultando partidos. La disponibilidad se mostrará cuando finalice la carga."
              : "No se pudieron verificar los partidos. Presioná Actualizar agenda para reintentar."}
          </div>
        ) : filteredCourts.length === 0 ? (
          <div className="agenda-board__empty" role="status">
            No hay canchas para el deporte seleccionado.
          </div>
        ) : (
          <div
            className="agenda-board__scroll"
            tabIndex={0}
            aria-label="Tabla desplazable de turnos por cancha"
          >
            <table className="agenda-board__table">
              <thead>
                <tr>
                  <th scope="col" className="agenda-board__time-col">
                    HORARIO
                  </th>
                  {filteredCourts.map((court) => (
                    <th key={court.id} scope="col">
                      <span className="agenda-board__court-name">
                        {court.name}
                      </span>
                      <span className="agenda-board__court-meta">
                        {court.sport} · $
                        {court.pricePerHour.toLocaleString("es-AR")}/h
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayedHours.map((hour) => (
                  <tr key={hour}>
                    <th scope="row" className="agenda-board__time-col">
                      {hour}
                    </th>
                    {filteredCourts.map((court) => {
                      const slot = getSlotDetails(court.id, hour);
                      if (slot.type === "tournament") {
                        return (
                          <td key={court.id}>
                            <div className="agenda-slot agenda-slot--tournament">
                              <div className="agenda-slot__heading">
                                <strong title={slot.title}>{slot.title}</strong>
                                <span className="agenda-slot__badge">
                                  Torneo
                                </span>
                              </div>
                              <p>{slot.subtitle}</p>
                            </div>
                          </td>
                        );
                      }
                      if (slot.type === "booking") {
                        const booking = slot.booking;
                        return (
                          <td key={court.id}>
                            <div
                              className={`agenda-slot agenda-slot--booking ${slot.isAttended ? "is-attended" : slot.isAbsent ? "is-absent" : ""}`}
                            >
                              <div className="agenda-slot__heading">
                                <strong title={booking.clientName}>
                                  {booking.clientName}
                                </strong>
                                {slot.isAttended ? (
                                  <span className="agenda-slot__badge">
                                    Asistió
                                  </span>
                                ) : slot.isAbsent ? (
                                  <span className="agenda-slot__badge">
                                    Inasistencia
                                  </span>
                                ) : (
                                  <span className="agenda-slot__badge">
                                    Reserva
                                  </span>
                                )}
                              </div>
                              <p>
                                Reserva #{booking.id} · Seña $
                                {booking.depositPaid?.toLocaleString("es-AR") ??
                                  "—"}
                              </p>
                              {slot.isAttended && (
                                <div className="agenda-slot__actions">
                                  {booking.saldoAbonado ? (
                                    <p>Saldo cobrado</p>
                                  ) : (
                                    <button
                                      type="button"
                                      className="agenda-slot__action agenda-slot__action--present"
                                      onClick={() => handleCobrarSaldo(booking)}
                                    >
                                      Cobrar saldo $
                                      {booking.remainingBalance.toLocaleString(
                                        "es-AR",
                                      )}
                                    </button>
                                  )}
                                </div>
                              )}
                              {!slot.isAttended &&
                                !slot.isAbsent &&
                                inicioReserva(booking) <= Date.now() &&
                                inicioReserva(booking) + 3600000 >
                                  Date.now() && (
                                  <p>
                                    Turno en juego · la inasistencia se habilita
                                    al terminar
                                  </p>
                                )}
                              {!slot.isAttended && !slot.isAbsent && (
                                <div className="agenda-slot__actions">
                                  {inicioReserva(booking) > Date.now() && (
                                    <button
                                      type="button"
                                      className="agenda-slot__action agenda-slot__action--absent"
                                      onClick={() =>
                                        handleCancelBooking(booking)
                                      }
                                      title="Cancelar la reserva del cliente"
                                    >
                                      <IconAlert size={13} /> Cancelar
                                    </button>
                                  )}
                                  {inicioReserva(booking) <= Date.now() && (
                                  <button
                                    type="button"
                                    className="agenda-slot__action agenda-slot__action--present"
                                    onClick={() =>
                                      handleConfirmAttendance(booking)
                                    }
                                    title="Confirmar asistencia del cliente"
                                  >
                                    <IconCheck size={13} /> Asistió
                                  </button>
                                  )}
                                  {inicioReserva(booking) + 3600000 <=
                                    Date.now() && (
                                  <button
                                    type="button"
                                    className="agenda-slot__action agenda-slot__action--absent"
                                    onClick={() => handleMarkAbsent(booking)}
                                    title="Registrar inasistencia del cliente"
                                  >
                                    <IconAlert size={13} /> Inasistió
                                  </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      }
                      return (
                        <td key={court.id}>
                          <div className="agenda-slot agenda-slot--free">
                            <span>Disponible</span>
                            <span className="agenda-slot__free-label">
                              Libre
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminAgenda;
