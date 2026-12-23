import { NextResponse } from 'next/server';
import {
  buscarLiga, parseStandings, sinJuegos, urlStandings,
  type Liga, type RespuestaEstadisticas, type Tablas,
} from '@/lib/estadisticas';

export const dynamic = 'force-dynamic';

const TIMEOUT_MS = 8000;
const UA = 'Mozilla/5.0 (compatible; QuinielaMetro/1.0)';

async function traer(liga: Liga, temporada?: number): Promise<Tablas | null> {
  try {
    const res = await fetch(urlStandings(liga, temporada), {
      cache: 'no-store',
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) { console.warn('[api/estadisticas] ESPN http', res.status, liga.id); return null; }
    return parseStandings(await res.json(), liga);
  } catch {
    console.warn('[api/estadisticas] ESPN falló', liga.id);
    return null;
  }
}

const error = (mensaje: string, status: number) =>
  NextResponse.json({ ok: false, error: mensaje }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: Request) {
  const liga = buscarLiga(new URL(request.url).searchParams.get('liga'));
  if (!liga) return error('Liga no válida.', 400);

  let tablas = await traer(liga);
  if (!tablas) return error('No se pudo consultar ESPN.', 502);
  const actualizado = new Date().toISOString();

  // Temporada sin juegos todavía: mostrar la tabla final anterior. Liga MX no: su año de ESPN
  // trae Apertura y Clausura, y «el año anterior» se saltaría el torneo recién terminado.
  let temporadaAnterior = false;
  if (liga.id !== 'ligamx' && tablas.anio !== null && sinJuegos(tablas)) {
    const previa = await traer(liga, tablas.anio - 1);
    if (previa && previa.grupos.length > 0 && !sinJuegos(previa)) {
      tablas = previa;
      temporadaAnterior = true;
    }
  }
  if (!tablas.grupos.length) return error('ESPN no devolvió la tabla.', 502);

  const cuerpo: RespuestaEstadisticas = {
    ok: true,
    liga: liga.id,
    temporada: tablas.temporada,
    temporadaAnterior,
    actualizado,
    fuente: 'ESPN',
    grupos: tablas.grupos,
  };
  return NextResponse.json(cuerpo, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } });
}
