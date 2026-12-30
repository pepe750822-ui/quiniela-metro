import { NextResponse } from 'next/server';
import { NFL_JORNADA, NFL_TEMPORADA, NFL_TOTAL_PARTIDOS } from '@/lib/nfl';
import { avancePrueba, simularTablaNfl } from '@/lib/nflSimulacro';
import type { PartidoNfl } from '@/lib/nflTabla';
import { clienteServicio, obtenerSiembra } from '@/lib/nflSiembraServer';

export const dynamic = 'force-dynamic';

const SIN_CACHE = { headers: { 'Cache-Control': 'no-store' } };

/** «Si acabara hoy»: partidos reales + supuestos, con jugadores inventados. Solo lee. */
export async function GET(request: Request) {
  const [siembra, { data, error }] = await Promise.all([
    obtenerSiembra(),
    clienteServicio()
      .from('quiniela_partidos')
      .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, estado, clasificado, fecha_hora')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .order('fecha_hora'),
  ]);
  if (error) {
    console.error('[nfl simulacro]', error.message);
    return NextResponse.json({ ok: false, error: 'No se pudo cargar el simulacro' }, { status: 500, ...SIN_CACHE });
  }

  let partidos = (data ?? []) as PartidoNfl[];
  // El avance de prueba solo existe en vistas previas.
  if (process.env.VERCEL_ENV === 'preview') {
    const avance = new URL(request.url).searchParams.get('avance') ?? '';
    if (/^\d+$/.test(avance) && Number(avance) <= NFL_TOTAL_PARTIDOS) {
      partidos = avancePrueba(siembra, partidos, Number(avance));
    }
  }

  return NextResponse.json(
    { ok: true, tabla: simularTablaNfl(siembra, partidos), corte: siembra.actualizado, fuente: siembra.fuente },
    SIN_CACHE,
  );
}
