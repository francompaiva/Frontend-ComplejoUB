import React from 'react';
import Contador from './Contador';

export interface JugadorGoleador { id: number; nombre: string }

interface Props {
  equipos: { nombre: string; goles: number; jugadores: JugadorGoleador[] }[];
  valores: Record<number, number>;
  onCambio: (jugadorId: number, goles: number) => void;
}

/** Asignación de goles por jugador, con el avance de cada equipo respecto del marcador. */
export const GoleadoresEditor: React.FC<Props> = ({ equipos, valores, onCambio }) => (
  <div className="ub-scorers">
    {equipos.map((eq) => {
      const asignados = eq.jugadores.reduce((acc, j) => acc + (valores[j.id] ?? 0), 0);
      const restantes = eq.goles - asignados;
      return (
        <div key={eq.nombre} className="ub-scorers__team">
          <div className="ub-scorers__head">
            <strong>{eq.nombre}</strong>
            <span className={restantes < 0 ? 'is-over' : restantes === 0 && eq.goles > 0 ? 'is-done' : ''}>
              {asignados} de {eq.goles}
            </span>
          </div>
          {eq.jugadores.length === 0 && <p>Sin jugadores confirmados.</p>}
          {eq.jugadores.map((j) => {
            const valor = valores[j.id] ?? 0;
            return (
              <div key={j.id} className={`ub-scorers__row${valor > 0 ? ' has-goals' : ''}`}>
                <span>{j.nombre}</span>
                <Contador
                  valor={valor}
                  max={Math.max(valor, valor + restantes)}
                  onCambio={(n) => onCambio(j.id, n)}
                  etiqueta={`Goles de ${j.nombre}`}
                />
              </div>
            );
          })}
        </div>
      );
    })}
  </div>
);

export default GoleadoresEditor;
