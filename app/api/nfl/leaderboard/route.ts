import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { NFL_BONO_CAMPEON, NFL_JORNADA, NFL_TEMPORADA } from '@/lib/nfl';
import { calcularPuntosNfl } from '@/lib/nflPuntos';

export const dynamic = 'force-dynamic';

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

const SIN_CACHE = { headers: { 'Cache-Control': 'no-store' } };

function fallo(mensaje: string) {
  console.error('[nfl leaderboard]', mensaje);
  return NextResponse.json({ ok: false, error: 'No se pudo cargar el ranking' }, { status: 500, ...SIN_CACHE });
}

export async function GET() {
  const { data: partidos, error: errorPartidos } = await supabaseAdmin
    .from('quiniela_partidos')
    .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, estado, clasificado')
    .eq('temporada', NFL_TEMPORADA)
    .eq('jornada', NFL_JORNADA);

  if (errorPartidos) return fallo(errorPartidos.message);

  const listaPartidos = (partidos ?? []) as PartidoNfl[];
  const ids = listaPartidos.map(p => p.id);

  const [resPreds, resPicks, resParticipaciones] = await Promise.all([
    ids.length
      ? supabaseAdmin
          .from('quiniela_predicciones')
          .select('user_id, partido_id, clasificado_pred, como_termina_pred')
          .in('partido_id', ids)
          .is('quiniela_extra_id', null)
      : Promise.resolve({ data: [], error: null }),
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

  const errorDatos = resPreds.error ?? resPicks.error ?? resParticipaciones.error;
  if (errorDatos) return fallo(errorDatos.message);
  const preds = resPreds.data;
  const picks = resPicks.data;
  const participaciones = resParticipaciones.data;

  const partidosMap = new Map(listaPartidos.map(p => [p.id, p]));
  const puntosPorUsuario = new Map<string, number>();
  const partidosPorUsuario = new Map<string, number>();

  for (const pred of (preds ?? []) as PredNfl[]) {
    const partido = partidosMap.get(pred.partido_id);
    partidosPorUsuario.set(pred.user_id, (partidosPorUsuario.get(pred.user_id) ?? 0) + 1);
    if (!partido) continue;
    const { total } = calcularPuntosNfl(partido, pred);
    puntosPorUsuario.set(pred.user_id, (puntosPorUsuario.get(pred.user_id) ?? 0) + total);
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
  const { data: jugadores, error: errorJugadores } = userIds.length
    ? await supabaseAdmin
        .from('quiniela_jugadores')
        .select('id, nombre, apodo')
        .in('id', userIds)
    : { data: [], error: null };
  if (errorJugadores) return fallo(errorJugadores.message);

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
      campeonElegido: pick !== null,
      partidos: partidosPorUsuario.get(p.user_id) ?? 0,
    };
  });

  lideres.sort((a, b) =>
    Number(b.pagado) - Number(a.pagado) || b.puntos - a.puntos || a.nombre.localeCompare(b.nombre));

  return NextResponse.json(
    { ok: true, campeon, lideres },
    SIN_CACHE,
  );
}
