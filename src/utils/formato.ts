/** Formatos de texto compartidos por las pantallas. */

/** Monto en pesos, por ejemplo "$15.000". Sin dato devuelve "—". */
export const dinero = (monto?: number | null): string =>
  monto === undefined || monto === null ? '—' : `$${Math.round(monto).toLocaleString('es-AR')}`;

const NOMBRES_DEPORTE: Record<string, string> = {
  'Futbol 5': 'Fútbol 5',
  'Futbol 8': 'Fútbol 8',
  'Futbol 11': 'Fútbol 11',
  Padel: 'Pádel',
};

/** Nombre del deporte con tildes, tal como se muestra (la API lo guarda sin tildes). */
export const nombreDeporte = (deporte: string): string => NOMBRES_DEPORTE[deporte] ?? deporte;

/** Fecha y hora de Argentina, por ejemplo "12/12/2026, 18:30". */
export const fechaHora = (iso: string): string =>
  new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  });
