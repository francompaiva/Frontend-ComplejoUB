import React, { useState, useEffect } from "react";
import { useComplejo } from "../context/ComplejoContext";
import {
  type SportType,
  type Tournament,
  type FixtureMatch,
  SQUAD_LIMITS,
} from "../data/mockData";
import { torneosApi } from "../api/endpoints";
import { estadoVisiblePartido } from "../utils/partidos";
import "./AdminTorneo.css";
import { createPortal } from "react-dom";
import { ALL_HOURS } from "../utils/horarios";
import { esDeporteDeSets } from "../utils/deportes";
import { getTodayBuenosAires, addDaysToDate } from "../utils/dateUtils";
import PenalizacionModal from "../components/PenalizacionModal";
import SancionesPanel from "../components/SancionesPanel";
import type { StandingRow } from "../data/mockData";

export interface AdminTorneoProps {
  onOpenInscripcion?: () => void;
}

export const AdminTorneo: React.FC<AdminTorneoProps> = ({
  onOpenInscripcion,
}) => {
  const {
    tournaments,
    fixtures,
    standings,
    referees,
    courts,
    createTournament,
    updateTournament,
    cancelTournament,
    deleteTournament,
    removeTeam,
    changeMatchStatus,
    refreshAllData,
    assignReferee,
    assignMatchSchedule,
    fetchTorneoData,
  } = useComplejo();

  const [activeTab, setActiveTab] = useState<
    "torneos" | "fixture" | "tabla" | "sanciones"
  >("torneos");
  const [selectedTorneoId, setSelectedTorneoId] = useState<string>("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isGeneratingFixture, setIsGeneratingFixture] = useState(false);
  const [fixtureSuccessMsg, setFixtureSuccessMsg] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (tournaments.length > 0) {
      const exists = tournaments.some((t) => t.id === selectedTorneoId);
      const defaultTorneo =
        tournaments.find((t) => t.status === "En curso") || tournaments[0];
      const targetId = exists ? selectedTorneoId : defaultTorneo.id;
      if (targetId !== selectedTorneoId) {
        setSelectedTorneoId(targetId);
      }
      fetchTorneoData(targetId);
    }
  }, [tournaments, selectedTorneoId, fetchTorneoData]);

  const handleGenerarFixture = async (torneoId: string) => {
    const numId = parseInt(torneoId.replace(/\D/g, ""), 10);
    if (isNaN(numId)) return;
    setIsGeneratingFixture(true);
    try {
      await torneosApi.generarFixture(numId);
      await refreshAllData();
      setFixtureSuccessMsg(
        "¡Fixture oficial generado! Los jugadores fueron notificados.",
      );
      setTimeout(() => setFixtureSuccessMsg(null), 4500);
    } catch (err: any) {
      alert(
        `Error al generar fixture: ${err?.message || "Verifica que el torneo tenga equipos inscriptos."}`,
      );
    } finally {
      setIsGeneratingFixture(false);
    }
  };

  // Deletion States (2-step confirmation)
  const [tournamentToDelete, setTournamentToDelete] =
    useState<Tournament | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteSuccessMsg, setDeleteSuccessMsg] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // La misma regla se utiliza en el aviso, botón y tooltip de eliminación.
  const isTournamentDeleteBlocked =
    tournamentToDelete !== null &&
    (tournamentToDelete.rawStatus !== "INSCRIPCION_ABIERTA" ||
      fixtures.some(
        (match: FixtureMatch) =>
          String(match.tournamentId) === String(tournamentToDelete.id),
      ));

  // Helper de fecha actual (YYYY-MM-DD)
  const getTodayString = getTodayBuenosAires;
  const manana = addDaysToDate(getTodayString(), 1);
  // Los equipos se inscriben hasta el día anterior al inicio.
  const inicioSugerido = () => addDaysToDate(getTodayString(), 14);
  const finSugerido = () => addDaysToDate(getTodayString(), 60);

  const obtenerFechaMinimaPartido = (torneoId: string): string => {
    const inicioTorneo =
      tournaments.find((t) => t.id === torneoId)?.startDate || "";

    const hoy = getTodayString();

    return inicioTorneo > hoy ? inicioTorneo : hoy;
  };

  // Formulario de Nuevo Torneo con Validaciones Estrictas de Fecha
  const [torneoEditado, setTorneoEditado] = useState<Tournament | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [actionMsg, setActionMsg] = useState<{
    text: string;
    ok: boolean;
  } | null>(null);
  const [equipoAPenalizar, setEquipoAPenalizar] = useState<StandingRow | null>(
    null,
  );
  const [tName, setTName] = useState("");
  const [tSport, setTSport] = useState<SportType>("Fútbol 5");
  const [tEntryFee, setTEntryFee] = useState(15000);
  const [tMatchFee, setTMatchFee] = useState(4000);
  const [tMaxTeams, setTMaxTeams] = useState(8);
  const [tStartDate, setTStartDate] = useState(inicioSugerido);
  const [tEndDate, setTEndDate] = useState(finSugerido);
  const [dateError, setDateError] = useState<string | null>(null);
  const [tPrize, setTPrize] = useState("$100.000 + Medallas y Trofeo Oficial");

  // Estados de Asignación Manual de Cancha y Horario en Fixture
  const [matchToSchedule, setMatchToSchedule] = useState<FixtureMatch | null>(
    null,
  );
  const [assignCourtId, setAssignCourtId] = useState<string>("");
  const [assignDate, setAssignDate] = useState<string>("");
  const [assignTime, setAssignTime] = useState<string>("19:00 hs");
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [scheduleSuccessMsg, setScheduleSuccessMsg] = useState<string | null>(
    null,
  );

  const normalizeSport = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  const handleSportChange = (s: SportType) => {
    setTSport(s);
    if (s === "Pádel") {
      setTEntryFee(8000);
      setTMatchFee(2500);
    } else if (s === "Tenis") {
      setTEntryFee(9000);
      setTMatchFee(3000);
    } else {
      setTEntryFee(16000);
      setTMatchFee(4500);
    }
  };

  const validateDates = (start: string, end: string): string | null => {
    const today = getTodayString();
    if (!start) return "La fecha de inicio del torneo es obligatoria.";
    if (start <= today) {
      return "La fecha de inicio debe ser posterior a hoy para que los equipos puedan inscribirse.";
    }
    if (!end) return "La fecha de fin del torneo es obligatoria.";
    if (end <= start) {
      return "La fecha de fin debe ser estrictamente posterior a la fecha de inicio.";
    }
    return null;
  };

  const abrirNuevoTorneo = () => {
    setTorneoEditado(null);
    setTName("");
    setTSport("Fútbol 5");
    setTEntryFee(15000);
    setTMatchFee(4000);
    setTMaxTeams(8);
    setTStartDate(inicioSugerido());
    setTEndDate(finSugerido());
    setTPrize("$100.000 + Medallas y Trofeo Oficial");
    setDateError(null);
    setIsCreateModalOpen(true);
  };

  const abrirEdicion = (t: Tournament) => {
    setTorneoEditado(t);
    setTName(t.name);
    setTSport(t.sport);
    setTEntryFee(t.entryFee);
    setTMatchFee(t.matchFee);
    setTMaxTeams(t.maxTeams);
    setTStartDate(t.startDate || "");
    setTEndDate(t.endDate || "");
    setTPrize(t.prize);
    setDateError(null);
    setIsCreateModalOpen(true);
  };

  const ejecutar = async (accion: () => Promise<void>, exito: string) => {
    if (isWorking) return;
    setIsWorking(true);
    setActionMsg(null);
    try {
      await accion();
      setActionMsg({ text: exito, ok: true });
    } catch (err: any) {
      setActionMsg({
        text: err?.message || "No se pudo completar la operación.",
        ok: false,
      });
    } finally {
      setIsWorking(false);
    }
  };

  const handleCancelTournament = (t: Tournament) => {
    const motivo = window.prompt(
      `Cancelar "${t.name}" suspende sus partidos pendientes y notifica a los jugadores. Indicá el motivo:`,
    );
    if (!motivo?.trim()) return;
    void ejecutar(
      () => cancelTournament(t.id, motivo.trim()),
      `El torneo "${t.name}" fue cancelado.`,
    );
  };

  const handleRemoveTeam = (teamId: string, teamName: string) => {
    if (
      !window.confirm(
        `¿Retirar a "${teamName}" del torneo? Se notificará a su capitán.`,
      )
    ) {
      return;
    }
    void ejecutar(() => removeTeam(teamId), `"${teamName}" fue retirado.`);
  };

  const handleChangeStatus = (m: FixtureMatch) => {
    const suspender = m.status !== "Suspendido";
    if (
      !window.confirm(
        `¿${suspender ? "Suspender" : "Reactivar"} el partido ${m.homeTeam} vs ${m.awayTeam}?`,
      )
    ) {
      return;
    }
    void ejecutar(
      () => changeMatchStatus(m.id, suspender ? "SUSPENDIDO" : "PROGRAMADO"),
      suspender ? "Partido suspendido." : "Partido reactivado.",
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;
    setDateError(null);

    if (!tName.trim()) {
      setDateError("El nombre del torneo es obligatorio.");
      return;
    }

    const err = validateDates(tStartDate, tEndDate);
    if (err) {
      setDateError(err);
      return;
    }

    const datesDisplay = `${tStartDate} al ${tEndDate}`;
    setIsCreating(true);

    try {
      const datos = {
        name: tName.trim(),
        sport: tSport,
        status: "Inscripciones abiertas" as const,
        entryFee: tEntryFee,
        matchFee: tMatchFee,
        maxTeams: tMaxTeams,
        dates: datesDisplay,
        startDate: tStartDate,
        endDate: tEndDate,
        prize: tPrize,
        format: "Liga (Todos contra todos)" as const,
      };
      if (torneoEditado) await updateTournament(torneoEditado.id, datos);
      else await createTournament(datos);

      setTName("");
      setDateError(null);
      setIsCreateModalOpen(false);
    } catch (createErr: any) {
      setDateError(
        createErr?.message ||
          "No se pudo guardar el torneo en el servidor. Intentá nuevamente.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const partidoTieneHorario = (match: FixtureMatch) =>
    Boolean(match.courtId && match.date && match.time);

  const esFinDeSemana = (fecha: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;

    const [anio, mes, dia] = fecha.split("-").map(Number);
    const fechaObj = new Date(anio, mes - 1, dia);

    return (
      fechaObj.getFullYear() === anio &&
      fechaObj.getMonth() === mes - 1 &&
      fechaObj.getDate() === dia &&
      (fechaObj.getDay() === 0 || fechaObj.getDay() === 6)
    );
  };

  const handleOpenScheduleModal = (match: FixtureMatch) => {
    if (match.status === "Disputado") return;

    setMatchToSchedule(match);
    setScheduleError(null);

    const curTorneo = tournaments.find((t) => t.id === selectedTorneoId);
    const sport = curTorneo?.sport || "Fútbol 5";

    // Canchas habilitadas que pertenecen al deporte del certamen
    const matchingCourts = courts.filter(
      (c) =>
        c.status === "activa" &&
        normalizeSport(c.sport) === normalizeSport(sport),
    );
    const defaultCourt =
      matchingCourts.find((c) => c.name === match.court) ||
      matchingCourts[0];
    setAssignCourtId(defaultCourt?.id ?? "");

    // Inicializar fecha al próximo sábado si no tiene
    let initDate = match.date;
    if (!initDate || initDate === "Hoy") {
      const now = new Date();
      const day = now.getDay();
      const diff = (6 - day + 7) % 7 || 7;
      now.setDate(now.getDate() + diff);
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      initDate = `${y}-${m}-${d}`;
    }

    const fechaMinima = obtenerFechaMinimaPartido(match.tournamentId);

    if (initDate < fechaMinima) {
      const [anio, mes, dia] = fechaMinima.split("-").map(Number);
      const fecha = new Date(anio, mes - 1, dia);

      // Buscar el primer sábado desde la fecha mínima.
      fecha.setDate(fecha.getDate() + ((6 - fecha.getDay() + 7) % 7));

      initDate = [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, "0"),
        String(fecha.getDate()).padStart(2, "0"),
      ].join("-");
    }

    setAssignDate(initDate);
    setAssignTime(match.time || "19:00 hs");
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchToSchedule) return;
    setScheduleError(null);

    const curTorneo = tournaments.find((t) => t.id === selectedTorneoId);

    // 1. Validar que la cancha pertenezca al deporte del torneo
    const selectedCourt = courts.find((c) => c.id === assignCourtId);
    if (!selectedCourt) {
      setScheduleError("Debe seleccionar una cancha válida del complejo.");
      return;
    }

    if (
      curTorneo &&
      normalizeSport(selectedCourt.sport) !== normalizeSport(curTorneo.sport)
    ) {
      setScheduleError(
        `La cancha asignada "${selectedCourt.name}" (${selectedCourt.sport}) no pertenece al deporte del certamen (${curTorneo.sport}).`,
      );
      return;
    }

    // 2. Validar que el día sea Sábado o Domingo
    if (!assignDate) {
      setScheduleError(
        "Debe seleccionar un día de fin de semana para el encuentro.",
      );
      return;
    }

    const fechaMinima = obtenerFechaMinimaPartido(matchToSchedule.tournamentId);

    if (assignDate < fechaMinima) {
      setScheduleError(
        `El partido no puede programarse antes del ${fechaMinima}.`,
      );
      return;
    }

    const [y, m, d] = assignDate.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dayOfWeek = dateObj.getDay(); // 0: Domingo, 6: Sábado
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      setScheduleError(
        "Los partidos de torneos de fin de semana deben programarse exclusivamente un día sábado o domingo.",
      );
      return;
    }

    // 3. Validar que no interfiera con otros partidos previamente programados
    const timeClean = assignTime.replace(" hs", "").trim().slice(0, 5);
    const conflict = fixtures.find(
      (f) =>
        f.id !== matchToSchedule.id &&
        (f.courtId === assignCourtId || f.court === selectedCourt.name) &&
        f.date === assignDate &&
        f.time.replace(" hs", "").trim().slice(0, 5) === timeClean &&
        f.courtId !== undefined,
    );

    if (conflict) {
      setScheduleError(
        `Interferencia horaria: La cancha "${selectedCourt.name}" ya se encuentra asignada al partido ${conflict.homeTeam} vs ${conflict.awayTeam} (${conflict.round}) para el día ${assignDate} a las ${assignTime}.`,
      );
      return;
    }

    setIsSavingSchedule(true);
    try {
      const res = await assignMatchSchedule(
        matchToSchedule.id,
        assignCourtId,
        selectedCourt.name,
        assignDate,
        assignTime,
      );

      if (!res.success) {
        setScheduleError(
          res.error || "Error al guardar la asignación del partido",
        );
        return;
      }

      setScheduleSuccessMsg(
        `¡Partido #${matchToSchedule.id} programado con éxito en ${selectedCourt.name} (${assignDate} a las ${assignTime})!`,
      );
      setTimeout(() => setScheduleSuccessMsg(null), 4000);
      setMatchToSchedule(null);
    } catch (err: any) {
      setScheduleError(err?.message || "Error al asignar cancha y horario.");
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleDeleteInitiate = (tournament: Tournament) => {
    setTournamentToDelete(tournament);
    setDeleteStep(1);
    setDeleteConfirmationText("");
    setDeleteError(null);
  };

  const handleCancelDelete = () => {
    setTournamentToDelete(null);
    setDeleteStep(1);
    setDeleteConfirmationText("");
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!tournamentToDelete || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);
    const deletedName = tournamentToDelete.name;

    try {
      await deleteTournament(tournamentToDelete.id);

      setDeleteSuccessMsg(
        `El torneo "${deletedName}" fue eliminado exitosamente.`,
      );
      setTimeout(() => setDeleteSuccessMsg(null), 4500);
      handleCancelDelete();
    } catch (err: any) {
      setDeleteError(
        err?.message ||
          "No es posible eliminar un torneo con partidos o historial deportivo.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const torneoConSets = esDeporteDeSets(
    tournaments.find((t) => t.id === selectedTorneoId)?.sport,
  );

  return (
    <div className="admin-torneo">
      {/* Header */}
      <div className="admin-torneo__header">
        <div>
          <div className="admin-torneo__inline-actions">
            <span className="admin-torneo__eyebrow">
              COMPETENCIAS · COMPLEJO UB
            </span>
            <h1 className="admin-torneo__title">Administración de Torneos</h1>
          </div>
          <p className="admin-torneo__subtitle">
            Modalidad Liga (todos contra todos), fixtures automáticos con fecha
            libre y tabla de posiciones.
          </p>
        </div>

        <div className="admin-torneo__inline-actions">
          {onOpenInscripcion && (
            <button
              type="button"
              onClick={onOpenInscripcion}
              className="admin-torneo__inscribe-button"
            >
              + Inscribir Equipo
            </button>
          )}

          <button
            type="button"
            onClick={abrirNuevoTorneo}
            className="admin-torneo__new-button"
          >
            <span>+</span>
            <span>Nuevo Torneo</span>
          </button>
        </div>
      </div>

      {/* Banner de confirmación de acción */}
      {deleteSuccessMsg && (
        <div className="admin-torneo__messages-div-008">
          <div className="admin-torneo__inline-actions">
            <span className="admin-torneo__messages-span-009">✅</span>
            <span className="admin-torneo__messages-span-010">
              {deleteSuccessMsg}
            </span>
          </div>
          <button
            onClick={() => setDeleteSuccessMsg(null)}
            className="admin-torneo__messages-element-011"
          >
            ✕
          </button>
        </div>
      )}

      {actionMsg && (
        <div
          className={
            actionMsg.ok ? "admin-torneo__messages-div-008" : "ub-form-error"
          }
          role="status"
        >
          <span>
            {actionMsg.ok ? "✅ " : "⚠️ "}
            {actionMsg.text}
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="admin-torneo__tabs">
        {[
          { id: "torneos", label: "Torneos" },
          { id: "fixture", label: "Fixture Oficial & Árbitros" },
          { id: "tabla", label: "Tabla de Posiciones Oficial" },
          { id: "sanciones", label: "Sanciones" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`admin-torneo__tab ${activeTab === tab.id ? "is-active" : ""}`}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 4: SANCIONES */}
      {activeTab === "sanciones" && (
        <SancionesPanel tournaments={tournaments} />
      )}

      {/* TAB 1: TORNEOS */}
      {activeTab === "torneos" && (
        <>
          {tournaments.length === 0 ? (
            <div className="admin-torneo__list-div-013">
              <h3 className="admin-torneo__list-h3-015">
                No hay torneos registrados actualmente
              </h3>
              <p className="admin-torneo__list-p-016">
                No se encontraron torneos activos en el complejo. Puedes dar de
                alta uno nuevo haciendo clic en "+ Nuevo Torneo".
              </p>
              <button
                type="button"
                onClick={abrirNuevoTorneo}
                className="admin-torneo__list-element-017"
              >
                + Crear Primer Torneo
              </button>
            </div>
          ) : (
            <div className="admin-torneo__list-grid">
              {tournaments.map((t) => (
                <div key={t.id} className="admin-torneo__card">
                  <div>
                    <div className="admin-torneo__list-div-020">
                      <div>
                        <span className="admin-torneo__list-span-021">
                          {t.sport} • {t.format}
                        </span>
                        <h3 className="admin-torneo__list-h3-022">{t.name}</h3>
                      </div>

                      <div className="admin-torneo__inline-actions">
                        <span className="admin-torneo__status">{t.status}</span>
                        {t.rawStatus === "INSCRIPCION_ABIERTA" && (
                          <button
                            type="button"
                            onClick={() => abrirEdicion(t)}
                            className="ub-chip-button"
                          >
                            Editar
                          </button>
                        )}
                        {t.rawStatus === "EN_CURSO" && (
                          <button
                            type="button"
                            disabled={isWorking}
                            onClick={() => handleCancelTournament(t)}
                            className="ub-chip-button ub-chip-button--warning"
                          >
                            Cancelar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteInitiate(t)}
                          className="admin-torneo__remove-button"
                          title={`Eliminar torneo "${t.name}"`}
                        >
                          <span>X</span>
                          <span className="admin-torneo__list-span-025">
                            Eliminar
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="admin-torneo__card-metrics">
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Inscripción por equipo:
                        </span>
                        <span className="admin-torneo__list-span-028">
                          ${t.entryFee.toLocaleString("es-AR")}
                        </span>
                      </div>
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Arancel por partido:
                        </span>
                        <span className="admin-torneo__list-span-028">
                          ${t.matchFee.toLocaleString("es-AR")}
                        </span>
                      </div>
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Cupo de equipos:
                        </span>
                        <span className="admin-torneo__list-span-029">
                          {(t.registeredTeams || []).length} / {t.maxTeams || 8}{" "}
                          inscriptos
                        </span>
                      </div>
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Límites de plantel:
                        </span>
                        <span className="admin-torneo__list-span-030">
                          {t.minPlayers ?? SQUAD_LIMITS[t.sport]?.min} a{" "}
                          {t.maxPlayers ?? SQUAD_LIMITS[t.sport]?.max} jugadores
                        </span>
                      </div>
                    </div>

                    <p className="admin-torneo__list-p-031">
                      <span>
                        <strong>Premio:</strong> {t.prize}
                      </span>
                    </p>
                  </div>

                  {/* Inscribed teams list preview */}
                  <div className="admin-torneo__list-div-032">
                    <span className="admin-torneo__list-span-033">
                      Equipos en competencia ({(t.registeredTeams || []).length}
                      )
                    </span>
                    <div className="admin-torneo__list-div-034">
                      {(t.registeredTeams || []).length > 0 ? (
                        (t.registeredTeams || []).map((team) => (
                          <span
                            key={team.id}
                            className="admin-torneo__list-span-035"
                          >
                            {team.name} ({team.confirmedCount ?? 0}/
                            {team.playersCount} confirmados)
                            {t.rawStatus === "INSCRIPCION_ABIERTA" && (
                              <button
                                type="button"
                                className="ub-inline-remove"
                                disabled={isWorking}
                                onClick={() =>
                                  handleRemoveTeam(team.id, team.name)
                                }
                                title={`Retirar a ${team.name}`}
                                aria-label={`Retirar a ${team.name}`}
                              >
                                ✕
                              </button>
                            )}
                          </span>
                        ))
                      ) : (
                        <span className="admin-torneo__list-span-036">
                          Sin equipos inscriptos aún
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: FIXTURE OFICIAL */}
      {activeTab === "fixture" && (
        <div className="admin-torneo__fixture-panel">
          {fixtureSuccessMsg && (
            <div className="admin-torneo__messages-div-008">
              <span>✅ {fixtureSuccessMsg}</span>
              <button
                onClick={() => setFixtureSuccessMsg(null)}
                className="admin-torneo__fixture-element-038"
              >
                ✕
              </button>
            </div>
          )}

          {scheduleSuccessMsg && (
            <div className="admin-torneo__messages-div-008">
              <span>✅ {scheduleSuccessMsg}</span>
              <button
                onClick={() => setScheduleSuccessMsg(null)}
                className="admin-torneo__fixture-element-038"
              >
                ✕
              </button>
            </div>
          )}

          <div className="admin-torneo__fixture-div-039">
            <div>
              <h3 className="admin-torneo__fixture-h3-040">
                Fixture del Torneo Liga Todos Contra Todos
              </h3>
              <p className="admin-torneo__fixture-p-041">
                Generado automáticamente con asignación de canchas y rotación de
                fechas libres.
              </p>
            </div>

            <div className="admin-torneo__fixture-div-042">
              <div className="admin-torneo__inline-actions">
                <label className="admin-torneo__fixture-label-043">
                  Torneo:
                </label>
                <select
                  value={selectedTorneoId}
                  onChange={(e) => setSelectedTorneoId(e.target.value)}
                  className="admin-torneo__fixture-element-044"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.sport})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={
                  isGeneratingFixture ||
                  tournaments.find((t) => t.id === selectedTorneoId)
                    ?.rawStatus !== "INSCRIPCION_ABIERTA"
                }
                onClick={() => handleGenerarFixture(selectedTorneoId)}
                className="admin-torneo__fixture-element-045"
              >
                <span>
                  {isGeneratingFixture
                    ? "Generando..."
                    : "Generar Fixture Oficial"}
                </span>
              </button>

              <span className="admin-torneo__fixture-span-046">
                Total: {fixtures.length} partidos
              </span>
            </div>
          </div>

          <div className="admin-torneo__fixture-grid">
            {fixtures.map((m) => (
              <div
                key={m.id}
                className={`admin-torneo__fixture-card ${m.isFreeDate ? "is-bye" : ""}`}
              >
                <div className="admin-torneo__fixture-div-048">
                  <span className="admin-torneo__fixture-span-049">
                    {m.round}
                  </span>
                  <span
                    className={`admin-torneo__fixture-status ${m.status === "Disputado" ? "is-played" : m.isFreeDate ? "is-bye" : "is-upcoming"}`}
                  >
                    {m.isFreeDate ? "Fecha Libre" : estadoVisiblePartido(m)}
                  </span>
                </div>

                {m.isFreeDate ? (
                  <div className="admin-torneo__fixture-div-050">
                    <span className="admin-torneo__fixture-span-051">
                      Equipo con Fecha Libre: {m.freeTeamName}
                    </span>
                    <p className="admin-torneo__fixture-p-052">
                      Asignada de forma rotativa por cantidad impar de equipos
                      participantes.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="admin-torneo__fixture-div-053">
                      <span className="admin-torneo__fixture-span-054">
                        {m.homeTeam}
                      </span>
                      {m.status === "Disputado" ? (
                        <span className="admin-torneo__fixture-span-055">
                          {m.homeScore} - {m.awayScore}
                        </span>
                      ) : (
                        <span className="admin-torneo__fixture-span-056">
                          VS
                        </span>
                      )}
                      <span className="admin-torneo__fixture-span-054">
                        {m.awayTeam}
                      </span>
                    </div>

                    <div className="admin-torneo__fixture-div-057">
                      <span>{m.court}</span>
                      <span>
                        {m.date} {m.time ? `• ${m.time}` : ""}
                      </span>
                    </div>
                  </div>
                )}

                {!m.isFreeDate && (
                  <div className="admin-torneo__fixture-div-058">
                    <div className="admin-torneo__fixture-div-059">
                      <span className="admin-torneo__fixture-span-060">
                        Árbitro:{" "}
                        <strong className="admin-torneo__fixture-strong-061">
                          {m.refereeName || "Sin designar"}
                        </strong>
                      </span>

                      {/* Quick Referee Assignment */}
                      <select
                        value={m.refereeId ? String(m.refereeId) : ""}
                        onChange={(e) => {
                          const id = e.target.value;
                          if (id) {
                            void ejecutar(
                              () => assignReferee(m.id, id),
                              "Árbitro designado y notificado.",
                            );
                          }
                        }}
                        className="admin-torneo__fixture-element-062"
                        disabled={isWorking || m.status === "Disputado"}
                      >
                        <option value="">Designar árbitro...</option>
                        {referees.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.badgeNumber})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="admin-torneo__fixture-div-063">
                      {m.status === "Disputado" ? (
                        <div className="admin-torneo__fixture-locked">
                          Partido disputado · Programación cerrada
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenScheduleModal(m)}
                          className="admin-torneo__fixture-element-064"
                          title={
                            partidoTieneHorario(m)
                              ? "Modificar la programación del partido"
                              : "Asignar cancha, día y horario"
                          }
                        >
                          {partidoTieneHorario(m)
                            ? "Reprogramar Partido"
                            : "Programar Partido"}
                        </button>
                      )}
                      {m.status !== "Disputado" && (
                        <button
                          type="button"
                          disabled={isWorking}
                          onClick={() => handleChangeStatus(m)}
                          className={`ub-chip-button${m.status === "Suspendido" ? "" : " ub-chip-button--warning"}`}
                        >
                          {m.status === "Suspendido" ? "Reactivar" : "Suspender"}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TABLA DE POSICIONES */}
      {activeTab === "tabla" && (
        <div className="admin-torneo__standings-panel">
          <div className="admin-torneo__standings-div-066">
            <div>
              <h3 className="admin-torneo__list-h3-015">
                Tabla Oficial de Posiciones
              </h3>
              <p className="admin-torneo__standings-p-067">
                Criterio: Puntos &gt; Diferencia de{" "}
                {torneoConSets ? "Sets" : "Goles"} &gt;{" "}
                {torneoConSets ? "Sets" : "Goles"} a Favor
              </p>
            </div>
            <div className="admin-torneo__standings-div-068">
              <div className="admin-torneo__inline-actions">
                <label className="admin-torneo__fixture-label-043">
                  Torneo:
                </label>
                <select
                  value={selectedTorneoId}
                  onChange={(e) => setSelectedTorneoId(e.target.value)}
                  className="admin-torneo__fixture-element-044"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.sport})
                    </option>
                  ))}
                </select>
              </div>
              <span className="admin-torneo__standings-span-069">
                Actualización automática
              </span>
            </div>
          </div>

          <div className="admin-torneo__standings-div-070">
            <table className="admin-torneo__standings-table">
              <thead>
                <tr className="admin-torneo__standings-tr-072">
                  <th className="admin-torneo__standings-th-073">POS</th>
                  <th className="admin-torneo__standings-th-074">EQUIPO</th>
                  <th className="admin-torneo__standings-th-075">PJ</th>
                  <th className="admin-torneo__standings-th-075">PG</th>
                  <th className="admin-torneo__standings-th-075">PE</th>
                  <th className="admin-torneo__standings-th-075">PP</th>
                  <th className="admin-torneo__standings-th-075">
                    {torneoConSets ? "SF" : "GF"}
                  </th>
                  <th className="admin-torneo__standings-th-075">
                    {torneoConSets ? "SC" : "GC"}
                  </th>
                  <th className="admin-torneo__standings-th-075">DIF</th>
                  <th className="admin-torneo__standings-th-075">PEN</th>
                  <th className="admin-torneo__standings-th-076">PTS</th>
                </tr>
              </thead>
              <tbody className="admin-torneo__standings-tbody-077">
                {standings.map((s, idx) => {
                  const dif = s.gf - s.gc;
                  return (
                    <tr
                      key={s.team}
                      className={`admin-torneo__standing-row ${idx === 0 ? "is-leader" : ""}`}
                    >
                      <td className="admin-torneo__standings-td-078">
                        {s.pos}°
                      </td>
                      <td className="admin-torneo__standings-td-079">
                        {s.team}
                      </td>
                      <td className="admin-torneo__standings-td-080">{s.pj}</td>
                      <td className="admin-torneo__standings-td-080">{s.pg}</td>
                      <td className="admin-torneo__standings-td-080">{s.pe}</td>
                      <td className="admin-torneo__standings-td-080">{s.pp}</td>
                      <td className="admin-torneo__standings-td-080">{s.gf}</td>
                      <td className="admin-torneo__standings-td-080">{s.gc}</td>
                      <td
                        className={`admin-torneo__goal-diff ${dif > 0 ? "is-positive" : dif < 0 ? "is-negative" : "is-neutral"}`}
                      >
                        {dif > 0 ? `+${dif}` : dif}
                      </td>
                      <td className="admin-torneo__standings-td-080">
                        <button
                          type="button"
                          className="ub-chip-button ub-chip-button--warning"
                          onClick={() => setEquipoAPenalizar(s)}
                          title={`Penalizar a ${s.team}`}
                        >
                          {s.penalty ? `-${s.penalty}` : "Penalizar"}
                        </button>
                      </td>
                      <td className="admin-torneo__standings-td-081">
                        {s.pts}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Crear Torneo */}
      {isCreateModalOpen &&
        createPortal(
          <div
            className="ub-modal-backdrop"
            onClick={(e) =>
              e.target === e.currentTarget && setIsCreateModalOpen(false)
            }
          >
            <div className="ub-modal-panel admin-torneo__modal">
              <div className="admin-torneo__modal-header">
                <h3 className="admin-torneo__fixture-h3-040">
                  {torneoEditado ? "Editar Torneo" : "Crear Nuevo Torneo"}
                </h3>
                <button
                  onClick={() => setIsCreateModalOpen(false)}
                  className="admin-torneo__create-element-085"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={handleCreate}
                className="admin-torneo__form-stack"
              >
                <div>
                  <label className="admin-torneo__field-label">
                    Nombre del Torneo
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Torneo Clausura Pádel 2026"
                    value={tName}
                    onChange={(e) => setTName(e.target.value)}
                    className="admin-torneo__create-element-088"
                  />
                </div>

                <div className="admin-torneo__form-grid">
                  <div>
                    <label className="admin-torneo__field-label">Deporte</label>
                    <select
                      value={tSport}
                      disabled={torneoEditado !== null}
                      onChange={(e) =>
                        handleSportChange(e.target.value as SportType)
                      }
                      className="admin-torneo__field-control"
                    >
                      <option value="Fútbol 5">Fútbol 5</option>
                      <option value="Fútbol 8">Fútbol 8</option>
                      <option value="Fútbol 11">Fútbol 11</option>
                      <option value="Pádel">Pádel</option>
                      <option value="Tenis">Tenis</option>
                    </select>
                  </div>

                  <div>
                    <label className="admin-torneo__field-label">
                      Cupo Máximo Equipos
                    </label>
                    <input
                      type="number"
                      min="2"
                      max="32"
                      value={tMaxTeams}
                      onChange={(e) =>
                        setTMaxTeams(parseInt(e.target.value) || 0)
                      }
                      className="admin-torneo__field-control"
                    />
                  </div>
                </div>

                <div className="admin-torneo__form-grid">
                  <div>
                    <label className="admin-torneo__field-label">
                      Costo Inscripción / Equipo
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={tEntryFee}
                      onChange={(e) =>
                        setTEntryFee(parseInt(e.target.value) || 0)
                      }
                      className="admin-torneo__field-control"
                    />
                  </div>

                  <div>
                    <label className="admin-torneo__field-label">
                      Valor por Partido Disputado
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={tMatchFee}
                      onChange={(e) =>
                        setTMatchFee(parseInt(e.target.value) || 0)
                      }
                      className="admin-torneo__field-control"
                    />
                  </div>
                </div>

                {dateError && (
                  <div className="admin-torneo__create-div-091">
                    <div className="admin-torneo__create-div-093">
                      {dateError}
                    </div>
                  </div>
                )}

                <div className="admin-torneo__form-grid">
                  <div>
                    <label className="admin-torneo__field-label">
                      Fecha de Inicio *
                    </label>
                    <input
                      type="date"
                      required
                      min={manana}
                      value={tStartDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTStartDate(val);
                        setDateError(validateDates(val, tEndDate));
                      }}
                      className={`admin-torneo__date-control ${tStartDate && tStartDate <= getTodayString() ? "is-invalid" : ""}`}
                    />
                    <span className="admin-torneo__create-span-094">
                      Debe ser posterior a hoy: las inscripciones cierran ese día
                    </span>
                  </div>

                  <div>
                    <label className="admin-torneo__field-label">
                      Fecha de Finalización *
                    </label>
                    <input
                      type="date"
                      required
                      min={tStartDate || getTodayString()}
                      value={tEndDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTEndDate(val);
                        setDateError(validateDates(tStartDate, val));
                      }}
                      className={`admin-torneo__date-control ${tEndDate && tEndDate <= tStartDate ? "is-invalid" : ""}`}
                    />
                    <span className="admin-torneo__create-span-094">
                      Debe ser estrictamente posterior al inicio
                    </span>
                  </div>
                </div>

                <div>
                  <label className="admin-torneo__field-label">
                    Premios y Distinciones
                  </label>
                  <input
                    type="text"
                    value={tPrize}
                    onChange={(e) => setTPrize(e.target.value)}
                    className="admin-torneo__create-element-095"
                  />
                </div>

                <div className="admin-torneo__create-div-096">
                  * Modalidad fija: <strong>Liga (todos contra todos)</strong>{" "}
                  con generación automática de cruces y fecha libre si la
                  cantidad de equipos es impar.
                </div>

                <div className="admin-torneo__form-actions">
                  <button
                    type="button"
                    disabled={isCreating}
                    onClick={() => setIsCreateModalOpen(false)}
                    className="admin-torneo__cancel"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isCreating ||
                      Boolean(dateError) ||
                      !tStartDate ||
                      !tEndDate ||
                      tStartDate <= getTodayString() ||
                      tEndDate <= tStartDate
                    }
                    className="admin-torneo__submit"
                  >
                    {isCreating
                      ? "Guardando..."
                      : torneoEditado
                        ? "Guardar Cambios"
                        : "Confirmar y Crear Torneo"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {equipoAPenalizar && (
        <PenalizacionModal
          equipo={equipoAPenalizar}
          onClose={() => setEquipoAPenalizar(null)}
        />
      )}

      {/* Modal: Asignación Manual de Cancha, Día y Horario para Partido */}
      {matchToSchedule &&
        createPortal(
          <div
            className="ub-modal-backdrop"
            onClick={(e) =>
              e.target === e.currentTarget &&
              !isSavingSchedule &&
              setMatchToSchedule(null)
            }
          >
            <div className="ub-modal-panel admin-torneo__modal">
              <div className="admin-torneo__modal-header">
                <div className="admin-torneo__schedule-div-102">
                  <div>
                    <h3 className="admin-torneo__list-h3-015">
                      Programación Manual de Partido
                    </h3>
                    <span className="admin-torneo__schedule-span-104">
                      {matchToSchedule.round} • Torneo de Fin de Semana
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMatchToSchedule(null)}
                  disabled={isSavingSchedule}
                  className="admin-torneo__schedule-element-105"
                >
                  ✕
                </button>
              </div>

              {/* Partido a Programar Resumen */}
              <div className="admin-torneo__schedule-div-106">
                <div>
                  <span className="admin-torneo__schedule-span-107">
                    Cruce de Equipos
                  </span>
                  <span className="admin-torneo__schedule-span-108">
                    {matchToSchedule.homeTeam}{" "}
                    <span className="admin-torneo__schedule-span-109">vs</span>{" "}
                    {matchToSchedule.awayTeam}
                  </span>
                </div>
                <div className="admin-torneo__schedule-div-110">
                  <span className="admin-torneo__schedule-span-111">
                    Deporte del Torneo
                  </span>
                  <span className="admin-torneo__schedule-span-112">
                    {tournaments.find((t) => t.id === selectedTorneoId)
                      ?.sport || "Fútbol 5"}
                  </span>
                </div>
              </div>

              <form
                onSubmit={handleSaveSchedule}
                className="admin-torneo__form-stack"
              >
                {/* Seleccionar Cancha */}
                <div>
                  <div className="admin-torneo__schedule-div-114">
                    <label className="admin-torneo__schedule-label-115">
                      Cancha Específica *
                    </label>
                    <span className="admin-torneo__schedule-span-116">
                      Filtrada por deporte (
                      {
                        tournaments.find((t) => t.id === selectedTorneoId)
                          ?.sport
                      }
                      )
                    </span>
                  </div>
                  <select
                    value={assignCourtId}
                    onChange={(e) => {
                      setAssignCourtId(e.target.value);
                      setScheduleError(null);
                    }}
                    className="admin-torneo__field-control"
                  >
                    {courts
                      .filter((c) => {
                        const curTorneo = tournaments.find(
                          (t) => t.id === selectedTorneoId,
                        );
                        return (
                          !curTorneo ||
                          normalizeSport(c.sport) ===
                            normalizeSport(curTorneo.sport)
                        );
                      })
                      .map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                          disabled={c.status !== "activa"}
                        >
                          {c.name} — {c.sport} ({c.surface}){" "}
                          {c.status !== "activa"
                            ? "⚠️ Mantenimiento"
                            : "✓ Activa"}
                        </option>
                      ))}
                    {courts.filter((c) => {
                      const curTorneo = tournaments.find(
                        (t) => t.id === selectedTorneoId,
                      );
                      return (
                        curTorneo &&
                        normalizeSport(c.sport) !==
                          normalizeSport(curTorneo.sport)
                      );
                    }).length > 0 && (
                      <optgroup label="Otras canchas (Deporte incompatible)">
                        {courts
                          .filter((c) => {
                            const curTorneo = tournaments.find(
                              (t) => t.id === selectedTorneoId,
                            );
                            return (
                              curTorneo &&
                              normalizeSport(c.sport) !==
                                normalizeSport(curTorneo.sport)
                            );
                          })
                          .map((c) => (
                            <option key={c.id} value={c.id} disabled>
                              {c.name} ({c.sport}) - Incompatible
                            </option>
                          ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                {/* Día (Sábado o Domingo) */}
                <div>
                  <div className="admin-torneo__schedule-div-114">
                    <label className="admin-torneo__schedule-label-115">
                      Día del Encuentro (Sábado o Domingo) *
                    </label>
                    {assignDate &&
                      (() => {
                        const [y, m, d] = assignDate.split("-").map(Number);
                        const dt = new Date(y, m - 1, d);
                        const dayIdx = dt.getDay();
                        const isWeekend = dayIdx === 0 || dayIdx === 6;
                        const dayName = [
                          "Domingo",
                          "Lunes",
                          "Martes",
                          "Miércoles",
                          "Jueves",
                          "Viernes",
                          "Sábado",
                        ][dayIdx];
                        return (
                          <span
                            className={`admin-torneo__weekend ${isWeekend ? "is-valid" : "is-invalid"}`}
                          >
                            {isWeekend ? "" : "⚠️ "}
                            {dayName}
                            {isWeekend
                              ? " ✓ Fin de semana válido"
                              : " Inválido (Debe ser Sáb o Dom)"}
                          </span>
                        );
                      })()}
                  </div>
                  <input
                    type="date"
                    required
                    min={obtenerFechaMinimaPartido(
                      matchToSchedule.tournamentId,
                    )}
                    value={assignDate}
                    onChange={(e) => {
                      setAssignDate(e.target.value);
                      setScheduleError(null);
                    }}
                    className="admin-torneo__field-control"
                  />
                  <span className="admin-torneo__schedule-span-117">
                    Regla de certamen: Los torneos se disputan únicamente los
                    días sábados o domingos.
                  </span>
                </div>

                {/* Rango Horario */}
                <div>
                  <label className="admin-torneo__field-label">
                    Rango Horario *
                  </label>
                  <select
                    value={assignTime}
                    onChange={(e) => {
                      setAssignTime(e.target.value);
                      setScheduleError(null);
                    }}
                    className="admin-torneo__field-control"
                  >
                    {ALL_HOURS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-torneo__schedule-div-118">
                  * El sistema valida automáticamente que la cancha pertenezca
                  al deporte del torneo y previene interferencias horarias con
                  otros encuentros programados.
                </div>

                {scheduleError && (
                  <p className="admin-torneo__schedule-error" role="alert">
                    {scheduleError}
                  </p>
                )}

                <div className="admin-torneo__form-actions">
                  <button
                    type="button"
                    onClick={() => setMatchToSchedule(null)}
                    disabled={isSavingSchedule}
                    className="admin-torneo__schedule-element-119"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingSchedule || !esFinDeSemana(assignDate)}
                    className="admin-torneo__schedule-element-120"
                  >
                    {isSavingSchedule ? (
                      <>
                        <span className="admin-torneo__schedule-span-121" />
                        <span>Verificando y Guardando...</span>
                      </>
                    ) : partidoTieneHorario(matchToSchedule) ? (
                      "Guardar Reprogramación"
                    ) : (
                      "Confirmar Programación"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal: Confirmación de Eliminación en Dos Pantallas */}
      {tournamentToDelete &&
        createPortal(
          <div
            className="ub-modal-backdrop"
            onClick={(e) =>
              e.target === e.currentTarget && handleCancelDelete()
            }
          >
            <div className="ub-modal-panel admin-torneo__modal admin-torneo__modal--danger">
              {/* Header / Stepper */}
              <div className="admin-torneo__modal-header">
                <div className="admin-torneo__schedule-div-102">
                  <div>
                    <h3 className="admin-torneo__list-h3-015">
                      {deleteStep === 1
                        ? "Eliminar Torneo — Advertencia"
                        : "Confirmación "}
                    </h3>
                    <span className="admin-torneo__schedule-span-104">
                      Pantalla de confirmación {deleteStep} de 2
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancelDelete}
                  className="admin-torneo__delete-element-123"
                  aria-label="Cerrar modal"
                >
                  ✕
                </button>
              </div>

              {/* Stepper Visual Indicator */}
              <div className="admin-torneo__delete-div-124">
                <div
                  className={`admin-torneo__delete-step ${deleteStep === 1 ? "is-warning" : "is-complete"}`}
                >
                  <span> Advertencia</span>
                </div>
                <div
                  className={`admin-torneo__delete-step ${deleteStep === 2 ? "is-danger" : "is-pending"}`}
                >
                  <span>Confirmación Final</span>
                </div>
              </div>

              {/* PANTALLA 1: Advertencia e Impacto */}
              {deleteStep === 1 && (
                <div className="admin-torneo__form-stack">
                  <div className="admin-torneo__delete-div-125">
                    <span className="admin-torneo__delete-span-126">
                      {tournamentToDelete.sport} • {tournamentToDelete.format}
                    </span>
                    <h4 className="admin-torneo__delete-h4-127">
                      {tournamentToDelete.name}
                    </h4>

                    <div className="admin-torneo__delete-div-128">
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Estado del certamen:
                        </span>
                        <span className="admin-torneo__delete-span-129">
                          {tournamentToDelete.status}
                        </span>
                      </div>
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Equipos inscriptos:
                        </span>
                        <span className="admin-torneo__delete-span-130">
                          {(tournamentToDelete.registeredTeams || []).length} /{" "}
                          {tournamentToDelete.maxTeams || 8}
                        </span>
                      </div>
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Inscripción por equipo:
                        </span>
                        <span className="admin-torneo__delete-span-131">
                          ${tournamentToDelete.entryFee.toLocaleString("es-AR")}
                        </span>
                      </div>
                      <div>
                        <span className="admin-torneo__list-span-027">
                          Arancel por partido:
                        </span>
                        <span className="admin-torneo__delete-span-131">
                          ${tournamentToDelete.matchFee.toLocaleString("es-AR")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isTournamentDeleteBlocked ? (
                    <div className="admin-torneo__delete-div-132">
                      <div className="admin-torneo__create-div-093">
                        <strong className="admin-torneo__delete-strong-133">
                          Historial Deportivo Protegido:
                        </strong>{" "}
                        Este certamen ya posee un fixture generado, partidos en
                        curso o historial deportivo registrado.
                        <p className="admin-torneo__delete-p-134">
                          Por reglas de integridad del complejo, no es posible
                          eliminarlo físicamente. Debe mantenerse archivado o
                          marcarse como Finalizado para preservar las
                          estadísticas y registros deportivos.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="admin-torneo__delete-div-135">
                      <div className="admin-torneo__create-div-093">
                        <strong>Atención Administrador:</strong> Esta acción
                        dará de baja el torneo de forma definitiva. Solo es
                        posible eliminar torneos en inscripción abierta sin
                        partidos jugados ni fixtures activos.
                        <p className="admin-torneo__delete-p-136">
                          Para evitar borrados accidentales, se requiere avanzar
                          a una segunda pantalla de confirmación antes de
                          aplicar los cambios.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="admin-torneo__delete-div-137">
                    <button
                      type="button"
                      onClick={handleCancelDelete}
                      className="admin-torneo__delete-element-138"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={isTournamentDeleteBlocked}
                      onClick={() => setDeleteStep(2)}
                      className={`admin-torneo__delete-next ${isTournamentDeleteBlocked ? "is-disabled" : "is-enabled"}`}
                      title={
                        isTournamentDeleteBlocked
                          ? "No se puede eliminar un torneo con fixture o historial"
                          : "Continuar al Paso 2"
                      }
                    >
                      <span>Continuar</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>
              )}

              {/* PANTALLA 2: Segunda Pantalla de Confirmación Definitiva */}
              {deleteStep === 2 && (
                <div className="admin-torneo__form-stack">
                  <div className="admin-torneo__delete-div-139">
                    <div className="admin-torneo__delete-div-140">
                      <span>Acción Irreversible</span>
                    </div>
                    <p className="admin-torneo__delete-p-141">
                      Estás a punto de borrar de forma permanente el torneo{" "}
                      <strong>«{tournamentToDelete.name}»</strong>. Todos los
                      datos asociados se eliminarán inmediatamente y no podrán
                      recuperarse.
                    </p>
                  </div>

                  {deleteError && (
                    <div className="admin-torneo__delete-div-142">
                      <span>{deleteError}</span>
                    </div>
                  )}

                  <div className="admin-torneo__delete-div-143">
                    <label className="admin-torneo__delete-label-144">
                      Para confirmar la eliminación definitiva, escribe{" "}
                      <strong className="admin-torneo__delete-strong-145">
                        ELIMINAR
                      </strong>{" "}
                      a continuación:
                    </label>
                    <input
                      type="text"
                      value={deleteConfirmationText}
                      onChange={(e) =>
                        setDeleteConfirmationText(e.target.value)
                      }
                      placeholder="Escribe ELIMINAR"
                      autoFocus
                      className="admin-torneo__delete-element-146"
                    />
                    <span className="admin-torneo__schedule-span-104">
                      * El botón de confirmación se habilitará cuando escribas{" "}
                      <strong>ELIMINAR</strong>.
                    </span>
                  </div>

                  <div className="admin-torneo__delete-footer">
                    <div className="admin-torneo__inline-actions">
                      <button
                        type="button"
                        onClick={handleCancelDelete}
                        className="admin-torneo__delete-cancel"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={
                          deleteConfirmationText.trim().toUpperCase() !==
                            "ELIMINAR" || isDeleting
                        }
                        onClick={handleConfirmDelete}
                        className={`admin-torneo__delete-confirm ${deleteConfirmationText.trim().toUpperCase() === "ELIMINAR" && !isDeleting ? "is-enabled" : "is-disabled"}`}
                      >
                        <span>
                          {isDeleting
                            ? "Eliminando..."
                            : "Eliminar Definitivamente"}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default AdminTorneo;
