import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { NFL_JORNADA, NFL_TEMPORADA, getRangoDiferencia } from '@/lib/nfl';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function requireAdmin(request: Request) {
  const auth = request.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) {
    return { error: 'No autorizado', status: 401 as const };
  }
  const token = auth.slice(7).trim();
  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData.user) {
    return { error: 'No autorizado', status: 401 as const };
  }
  const { data: jugador, error: jugadorError } = await supabaseAdmin
    .from('quiniela_jugadores')
    .select('rol')
    .eq('id', userData.user.id)
    .maybeSingle();
  if (jugadorError || jugador?.rol !== 'admin') {
    return { error: 'Solo el admin puede recalcular la NFL', status: 403 as const };
  }
  return { userId: userData.user.id };
}

const chunk = <T,>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { action?: string; partidoId?: string; local?: string; visitante?: string } = {};
  try {
    body = await request.json();
  } catch {
    // sin body = recalcular todo
  }

  // Al cambiar los equipos de un partido, borra los picks que apuntaban a los
  // placeholders viejos (por ejemplo "Por definir A").
  if (body.action === 'sync-teams' && body.partidoId && body.local && body.visitante) {
    const { data: preds, error: predsError } = await supabaseAdmin
      .from('quiniela_predicciones')
      .select('id, clasificado_pred')
      .eq('partido_id', body.partidoId);
    if (predsError) {
      return NextResponse.json({ error: predsError.message }, { status: 500 });
    }
    const invalidas = (preds ?? [])
      .filter((p: { clasificado_pred: string | null }) =>
        p.clasificado_pred &&
        p.clasificado_pred !== body.local &&
        p.clasificado_pred !== body.visitante
      )
      .map((p: { id: string }) => p.id);

    for (const ids of chunk(invalidas, 100)) {
      await supabaseAdmin.from('quiniela_predicciones').delete().in('id', ids);
    }
    await supabaseAdmin.from('quiniela_ranking').delete().eq('jornada', NFL_JORNADA);

    return NextResponse.json({ ok: true, eliminadas: invalidas.length });
  }

  // 1. Quitar cualquier fila NFL que el trigger de fútbol haya dejado en el
  // ranking general. La NFL no debe aparecer en el ranking de Liga MX.
  await supabaseAdmin.from('quiniela_ranking').delete().eq('jornada', NFL_JORNADA);

  const { data: partidos, error: partidosError } = await supabaseAdmin
    .from('quiniela_partidos')
    .select('id, equipo_local, equipo_visitante, goles_local, goles_visitante, estado, clasificado')
    .eq('temporada', NFL_TEMPORADA)
    .eq('jornada', NFL_JORNADA);
  if (partidosError) {
    return NextResponse.json({ error: partidosError.message }, { status: 500 });
  }

  const ids = (partidos ?? []).map((p: { id: string }) => p.id);
  if (ids.length === 0) {
    return NextResponse.json({ ok: true, partidos: 0, predicciones: 0 });
  }

  const { data: predicciones, error: predsError } = await supabaseAdmin
    .from('quiniela_predicciones')
    .select('id, partido_id, clasificado_pred, como_termina_pred')
    .in('partido_id', ids);
  if (predsError) {
    return NextResponse.json({ error: predsError.message }, { status: 500 });
  }

  const porPartido = new Map(
    (partidos ?? []).map((p: {
      id: string; equipo_local: string; equipo_visitante: string;
      goles_local: number | null; goles_visitante: number | null;
      estado: string; clasificado: string | null;
    }) => [p.id, p])
  );

  const agrupadas: Record<number, string[]> = { 0: [], 1: [], 2: [] };
  for (const pred of (predicciones ?? []) as {
    id: string; partido_id: string;
    clasificado_pred: string | null; como_termina_pred: string | null;
  }[]) {
    const partido = porPartido.get(pred.partido_id);
    let puntos = 0;

    if (partido && partido.estado === 'finalizado'
      && partido.goles_local != null && partido.goles_visitante != null) {
      const ganador =
        partido.goles_local > partido.goles_visitante ? partido.equipo_local
          : partido.goles_visitante > partido.goles_local ? partido.equipo_visitante
          : partido.clasificado;
      if (ganador && pred.clasificado_pred === ganador) puntos += 1;
      const rango = getRangoDiferencia(partido.goles_local, partido.goles_visitante);
      if (rango && pred.como_termina_pred === rango) puntos += 1;
    }
    agrupadas[puntos].push(pred.id);
  }

  for (const [puntos, lista] of Object.entries(agrupadas)) {
    for (const idsLote of chunk(lista, 100)) {
      const { error } = await supabaseAdmin
        .from('quiniela_predicciones')
        .update({ puntos_ganados: Number(puntos) })
        .in('id', idsLote);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }
  }

  // Limpieza final por si el trigger volvió a crear filas durante el proceso.
  await supabaseAdmin.from('quiniela_ranking').delete().eq('jornada', NFL_JORNADA);

  return NextResponse.json({
    ok: true,
    partidos: partidos?.length ?? 0,
    predicciones: predicciones?.length ?? 0,
    actualizadas: Object.values(agrupadas).reduce((n, l) => n + l.length, 0),
  });
}
