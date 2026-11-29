import React, { useEffect, useState } from "react";
import { useComplejo } from "../context/ComplejoContext";
import {
  IconTrophy,
  IconBall,
  IconCalendar,
  IconCheck,
  IconWhistle,
} from "../components/Icons";
import { estadoVisiblePartido, partidoComenzado } from "../utils/partidos";
import { errorMarcador, unidadMarcador } from "../utils/deportes";
import type { FixtureMatch } from "../data/mockData";
import "./AdminResultados.css";

export const AdminResultados: React.FC = () => {
  const { fixtures, tournaments, fetchTorneoData, saveMatchResult } =
    useComplejo();
  const [scores, setScores] = useState<
    Record<number, { home: string; away: string }>
  >({});
  const [editingIds, setEditingIds] = useState<Set<number>>(new Set());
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
    if (
      !window.confirm(
        `¿Confirmar el resultado oficial? ${match.homeTeam} ${home} - ${away} ${match.awayTeam}`,
      )
    ) {
      return;
    }

    setSavingId(match.id);
    try {
      // Solo se muestra como asentado cuando el servidor confirma el guardado.
      await saveMatchResult(match.id, home, away, "Disputado");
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
          <div className="resultados-counter__top">
            <div className="resultados-counter__icon">
              <IconTrophy size={22} />
            </div>

            <div>
              <span className="resultados-counter__label">
                PARTIDOS DEL TORNEO
              </span>

              <div className="resultados-counter__number">
                <strong>{playableMatches.length}</strong>
                <span>
                  {playableMatches.length === 1 ? "encuentro" : "encuentros"}
                </span>
              </div>
            </div>
          </div>

          <div className="resultados-counter__details">
            <span>
              <span className="resultados-counter__dot resultados-counter__dot--pending" />
              {pendingCount} pendientes
            </span>

            <span>
              <span className="resultados-counter__dot resultados-counter__dot--played" />
              {playedCount} disputados
            </span>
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

        <label className="resultados-tournament-filter">
          <span>Torneo:</span>

          <select
            value={selectedTorneoId}
            onChange={(e) => setSelectedTorneoId(e.target.value)}
            disabled={tournaments.length === 0}
            aria-label="Seleccionar torneo"
          >
            {tournaments.length === 0 && (
              <option value="">Sin torneos disponibles</option>
            )}

            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.sport})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="resultados-list">
        {filteredMatches.length === 0 ? (
          <div className="resultados-empty">
            <IconTrophy size={40} className="resultados-empty__icon" />
            <h2>No se encontraron encuentros</h2>
            <p>No hay partidos que coincidan con el filtro seleccionado.</p>
          </div>
        ) : (
          filteredMatches.map((match) => {
            const isEditing = editingIds.has(match.id);
            const isSaved = match.status === "Disputado" && !isEditing;
            const comenzo = partidoComenzado(match);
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
                      <IconTrophy size={14} />
                      {match.tournamentName || "Torneo Oficial UB"}
                    </span>
                    <span className="resultados-court">
                      <IconBall size={13} />
                      {match.court}
                    </span>
                  </div>

                  <div className="resultados-match__status">
                    <span className="resultados-date">
                      <IconCalendar size={13} />
                      {match.date} {match.time ? `• ${match.time}` : ""}
                    </span>
                    {isSaved ? (
                      <span className="resultados-state resultados-state--played">
                        <IconCheck size={13} /> Disputado
                      </span>
                    ) : (
                      <span className="resultados-state resultados-state--pending">
                        {estadoVisiblePartido(match) === "Programado"
                          ? "⏳ Por disputar"
                          : `⏳ ${estadoVisiblePartido(match)}`}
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
                      <IconWhistle size={12} />
                      <span>
                        {match.refereeName || "Sin designar"}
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

                <footer className="resultados-match__footer">
                  <p className="resultados-match__hint">
                    <span aria-hidden="true">ℹ️</span>
                    {errores[match.id]
                      ? errores[match.id]
                      : isSaved
                        ? "Resultado computado en la tabla de clasificación."
                        : suspendido
                          ? "Partido suspendido: reprogramalo para cargar el resultado."
                          : !comenzo
                            ? "El resultado se habilita cuando comienza el partido."
                            : "Ingresá el tanteador y presioná guardar para impactar la tabla."}
                  </p>
                  <div className="resultados-actions">
                    {isSaved ? (
                      <>
                        <span className="resultados-confirmed">
                          <IconCheck size={14} /> Marcador oficial asentado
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
                          <IconCheck size={16} />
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
