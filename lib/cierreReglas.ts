import type { Partido } from '@/types';

/**
 * Cierre de pronósticos.
 * - 'auto'    → cada partido se bloquea a su propia hora de inicio (fecha_hora).
 * - 'abierto' → el admin reabrió la jornada: todo editable salvo partidos finalizados.
 * - 'cerrado' → el admin cerró la jornada completa.
 * El modo se guarda en la tabla quiniela_cierre_jornada; si no hay fila (o la tabla
 * aún no existe) se usa 'auto'.
 */
export type ModoCierre = 'auto' | 'abierto' | 'cerrado';

export function partidoBloqueado(
  partido: Pick<Partido, 'estado' | 'fecha_hora'>,
  modo: ModoCierre = 'auto',
  ahora: Date = new Date(),
): boolean {
  if (partido.estado === 'finalizado') return true;
  if (modo === 'cerrado') return true;
  if (modo === 'abierto') return false;
  return ahora.getTime() >= new Date(partido.fecha_hora).getTime();
}
