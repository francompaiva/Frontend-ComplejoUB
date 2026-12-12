import { useEffect, useState } from 'react';
import { reportesApi } from '../api/endpoints';

export interface ReporteGeneral {
  reservasHoy: number;
  reservasVigentes: number;
  reservasCanceladas: number;
  ingresosSenas: number;
  saldosCobrados: number;
  volumenTotal: number;
  ingresosInscripciones: number;
  torneosActivos: number;
  torneosEnCurso: number;
  torneosTotales: number;
  inasistenciasTotales: number;
  cuentasSuspendidas: number;
  clientesRegistrados: number;
  totalCanchasActivas: number;
  tasaOcupacionHoy: string;
  tasaOcupacion30Dias: string;
  ocupacionPorDeporte: {
    deporte: string;
    reservas: number;
    partidos: number;
    ingresos: number;
    porcentaje: number;
  }[];
  /** Partidos de días anteriores que siguen sin resultado. */
  partidosSinResultado?: {
    id: number;
    torneo: string;
    local: string;
    visitante: string;
    fecha: string;
    hora: string;
  }[];
}

/** Métricas calculadas por el servidor a partir de los datos guardados. */
export function useReporte(dependencia: unknown) {
  const [reporte, setReporte] = useState<ReporteGeneral | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    reportesApi
      .getDashboard()
      .then((data: ReporteGeneral) => {
        if (!activo) return;
        setReporte(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (activo) setError(err instanceof Error ? err.message : 'No se pudieron cargar los reportes.');
      });
    return () => {
      activo = false;
    };
  }, [dependencia]);

  return { reporte, error };
}
