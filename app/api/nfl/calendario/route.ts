import { NextResponse, connection } from 'next/server';
import { supabase } from '@/lib/supabase';
import { NFL_TEMPORADA } from '@/lib/nfl';
import { NFL_SCOREBOARD_SEASON, NFL_SCOREBOARD_URL, parseEspnScoreboard } from '@/lib/nflSchedule';
import {
  SEMANAS_PLAYOFFS, leerCalendario, type ConsultaSemana, type TextoAdmin,
} from '@/lib/nflCalendario';

// Partidos NFL definidos para /calendario. Solo lectura; no recibe parámetros.

const ULTIMA_SEMANA_REGULAR = 18;

async function traer(url: string, revalidate: number): Promise<unknown> {
  const res = await fetch(url, {
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'QuinielaMetro/1.0 (NFL calendario)' },
  });
  if (!res.ok) throw new Error(`ESPN respondió ${res.status}`);
  return res.json();
}

/** Canales que el admin capturó en los partidos de playoffs; si falla, se sigue sin ellos. */
async function leerTextoAdmin(): Promise<TextoAdmin | undefined> {
  try {
    const { data, error } = await supabase
      .from('quiniela_partidos')
      .select('tv_abierta,tv_paga,streaming,equipo_local,equipo_visitante,grupo')
      .eq('temporada', NFL_TEMPORADA)
      .abortSignal(AbortSignal.timeout(5000));
    if (error || !data) return undefined;
    return (ronda, a, b) => {
      const fila = data.find(f => f.grupo === ronda
        && ((f.equipo_local === a && f.equipo_visitante === b) || (f.equipo_local === b && f.equipo_visitante === a)));
      return fila ? [fila.tv_abierta, fila.tv_paga, fila.streaming].filter(Boolean).join(' | ') : null;
    };
  } catch {
    return undefined;
  }
}

const fallo = () => NextResponse.json(
  { ok: false, partidos: [], actualizado: new Date().toISOString(), incompleto: true },
  { status: 502, headers: { 'Cache-Control': 'no-store' } },
);

export async function GET() {
  // Dinámica sin `force-dynamic`, que anularía la caché de los fetch a ESPN.
  await connection();

  let actual: ReturnType<typeof parseEspnScoreboard>;
  try {
    actual = parseEspnScoreboard(await traer(NFL_SCOREBOARD_URL, 60));
  } catch {
    return fallo();
  }

  const temporada = actual.temporada || NFL_SCOREBOARD_SEASON;
  const playoffs = SEMANAS_PLAYOFFS.map(semana => ({ temporada, tipo: 3, semana }));
  const regulares = actual.temporadaTipo === 2
    ? Array.from({ length: Math.max(0, ULTIMA_SEMANA_REGULAR - actual.semana + 1) },
      (_, i) => ({ temporada, tipo: 2, semana: actual.semana + i }))
    : [];
  const consultas: ConsultaSemana[] = [...regulares, ...playoffs];

  const [textoAdmin, resultados] = await Promise.all([
    leerTextoAdmin(),
    Promise.allSettled(consultas.map(c => traer(
      `${NFL_SCOREBOARD_URL}?dates=${c.temporada}&seasontype=${c.tipo}&week=${c.semana}`,
      c.tipo === actual.temporadaTipo && c.semana === actual.semana ? 60 : 600,
    ))),
  ]);

  if (resultados.every(r => r.status === 'rejected')) return fallo();

  let incompleto = false;
  const partidos = resultados.flatMap((r, i) => {
    if (r.status === 'rejected') { incompleto = true; return []; }
    try {
      return leerCalendario(r.value, consultas[i], textoAdmin);
    } catch {
      incompleto = true;
      return [];
    }
  }).sort((a, b) => a.fecha.localeCompare(b.fecha));

  return NextResponse.json(
    { ok: true, partidos, actualizado: new Date().toISOString(), incompleto },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
  );
}
