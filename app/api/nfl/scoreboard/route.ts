import { NextResponse } from 'next/server';
import { NFL_SCOREBOARD_URL, parseEspnScoreboard } from '@/lib/nflSchedule';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const weekParam = searchParams.get('week');
    const weekNum = weekParam && /^\d+$/.test(weekParam) ? Number(weekParam) : null;
    const week = weekNum != null && weekNum >= 1 && weekNum <= 25 ? weekNum : null;
    const url = week != null ? `${NFL_SCOREBOARD_URL}?week=${week}` : NFL_SCOREBOARD_URL;

    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'User-Agent': 'QuinielaMetro/1.0 (NFL scoreboard)' },
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `ESPN respondió ${res.status}` },
        { status: 502 }
      );
    }

    const data = parseEspnScoreboard(await res.json());
    return NextResponse.json({
      ok: true,
      ...data,
      actualizado: new Date().toISOString(),
      fuente: 'ESPN',
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'No se pudo consultar ESPN' },
      { status: 502 }
    );
  }
}
