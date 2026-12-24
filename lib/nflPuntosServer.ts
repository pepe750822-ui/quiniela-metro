// Solo servidor: recalcula puntos_ganados de la NFL.
import type { SupabaseClient } from '@supabase/supabase-js';
import { NFL_JORNADA, NFL_TEMPORADA } from './nfl';
import { calcularPuntosNfl, type PartidoPuntuable, type PronosticoNfl } from './nflPuntos';

export const enLotes = <T,>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

/** Quita las filas que el trigger de fútbol deja en el ranking general de Liga MX. */
export const limpiarRankingNfl = (supabase: SupabaseClient) =>
  supabase.from('quiniela_ranking').delete().eq('jornada', NFL_JORNADA);

/** Lanza error si alguna lectura o escritura falla. */
export async function recalcularPuntosNfl(supabase: SupabaseClient) {
  await limpiarRankingNfl(supabase);

  const { data: partidos, error: partidosError } = await supabase
    .from('quiniela_partidos')
    .select('id, equipo_local, equipo_visitante, goles_local, goles_visitante, estado, clasificado')
    .eq('temporada', NFL_TEMPORADA)
    .eq('jornada', NFL_JORNADA);
  if (partidosError) throw new Error(partidosError.message);

  const porPartido = new Map(((partidos ?? []) as (PartidoPuntuable & { id: string })[]).map(p => [p.id, p]));
  if (porPartido.size === 0) return { partidos: 0, predicciones: 0, actualizadas: 0 };

  const { data: predicciones, error: predsError } = await supabase
    .from('quiniela_predicciones')
    .select('id, partido_id, clasificado_pred, como_termina_pred')
    .in('partido_id', [...porPartido.keys()]);
  if (predsError) throw new Error(predsError.message);

  const agrupadas: Record<number, string[]> = { 0: [], 1: [], 2: [] };
  for (const pred of (predicciones ?? []) as (PronosticoNfl & { id: string; partido_id: string })[]) {
    const partido = porPartido.get(pred.partido_id);
    agrupadas[partido ? calcularPuntosNfl(partido, pred).total : 0].push(pred.id);
  }

  for (const [puntos, lista] of Object.entries(agrupadas)) {
    for (const ids of enLotes(lista, 100)) {
      const { error } = await supabase
        .from('quiniela_predicciones')
        .update({ puntos_ganados: Number(puntos) })
        .in('id', ids);
      if (error) throw new Error(error.message);
    }
  }

  // Limpieza final por si el trigger volvió a crear filas durante el proceso.
  await limpiarRankingNfl(supabase);

  return {
    partidos: porPartido.size,
    predicciones: predicciones?.length ?? 0,
    actualizadas: Object.values(agrupadas).reduce((n, l) => n + l.length, 0),
  };
}
