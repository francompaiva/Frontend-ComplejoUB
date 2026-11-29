import React, { useCallback, useEffect, useState } from 'react';
import { sancionesApi } from '../api/endpoints';
import { useDialogo } from './dialogoContext';
import type { Tournament } from '../data/mockData';

interface Sancion {
  id: number;
  usuario_nombre: string;
  tipo_sancion: string;
  descripcion: string;
  fecha_sancion: string;
  creador_nombre: string;
  torneo_nombre: string | null;
}

interface JugadorPlantel { fk_usuario_id: number; nombre: string; estado_invitacion: string }

const TIPOS = ['Observación', 'Conducta antideportiva', 'Suspensión deportiva', 'Incomparecencia'];

// Se modifican desde Clientes y desde la tabla de posiciones, respectivamente.
const AUTOMATICAS = ['Suspensión 2 semanas', 'Penalización de puntos'];

const claseSancion = (tipo: string) =>
  tipo === 'Tarjeta Amarilla' ? 'is-yellow' : tipo === 'Tarjeta Roja' ? 'is-red'
    : tipo.startsWith('Suspensión') || tipo === 'Penalización de puntos' ? 'is-orange' : 'is-neutral';

/** RF-20: registro y consulta de sanciones y observaciones de jugadores. */
export const SancionesPanel: React.FC<{ tournaments: Tournament[] }> = ({ tournaments }) => {
  const { preguntar } = useDialogo();
  const conEquipos = tournaments.filter((t) => t.registeredTeams.length > 0);
  const [sanciones, setSanciones] = useState<Sancion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [torneoId, setTorneoId] = useState('');
  const [equipoId, setEquipoId] = useState('');
  const [jugadorId, setJugadorId] = useState('');
  const [tipo, setTipo] = useState(TIPOS[0]);
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [exito, setExito] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const data = await sancionesApi.getAll();
      setSanciones(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las sanciones.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  const equipos = conEquipos.find((t) => t.id === torneoId)?.registeredTeams ?? [];
  const jugadores = ((equipos.find((e) => e.id === equipoId)?.players ?? []) as unknown as JugadorPlantel[])
    .filter((j) => j.estado_invitacion === 'ACEPTADA');

  const anular = async (s: Sancion) => {
    const r = await preguntar({
      titulo: 'Anular sanción',
      mensaje: `${s.tipo_sancion} de ${s.usuario_nombre}. Se elimina del historial y se notifica al jugador.`,
      confirmar: 'Anular sanción',
      peligro: true,
    });
    if (!r) return;
    try {
      await sancionesApi.anular(s.id);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo anular la sanción.');
    }
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setError(null);
    setExito(false);
    try {
      await sancionesApi.create({ usuarioId: Number(jugadorId), tipoSancion: tipo, descripcion: descripcion.trim() });
      setDescripcion('');
      setExito(true);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la sanción.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="ub-sanctions">
      <form className="ub-card ub-sanctions__form" onSubmit={guardar}>
        <h3>Registrar sanción u observación</h3>
        <label className="ub-field">
          <span className="ub-field__label">Torneo</span>
          <select className="ub-input" required value={torneoId} onChange={(e) => { setTorneoId(e.target.value); setEquipoId(''); setJugadorId(''); }}>
            <option value="">Seleccionar...</option>
            {conEquipos.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="ub-field">
          <span className="ub-field__label">Equipo</span>
          <select className="ub-input" required value={equipoId} disabled={!torneoId} onChange={(e) => { setEquipoId(e.target.value); setJugadorId(''); }}>
            <option value="">Seleccionar...</option>
            {equipos.map((eq) => <option key={eq.id} value={eq.id}>{eq.name}</option>)}
          </select>
        </label>
        <label className="ub-field">
          <span className="ub-field__label">Jugador</span>
          <select className="ub-input" required value={jugadorId} disabled={!equipoId} onChange={(e) => setJugadorId(e.target.value)}>
            <option value="">Seleccionar...</option>
            {jugadores.map((j) => <option key={j.fk_usuario_id} value={j.fk_usuario_id}>{j.nombre}</option>)}
          </select>
        </label>
        <label className="ub-field">
          <span className="ub-field__label">Tipo</span>
          <select className="ub-input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {TIPOS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className="ub-field">
          <span className="ub-field__label">Descripción</span>
          <textarea className="ub-input" rows={3} required maxLength={1000} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </label>
        {error && <p className="ub-form-error" role="alert">{error}</p>}
        {exito && <p role="status">Sanción registrada. El jugador fue notificado.</p>}
        <button type="submit" className="ub-button ub-button--primary" disabled={guardando || !jugadorId}>
          {guardando ? 'Guardando...' : 'Registrar sanción'}
        </button>
      </form>

      <div className="ub-card ub-sanctions__list">
        <h3>Historial disciplinario</h3>
        {sanciones === null ? (
          <p>Cargando...</p>
        ) : sanciones.length === 0 ? (
          <p>No hay sanciones registradas.</p>
        ) : (
          <ul>
            {sanciones.map((s) => (
              <li key={s.id} className={claseSancion(s.tipo_sancion)}>
                <div>
                  <strong>{s.usuario_nombre}</strong>
                  <span>{new Date(s.fecha_sancion).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}</span>
                </div>
                <p><b>{s.tipo_sancion}</b>{s.torneo_nombre ? ` · ${s.torneo_nombre}` : ''}</p>
                <p>{s.descripcion}</p>
                <div>
                  <small>Registrada por {s.creador_nombre}</small>
                  {!AUTOMATICAS.includes(s.tipo_sancion) && (
                    <button type="button" className="ub-chip-button ub-chip-button--danger" onClick={() => void anular(s)}>Anular</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default SancionesPanel;
