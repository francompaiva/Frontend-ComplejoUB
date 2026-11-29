import React, { useEffect, useRef, useState } from "react";
import { useComplejo, mapPartidoFromApi } from "../context/ComplejoContext";
import { partidosApi, equiposApi, authApi } from "../api/endpoints";
import type { FixtureMatch } from "../data/mockData";
import { estadoVisiblePartido as estadoVisible, partidoComenzado, partidoPendiente } from "../utils/partidos";
import { errorMarcador, esDeporteDeSets, unidadMarcador } from "../utils/deportes";
import "./ArbitroPanel.css";
import type { CurrentUser } from "../context/ComplejoContext";

export interface ArbitroPanelProps {
  onNavigate?: (screen: any) => void;
}

const claseEstado = (estado: string): string => {
  if (estado === "Disputado") return "arb-status--played";
  if (estado === "Suspendido") return "arb-status--suspended";
  if (estado === "Reprogramado") return "arb-status--rescheduled";
  if (estado === "Pendiente de resultado") return "arb-status--pending";
  return "arb-status--scheduled";
};

type JugadorPlantel = { id: number; nombre: string; equipoId: number };
type TarjetaAmarilla = {
  team: string;
  player: string;
  minute: number;
  jugadorId?: number;
  equipoId?: number;
};
type TarjetaRoja = TarjetaAmarilla & { reason: string };

