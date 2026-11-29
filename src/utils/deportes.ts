import type { SportType } from '../data/mockData';

/** Tenis y pádel se definen por sets: no hay goles ni empates. */
export const esDeporteDeSets = (deporte?: SportType | string): boolean =>
  deporte === 'Tenis' || deporte === 'Pádel' || deporte === 'Padel';

export const unidadMarcador = (deporte?: SportType | string): 'Sets' | 'Goles' =>
  esDeporteDeSets(deporte) ? 'Sets' : 'Goles';

/** Devuelve el motivo por el que un marcador no es válido, o null si lo es. */
export const errorMarcador = (
  deporte: SportType | string | undefined,
  local: number,
  visitante: number
): string | null => {
  if (![local, visitante].every((n) => Number.isInteger(n) && n >= 0 && n <= 99)) {
    return 'El marcador debe tener números enteros entre 0 y 99.';
  }
  if (esDeporteDeSets(deporte)) {
    const mayor = Math.max(local, visitante);
    const menor = Math.min(local, visitante);
    if (mayor !== 2 || menor > 1) {
      return 'En tenis y pádel el resultado debe ser 2-0 o 2-1 en sets (no hay empates).';
    }
  }
  return null;
};
