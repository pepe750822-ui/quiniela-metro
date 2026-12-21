import { NextResponse } from 'next/server';
import {
  NFL_SCOREBOARD_SEASON,
  NFL_SCOREBOARD_URL,
  parseEspnScoreboard,
} from '@/lib/nflSchedule';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const weekParam = searchParams.get('week');
    const weekNum = weekParam && /^\d+$/.test(weekParam) ? Number(weekParam) : null;
    const week = weekNum != null && weekNum >= 1 && weekNum <= 25 ? weekNum : null;
    const tipoParam = searchParams.get('seasontype');
    const tipo = tipoParam === '3' ? 3 : tipoParam === '2' ? 2 : null;
    const yearParam = searchParams.get('year');
    const year = yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : NFL_SCOREBOARD_SEASON;

    // Si se pide playoffs sin semana, la primera ronda es la semana 1.
    let url = NFL_SCOREBOARD_URL;
    const params = new URLSearchParams();
    if (tipo != null) {
      params.set('seasontype', String(tipo));
      params.set('year', String(year));
    }
    if (week != null) {
      params.set('week', String(week));
    } else if (tipo === 3) {
      params.set('week', '1');
    }
    if (params.size > 0) url += `?${params.toString()}`;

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
