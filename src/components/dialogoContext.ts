import { createContext, useContext } from 'react';

export interface OpcionesDialogo {
  titulo: string;
  mensaje?: string;
  confirmar?: string;
  cancelar?: string;
  /** Acción destructiva: el botón se muestra en rojo. */
  peligro?: boolean;
  /** Pide un texto obligatorio (por ejemplo, un motivo). */
  campo?: { etiqueta: string; placeholder?: string };
  /** Casilla opcional. */
  casilla?: string;
}

export interface RespuestaDialogo {
  texto: string;
  casilla: boolean;
}

export interface Dialogos {
  /** Resuelve null si se cancela. */
  preguntar: (opciones: OpcionesDialogo) => Promise<RespuestaDialogo | null>;
  avisar: (titulo: string, mensaje?: string) => Promise<void>;
}

export const DialogoContext = createContext<Dialogos | null>(null);

export const useDialogo = (): Dialogos => {
  const ctx = useContext(DialogoContext);
  if (!ctx) throw new Error('useDialogo debe usarse dentro de DialogoProvider');
  return ctx;
};
