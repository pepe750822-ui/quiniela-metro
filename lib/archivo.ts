// Partidos y jornadas archivados: siguen en la base con sus pronósticos, puntos, pagos y
// ganadores, pero ya no se muestran en la app. Para regresar algo a la vista basta cambiar esto.

/** Fin del Apertura 2026 (la final fue el 13 dic, hora de CDMX). */
export const ARCHIVADO_ANTES_DE = '2026-12-15T06:00:00Z';

/** La Leagues Cup 2026 ya terminó: sus secciones no se muestran. */
export const LEAGUES_CUP_ARCHIVADA: boolean = true;

type PartidoArchivo = { grupo?: string | null; fecha_hora: string };

/** La Champions sigue viva y se muestra completa; del resto, solo lo posterior al corte. */
export function esVigente(p: PartidoArchivo): boolean {
  if (p.grupo?.startsWith('UCL')) return true;
  return new Date(p.fecha_hora).getTime() >= Date.parse(ARCHIVADO_ANTES_DE);
}

/** Jornadas que tienen partidos y todos están archivados. Una jornada nueva sin partidos no cuenta. */
export function jornadasArchivadas(partidos: (PartidoArchivo & { jornada: number })[]): Set<number> {
  const archivadas = new Set(partidos.map(p => p.jornada));
  for (const p of partidos) if (esVigente(p)) archivadas.delete(p.jornada);
  return archivadas;
}
