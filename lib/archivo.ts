// Partidos y quinielas archivados: siguen en la base con sus pronósticos, puntos, pagos y
// ganadores, pero ya no se muestran en la app. Para regresar algo a la vista basta cambiar esto.

/** Fin del Apertura 2026 (la final fue el 13 dic, hora de CDMX). Lo nuevo empieza a contar aquí. */
export const ARCHIVADO_ANTES_DE = '2026-12-15T06:00:00Z';

/** La Leagues Cup 2026 ya terminó: sus secciones no se muestran. */
export const LEAGUES_CUP_ARCHIVADA: boolean = true;

type PartidoArchivo = { grupo?: string | null; fecha_hora: string };

/** Quinielas (Ranking, Predicciones, Tabla, Perfil, Admin): solo lo posterior al corte. */
export function esDeQuinielaNueva(p: PartidoArchivo): boolean {
  return new Date(p.fecha_hora).getTime() >= Date.parse(ARCHIVADO_ANTES_DE);
}

/** Calendario y Posiciones: además de lo nuevo, la Champions completa, porque sigue viva. */
export function esVigente(p: PartidoArchivo): boolean {
  return !!p.grupo?.startsWith('UCL') || esDeQuinielaNueva(p);
}

/** Jornadas que tienen partidos y todos son de quinielas pasadas. Una jornada nueva sin partidos no cuenta. */
export function jornadasArchivadas(partidos: (PartidoArchivo & { jornada: number })[]): Set<number> {
  const archivadas = new Set(partidos.map(p => p.jornada));
  for (const p of partidos) if (esDeQuinielaNueva(p)) archivadas.delete(p.jornada);
  return archivadas;
}