export const ArbitroPanel: React.FC<ArbitroPanelProps> = ({ onNavigate }) => {
  const { currentUser, setCurrentUser, userRole, saveMatchResult } =
    useComplejo();

  const [refereeName, setRefereeName] = useState("Verificando sesión...");
  const [myMatches, setMyMatches] = useState<FixtureMatch[]>([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(true);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    const cargarPartidos = async () => {
      setRefereeName("Verificando sesión...");
      setIsLoadingMatches(true);
      setMatchesError(null);
      setMyMatches([]);

      try {
        // El perfil verificado por el servidor es la fuente de verdad,
        // no el rol o el nombre que puedan haber quedado en localStorage.
        const perfil = (await authApi.getMe()) as {
          id: number;
          nombre: string;
          rol: string;
        };
        if (!activo) return;

        if (!perfil || !Number.isInteger(Number(perfil.id)) || !perfil.rol) {
          throw new Error("No se pudo verificar la sesión actual.");
        }

        // Evitar mezclar los datos de una sesión vieja con otro token.

        if (
          !currentUser ||
          Number(currentUser.id) !== Number(perfil.id) ||
          currentUser.nombre !== perfil.nombre ||
          currentUser.rol !== perfil.rol
        ) {
          localStorage.setItem("complejo_user", JSON.stringify(perfil));

          setCurrentUser(perfil as CurrentUser);
        }

        setRefereeName(perfil.nombre?.trim() || "Sin identificar");

        const esArbitro = perfil.rol === "Arbitro";
        const esAdmin =
          perfil.rol === "Administrador" || perfil.rol === "Superadministrador";

        if (userRole === "arbitro" && !esArbitro) {
          throw new Error(
            "La sesión no corresponde a un árbitro. Cerrá sesión e ingresá con la cuenta correcta.",
          );
        }
        if (!esArbitro && !esAdmin) {
          throw new Error(
            "Esta cuenta no tiene acceso a la planilla arbitral.",
          );
        }

        // Un árbitro solo consulta sus encuentros asignados.
        // El administrador conserva el acceso a la lista general.
        const respuesta: unknown = await (esArbitro
          ? partidosApi.getMisPartidosArbitro()
          : partidosApi.getAll());
        if (!activo) return;

        if (!Array.isArray(respuesta)) {
          throw new Error(
            "El servidor devolvió una lista de partidos inválida.",
          );
        }

        setMyMatches(
          respuesta
            .map((partido) => mapPartidoFromApi(partido))
            .filter(
              (partido: FixtureMatch) =>
                !partido.isFreeDate && partidoPendiente(partido),
            ),
        );
      } catch (error: unknown) {
        if (!activo) return;
        setRefereeName("Sesión no verificada");
        setMatchesError(
          error instanceof Error
            ? error.message
            : "No se pudieron cargar los encuentros.",
        );
      } finally {
        if (activo) setIsLoadingMatches(false);
      }
    };

    void cargarPartidos();
    return () => {
      activo = false;
    };
  }, [currentUser?.id, userRole]);

  const [selectedMatch, setSelectedMatch] = useState<FixtureMatch | null>(
    myMatches[0] ?? null,
  );
  const [homeScore, setHomeScore] = useState(selectedMatch?.homeScore ?? 0);
  const [awayScore, setAwayScore] = useState(selectedMatch?.awayScore ?? 0);
  const [observations, setObservations] = useState(
    selectedMatch?.observations ?? "",
  );

  const [cardPlayer, setCardPlayer] = useState("");
  const [jugadoresPorEquipo, setJugadoresPorEquipo] = useState<{
    home: JugadorPlantel[];
    away: JugadorPlantel[];
  }>({
    home: [],
    away: [],
  });

  const [cargandoJugadores, setCargandoJugadores] = useState(false);
  const [errorJugadores, setErrorJugadores] = useState("");
  const [cardTeam, setCardTeam] = useState<"home" | "away">("home");
  const [cardType, setCardType] = useState<"amarilla" | "roja">("amarilla");
  const [cardMinute, setCardMinute] = useState("");
  const [cardReason, setCardReason] = useState("Conducta antideportiva");
  const [yellowCards, setYellowCards] = useState<TarjetaAmarilla[]>(
    selectedMatch?.yellowCards ?? [],
  );
  const [redCards, setRedCards] = useState<TarjetaRoja[]>(
    selectedMatch?.redCards ?? [],
  );
  // Goles por jugador (clave: id del jugador)
  const [goles, setGoles] = useState<Record<number, number>>({});
  const porSets = esDeporteDeSets(selectedMatch?.sport);
  const unidad = unidadMarcador(selectedMatch?.sport);
  const comenzo = selectedMatch ? partidoComenzado(selectedMatch) : false;
  const golesAsignados = (lado: "home" | "away") =>
    jugadoresPorEquipo[lado].reduce((acc, j) => acc + (goles[j.id] ?? 0), 0);

  const [saveToast, setSaveToast] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!saveToast) return;
    const timer = window.setTimeout(() => setSaveToast(false), 3500);
    return () => window.clearTimeout(timer);
  }, [saveToast]);

  const handleSelectMatch = (match: FixtureMatch, conservarAviso = false) => {
    if (savingRef.current) return;
    setSaveError("");
    if (!conservarAviso) setSaveToast(false);
    setCardPlayer("");
    setCardMinute("");
    setSelectedMatch(match);
    setHomeScore(match.homeScore ?? 0);
    setAwayScore(match.awayScore ?? 0);
    setObservations(match.observations ?? "");
    setYellowCards(match.yellowCards ?? []);
    setRedCards(match.redCards ?? []);
    setCardTeam("home");
    setGoles({});
  };

  useEffect(() => {
    if (!selectedMatch) {
      setJugadoresPorEquipo({ home: [], away: [] });
      return;
    }

    let activo = true;

    setCargandoJugadores(true);
    setErrorJugadores("");
    setJugadoresPorEquipo({ home: [], away: [] });

    const torneoId = Number(selectedMatch.tournamentId);

    equiposApi
      .getAll(torneoId)
      .then((respuesta: unknown) => {
        if (!activo) return;

        if (!Array.isArray(respuesta)) {
          throw new Error("No se pudo obtener el plantel de los equipos.");
        }

        const equipos = respuesta as Array<{
          id: number;
          nombre: string;
          jugadores?: Array<{
            fk_usuario_id: number;
            nombre: string;
            estado_invitacion: string;
          }>;
        }>;

        const jugadoresDe = (nombreEquipo: string): JugadorPlantel[] => {
          const equipo = equipos.find(
            (e) =>
              e.nombre.trim().toLowerCase() ===
              nombreEquipo.trim().toLowerCase(),
          );
          if (!equipo) return [];
          return (equipo.jugadores ?? [])
            .filter((j) => j.estado_invitacion === "ACEPTADA")
            .map((j) => ({
              id: Number(j.fk_usuario_id),
              nombre: String(j.nombre ?? "").trim(),
              equipoId: Number(equipo.id),
            }))
            .filter((j) => Number.isInteger(j.id) && j.id > 0 && j.nombre);
        };

        setJugadoresPorEquipo({
          home: jugadoresDe(selectedMatch.homeTeam),
          away: jugadoresDe(selectedMatch.awayTeam),
        });
      })
      .catch((err: unknown) => {
        if (!activo) return;

        setErrorJugadores(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los jugadores.",
        );
      })
      .finally(() => {
        if (activo) setCargandoJugadores(false);
      });

    return () => {
      activo = false;
    };
  }, [selectedMatch?.id, selectedMatch?.tournamentId]);

  useEffect(() => {
    if (myMatches.length === 0) {
      if (selectedMatch !== null) setSelectedMatch(null);
    } else if (
      !selectedMatch ||
      !myMatches.some((m) => m.id === selectedMatch.id)
    ) {
      // Al guardar un acta se abre el siguiente encuentro sin ocultar la confirmación.
      handleSelectMatch(myMatches[0], true);
    }
  }, [myMatches, selectedMatch]);

  const minuteNumber = Number(cardMinute);
  const minuteValid =
    cardMinute !== "" &&
    Number.isInteger(minuteNumber) &&
    minuteNumber >= 1 &&
    minuteNumber <= 90;

  const handleAddCard = () => {
    const jugador = jugadoresPorEquipo[cardTeam].find(
      (j) => String(j.id) === cardPlayer,
    );
    if (!selectedMatch || !jugador || !minuteValid) return;

    const datos = {
      team:
        cardTeam === "home" ? selectedMatch.homeTeam : selectedMatch.awayTeam,
      player: jugador.nombre,
      minute: minuteNumber,
      jugadorId: jugador.id,
      equipoId: jugador.equipoId,
    };

    if (cardType === "amarilla") {
      setYellowCards((prev) => [...prev, datos]);
    } else {
      setRedCards((prev) => [...prev, { ...datos, reason: cardReason }]);
    }

    setCardPlayer("");
    setCardMinute("");
  };

  // Eliminar una tarjeta cargada por error
  const handleRemoveCard = (tipo: "amarilla" | "roja", indice: number) => {
    if (tipo === "amarilla") {
      setYellowCards((prev) => prev.filter((_, i) => i !== indice));
    } else {
      setRedCards((prev) => prev.filter((_, i) => i !== indice));
    }
  };

  // Combinar amarillas y rojas y ordenar por minuto
  const incidenciasOrdenadas = [
    ...yellowCards.map((card, indice) => ({
      ...card,
      tipo: "amarilla" as const,
      indice,
    })),
    ...redCards.map((card, indice) => ({
      ...card,
      tipo: "roja" as const,
      indice,
    })),
  ].sort((a, b) => a.minute - b.minute);

  const handleSaveActa = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedMatch || savingRef.current) return;

    const errorResultado =
      errorMarcador(selectedMatch.sport, homeScore, awayScore) ??
      (!porSets &&
      (golesAsignados("home") > homeScore || golesAsignados("away") > awayScore)
        ? "Los goles asignados a jugadores superan el marcador."
        : null);
    if (errorResultado) {
      setSaveError(errorResultado);
      return;
    }

    const partidoId = selectedMatch.id;
    savingRef.current = true;
    setIsSaving(true);
    setSaveError("");
    setSaveToast(false);

    try {
      await saveMatchResult(
        partidoId,
        homeScore,
        awayScore,
        "Disputado",
        yellowCards,
        redCards,
        observations,
        porSets
          ? undefined
          : [...jugadoresPorEquipo.home, ...jugadoresPorEquipo.away]
              .filter((j) => (goles[j.id] ?? 0) > 0)
              .map((j) => ({
                jugadorId: j.id,
                equipoId: j.equipoId,
                cantidad: goles[j.id],
              })),
      );

      // El encuentro ya fue disputado y deja de figurar entre los pendientes.
      setMyMatches((prev) =>
        prev.filter((partido) => partido.id !== partidoId),
      );
      setSaveToast(true);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "No se pudo guardar el acta.",
      );
      // Se conservan marcador, tarjetas y observaciones para reintentar.
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="arb-page">
      {saveToast && (
        <div className="arb-toast" role="status">
          <strong>¡Acta arbitral enviada!</strong>
          <span>
            El servidor confirmó el resultado. El encuentro salió de pendientes.
          </span>
        </div>
      )}

      <div className="arb-container">
        {/* ENCABEZADO */}
        <header className="arb-header">
          <div className="arb-header__intro">
            <div className="arb-header__mark" aria-hidden="true">
              UB
            </div>
            <div>
              <span className="arb-eyebrow">ÁREA ARBITRAL</span>
              <h1>Panel del Árbitro</h1>
              <p>
                Árbitro: <strong>{refereeName}</strong>
              </p>
            </div>
          </div>
          <div className="arb-header__actions">
            {onNavigate && (
              <button
                type="button"
                className="arb-header__link"
                onClick={() => onNavigate("mis-torneos")}
              >
                Ver Fixture y Posiciones
              </button>
            )}
          </div>
        </header>

        <div className="arb-layout">
          {/* PARTIDOS */}
          <section className="arb-matches" aria-labelledby="arb-matches-title">
            <div className="arb-section-heading">
              <div>
                <span className="arb-eyebrow">AGENDA</span>
                <h2 id="arb-matches-title">Mis Encuentros Asignados</h2>
              </div>
              <span className="arb-counter">{myMatches.length} partidos</span>
            </div>

            <div className="arb-match-list">
              {myMatches.length === 0 && (
                <p className="arb-empty" role="status">
                  {isLoadingMatches
                    ? "Cargando encuentros asignados..."
                    : matchesError
                      ? `Error al cargar encuentros: ${matchesError}`
                      : "Todavía no tenés encuentros asignados."}
                </p>
              )}
              {myMatches.map((m) => {
                const isSelected = selectedMatch?.id === m.id;
                const shownStatus = estadoVisible(m);
                return (
                  <button
                    type="button"
                    key={m.id}
                    className={`arb-match-card${isSelected ? " is-selected" : ""}`}
                    disabled={isSaving}
                    onClick={() => handleSelectMatch(m)}
                    aria-pressed={isSelected}
                  >
                    <div className="arb-match-card__top">
                      <span className="arb-match-card__round">
                        {m.round} · {m.tournamentName}
                      </span>
                      <span
                        className={`arb-status ${claseEstado(shownStatus)}`}
                      >
                        {shownStatus}
                      </span>
                    </div>
                    <div className="arb-match-card__teams">
                      <strong>{m.homeTeam}</strong>
                      <span
                        className={
                          m.status === "Disputado" ? "arb-result" : "arb-versus"
                        }
                      >
                        {m.status === "Disputado"
                          ? `${m.homeScore ?? 0} - ${m.awayScore ?? 0}`
                          : "VS"}
                      </span>
                      <strong>{m.awayTeam}</strong>
                    </div>
                    <div className="arb-match-card__bottom">
                      <span>{m.court}</span>
                      <span>
                        {m.date} · {m.time}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* PLANILLA DEL PARTIDO */}
          <section className="arb-sheet" aria-labelledby="arb-sheet-title">
            {selectedMatch ? (
              <>
                <div className="arb-sheet__header">
                  <div>
                    <span className="arb-eyebrow">
                      PLANILLA DIGITAL DE PARTIDO
                    </span>
                    <h2 id="arb-sheet-title">
                      {selectedMatch.homeTeam} <span>vs</span>{" "}
                      {selectedMatch.awayTeam}
                    </h2>
                  </div>
                  <div className="arb-sheet__meta">
                    <span>
                      Cancha: <strong>{selectedMatch.court}</strong>
                    </span>
                    <span>
                      Fecha: <strong>{selectedMatch.date}</strong>
                    </span>
                    <span>
                      Hora: <strong>{selectedMatch.time}</strong>
                    </span>
                  </div>
                </div>

                <form
                  className={`arb-form${isSaving ? " is-saving" : ""}`}
                  onSubmit={handleSaveActa}
                  aria-busy={isSaving}
                >
                  <div className="arb-score-panel">
                    <h3 className="arb-field-title">
                      Marcador oficial{porSets ? " (sets ganados)" : ""}
                    </h3>
                    <div className="arb-score-panel__teams">
                      <label className="arb-score-panel__team">
                        <span title={selectedMatch.homeTeam}>
                          {selectedMatch.homeTeam}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={homeScore}
                          onChange={(e) =>
                            setHomeScore(
                              Math.max(0, parseInt(e.target.value, 10) || 0),
                            )
                          }
                          aria-label={`${unidad} de ${selectedMatch.homeTeam}`}
                        />
                      </label>
                      <span className="arb-score-panel__separator">:</span>
                      <label className="arb-score-panel__team">
                        <span title={selectedMatch.awayTeam}>
                          {selectedMatch.awayTeam}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={awayScore}
                          onChange={(e) =>
                            setAwayScore(
                              Math.max(0, parseInt(e.target.value, 10) || 0),
                            )
                          }
                          aria-label={`${unidad} de ${selectedMatch.awayTeam}`}
                        />
                      </label>
                    </div>
                  </div>
                  <p className="arb-finalize-note">
                    Al guardar el acta, el encuentro pasará automáticamente a{" "}
                    <strong>Disputado</strong>.
                  </p>

                  {!comenzo && (
                    <p className="ub-form-error" role="status">
                      El acta se habilita cuando comienza el partido.
                    </p>
                  )}

                  {!porSets && (
                    <div className="arb-discipline">
                      <div className="arb-discipline__heading">
                        <h3 className="arb-field-title">Goleadores</h3>
                        <span>
                          {golesAsignados("home")}/{homeScore} ·{" "}
                          {golesAsignados("away")}/{awayScore} asignados
                        </span>
                      </div>
                      <div className="ub-scorers">
                        {(["home", "away"] as const).map((lado) => (
                          <div key={lado} className="ub-scorers__team">
                            <strong>
                              {lado === "home"
                                ? selectedMatch.homeTeam
                                : selectedMatch.awayTeam}
                            </strong>
                            {jugadoresPorEquipo[lado].map((j) => (
                              <label key={j.id} className="ub-scorers__row">
                                <span>{j.nombre}</span>
                                <input
                                  className="ub-input"
                                  type="number"
                                  min={0}
                                  max={99}
                                  value={goles[j.id] ?? 0}
                                  onChange={(e) =>
                                    setGoles((prev) => ({
                                      ...prev,
                                      [j.id]: Math.min(
                                        99,
                                        Math.max(
                                          0,
                                          parseInt(e.target.value, 10) || 0,
                                        ),
                                      ),
                                    }))
                                  }
                                  aria-label={`Goles de ${j.nombre}`}
                                />
                              </label>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="arb-discipline">
                    <div className="arb-discipline__heading">
                      <h3 className="arb-field-title">
                        Incidencias y tarjetas
                      </h3>
                      <span>Informe disciplinario</span>
                    </div>

                    <div className="arb-card-tags">
                      {incidenciasOrdenadas.map((card) => (
                        <span
                          key={`${card.tipo}-${card.indice}`}
                          className={`arb-card-tag ${
                            card.tipo === "amarilla"
                              ? "arb-card-tag--yellow"
                              : "arb-card-tag--red"
                          }`}
                        >
                          <span>
                            {card.tipo === "amarilla" ? "Amarilla" : "Roja"}
                            {" · "}
                            {card.player} ({card.team}){" · "}
                            Min {card.minute}'
                            {card.tipo === "roja" && card.reason
                              ? ` · ${card.reason}`
                              : ""}
                          </span>

                          <button
                            type="button"
                            className="arb-card-tag__remove"
                            onClick={() =>
                              handleRemoveCard(card.tipo, card.indice)
                            }
                            title="Eliminar incidencia"
                            aria-label={`Eliminar tarjeta ${card.tipo} de ${card.player}`}
                          >
                            x
                          </button>
                        </span>
                      ))}

                      {incidenciasOrdenadas.length === 0 && (
                        <span className="arb-card-tags__empty">
                          Sin tarjetas registradas en este partido.
                        </span>
                      )}
                    </div>

                    <div className="arb-add-card">
                      <h4>Agregar amonestación / expulsión</h4>
                      <div className="arb-add-card__fields">
                        <select
                          value={cardTeam}
                          onChange={(e) => {
                            setCardTeam(e.target.value as "home" | "away");
                            setCardPlayer("");
                          }}
                          aria-label="Equipo del jugador"
                        >
                          <option value="home">{selectedMatch.homeTeam}</option>
                          <option value="away">{selectedMatch.awayTeam}</option>
                        </select>
                        <select
                          value={cardPlayer}
                          onChange={(e) => setCardPlayer(e.target.value)}
                          disabled={
                            cargandoJugadores ||
                            jugadoresPorEquipo[cardTeam].length === 0
                          }
                          aria-label="Jugador del equipo seleccionado"
                        >
                          <option value="">
                            {cargandoJugadores
                              ? "Cargando jugadores..."
                              : "Seleccionar jugador"}
                          </option>

                          {jugadoresPorEquipo[cardTeam].map((jugador) => (
                            <option key={jugador.id} value={String(jugador.id)}>
                              {jugador.nombre}
                            </option>
                          ))}
                        </select>
                        <select
                          value={cardType}
                          onChange={(e) =>
                            setCardType(e.target.value as "amarilla" | "roja")
                          }
                          aria-label="Tipo de tarjeta"
                        >
                          <option value="amarilla">Amarilla</option>
                          <option value="roja">Roja directa</option>
                        </select>
                        <label className="arb-add-card__minute">
                          <span>Minuto</span>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={cardMinute}
                            placeholder="Ej. 25"
                            onChange={(e) => setCardMinute(e.target.value)}
                            aria-label="Minuto de la incidencia"
                          />
                        </label>
                      </div>
                      {errorJugadores && (
                        <p className="arb-save-error" role="alert">
                          {errorJugadores}
                        </p>
                      )}
                      {cardType === "roja" && (
                        <input
                          className="arb-add-card__reason"
                          type="text"
                          placeholder="Motivo de expulsión"
                          value={cardReason}
                          onChange={(e) => setCardReason(e.target.value)}
                        />
                      )}
                      <button
                        type="button"
                        className="arb-add-card__button"
                        onClick={handleAddCard}
                        disabled={
                          !cardPlayer || !minuteValid || cargandoJugadores
                        }
                      >
                        + Registrar tarjeta
                      </button>
                    </div>
                  </div>

                  <div className="arb-observations">
                    <label
                      className="arb-field-title"
                      htmlFor="arb-observations-input"
                    >
                      Observaciones generales e informe del árbitro
                    </label>
                    <textarea
                      id="arb-observations-input"
                      rows={3}
                      value={observations}
                      onChange={(e) => setObservations(e.target.value)}
                      placeholder="Detallar condiciones de la cancha, reclamos o situaciones atípicas..."
                    />
                  </div>

                  {saveError && (
                    <p className="arb-save-error" role="alert">
                      {saveError}
                    </p>
                  )}
                  <button
                    className="arb-save-button"
                    type="submit"
                    disabled={isSaving || !comenzo}
                  >
                    {isSaving
                      ? "Guardando acta..."
                      : "Guardar y firmar acta oficial del encuentro"}
                  </button>
                </form>
              </>
            ) : (
              <div className="arb-sheet__empty" role="status">
                <h2 id="arb-sheet-title">Planilla digital</h2>
                <p>Seleccioná un encuentro para completar su acta.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default ArbitroPanel;
