import { NextResponse, connection } from 'next/server';
import { NFL_SCOREBOARD_SEASON, NFL_SCOREBOARD_URL, parseEspnScoreboard } from '@/lib/nflSchedule';
import {
  SEMANAS_NFL, claveSemana, deducirActual, leerSemana, tituloSemana,
  type NflPartidosRespuesta, type SemanaConsulta, type SemanaNfl,
} from '@/lib/nflPartidos';
import { leerQuiniela, traer } from '@/lib/nflPartidosServer';
import fija from '@/lib/data/nflPartidosFija.json';

// Partidos y resultados de las semanas 14 a 18 y playoffs. Solo lectura; no recibe parámetros.

const temporada = NFL_SCOREBOARD_SEASON;
const guardadas = new Map((fija.semanas as unknown as SemanaNfl[]).map(s => [s.clave, s]));

const urlSemana = (tipo: number, semana: number) =>
  `${NFL_SCOREBOARD_URL}?dates=${temporada}&seasontype=${tipo}&week=${semana}`;

async function consultar(s: SemanaConsulta, quiniela: ReturnType<typeof leerQuiniela>, corte: string): Promise<SemanaNfl> {
  const [crudo, { texto }] = await Promise.all([traer(urlSemana(s.tipo, s.semana)), quiniela]);
  let partidos = leerSemana(crudo, { temporada, ...s }, texto);
  if (!partidos.length && s.tipo === 3 && s.semana === 4) {
    partidos = leerSemana(await traer(urlSemana(3, 5)), { temporada, ...s }, texto);
  }
  if (!partidos.length) throw new Error('Semana vacía');
  return { clave: claveSemana(s), ...s, titulo: tituloSemana(s), partidos, corte, origen: 'espn' };
}

export async function GET() {
  // Evita que el build prerenderice la respuesta.
  await connection();

  const corte = new Date().toISOString();
  const quiniela = leerQuiniela();
  const [enCurso, resultados] = await Promise.all([
    traer(NFL_SCOREBOARD_URL).then(parseEspnScoreboard).catch(() => null),
    Promise.allSettled(SEMANAS_NFL.map(s => consultar(s, quiniela, corte))),
  ]);

  const semanas = resultados.flatMap((r, i): SemanaNfl[] => {
    if (r.status === 'fulfilled') return [r.value];
    const previa = guardadas.get(claveSemana(SEMANAS_NFL[i]));
    return previa ? [{ ...previa, origen: 'guardado' }] : [];
  });
  const ok = resultados.some(r => r.status === 'fulfilled');

  const claveEnCurso = enCurso
    ? claveSemana({
      tipo: enCurso.temporadaTipo as 2 | 3,
      semana: enCurso.temporadaTipo === 3 ? Math.min(enCurso.semana, 4) : enCurso.semana,
    })
    : '';

  const respuesta: NflPartidosRespuesta = {
    ok,
    temporada,
    actual: semanas.some(s => s.clave === claveEnCurso) ? claveEnCurso : deducirActual(semanas, Date.now()),
    semanas,
    incompleto: resultados.some(r => r.status === 'rejected'),
    consultado: corte,
  };

  return NextResponse.json(respuesta, { headers: { 'Cache-Control': ok ? 'public, s-maxage=20' : 'no-store' } });
}
