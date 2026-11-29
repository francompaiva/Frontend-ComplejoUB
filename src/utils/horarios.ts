/** Turnos de una hora, en punto, entre las 08:00 y las 23:00. */
export const ALL_HOURS = Array.from(
  { length: 16 },
  (_, i) => `${String(i + 8).padStart(2, '0')}:00 hs`
);

/** Anticipación máxima para reservar, en días (igual que en el backend). */
export const MAX_DIAS_RESERVA = 90;
