import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { NFL_BONO_CAMPEON, NFL_JORNADA, NFL_TEMPORADA, getRangoDiferencia } from '@/lib/nfl';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface PartidoNfl {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  estado: string;
  clasificado: string | null;
}

interface PredNfl {
  user_id: string;
  partido_id: string;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
}

export async function GET() {
  const { data: partidos } = await supabaseAdmin
    .from('quiniela_partidos')
    .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, estado, clasificado')
    .eq('temporada', NFL_TEMPORADA)
    .eq('jornada', NFL_JORNADA);

  const listaPartidos = (partidos ?? []) as PartidoNfl[];
  const ids = listaPartidos.map(p => p.id);

  const [{ data: preds }, { data: picks }, { data: participaciones }] = await Promise.all([
    ids.length
      ? supabaseAdmin
          .from('quiniela_predicciones')
          .select('user_id, partido_id, clasificado_pred, como_termina_pred')
          .in('partido_id', ids)
      : Promise.resolve({ data: [] }),
    supabaseAdmin
      .from('quiniela_prediccion_campeon_lc')
      .select('user_id, equipo')
      .eq('temporada', NFL_TEMPORADA),
    supabaseAdmin
      .from('quiniela_participaciones')
      .select('user_id, pagado')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .is('quiniela_extra_id', null),
  ]);

  const partidosMap = new Map(listaPartidos.map(p => [p.id, p]));
  const puntosPorUsuario = new Map<string, number>();
  const partidosPorUsuario = new Map<string, number>();

  for (const pred of (preds ?? []) as PredNfl[]) {
    const partido = partidosMap.get(pred.partido_id);
    partidosPorUsuario.set(pred.user_id, (partidosPorUsuario.get(pred.user_id) ?? 0) + 1);
    if (!partido || partido.estado !== 'finalizado'
      || partido.goles_local == null || partido.goles_visitante == null) {
      continue;
    }
    let puntos = 0;
    const ganador =
      partido.goles_local > partido.goles_visitante ? partido.equipo_local
        : partido.goles_visitante > partido.goles_local ? partido.equipo_visitante
        : partido.clasificado;
    if (ganador && pred.clasificado_pred === ganador) puntos += 1;
    const rango = getRangoDiferencia(partido.goles_local, partido.goles_visitante);
    if (rango && pred.como_termina_pred === rango) puntos += 1;
    puntosPorUsuario.set(pred.user_id, (puntosPorUsuario.get(pred.user_id) ?? 0) + puntos);
  }

  const sb = listaPartidos.find(p => p.grupo === 'SB');
  const campeon = sb && sb.estado === 'finalizado'
    && sb.goles_local != null && sb.goles_visitante != null
    ? (sb.goles_local > sb.goles_visitante ? sb.equipo_local
      : sb.goles_visitante > sb.goles_local ? sb.equipo_visitante
      : sb.clasificado)
    : null;

  const pickPorUsuario = new Map(
    ((picks ?? []) as { user_id: string; equipo: string }[]).map(p => [p.user_id, p.equipo])
  );

  const userIds = (participaciones ?? []).map((p: { user_id: string }) => p.user_id);
  const { data: jugadores } = userIds.length
    ? await supabaseAdmin
        .from('quiniela_jugadores')
        .select('id, nombre, apodo')
        .in('id', userIds)
    : { data: [] };

  const jugMap = new Map(
    ((jugadores ?? []) as { id: string; nombre: string; apodo: string | null }[])
      .map(j => [j.id, j])
  );

  const lideres = ((participaciones ?? []) as { user_id: string; pagado: boolean }[]).map(p => {
    const pick = pickPorUsuario.get(p.user_id) ?? null;
    const bonusCampeon = campeon && pick === campeon ? NFL_BONO_CAMPEON : 0;
    const jugador = jugMap.get(p.user_id);
    return {
      user_id: p.user_id,
      nombre: jugador?.nombre ?? 'Jugador',
      apodo: jugador?.apodo ?? null,
      puntos: (puntosPorUsuario.get(p.user_id) ?? 0) + bonusCampeon,
      pagado: p.pagado === true,
      campeon: pick,
      partidos: partidosPorUsuario.get(p.user_id) ?? 0,
    };
  });

  lideres.sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre));

  return NextResponse.json({ ok: true, campeon, lideres });
}
