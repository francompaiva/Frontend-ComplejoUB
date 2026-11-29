import React, { useEffect, useRef, useState } from 'react';
import type { Tournament } from '../data/mockData';

interface Props {
  torneos: Tournament[];
  valor: string;
  onCambio: (id: string) => void;
}

/** Lista desplegable de torneos con el estilo de la página. */
export const SelectorTorneo: React.FC<Props> = ({ torneos, valor, onCambio }) => {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const actual = torneos.find((t) => t.id === valor);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', cerrar);
    document.addEventListener('keydown', cerrar);
    return () => {
      document.removeEventListener('mousedown', cerrar);
      document.removeEventListener('keydown', cerrar);
    };
  }, [abierto]);

  return (
    <div className="ub-select" ref={ref}>
      <button
        type="button"
        className="ub-select__button"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-label="Seleccionar torneo"
        disabled={torneos.length === 0}
        onClick={() => setAbierto((v) => !v)}
      >
        <span className="ub-select__text">
          <small>Torneo</small>
          <strong>{actual ? actual.name : 'Sin torneos disponibles'}</strong>
        </span>
        <span className={`ub-select__arrow${abierto ? ' is-open' : ''}`} aria-hidden="true" />
      </button>

      {abierto && (
        <ul className="ub-select__list" role="listbox">
          {torneos.map((t) => (
            <li key={t.id} role="option" aria-selected={t.id === valor}>
              <button
                type="button"
                className={`ub-select__option${t.id === valor ? ' is-selected' : ''}`}
                onClick={() => {
                  onCambio(t.id);
                  setAbierto(false);
                }}
              >
                <strong>{t.name}</strong>
                <small>{t.sport} · {t.status}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SelectorTorneo;
