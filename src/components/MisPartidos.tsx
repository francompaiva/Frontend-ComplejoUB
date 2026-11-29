import React, { useEffect, useState } from 'react';
import { equiposApi } from '../api/endpoints';
import { fechaCorta, fechaLarga } from '../utils/dateUtils';

interface PartidoPropio {
  id: number;
  fecha: string;
  hora: string;
  estado: string;
  numero_fecha: number;
  goles_local: number | null;
  goles_visitante: number | null;
  torneo_nombre: string;
  deporte: string;
  cancha_nombre: string | null;
  equipo_local: string;
  equipo_visitante: string | null;
  mi_equipo: string;
  arbitro_nombre: string | null;
}

const faltan = (fecha: string, hora: string): string => {
  const ms = Date.parse(`${fecha}T${hora}-03:00`) - Date.now();
  if (ms <= 0) return 'En juego';
  const horas = Math.floor(ms / 3600000);
  if (horas < 1) return 'Falta menos de 1 hora';
  if (horas < 24) return `Faltan ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`;
};

/** Próximos partidos y resultados de los equipos del usuario. */
export const MisPartidos: React.FC = () => {
  const [partidos, setPartidos] = useState<PartidoPropio[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    equiposApi
      .getMisPartidos()
      .then((data: PartidoPropio[]) => activo && setPartidos(Array.isArray(data) ? data : []))
      .catch((e: unknown) => activo && setError(e instanceof Error ? e.message : 'No se pudieron cargar tus partidos.'));
    return () => {
      activo = false;
    };
  }, []);

  if (error) return <p className="mr-message mr-message--error" role="alert">{error}</p>;
  if (!partidos) return <p className="mr-panel-empty">Cargando tus partidos...</p>;
  if (partidos.length === 0) {
    return (
      <div className="mr-empty">
        <h2>Todavía no tenés partidos</h2>
        <p>Cuando tu equipo entre en un fixture, vas a ver acá el rival, el día, la hora y la cancha.</p>
      </div>
    );
  }

  const pendientes = partidos.filter((p) => p.estado !== 'DISPUTADO' && p.equipo_visitante);
  const proximos = pendientes.filter((p) => Date.parse(`${p.fecha}T${p.hora}-03:00`) + 3600000 > Date.now() || p.estado === 'SUSPENDIDO');
  const sinResultado = pendientes.filter((p) => !proximos.includes(p));
  const jugados = partidos.filter((p) => p.estado === 'DISPUTADO').reverse();

  return (
    <div className="ub-matches">
      <h3>Próximos partidos</h3>
      {proximos.length === 0 && <p className="mr-panel-empty">No tenés partidos programados.</p>}
      {proximos.map((p) => (
        <article key={p.id} className="ub-match">
          <div className="ub-match__top">
            <span>{p.torneo_nombre} · Fecha {p.numero_fecha}</span>
            <strong className={p.estado === 'SUSPENDIDO' ? 'is-off' : ''}>
              {p.estado === 'SUSPENDIDO' ? 'Suspendido' : p.estado === 'REPROGRAMADO' ? `Reprogramado · ${faltan(p.fecha, p.hora)}` : faltan(p.fecha, p.hora)}
            </strong>
          </div>
          <div className="ub-match__teams">
            <b className={p.equipo_local === p.mi_equipo ? 'is-mine' : ''}>{p.equipo_local}</b>
            <span>vs</span>
            <b className={p.equipo_visitante === p.mi_equipo ? 'is-mine' : ''}>{p.equipo_visitante}</b>
          </div>
          <div className="ub-match__info">
            <span>{fechaLarga(p.fecha)} · {p.hora.slice(0, 5)} hs</span>
            <span>{p.cancha_nombre ?? 'Cancha a confirmar'}</span>
            <span>Árbitro: {p.arbitro_nombre ?? 'a designar'}</span>
          </div>
        </article>
      ))}

      {sinResultado.length > 0 && (
        <>
          <h3>Pendientes de resultado</h3>
          {sinResultado.map((p) => (
            <div key={p.id} className="ub-match-row">
              <span>{p.equipo_local} vs {p.equipo_visitante}</span>
              <small>{p.torneo_nombre} · {fechaCorta(p.fecha)}</small>
            </div>
          ))}
        </>
      )}

      {jugados.length > 0 && (
        <>
          <h3>Resultados</h3>
          {jugados.map((p) => (
            <div key={p.id} className="ub-match-row">
              <span>
                {p.equipo_local} <b>{p.goles_local} - {p.goles_visitante}</b> {p.equipo_visitante}
              </span>
              <small>{p.torneo_nombre} · {fechaCorta(p.fecha)}</small>
            </div>
          ))}
        </>
      )}
    </div>
  );
};

export default MisPartidos;
