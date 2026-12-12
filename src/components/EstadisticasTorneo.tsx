import React, { useEffect, useState } from 'react';
import { torneosApi } from '../api/endpoints';
import { esDeporteDeSets } from '../utils/deportes';

interface Destacado { equipo: string; valor: number }
interface Estadisticas {
  goleadores: { jugador_id: number; jugador: string; equipo: string; goles: number }[];
  tarjetas: { jugador_id: number; jugador: string; equipo: string | null; amarillas: number; rojas: number }[];
  mejorAtaque: Destacado | null;
  mejorDefensa: Destacado | null;
  masVictorias: Destacado | null;
}

/** RF-21: goleadores, tarjetas y rendimiento de los equipos de un torneo. Tenis y pádel no tienen goles ni tarjetas. */
export const EstadisticasTorneo: React.FC<{ torneoId: string; deporte: string }> = ({ torneoId, deporte }) => {
  const [resultado, setResultado] = useState<{ id: string; datos: Estadisticas | null; error: string | null } | null>(null);

  useEffect(() => {
    let activo = true;
    torneosApi
      .getEstadisticas(Number(torneoId))
      .then((datos: Estadisticas) => {
        if (activo) setResultado({ id: torneoId, datos, error: null });
      })
      .catch((err: unknown) => {
        if (activo) {
          setResultado({ id: torneoId, datos: null, error: err instanceof Error ? err.message : 'No se pudieron cargar las estadísticas.' });
        }
      });
    return () => {
      activo = false;
    };
  }, [torneoId]);

  if (!resultado || resultado.id !== torneoId) return <p className="mt-empty-detail">Cargando estadísticas...</p>;
  if (!resultado.datos) return <p className="mt-empty-detail">{resultado.error}</p>;

  const { goleadores, tarjetas, mejorAtaque, mejorDefensa, masVictorias } = resultado.datos;
  const sets = esDeporteDeSets(deporte);
  const unidad = sets ? 'sets' : 'goles';
  if (!masVictorias) return <p className="mt-empty-detail">Las estadísticas se generan cuando se disputan partidos.</p>;

  return (
    <div className="ub-tournament-stats">
      <div className="ub-stats">
        <div><strong>{masVictorias.equipo}</strong><span>Más victorias ({masVictorias.valor})</span></div>
        {mejorAtaque && <div><strong>{mejorAtaque.equipo}</strong><span>Mejor ataque ({mejorAtaque.valor} {unidad})</span></div>}
        {mejorDefensa && <div><strong>{mejorDefensa.equipo}</strong><span>Mejor defensa ({mejorDefensa.valor} {unidad} en contra)</span></div>}
      </div>

      {!sets && (
        <>
          <h3>Goleadores</h3>
          {goleadores.length === 0 ? (
            <p className="mt-empty-detail">Todavía no hay goleadores registrados.</p>
          ) : (
            <div className="mt-table-scroll">
              <table className="mt-standings-table">
                <thead><tr><th>#</th><th>Jugador</th><th>Equipo</th><th>Goles</th></tr></thead>
                <tbody>
                  {goleadores.map((g, i) => (
                    <tr key={`${g.jugador_id}-${g.equipo}`} className={i === 0 ? 'is-leader' : ''}>
                      <td>{i + 1}</td>
                      <td className="mt-team-name">{g.jugador}</td>
                      <td>{g.equipo}</td>
                      <td className="mt-points">{g.goles}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {!sets && (
        <>
      <h3>Tarjetas</h3>
      {tarjetas.length === 0 ? (
        <p className="mt-empty-detail">No hay tarjetas registradas.</p>
      ) : (
        <div className="mt-table-scroll">
          <table className="mt-standings-table">
            <thead><tr><th>Jugador</th><th>Equipo</th><th>Amarillas</th><th>Rojas</th></tr></thead>
            <tbody>
              {tarjetas.map((t) => (
                <tr key={t.jugador_id}>
                  <td className="mt-team-name">{t.jugador}</td>
                  <td>{t.equipo ?? '-'}</td>
                  <td>{t.amarillas}</td>
                  <td>{t.rojas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}
    </div>
  );
};

export default EstadisticasTorneo;
