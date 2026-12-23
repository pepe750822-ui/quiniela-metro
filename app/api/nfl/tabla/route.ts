import { NextResponse } from 'next/server';
import { NFL_BONO_CAMPEON, NFL_JORNADA, NFL_TEMPORADA } from '@/lib/nfl';
import { calcularPuntosNfl, type PartidoPuntuable, type PronosticoNfl } from '@/lib/nflPuntos';
import siembraFija from '@/lib/data/nflSiembraFija.json';
import { clienteServicio, quienPide } from '@/lib/nflSiembraServer';

export const dynamic = 'force-dynamic';

interface PartidoNfl extends PartidoPuntuable {
  id: string;
  grupo: string | null;
  fecha_hora: string;
}

interface PredNfl extends PronosticoNfl {
  user_id: string;
  partido_id: string;
}

// quiniela_partidos no guarda logos: salen del nombre del equipo.
const LOGOS = new Map<string, string>(
  siembraFija.conferencias.flatMap(c => c.equipos.map(e => [e.nombre, e.logo] as [string, string])),
);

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

  const preds = (resPreds.data ?? []) as PredNfl[];
  const predDe = new Map(preds.map(p => [`${p.partido_id}:${p.user_id}`, p]));
  const jugMap = new Map(
    ((resJugadores.data ?? []) as { id: string; nombre: string; apodo: string | null }[]).map(j => [j.id, j]),
  );
  const pickDe = new Map(
    ((resPicks.data ?? []) as { user_id: string; equipo: string }[]).map(p => [p.user_id, p.equipo]),
  );

  const ahora = Date.now();
  const puntos = new Map<string, number>();
  const eliminados = new Set<string>();

  const partidos = listaPartidos.map(p => {
    const cerrado = p.estado !== 'pendiente' || new Date(p.fecha_hora).getTime() <= ahora;
    const { ganador, rangoFinal } = calcularPuntosNfl(p, null);
    const esFinal = p.estado === 'finalizado';
    if (ganador) eliminados.add(ganador === p.equipo_local ? p.equipo_visitante : p.equipo_local);

    const picks = Object.fromEntries(userIds.map(userId => {
      const pred = predDe.get(`${p.id}:${userId}`);
      const visible = cerrado || solicitante?.userId === userId;
      const { ganadorPts, rangoPts, total } = calcularPuntosNfl(p, pred);
      puntos.set(userId, (puntos.get(userId) ?? 0) + total);
      return [userId, {
        lleno: Boolean(pred?.clasificado_pred && pred.como_termina_pred),
        ganador: visible ? pred?.clasificado_pred ?? null : null,
        rango: visible ? pred?.como_termina_pred ?? null : null,
        ganadorPts,
        rangoPts,
        total,
      }];
    }));

    return {
      ...p,
      logo_local: LOGOS.get(p.equipo_local) ?? null,
      logo_visitante: LOGOS.get(p.equipo_visitante) ?? null,
      cerrado,
      esFinal,
      marcador: esFinal && p.goles_local != null && p.goles_visitante != null
        ? `${p.goles_local}-${p.goles_visitante}`
        : null,
      ganador,
      rangoFinal,
      picks,
    };
  });

  const superBowl = listaPartidos.find(p => p.grupo === 'SB');
  const campeonReal = superBowl ? calcularPuntosNfl(superBowl, null).ganador : null;

  const participantes = userIds.map(userId => {
    const jugador = jugMap.get(userId);
    const pick = pickDe.get(userId) ?? null;
    const campeonPts = campeonReal && pick === campeonReal ? NFL_BONO_CAMPEON : 0;
    return {
      user_id: userId,
      nombre: jugador?.apodo || jugador?.nombre || 'Jugador',
      pagado: participaciones.some(p => p.user_id === userId && p.pagado === true),
      puntos: (puntos.get(userId) ?? 0) + campeonPts,
      campeon: pick,
      campeonElegido: pick !== null,
      campeonPts,
    };
  });

  participantes.sort((a, b) =>
    Number(b.pagado) - Number(a.pagado) || b.puntos - a.puntos || a.nombre.localeCompare(b.nombre));

  return NextResponse.json(
    { ok: true, partidos, participantes, campeonReal, eliminadosPlayoffs: Array.from(eliminados) },
    SIN_CACHE,
  );
}
