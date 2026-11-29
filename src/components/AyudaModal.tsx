import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PREGUNTAS, type PerfilAyuda } from '../utils/preguntasFrecuentes';

const normalizar = (t: string) =>
  t.normalize('NFD').replace(/\p{M}/gu, '').replace(/\*\*/g, '').toLowerCase();

const conNegrita = (t: string) =>
  t.split('**').map((parte, i) => (i % 2 ? <strong key={i}>{parte}</strong> : parte));

/** Manual de usuario dentro de la aplicación: preguntas frecuentes según el perfil. */
export const AyudaModal: React.FC<{ perfil: PerfilAyuda; onClose: () => void }> = ({ perfil, onClose }) => {
  const [busqueda, setBusqueda] = useState('');
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => previo?.focus();
  }, []);

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [onClose]);

  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const visibles = PREGUNTAS.filter((q) => {
    if (!q.perfiles.includes(perfil)) return false;
    const contenido = normalizar([q.tema, q.pregunta, ...(q.pasos ?? []), q.texto ?? ''].join(' '));
    return palabras.every((p) => contenido.includes(p));
  });
  const temas = [...new Set(visibles.map((q) => q.tema))];

  return createPortal(
    <div className="ub-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} tabIndex={-1} className="ub-modal-panel ub-modal-form ub-help" role="dialog" aria-modal="true" aria-labelledby="ayuda-titulo">
        <h3 id="ayuda-titulo">Preguntas frecuentes</h3>
        <input
          className="ub-input"
          type="search"
          placeholder="Buscá por tema o palabra"
          aria-label="Buscar en la ayuda"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <div className="ub-help__list">
          {temas.map((tema) => (
            <section key={tema}>
              <h4>{tema}</h4>
              {visibles.filter((q) => q.tema === tema).map((q) => (
                <details key={q.pregunta}>
                  <summary>{q.pregunta}</summary>
                  <div className="ub-help__answer">
                    {q.pasos && <ol>{q.pasos.map((paso) => <li key={paso}>{conNegrita(paso)}</li>)}</ol>}
                    {q.texto && <p>{conNegrita(q.texto)}</p>}
                  </div>
                </details>
              ))}
            </section>
          ))}
          <div role="status">
            {!visibles.length && <p>No encontramos preguntas con esa búsqueda. Probá con otra palabra.</p>}
          </div>
        </div>

        <div className="ub-modal-form__actions">
          <button type="button" className="ub-button ub-button--secondary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default AyudaModal;
