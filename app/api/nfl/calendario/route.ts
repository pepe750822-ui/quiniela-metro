import { NextResponse, connection } from 'next/server';
import { supabase } from '@/lib/supabase';
import { NFL_TEMPORADA } from '@/lib/nfl';
import { NFL_SCOREBOARD_SEASON, NFL_SCOREBOARD_URL, parseEspnScoreboard } from '@/lib/nflSchedule';
import {
  SEMANAS_PLAYOFFS, leerCalendario, type ConsultaSemana, type PartidoQuiniela, type TextoAdmin,
} from '@/lib/nflCalendario';

// Partidos NFL definidos para /calendario. Solo lectura; no recibe parámetros.

const ULTIMA_SEMANA_REGULAR = 18;

async function traer(url: string): Promise<unknown> {
  // Sin la caché de datos de Next: con poco tráfico entregaba un marcador de hace horas.
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'QuinielaMetro/1.0 (NFL calendario)' },
  });
  if (!res.ok) throw new Error(`ESPN respondió ${res.status}`);
  return res.json();
}

/** Canales que capturó el admin e id de los partidos de playoffs; si falla, se sigue sin ellos. */
async function leerQuiniela(): Promise<{ texto?: TextoAdmin; partido?: PartidoQuiniela }> {
  try {
    const { data, error } = await supabase
      .from('quiniela_partidos')
      .select('id,estado,tv_abierta,tv_paga,streaming,equipo_local,equipo_visitante,grupo')
      .eq('temporada', NFL_TEMPORADA)
      .abortSignal(AbortSignal.timeout(5000));
    if (error || !data) return {};
    const buscar = (ronda: string, a: string, b: string) => data.find(f => f.grupo === ronda
      && ((f.equipo_local === a && f.equipo_visitante === b) || (f.equipo_local === b && f.equipo_visitante === a)));
    return {
      texto: (ronda, a, b) => {
        const fila = buscar(ronda, a, b);
        return fila ? [fila.tv_abierta, fila.tv_paga, fila.streaming].filter(Boolean).join(' | ') : null;
      },
      partido: (ronda, a, b) => {
        const fila = buscar(ronda, a, b);
        return fila ? { id: String(fila.id), final: fila.estado === 'finalizado' } : null;
      },
    };
  } catch {
    return {};
  }
}

const fallo = () => NextResponse.json(
  { ok: false, partidos: [], actualizado: new Date().toISOString(), incompleto: true },
  { status: 502, headers: { 'Cache-Control': 'no-store' } },
);

export async function GET() {
  // Antes del try: evita que el build prerenderice la respuesta de error.
  await connection();

  let crudo: unknown;
  let actual: ReturnType<typeof parseEspnScoreboard>;
  try {
    crudo = await traer(NFL_SCOREBOARD_URL);
    actual = parseEspnScoreboard(crudo);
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

  const [quiniela, resultados] = await Promise.all([
    leerQuiniela(),
    // La semana en curso ya se leyó arriba: se reutiliza.
    Promise.allSettled(consultas.map(c => (c.tipo === actual.temporadaTipo && c.semana === actual.semana
      ? Promise.resolve(crudo)
      : traer(`${NFL_SCOREBOARD_URL}?dates=${c.temporada}&seasontype=${c.tipo}&week=${c.semana}`)))),
  ]);

  if (resultados.every(r => r.status === 'rejected')) return fallo();

  let incompleto = false;
  const partidos = resultados.flatMap((r, i) => {
    if (r.status === 'rejected') { incompleto = true; return []; }
    try {
      return leerCalendario(r.value, consultas[i], quiniela.texto, quiniela.partido);
    } catch {
      incompleto = true;
      return [];
    }
  }).sort((a, b) => a.fecha.localeCompare(b.fecha));

  return NextResponse.json(
    { ok: true, partidos, actualizado: new Date().toISOString(), incompleto },
    { headers: { 'Cache-Control': 'public, s-maxage=20' } },
  );
}
