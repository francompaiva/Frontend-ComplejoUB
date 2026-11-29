import React, { useState } from 'react';
import { useComplejo, type UserTeamParticipation } from '../context/ComplejoContext';
import { useDialogo } from './dialogoContext';
import { esDeporteDeSets } from '../utils/deportes';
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

  const { preguntar } = useDialogo();
  const sinDorsal = esDeporteDeSets(equipo.sport);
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

  const accion = async (ejecutar: () => Promise<unknown>, exito: string) => {
    setEnviando(true);
    setMensaje(null);
    try {
      await ejecutar();
      setMensaje({ texto: exito, tipo: 'success' });
      await refreshAllData();
    } catch (err: any) {
      setMensaje({ texto: err?.message || 'No se pudo completar la operación.', tipo: 'error' });
    } finally {
      setEnviando(false);
    }
  };

  const quitar = async (id: number, nombre: string, pendiente: boolean) => {
    const r = await preguntar({
      titulo: pendiente ? 'Anular invitación' : 'Quitar jugador',
      mensaje: `${nombre} ${pendiente ? 'ya no podrá aceptar la invitación' : 'dejará de integrar el plantel'}. Se le avisará.`,
      confirmar: pendiente ? 'Anular invitación' : 'Quitar jugador',
      peligro: true,
    });
    if (r) await accion(() => equiposApi.quitarJugador(Number(equipo.teamId), id), 'Plantel actualizado.');
  };

  const darDeBaja = async () => {
    const r = await preguntar({
      titulo: `Dar de baja a ${equipo.teamName}`,
      mensaje: 'El equipo sale del torneo, se avisa a los jugadores y se reintegra la inscripción.',
      confirmar: 'Dar de baja',
      peligro: true,
    });
    if (r) await accion(() => equiposApi.retirar(Number(equipo.teamId)), 'El equipo fue dado de baja.');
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
                  {j.dorsal && !sinDorsal ? ` · #${j.dorsal}` : ''}
                </span>
                <span className={`ub-squad__state ub-squad__state--${j.invitation.toLowerCase()}`}>
                  {ESTADO[j.invitation]}
                </span>
                {equipo.canEdit && !j.isCaptain && (
                  <button type="button" className="ub-inline-remove" disabled={enviando}
                    aria-label={`Quitar a ${j.name}`} title="Quitar del plantel"
                    onClick={() => void quitar(j.id, j.name, j.invitation === 'PENDIENTE')}>✕</button>
                )}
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
              {!sinDorsal && (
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
              )}
              <button type="submit" className="mr-primary-btn" disabled={enviando || dni.length < 7}>
                {enviando ? 'Enviando...' : 'Invitar'}
              </button>
            </form>
          )}
          {equipo.canEdit && completo && <p>El plantel está completo ({equipo.maxPlayers} {equipo.maxPlayers === 1 ? 'jugador' : 'jugadores'}).</p>}
          {equipo.canEdit && (
            <button type="button" className="ub-chip-button ub-chip-button--danger" disabled={enviando} onClick={() => void darDeBaja()}>
              Dar de baja el equipo
            </button>
          )}
          {mensaje && (
            <p className={`mr-message mr-message--${mensaje.tipo}`} role="status">{mensaje.texto}</p>
          )}
        </>
      )}
    </div>
  );
};

export default PlantelCapitan;
