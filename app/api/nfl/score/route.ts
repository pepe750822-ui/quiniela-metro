import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { enLotes, limpiarRankingNfl, recalcularPuntosNfl } from '@/lib/nflPuntosServer';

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

    for (const ids of enLotes(invalidas, 100)) {
      await supabaseAdmin.from('quiniela_predicciones').delete().in('id', ids);
    }
    await limpiarRankingNfl(supabaseAdmin);

    return NextResponse.json({ ok: true, eliminadas: invalidas.length });
  }

  try {
    return NextResponse.json({ ok: true, ...(await recalcularPuntosNfl(supabaseAdmin)) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error al recalcular' }, { status: 500 });
  }
}
