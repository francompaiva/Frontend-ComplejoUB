import React, { useState } from 'react';

export interface EstadisticaDeporte {
  deporte: string;
  jugados: number;
  ganados: number;
  empatados: number;
  perdidos: number;
  goles: number;
  amarillas: number;
  rojas: number;
}

const NOMBRES: Record<string, string> = { 'Futbol 5': 'Fútbol 5', 'Futbol 8': 'Fútbol 8', 'Futbol 11': 'Fútbol 11', Padel: 'Pádel' };

/** Rendimiento del jugador en cada deporte. Tenis y pádel no muestran goles ni empates. */
export const EstadisticasJugador: React.FC<{ datos: EstadisticaDeporte[] }> = ({ datos }) => {
  const [elegido, setElegido] = useState('');
  const d = datos.find((x) => x.deporte === elegido) ?? datos[0];

  if (!d) return <p className="mr-panel-empty">Tus estadísticas aparecen cuando tu equipo juega su primer partido.</p>;

  const futbol = d.deporte.startsWith('Futbol');
  const porcentaje = (n: number) => (d.jugados > 0 ? Math.round((n / d.jugados) * 100) : 0);

  return (
    <div className="ub-player">
      <div className="ub-tabs" role="group" aria-label="Deporte">
        {datos.map((x) => (
          <button
            key={x.deporte}
            type="button"
            className={`ub-tab${x.deporte === d.deporte ? ' is-active' : ''}`}
            aria-pressed={x.deporte === d.deporte}
            onClick={() => setElegido(x.deporte)}
          >
            {NOMBRES[x.deporte] ?? x.deporte}
          </button>
        ))}
      </div>

      <div className="ub-player__main">
        <div className="ub-player__ring" style={{ '--valor': `${porcentaje(d.ganados)}%` } as React.CSSProperties}>
          <div>
            <strong>{porcentaje(d.ganados)}%</strong>
            <span>victorias</span>
          </div>
        </div>
        <div className="ub-player__bars">
          {[
            { nombre: 'Ganados', valor: d.ganados, clase: 'win' },
            ...(futbol ? [{ nombre: 'Empatados', valor: d.empatados, clase: 'draw' }] : []),
            { nombre: 'Perdidos', valor: d.perdidos, clase: 'loss' },
          ].map((b) => (
            <div key={b.nombre} className="ub-player__bar">
              <span>{b.nombre}</span>
              <div><i className={`is-${b.clase}`} style={{ width: `${porcentaje(b.valor)}%` }} /></div>
              <strong>{b.valor}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="ub-player__cells">
        <div><strong>{d.jugados}</strong><span>Partidos</span></div>
        {futbol && <div><strong>{d.goles}</strong><span>Goles</span></div>}
        <div className="is-yellow"><strong>{d.amarillas}</strong><span>Amarillas</span></div>
        <div className="is-red"><strong>{d.rojas}</strong><span>Rojas</span></div>
      </div>
    </div>
  );
};

export default EstadisticasJugador;
