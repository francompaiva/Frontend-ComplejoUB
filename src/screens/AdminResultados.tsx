import React, { useState } from "react";
import { useComplejo } from "../context/ComplejoContext";
import {
  IconTrophy,
  IconBall,
  IconCalendar,
  IconCheck,
  IconWhistle,
} from "../components/Icons";
import { estadoVisiblePartido } from "../utils/partidos";
import "./AdminResultados.css";

export const AdminResultados: React.FC = () => {
  const { fixtures, saveMatchResult } = useComplejo();
  const [scores, setScores] = useState<
    Record<number, { home: number; away: number }>
  >({});
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pending" | "played"
  >("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Partidos jugables (excluyendo fechas libres)
  const playableMatches = fixtures.filter((f) => !f.isFreeDate);

  const filteredMatches = playableMatches.filter((match) => {
    const isSaved = savedIds.has(match.id) || match.status === "Disputado";
    if (filterStatus === "pending" && isSaved) return false;
    if (filterStatus === "played" && !isSaved) return false;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const matchText =
        `${match.homeTeam} ${match.awayTeam} ${match.tournamentName || ""} ${match.round || ""}`.toLowerCase();
      if (!matchText.includes(term)) return false;
    }
    return true;
  });

  const handleScoreChange = (
    matchId: number,
    side: "home" | "away",
    val: number,
  ) => {
    setScores((prev) => ({
      ...prev,
      [matchId]: {
        home: prev[matchId]?.home ?? 0,
        away: prev[matchId]?.away ?? 0,
        [side]: Math.max(0, val),
      },
    }));
  };

  const handleSaveResult = (matchId: number) => {
    const current = scores[matchId] || { home: 0, away: 0 };
    saveMatchResult(matchId, current.home, current.away, "Disputado");
    setSavedIds((prev) => new Set([...prev, matchId]));
  };

  const handleEditResult = (matchId: number) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      next.delete(matchId);
      return next;
    });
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
        <div className="resultados-counter" aria-label="Total de partidos">
          <span>Total partidos</span>
          <strong>
            {playableMatches.length} <small>encuentros</small>
          </strong>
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
            Pendientes (
            {
              playableMatches.filter(
                (m) => m.status !== "Disputado" && !savedIds.has(m.id),
              ).length
            }
            )
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("played")}
            className={`resultados-filter ${filterStatus === "played" ? "resultados-filter--active" : ""}`}
            aria-pressed={filterStatus === "played"}
          >
            Disputados (
            {
              playableMatches.filter(
                (m) => m.status === "Disputado" || savedIds.has(m.id),
              ).length
            }
            )
          </button>
        </div>
        <label className="resultados-search">
          <span className="resultados-sr-only">
            Buscar partidos por equipo o torneo
          </span>
          <input
            type="text"
            placeholder="Buscar por equipo o torneo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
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
            const isSaved =
              savedIds.has(match.id) || match.status === "Disputado";
            const currentScore = scores[match.id] || {
              home: match.homeScore ?? 0,
              away: match.awayScore ?? 0,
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
                      <span>Goles</span>
                      <input
                        type="number"
                        min="0"
                        max="99"
                        disabled={isSaved}
                        aria-label={`Goles de ${match.homeTeam}`}
                        value={currentScore.home}
                        onChange={(e) =>
                          handleScoreChange(
                            match.id,
                            "home",
                            parseInt(e.target.value) || 0,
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
                        {match.refereeName || "Árbitro Oficial AFA/UB"}
                      </span>
                    </div>
                  </div>

                  <div className="resultados-team resultados-team--away">
                    <label className="resultados-score">
                      <span>Goles</span>
                      <input
                        type="number"
                        min="0"
                        max="99"
                        disabled={isSaved}
                        aria-label={`Goles de ${match.awayTeam}`}
                        value={currentScore.away}
                        onChange={(e) =>
                          handleScoreChange(
                            match.id,
                            "away",
                            parseInt(e.target.value) || 0,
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
                    {isSaved
                      ? "Resultado computado en la tabla de clasificación."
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
                          onClick={() => handleEditResult(match.id)}
                          className="resultados-button resultados-button--secondary"
                        >
                          Editar tanteador
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSaveResult(match.id)}
                        className="resultados-button resultados-button--primary"
                      >
                        <IconCheck size={16} />
                        Guardar marcador oficial
                      </button>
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
