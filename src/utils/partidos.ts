
import type { FixtureMatch } from '../data/mockData';

export const estadoVisiblePartido = (partido: FixtureMatch): string => {
  // No modificar partidos disputados, suspendidos,
  // reprogramados ni fechas libres.
  if (!partidoPendiente(partido) || partido.isFreeDate) {
    return partido.status;
  }

  const fecha = partido.date?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];

  if (!fecha) {
    return partido.status;
  }

  // Fecha actual en Argentina.
  const hoy = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());

  // Un partido sin resultado pasa a pendiente
  // desde el día siguiente al encuentro.
  if (fecha < hoy) {
    return 'Pendiente de resultado';
  }

  return partido.status;
};

/** Indica si el encuentro ya terminó (una hora después de su inicio, en horario argentino). */
export const partidoTerminado = (partido: FixtureMatch): boolean => {
  const fecha = partido.date?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const hora = partido.time?.match(/^\d{2}:\d{2}/)?.[0];
  if (!fecha || !hora) return false;
  return Date.parse(`${fecha}T${hora}:00-03:00`) + 3600000 <= Date.now();
};

export const partidoPendiente = (partido: FixtureMatch): boolean =>
  partido.status === 'Programado' || partido.status === 'Reprogramado';
