import { NextResponse } from 'next/server';
import { verificarAdmin } from '@/lib/adminAuth';
import { esCronDeVercel } from '@/lib/cronAuth';
import { correrNflAuto, simularNflAuto } from '@/lib/nflAutoServer';
import { NFL_SCOREBOARD_SEASON } from '@/lib/nflSchedule';

// Playoffs NFL: llena equipos y horarios, y registra resultados, solo si dos fuentes coinciden.
// ?dry=1 → dice qué haría, sin escribir. ?simular=2025 → repite unos playoffs pasados, sin tocar la base.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SIN_CACHE = { headers: { 'Cache-Control': 'no-store' } };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const preview = process.env.VERCEL_ENV === 'preview';
  // La vista previa usa la base de producción: ahí nunca se escribe.
  const dry = preview || params.get('dry') === '1';

  if (!preview && !esCronDeVercel(request)) {
    const auth = await verificarAdmin(request);
    if (!auth.ok) return auth.response;
  }

  const simular = params.get('simular');
  if (simular !== null && !(/^20\d{2}$/.test(simular) && Number(simular) >= 2021 && Number(simular) < NFL_SCOREBOARD_SEASON)) {
    return NextResponse.json({ ok: false, error: 'Temporada no válida' }, { status: 400, ...SIN_CACHE });
  }

  try {
    const resumen = simular !== null ? await simularNflAuto(Number(simular)) : await correrNflAuto({ dry });
    return NextResponse.json(resumen, SIN_CACHE);
  } catch (e) {
    console.error('[cron/nfl]', e);
    return NextResponse.json({ ok: false, error: 'No se pudo revisar la NFL' }, { status: 500, ...SIN_CACHE });
  }
}
