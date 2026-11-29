import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DialogoContext, type Dialogos, type OpcionesDialogo, type RespuestaDialogo } from './dialogoContext';

type Abierto = OpcionesDialogo & { soloAviso?: boolean };

/** Ventanas de confirmación y aviso con el estilo de la página, en lugar de las del navegador. */
export const DialogoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const [texto, setTexto] = useState('');
  const [casilla, setCasilla] = useState(false);
  const resolver = useRef<((r: RespuestaDialogo | null) => void) | null>(null);

  const abrir = useCallback((opciones: Abierto) => {
    resolver.current?.(null);
    setTexto('');
    setCasilla(false);
    setAbierto(opciones);
    return new Promise<RespuestaDialogo | null>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const cerrar = useCallback((respuesta: RespuestaDialogo | null) => {
    resolver.current?.(respuesta);
    resolver.current = null;
    setAbierto(null);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar(null);
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [abierto, cerrar]);

  const api = useMemo<Dialogos>(
    () => ({
      preguntar: abrir,
      avisar: async (titulo, mensaje) => {
        await abrir({ titulo, mensaje, confirmar: 'Entendido', soloAviso: true });
      },
    }),
    [abrir]
  );

  return (
    <DialogoContext.Provider value={api}>
      {children}
      {abierto &&
        createPortal(
          <div className="ub-modal-backdrop ub-dialog" onClick={(e) => e.target === e.currentTarget && cerrar(null)}>
            <form
              className="ub-modal-panel ub-modal-form"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="ub-dialog-titulo"
              onSubmit={(e) => {
                e.preventDefault();
                if (abierto.campo && !texto.trim()) return;
                cerrar({ texto: texto.trim(), casilla });
              }}
            >
              <h3 id="ub-dialog-titulo">{abierto.titulo}</h3>
              {abierto.mensaje && <p>{abierto.mensaje}</p>}
              {abierto.campo && (
                <label className="ub-field">
                  <span className="ub-field__label">{abierto.campo.etiqueta}</span>
                  <textarea
                    className="ub-input"
                    rows={3}
                    maxLength={300}
                    required
                    autoFocus
                    placeholder={abierto.campo.placeholder}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                  />
                </label>
              )}
              {abierto.casilla && (
                <label className="ub-check">
                  <input type="checkbox" checked={casilla} onChange={(e) => setCasilla(e.target.checked)} />
                  <span>{abierto.casilla}</span>
                </label>
              )}
              <div className="ub-modal-form__actions">
                {!abierto.soloAviso && (
                  <button type="button" className="ub-button ub-button--secondary" onClick={() => cerrar(null)}>
                    {abierto.cancelar ?? 'Volver'}
                  </button>
                )}
                <button
                  type="submit"
                  autoFocus={!abierto.campo}
                  className={`ub-button ${abierto.peligro ? 'ub-button--danger' : 'ub-button--primary'}`}
                >
                  {abierto.confirmar ?? 'Confirmar'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </DialogoContext.Provider>
  );
};

export default DialogoProvider;
