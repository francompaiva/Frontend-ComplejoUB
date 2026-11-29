import React, { useState } from 'react';
import { useComplejo, type UserTeamParticipation } from '../context/ComplejoContext';
import { equiposApi } from '../api/endpoints';

const ESTADO = { ACEPTADA: 'Confirmado', PENDIENTE: 'Pendiente', RECHAZADA: 'Rechazó' } as const;

/** Plantel del equipo para su capitán: estado de cada invitación e invitación de jugadores (RF-14). */
export const PlantelCapitan: React.FC<{ equipo: UserTeamParticipation }> = ({ equipo }) => {
  const { refreshAllData } = useComplejo();
  const [abierto, setAbierto] = useState(false);
  const [dni, setDni] = useState('');
  const [dorsal, setDorsal] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'success' | 'error' } | null>(null);

  const plantel = equipo.squad ?? [];
  const confirmados = plantel.filter((j) => j.invitation === 'ACEPTADA').length;
  const activos = plantel.filter((j) => j.invitation !== 'RECHAZADA').length;
  const completo = equipo.maxPlayers !== undefined && activos >= equipo.maxPlayers;

  const invitar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setMensaje(null);
    try {
      const res: any = await equiposApi.invitar(Number(equipo.teamId), {
        dni,
        ...(dorsal ? { dorsal: Number(dorsal) } : {}),
      });
      setMensaje({ texto: res?.message || 'Invitación enviada.', tipo: 'success' });
      setDni('');
      setDorsal('');
      await refreshAllData();
    } catch (err: any) {
      setMensaje({ texto: err?.message || 'No se pudo enviar la invitación.', tipo: 'error' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="ub-squad">
      <button type="button" className="mr-text-btn" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        {abierto ? 'Ocultar plantel' : `Ver plantel (${confirmados} confirmados${equipo.minPlayers ? ` · mínimo ${equipo.minPlayers}` : ''})`}
      </button>

      {abierto && (
        <>
          <ul className="ub-squad__list">
            {plantel.map((j) => (
              <li key={j.id}>
                <span>
                  {j.name}
                  {j.isCaptain ? ' (Capitán)' : ''}
                  {j.dorsal ? ` · #${j.dorsal}` : ''}
                </span>
                <span className={`ub-squad__state ub-squad__state--${j.invitation.toLowerCase()}`}>
                  {ESTADO[j.invitation]}
                </span>
              </li>
            ))}
          </ul>

          {equipo.canEdit && !completo && (
            <form className="ub-squad__form" onSubmit={invitar}>
              <input
                className="ub-input"
                type="text"
                inputMode="numeric"
                required
                minLength={7}
                maxLength={8}
                placeholder="DNI del jugador"
                aria-label="DNI del jugador a invitar"
                value={dni}
                onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
              />
              <input
                className="ub-input ub-squad__dorsal"
                type="text"
                inputMode="numeric"
                maxLength={2}
                placeholder="Dorsal"
                aria-label="Dorsal (opcional)"
                value={dorsal}
                onChange={(e) => setDorsal(e.target.value.replace(/\D/g, ''))}
              />
              <button type="submit" className="mr-primary-btn" disabled={enviando || dni.length < 7}>
                {enviando ? 'Enviando...' : 'Invitar'}
              </button>
            </form>
          )}
          {equipo.canEdit && completo && <p>El plantel alcanzó el máximo de {equipo.maxPlayers} jugadores.</p>}
          {mensaje && (
            <p className={`mr-message mr-message--${mensaje.tipo}`} role="status">{mensaje.texto}</p>
          )}
        </>
      )}
    </div>
  );
};

export default PlantelCapitan;
