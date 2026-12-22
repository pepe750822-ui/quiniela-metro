import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { NFL_JORNADA, NFL_TEMPORADA, getRangoDiferencia } from '@/lib/nfl';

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
  puntos_ganados: number | null;
}

/**
 * Vista de TODOS por partido (lo central que pidió Jose):
 * por cada partido el marcador final y qué puso cada participante
 * (ganador + rango), con ✅/❌ y desglose de puntos (ganador/rango).
 * El caller decide si muestra todo o solo lo del usuario según el cierre.
 */
export async function GET() {
  const { data: partidos } = await supabaseAdmin
    .from('quiniela_partidos')
    .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, estado, clasificado')
    .eq('temporada', NFL_TEMPORADA)
    .eq('jornada', NFL_JORNADA)
    .order('fecha_hora');

  const listaPartidos = (partidos ?? []) as PartidoNfl[];
  const ids = listaPartidos.map(p => p.id);

  const [{ data: preds }, { data: participaciones }] = await Promise.all([
    ids.length
      ? supabaseAdmin
          .from('quiniela_predicciones')
          .select('user_id, partido_id, clasificado_pred, como_termina_pred, puntos_ganados')
          .in('partido_id', ids)
      : Promise.resolve({ data: [] }),
    supabaseAdmin
      .from('quiniela_participaciones')
      .select('user_id, pagado')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .is('quiniela_extra_id', null),
  ]);

  const userIds = Array.from(new Set((participaciones ?? []).map((p: { user_id: string }) => p.user_id)));
  const { data: jugadores } = userIds.length
    ? await supabaseAdmin
        .from('quiniela_jugadores')
        .select('id, nombre, apodo')
        .in('id', userIds)
    : { data: [] };
  const jugMap = new Map(
    ((jugadores ?? []) as { id: string; nombre: string; apodo: string | null }[]).map(j => [j.id, j])
  );

  const pagados = new Set((participaciones ?? []).filter((p: { pagado: boolean }) => p.pagado === true).map((p: { user_id: string }) => p.user_id));

  const partidosArray = listaPartidos.map(p => {
    const esFinal = p.estado === 'finalizado';
    const ganador = esFinal && p.goles_local != null && p.goles_visitante != null
      ? (p.goles_local > p.goles_visitante ? p.equipo_local
        : p.goles_visitante > p.goles_local ? p.equipo_visitante
        : p.clasificado)
      : null;
    const rangoFinal = esFinal && p.goles_local != null && p.goles_visitante != null
      ? getRangoDiferencia(p.goles_local, p.goles_visitante)
      : null;

    const filas = ((preds ?? []) as PredNfl[])
      .filter(pr => pr.partido_id === p.id)
      .map(pr => {
        const jugador = jugMap.get(pr.user_id);
        // Desglose según la regla de Jose: hasta 2 puntos solo si tu equipo gana.
        let ganadorPts = 0;
        let rangoPts = 0;
        if (esFinal && ganador) {
          if (pr.clasificado_pred === ganador) ganadorPts = 1;
          if (ganadorPts === 1 && pr.como_termina_pred === rangoFinal) rangoPts = 1;
        }
        const total = ganadorPts + rangoPts;
        return {
          user_id: pr.user_id,
          nombre: jugador?.nombre ?? 'Jugador',
          apodo: jugador?.apodo ?? null,
          pagado: pagados.has(pr.user_id),
          clasificado_pred: pr.clasificado_pred,
          como_termina_pred: pr.como_termina_pred,
          // "no participa" cuando el equipo elegido no ganó (el rango no da punto solo).
          rangoNoParticipa: esFinal && ganador !== null && pr.clasificado_pred !== ganador,
          ganadorPts,
          rangoPts,
          total,
        };
      });

    return {
      id: p.id,
      grupo: p.grupo,
      equipo_local: p.equipo_local,
      equipo_visitante: p.equipo_visitante,
      goles_local: p.goles_local,
      goles_visitante: p.goles_visitante,
      estado: p.estado,
      clasificado: p.clasificado,
      marcador: esFinal && p.goles_local != null && p.goles_visitante != null
        ? `${p.goles_local}-${p.goles_visitante}`
        : null,
      ganador,
      rangoFinal,
      esFinal,
      filas,
    };
  });

  return NextResponse.json({ ok: true, partidos: partidosArray });
}