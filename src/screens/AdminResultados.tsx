import React, { useEffect, useState } from "react";
import { useComplejo } from "../context/ComplejoContext";
import { estadoVisiblePartido, partidoTerminado } from "../utils/partidos";
import { errorMarcador, unidadMarcador } from "../utils/deportes";
import type { FixtureMatch } from "../data/mockData";
import SelectorTorneo from "../components/SelectorTorneo";
import GoleadoresEditor, {
  type JugadorGoleador,
} from "../components/GoleadoresEditor";
import { useDialogo } from "../components/dialogoContext";
import { partidosApi } from "../api/endpoints";
import { fechaCorta } from "../utils/dateUtils";
import "./AdminResultados.css";

export const AdminResultados: React.FC = () => {
  const { fixtures, tournaments, fetchTorneoData, saveMatchResult } =
    useComplejo();
  const [scores, setScores] = useState<
    Record<number, { home: string; away: string }>
  >({});
  const [editingIds, setEditingIds] = useState<Set<number>>(new Set());
  const { preguntar } = useDialogo();
  const [golesPorPartido, setGolesPorPartido] = useState<
    Record<number, Record<number, number>>
  >({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [errores, setErrores] = useState<Record<number, string>>({});
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pending" | "played"
  >("all");

  const [selectedTorneoId, setSelectedTorneoId] = useState("");

  useEffect(() => {
    if (tournaments.length === 0) {
      setSelectedTorneoId("");
      return;
    }

    const existe = tournaments.some((t) => t.id === selectedTorneoId);

    const torneoInicial =
      tournaments.find((t) => t.status === "En curso") || tournaments[0];

    const torneoId = existe ? selectedTorneoId : torneoInicial.id;

    if (torneoId !== selectedTorneoId) {
      setSelectedTorneoId(torneoId);
      return;
    }

    void fetchTorneoData(torneoId);
  }, [tournaments, selectedTorneoId, fetchTorneoData]);

  // Partidos jugables (excluyendo fechas libres)

  const playableMatches = fixtures.filter(
    (f) => !f.isFreeDate && String(f.tournamentId) === String(selectedTorneoId),
  );

  const playedCount = playableMatches.filter(
    (m) => m.status === "Disputado",
  ).length;

  const pendingCount = playableMatches.length - playedCount;

  const filteredMatches = playableMatches.filter((match) => {
    const isSaved = match.status === "Disputado";
    if (filterStatus === "pending" && isSaved) return false;
    if (filterStatus === "played" && !isSaved) return false;

    return true;
  });

  const handleScoreChange = (
    matchId: number,
    side: "home" | "away",
    val: string,
  ) => {
    setScores((prev) => ({
      ...prev,
      [matchId]: {
        home: prev[matchId]?.home ?? "",
        away: prev[matchId]?.away ?? "",
        [side]: val.replace(/\D/g, "").slice(0, 2),
      },
    }));
  };

  const jugadoresDe = (equipoId?: number): JugadorGoleador[] =>
    (
      (tournaments
        .find((t) => t.id === selectedTorneoId)
        ?.registeredTeams.find((e) => Number(e.id) === equipoId)?.players ??
        []) as unknown as {
        fk_usuario_id: number;
        nombre: string;
        estado_invitacion: string;
      }[]
    )
      .filter((j) => j.estado_invitacion === "ACEPTADA")
      .map((j) => ({ id: Number(j.fk_usuario_id), nombre: j.nombre }));

  // Al abrir los goleadores se cargan los ya registrados para ese partido.
  const abrirGoleadores = async (match: FixtureMatch) => {
    if (golesPorPartido[match.id]) {
      setGolesPorPartido((prev) => {
        const next = { ...prev };
        delete next[match.id];
        return next;
      });
      return;
    }
    try {
      const detalle: {
        goleadores?: { jugador_id: number; cantidad: number }[];
      } = await partidosApi.getById(match.id);
      setGolesPorPartido((prev) => ({
        ...prev,
        [match.id]: Object.fromEntries(
          (detalle.goleadores ?? []).map((g) => [g.jugador_id, g.cantidad]),
        ),
      }));
    } catch (err: unknown) {
      setErrores((prev) => ({
        ...prev,
        [match.id]:
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los goleadores.",
      }));
    }
  };

  const limpiarEdicion = (matchId: number) => {
    setEditingIds((prev) => {
      const next = new Set(prev);
      next.delete(matchId);
      return next;
    });
    setScores((prev) => {
      const next = { ...prev };
      delete next[matchId];
      return next;
    });
    setErrores((prev) => ({ ...prev, [matchId]: "" }));
    setGolesPorPartido((prev) => {
      const next = { ...prev };
      delete next[matchId];
      return next;
    });
  };

  const handleSaveResult = async (match: FixtureMatch) => {
    if (savingId !== null) return;
    const current = scores[match.id];
    if (!current || current.home === "" || current.away === "") {
      setErrores((prev) => ({
        ...prev,
        [match.id]: "Completá el marcador de ambos equipos.",
      }));
      return;
    }
    const home = Number(current.home);
    const away = Number(current.away);
    const error = errorMarcador(match.sport, home, away);
    if (error) {
      setErrores((prev) => ({ ...prev, [match.id]: error }));
      return;
    }
    const goleadores = golesPorPartido[match.id];
    if (goleadores && unidadMarcador(match.sport) === "Goles") {
      const supera = [match.homeTeamId, match.awayTeamId].some(
        (id, i) =>
          jugadoresDe(id).reduce((acc, j) => acc + (goleadores[j.id] ?? 0), 0) >
          (i === 0 ? home : away),
      );
      if (supera) {
        setErrores((prev) => ({
          ...prev,
          [match.id]: "Los goles asignados a jugadores superan el marcador.",
        }));
        return;
      }
    }
    const respuesta = await preguntar({
      titulo: "Confirmar resultado oficial",
      mensaje: `${match.homeTeam} ${home} - ${away} ${match.awayTeam}. Se actualiza la tabla de posiciones y se notifica a los equipos.`,
      confirmar: "Guardar resultado",
    });
    if (!respuesta) return;

    setSavingId(match.id);
    try {
      // Solo se muestra como asentado cuando el servidor confirma el guardado.
      await saveMatchResult(
        match.id,
        home,
        away,
        "Disputado",
        undefined,
        undefined,
        undefined,
        goleadores
          ? [match.homeTeamId, match.awayTeamId].flatMap((equipoId) =>
              jugadoresDe(equipoId)
                .filter((j) => (goleadores[j.id] ?? 0) > 0)
                .map((j) => ({
                  jugadorId: j.id,
                  equipoId: Number(equipoId),
                  cantidad: goleadores[j.id],
                })),
            )
          : undefined,
      );
      limpiarEdicion(match.id);
    } catch (err: unknown) {
      setErrores((prev) => ({
        ...prev,
        [match.id]:
          err instanceof Error ? err.message : "No se pudo guardar el resultado.",
      }));
    } finally {
      setSavingId(null);
    }
  };

  const handleEditResult = (match: FixtureMatch) => {
    setScores((prev) => ({
      ...prev,
      [match.id]: {
        home: String(match.homeScore ?? ""),
        away: String(match.awayScore ?? ""),
      },
    }));
    setEditingIds((prev) => new Set([...prev, match.id]));
  };

  return (
    <section className="admin-resultados">
      <header className="resultados-header">
        <div className="resultados-header__intro">
          <span className="resultados-eyebrow">
            ADMINISTRACIÓN · COMPLEJO UB
          </span>
          <h1>Planilla Oficial de Resultados</h1>
          <p>
            Registrá los marcadores finales de cada encuentro. El sistema
            recalcula los puntos (3 PG, 1 PE, 0 PP), goles a favor, goles en
            contra y diferencia de gol en la tabla de posiciones.
          </p>
        </div>

        <div className="resultados-counter" aria-label="Resumen de partidos">
          <span>Partidos del torneo</span>
          <strong>{playableMatches.length}</strong>
          <div className="resultados-counter__split">
            <div>
              <b>{pendingCount}</b>
              <small>Pendientes</small>
            </div>
            <div className="is-played">
              <b>{playedCount}</b>
              <small>Disputados</small>
            </div>
          </div>
        </div>
      </header>

      <div className="resultados-toolbar">
        <div
          className="resultados-filters"
          role="group"
          aria-label="Filtrar partidos por estado"
        >
          <button
            type="button"
            onClick={() => setFilterStatus("all")}
            className={`resultados-filter ${filterStatus === "all" ? "resultados-filter--active" : ""}`}
            aria-pressed={filterStatus === "all"}
          >
            Todos ({playableMatches.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("pending")}
            className={`resultados-filter ${filterStatus === "pending" ? "resultados-filter--pending" : ""}`}
            aria-pressed={filterStatus === "pending"}
          >
            Pendientes ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("played")}
            className={`resultados-filter ${filterStatus === "played" ? "resultados-filter--active" : ""}`}
            aria-pressed={filterStatus === "played"}
          >
            Disputados ({playedCount})
          </button>
        </div>

        <SelectorTorneo
          torneos={tournaments}
          valor={selectedTorneoId}
          onCambio={setSelectedTorneoId}
        />
      </div>

      <div className="resultados-list">
        {filteredMatches.length === 0 ? (
          <div className="resultados-empty">
            <h2>No se encontraron encuentros</h2>
            <p>No hay partidos que coincidan con el filtro seleccionado.</p>
          </div>
        ) : (
          filteredMatches.map((match) => {
            const isEditing = editingIds.has(match.id);
            const isSaved = match.status === "Disputado" && !isEditing;
            const comenzo = partidoTerminado(match);
            const suspendido = match.status === "Suspendido";
            const bloqueado =
              isSaved || !comenzo || suspendido || savingId === match.id;
            const unidad = unidadMarcador(match.sport);
            const currentScore = scores[match.id] || {
              home: String(match.homeScore ?? ""),
              away: String(match.awayScore ?? ""),
            };

            return (
              <article
                key={match.id}
                className={`resultados-match ${isSaved ? "resultados-match--played" : ""}`}
              >
                <div className="resultados-match__top">
                  <div className="resultados-match__meta">
                    <span className="resultados-round">{match.round}</span>
                    <span className="resultados-tournament">
                      {match.tournamentName || "Torneo Oficial UB"}
                    </span>
                    <span className="resultados-court">
                      {match.court}
                    </span>
                  </div>

                  <div className="resultados-match__status">
                    <span className="resultados-date">
                      {fechaCorta(match.date)} {match.time ? `· ${match.time}` : ""}
                    </span>
                    {isSaved ? (
                      <span className="resultados-state resultados-state--played">
                        Disputado
                      </span>
                    ) : (
                      <span className="resultados-state resultados-state--pending">
                        {estadoVisiblePartido(match) === "Programado"
                          ? "Por disputar"
                          : estadoVisiblePartido(match)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="resultados-scoreboard">
                  <div className="resultados-team">
                    <div className="resultados-team__identity">
                      <div className="resultados-team__initials">
                        {match.homeTeam.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="resultados-team__details">
                        <span>Equipo local</span>
                        <h3 title={match.homeTeam}>{match.homeTeam}</h3>
                      </div>
                    </div>
                    <label className="resultados-score">
                      <span>{unidad}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="-"
                        disabled={bloqueado}
                        aria-label={`${unidad} de ${match.homeTeam}`}
                        value={currentScore.home}
                        onChange={(e) =>
                          handleScoreChange(
                            match.id,
                            "home",
                            e.target.value,
                          )
                        }
                      />
                    </label>
                  </div>

                  <div className="resultados-versus">
                    <div className="resultados-versus__circle">VS</div>
                    <div className="resultados-versus__referee">
                      <span>
                        Árbitro: {match.refereeName || "sin designar"}
                      </span>
                    </div>
                  </div>

                  <div className="resultados-team resultados-team--away">
                    <label className="resultados-score">
                      <span>{unidad}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="-"
                        disabled={bloqueado}
                        aria-label={`${unidad} de ${match.awayTeam}`}
                        value={currentScore.away}
                        onChange={(e) =>
                          handleScoreChange(
                            match.id,
                            "away",
                            e.target.value,
                          )
                        }
                      />
                    </label>
                    <div className="resultados-team__identity">
                      <div className="resultados-team__details">
                        <span>Equipo visitante</span>
                        <h3 title={match.awayTeam}>{match.awayTeam}</h3>
                      </div>
                      <div className="resultados-team__initials">
                        {match.awayTeam.substring(0, 2).toUpperCase()}
                      </div>
                    </div>
                  </div>
                </div>

                {!bloqueado && golesPorPartido[match.id] && (
                  <GoleadoresEditor
                    equipos={[
                      {
                        nombre: match.homeTeam,
                        goles: Number(currentScore.home) || 0,
                        jugadores: jugadoresDe(match.homeTeamId),
                      },
                      {
                        nombre: match.awayTeam,
                        goles: Number(currentScore.away) || 0,
                        jugadores: jugadoresDe(match.awayTeamId),
                      },
                    ]}
                    valores={golesPorPartido[match.id]}
                    onCambio={(id, n) =>
                      setGolesPorPartido((prev) => ({
                        ...prev,
                        [match.id]: { ...prev[match.id], [id]: n },
                      }))
                    }
                  />
                )}

                <footer className="resultados-match__footer">
                  <p className="resultados-match__hint">
                    {errores[match.id]
                      ? errores[match.id]
                      : isSaved
                        ? "Resultado computado en la tabla de clasificación."
                        : suspendido
                          ? "Partido suspendido: reprogramalo para cargar el resultado."
                          : !comenzo
                            ? "El resultado se habilita cuando termina el partido."
                            : "Ingresá el tanteador y presioná guardar para impactar la tabla."}
                  </p>
                  <div className="resultados-actions">
                    {isSaved ? (
                      <>
                        <span className="resultados-confirmed">
                          Marcador oficial asentado
                        </span>
                        <button
                          type="button"
                          onClick={() => handleEditResult(match)}
                          className="resultados-button resultados-button--secondary"
                        >
                          Editar tanteador
                        </button>
                      </>
                    ) : (
                      <>
                        {!bloqueado && unidad === "Goles" && (
                          <button
                            type="button"
                            onClick={() => void abrirGoleadores(match)}
                            className="resultados-button resultados-button--secondary"
                          >
                            {golesPorPartido[match.id]
                              ? "Ocultar goleadores"
                              : "Goleadores"}
                          </button>
                        )}
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => limpiarEdicion(match.id)}
                            disabled={savingId === match.id}
                            className="resultados-button resultados-button--secondary"
                          >
                            Cancelar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleSaveResult(match)}
                          disabled={bloqueado}
                          className="resultados-button resultados-button--primary"
                        >
                          {savingId === match.id
                            ? "Guardando..."
                            : "Guardar marcador oficial"}
                        </button>
                      </>
                    )}
                  </div>
                </footer>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};

export default AdminResultados;
