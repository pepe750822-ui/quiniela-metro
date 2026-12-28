// Lecturas de servidor compartidas por /api/nfl/calendario y /api/nfl/partidos.

import { supabase } from '@/lib/supabase';
import { NFL_TEMPORADA } from '@/lib/nfl';
import type { PartidoQuiniela, TextoAdmin } from '@/lib/nflCalendario';

export async function traer(url: string): Promise<unknown> {
  // Sin la caché de datos de Next: con poco tráfico entregaba un marcador de hace horas.
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'QuinielaMetro/1.0 (NFL calendario)' },
  });
  if (!res.ok) throw new Error(`ESPN respondió ${res.status}`);
  return res.json();
}

/** Canales que capturó el admin e id de los partidos de playoffs; si falla, se sigue sin ellos. */
export async function leerQuiniela(): Promise<{ texto?: TextoAdmin; partido?: PartidoQuiniela }> {
  try {
    const { data, error } = await supabase
      .from('quiniela_partidos')
      .select('id,estado,tv_abierta,tv_paga,streaming,equipo_local,equipo_visitante,grupo')
      .eq('temporada', NFL_TEMPORADA)
      .abortSignal(AbortSignal.timeout(5000));
    if (error || !data) return {};
    const buscar = (ronda: string, a: string, b: string) => data.find(f => f.grupo === ronda
      && ((f.equipo_local === a && f.equipo_visitante === b) || (f.equipo_local === b && f.equipo_visitante === a)));
    return {
      texto: (ronda, a, b) => {
        const fila = buscar(ronda, a, b);
        return fila ? [fila.tv_abierta, fila.tv_paga, fila.streaming].filter(Boolean).join(' | ') : null;
      },
      partido: (ronda, a, b) => {
        const fila = buscar(ronda, a, b);
        return fila ? { id: String(fila.id), final: fila.estado === 'finalizado' } : null;
      },
    };
  } catch {
    return {};
  }
}
