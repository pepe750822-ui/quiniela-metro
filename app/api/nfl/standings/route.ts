import { NextResponse } from 'next/server';
import {
  NFL_STANDINGS_FUENTE,
  NFL_STANDINGS_SEASON,
  NFL_STANDINGS_URL,
  parseEspnStandings,
} from '@/lib/nflStandings';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const res = await fetch(NFL_STANDINGS_URL, {
      cache: 'no-store',
      headers: { 'User-Agent': 'QuinielaMetro/1.0 (NFL standings)' },
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `ESPN respondió ${res.status}` },
        { status: 502 }
      );
    }

    const data = parseEspnStandings(await res.json());
    if (data.conferencias.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'ESPN no devolvió posiciones' },
        { status: 502 }
      );
    }

    const clasificados = data.conferencias.flatMap(c => c.equipos.filter(e => e.clasificado));

    return NextResponse.json({
      ok: true,
      temporada: NFL_STANDINGS_SEASON,
      actualizado: new Date().toISOString(),
      fuente: NFL_STANDINGS_FUENTE,
      ...data,
      clasificados,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'No se pudo consultar ESPN' },
      { status: 502 }
    );
  }
}
