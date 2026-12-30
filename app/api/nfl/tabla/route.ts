import { NextResponse } from 'next/server';
import { NFL_JORNADA, NFL_TEMPORADA } from '@/lib/nfl';
import { armarTablaNfl, type PartidoNfl, type PredNfl } from '@/lib/nflTabla';
import { clienteServicio, quienPide } from '@/lib/nflSiembraServer';

export const dynamic = 'force-dynamic';

const SIN_CACHE = { headers: { 'Cache-Control': 'no-store' } };

/**
 * Tabla de todos por partido. Los pronósticos ajenos (ganador/rango) solo se
 * entregan cuando el partido ya cerró; antes, cada quien ve únicamente el suyo.
 */
export async function GET(request: Request) {
  const supabaseAdmin = clienteServicio();
  const [solicitante, resPartidos] = await Promise.all([
    quienPide(request),
    supabaseAdmin
      .from('quiniela_partidos')
      .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, estado, clasificado, fecha_hora')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .order('fecha_hora'),
  ]);

  const listaPartidos = (resPartidos.data ?? []) as PartidoNfl[];
  const ids = listaPartidos.map(p => p.id);

  const [resPreds, resParticipaciones, resPicks] = await Promise.all([
    ids.length
      ? supabaseAdmin
          .from('quiniela_predicciones')
          .select('user_id, partido_id, clasificado_pred, como_termina_pred')
          .in('partido_id', ids)
          .is('quiniela_extra_id', null)
      : Promise.resolve({ data: [], error: null }),
    supabaseAdmin
      .from('quiniela_participaciones')
      .select('user_id, pagado')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .is('quiniela_extra_id', null),
    supabaseAdmin
      .from('quiniela_prediccion_campeon_lc')
      .select('user_id, equipo')
      .eq('temporada', NFL_TEMPORADA),
  ]);

  const participaciones = (resParticipaciones.data ?? []) as { user_id: string; pagado: boolean }[];
  const userIds = Array.from(new Set(participaciones.map(p => p.user_id)));
  const resJugadores = userIds.length
    ? await supabaseAdmin.from('quiniela_jugadores').select('id, nombre, apodo').in('id', userIds)
    : { data: [], error: null };

  const fallo = [resPartidos, resPreds, resParticipaciones, resPicks, resJugadores].find(r => r.error)?.error;
  if (fallo) {
    console.error('[nfl tabla]', fallo.message);
    return NextResponse.json({ ok: false, error: 'No se pudo cargar la tabla' }, { status: 500, ...SIN_CACHE });
  }

  const tabla = armarTablaNfl({
    participaciones,
    partidos: listaPartidos,
    predicciones: (resPreds.data ?? []) as PredNfl[],
    picksCampeon: (resPicks.data ?? []) as { user_id: string; equipo: string }[],
    jugadores: (resJugadores.data ?? []) as { id: string; nombre: string; apodo: string | null }[],
    solicitante,
    ahora: Date.now(),
  });

  return NextResponse.json({ ok: true, ...tabla }, SIN_CACHE);
}
