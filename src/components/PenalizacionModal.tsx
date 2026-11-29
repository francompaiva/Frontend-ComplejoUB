import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useComplejo } from '../context/ComplejoContext';
import type { StandingRow } from '../data/mockData';

/** Penalización de puntos a un equipo por incomparecencia u otra falta (RF-05). */
export const PenalizacionModal: React.FC<{ equipo: StandingRow; onClose: () => void }> = ({ equipo, onClose }) => {
  const { penalizeTeam } = useComplejo();
  const [puntos, setPuntos] = useState(String(equipo.penalty || 3));
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cerrar = () => {
    if (!guardando) onClose();
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando || !equipo.id) return;
    setGuardando(true);
    setError(null);
    try {
      await penalizeTeam(equipo.id, Number(puntos), motivo.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la penalización.');
      setGuardando(false);
    }
  };

  return createPortal(
    <div className="ub-modal-backdrop" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <form className="ub-modal-panel ub-modal-form" role="dialog" aria-modal="true" aria-labelledby="penalizacion-titulo" onSubmit={guardar}>
        <h3 id="penalizacion-titulo">Penalizar a {equipo.team}</h3>
        <p>El total indicado reemplaza a la penalización anterior y se descuenta de la tabla. Usá 0 para quitarla.</p>
        <label className="ub-field">
          <span className="ub-field__label">Puntos descontados en total</span>
          <input className="ub-input" type="number" min={0} max={50} step={1} required value={puntos} onChange={(e) => setPuntos(e.target.value)} />
        </label>
        <label className="ub-field">
          <span className="ub-field__label">Motivo</span>
          <textarea className="ub-input" rows={3} required minLength={3} maxLength={300} placeholder="Ej.: no se presentó a la fecha 2" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
        {error && <p className="ub-form-error" role="alert">{error}</p>}
        <div className="ub-modal-form__actions">
          <button type="button" className="ub-button ub-button--secondary" onClick={cerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="ub-button ub-button--primary" disabled={guardando}>{guardando ? 'Guardando...' : 'Aplicar'}</button>
        </div>
      </form>
    </div>,
    document.body
  );
};

export default PenalizacionModal;
