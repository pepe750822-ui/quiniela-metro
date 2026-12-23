// Solo servidor: origen de la siembra NFL (ESPN, respaldo en BD y corte fijo).
import { createClient } from '@supabase/supabase-js';
import siembraFija from '@/lib/data/nflSiembraFija.json';
import {
  NFL_STANDINGS_FUENTE,
  NFL_STANDINGS_SEASON,
  NFL_STANDINGS_URL,
  armarRespuesta,
  armarStandings,
  formatoCorte,
  parseEspnStandings,
  standingsCompletos,
  type NflConferencia,
  type NflStandingsRespuesta,
} from '@/lib/nflStandings';

export const NFL_SIEMBRA_TAG = 'nfl-standings';
export const NFL_SIEMBRA_TABLA = 'nfl_siembra';

export const clienteServicio = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

export const esTablaInexistente = (error: { code?: string } | null) =>
  error?.code === '42P01' || error?.code === 'PGRST205';

/** Usuario del Bearer opcional. Sin token o con token inválido devuelve null. */
export async function quienPide(request: Request): Promise<{ userId: string; esAdmin: boolean } | null> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return null;
  const supabase = clienteServicio();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: jugador } = await supabase
    .from('quiniela_jugadores')
    .select('rol')
    .eq('id', data.user.id)
    .maybeSingle();
  return { userId: data.user.id, esAdmin: jugador?.rol === 'admin' };
}

/** Lee ESPN. Lanza error si no responde en 6 s o si la tabla viene incompleta. */
export async function pedirEspn({ sinCache = false } = {}): Promise<NflStandingsRespuesta> {
  const res = await fetch(NFL_STANDINGS_URL, {
    ...(sinCache
      ? { cache: 'no-store' as const }
      : { next: { revalidate: 300, tags: [NFL_SIEMBRA_TAG] } }),
    signal: AbortSignal.timeout(6000),
    headers: { 'User-Agent': 'QuinielaMetro/1.0 (NFL standings)' },
  });
  if (!res.ok) throw new Error(`ESPN respondió ${res.status}`);

  const data = parseEspnStandings(await res.json());
  if (!standingsCompletos(data)) throw new Error('ESPN devolvió la tabla incompleta');

  // Fecha real de la descarga: con caché, el header Date es el de la original.
  const fecha = new Date(res.headers.get('date') ?? Date.now());
  return armarRespuesta(data, {
    temporada: NFL_STANDINGS_SEASON,
    actualizado: (Number.isNaN(fecha.getTime()) ? new Date() : fecha).toISOString(),
    fuente: NFL_STANDINGS_FUENTE,
    origen: 'espn',
  });
}

const avisoCorte = (iso: string) =>
  `ESPN no respondió: se muestra el corte guardado del ${formatoCorte(iso).replace(/\.$/, '')}.`;

async function leerGuardada(): Promise<NflStandingsRespuesta | null> {
  try {
    const { data: fila, error } = await clienteServicio()
      .from(NFL_SIEMBRA_TABLA)
      .select('tipo, datos, corte')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      console.warn('[nfl_siembra] no se pudo leer:', error.message);
      return null;
    }
    const conferencias = (fila?.datos as { conferencias?: NflConferencia[] } | null)?.conferencias;
    if (!fila || !conferencias || !standingsCompletos({ conferencias })) return null;
    const manual = fila.tipo === 'manual';
    const corte = new Date(fila.corte).toISOString();
    return armarRespuesta(armarStandings(conferencias), {
      temporada: NFL_STANDINGS_SEASON,
      actualizado: corte,
      fuente: manual ? 'Captura manual' : NFL_STANDINGS_FUENTE,
      origen: manual ? 'manual' : 'respaldo',
      aviso: avisoCorte(corte),
    });
  } catch (e) {
    console.warn('[nfl_siembra] no se pudo leer:', e);
    return null;
  }
}

/** Corte fijo incluido en el código: último recurso y catálogo de equipos. */
export function siembraDeArchivo(): NflStandingsRespuesta {
  const conferencias = structuredClone(siembraFija.conferencias) as unknown as NflConferencia[];
  return armarRespuesta(armarStandings(conferencias), {
    temporada: siembraFija.temporada,
    actualizado: new Date(siembraFija.actualizado).toISOString(),
    fuente: siembraFija.fuente,
    origen: 'fija',
    aviso: avisoCorte(siembraFija.actualizado),
  });
}

/** ESPN → tabla nfl_siembra → archivo fijo. */
export async function obtenerSiembra(): Promise<NflStandingsRespuesta> {
  try {
    return await pedirEspn();
  } catch (e) {
    console.warn('[nfl standings] ESPN falló:', e instanceof Error ? e.message : e);
    return (await leerGuardada()) ?? siembraDeArchivo();
  }
}
