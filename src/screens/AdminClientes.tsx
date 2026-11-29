import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api/endpoints';
import { useDialogo } from '../components/dialogoContext';

interface Cliente {
  id: number;
  nombre: string;
  email: string;
  dni: string | null;
  telefono: string | null;
  inasistencias: number;
  estado_cuenta: string;
  suspension_hasta: string | null;
  email_verificado: number;
  reservas: number;
}

type Filtro = 'todos' | 'faltas' | 'suspendidos';

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  });

/** Clientes registrados y control de suspensiones por inasistencias. */
export const AdminClientes: React.FC = () => {
  const { preguntar, avisar } = useDialogo();
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const cargar = useCallback(async () => {
    try {
      const data = await adminApi.getClientes();
      setClientes(Array.isArray(data) ? data : []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los clientes.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  const levantar = async (c: Cliente) => {
    const r = await preguntar({
      titulo: 'Levantar suspensión',
      mensaje: `${c.nombre} podrá volver a reservar y su contador de inasistencias quedará en 0.`,
      confirmar: 'Levantar suspensión',
    });
    if (!r) return;
    try {
      await adminApi.levantarSuspension(c.id);
      await cargar();
    } catch (e) {
      await avisar('No se pudo levantar la suspensión', e instanceof Error ? e.message : undefined);
    }
  };

  const texto = busqueda.trim().toLowerCase();
  const suspendidos = (clientes ?? []).filter((c) => c.estado_cuenta === 'Suspendida');
  const visibles = (clientes ?? []).filter(
    (c) =>
      (filtro === 'todos' || (filtro === 'suspendidos' ? c.estado_cuenta === 'Suspendida' : c.inasistencias > 0)) &&
      (!texto || [c.nombre, c.email, c.dni ?? ''].some((v) => v.toLowerCase().includes(texto)))
  );

  return (
    <section className="admin-reportes">
      <header className="reportes-header">
        <div className="reportes-header__intro">
          <span className="reportes-eyebrow">ADMINISTRACIÓN · COMPLEJO UB</span>
          <h1>Clientes</h1>
          <p>Cuentas registradas, inasistencias acumuladas y suspensiones vigentes.</p>
        </div>
        <div className="reportes-header__counter">
          <span>SUSPENDIDOS</span>
          <strong>{suspendidos.length}</strong>
          <small>de {clientes?.length ?? 0} clientes</small>
        </div>
      </header>

      {error && <p className="ub-form-error" role="alert">{error}</p>}

      <section className="reportes-panel">
        <div className="ub-toolbar">
          <div className="ub-tabs" role="group" aria-label="Filtrar clientes">
            {([['todos', 'Todos'], ['faltas', 'Con inasistencias'], ['suspendidos', 'Suspendidos']] as [Filtro, string][]).map(([id, nombre]) => (
              <button key={id} type="button" className={`ub-tab${filtro === id ? ' is-active' : ''}`} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>
                {nombre}
              </button>
            ))}
          </div>
          <input className="ub-input ub-toolbar__search" type="search" placeholder="Buscar por nombre, correo o DNI" aria-label="Buscar cliente" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>

        <div className="reportes-table-wrap">
          <table className="reportes-table">
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col">Contacto</th>
                <th scope="col" className="reportes-table__center">Reservas</th>
                <th scope="col" className="reportes-table__center">Inasistencias</th>
                <th scope="col">Estado</th>
                <th scope="col" className="reportes-table__right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {clientes === null && !error && <tr><td colSpan={6} className="reportes-table__empty">Cargando clientes...</td></tr>}
              {clientes !== null && visibles.length === 0 && <tr><td colSpan={6} className="reportes-table__empty">No hay clientes para mostrar.</td></tr>}
              {visibles.map((c) => {
                const suspendido = c.estado_cuenta === 'Suspendida';
                return (
                  <tr key={c.id}>
                    <td className="reportes-table__name">{c.nombre}<br /><small>DNI {c.dni ?? 'sin cargar'}</small></td>
                    <td>{c.email}<br /><small>{c.telefono ?? 'Sin teléfono'}</small></td>
                    <td className="reportes-table__center">{c.reservas}</td>
                    <td className="reportes-table__center">{c.inasistencias} / 3</td>
                    <td>
                      <span className={`ub-badge${suspendido ? ' ub-badge--danger' : ''}`}>{suspendido ? 'Suspendido' : c.email_verificado ? 'Activo' : 'Sin verificar'}</span>
                      {suspendido && c.suspension_hasta && <><br /><small>hasta {fechaHora(c.suspension_hasta)} hs</small></>}
                    </td>
                    <td className="reportes-table__right">
                      {suspendido ? (
                        <button type="button" className="ub-chip-button" onClick={() => void levantar(c)}>Levantar suspensión</button>
                      ) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
};

export default AdminClientes;
