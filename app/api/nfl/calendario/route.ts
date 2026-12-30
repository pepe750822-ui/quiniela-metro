import { NextResponse, connection } from 'next/server';
import { NFL_SCOREBOARD_SEASON, NFL_SCOREBOARD_URL, parseEspnScoreboard } from '@/lib/nflSchedule';
import { SEMANAS_PLAYOFFS, leerCalendario, type ConsultaSemana } from '@/lib/nflCalendario';
import { leerQuiniela, traer } from '@/lib/nflPartidosServer';

// Partidos NFL definidos para /calendario. Solo lectura; no recibe parámetros.

const ULTIMA_SEMANA_REGULAR = 18;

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
