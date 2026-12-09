// Fuentes de resultados: ESPN (principal) y Sofascore / LiveScore (verificación independiente).
// Todas devuelven la forma neutral PartidoFuente para reutilizar encontrarEvento.
// Solo servidor. Ante cualquier error devuelven [] (nunca lanzan).

import { espnAPartido, type EventoEspn, type PartidoFuente } from '@/lib/envivo';

const UA = 'Mozilla/5.0 (compatible; QuinielaMetro/1.0)';
const TIMEOUT_MS = 8000;

/** ESPN scoreboard. `revalidate`: segundos de caché de Next; 0 o undefined → sin caché. */
export async function traerEventosEspn(url: string, opts: { revalidate?: number } = {}): Promise<PartidoFuente[]> {
  try {
    const res = await fetch(url, {
      ...(opts.revalidate ? { next: { revalidate: opts.revalidate } } : { cache: 'no-store' as const }),
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) { console.warn('[api/live] ESPN http', res.status, url); return []; }
    const data = await res.json();
    const eventos: unknown = data?.events;
    if (!Array.isArray(eventos)) return [];
    return eventos.map(e => espnAPartido(e as EventoEspn)).filter((e): e is PartidoFuente => e !== null);
  } catch {
    console.warn('[api/live] ESPN falló', url);
    return [];
  }
}

async function getJson(url: string, etiqueta: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) { console.warn(`[fuentes] ${etiqueta} http`, res.status); return null; }
    return await res.json();
  } catch {
    console.warn(`[fuentes] ${etiqueta} falló`);
    return null;
  }
}

const num = (x: unknown): number | null => {
  if (x === null || x === undefined || x === '') return null;
  const n = typeof x === 'number' ? x : parseInt(String(x), 10);
  return Number.isFinite(n) ? n : null;
};
const nombres = (t: { name?: unknown; shortName?: unknown } | null | undefined): string[] =>
  [t?.name, t?.shortName].filter((x): x is string => typeof x === 'string' && x.trim() !== '');

// ---------------------------------------------------------------------------
// Sofascore (sin llave). Fecha UTC YYYY-MM-DD.
// ---------------------------------------------------------------------------

interface EventoSofa {
  id?: number;
  startTimestamp?: number;
  homeTeam?: { name?: string; shortName?: string };
  awayTeam?: { name?: string; shortName?: string };
  homeScore?: { current?: number };
  awayScore?: { current?: number };
  status?: { code?: number; type?: string };
}

export function sofascoreAPartido(e: EventoSofa | null | undefined): PartidoFuente | null {
  if (!e || typeof e !== 'object') return null;
  const id = num(e.id);
  const ts = num(e.startTimestamp);
  if (id === null || ts === null) return null;
  const local = nombres(e.homeTeam);
  const visitante = nombres(e.awayTeam);
  if (local.length === 0 || visitante.length === 0) return null;

  const tipo = (e.status?.type ?? '').toLowerCase();
  const code = num(e.status?.code);
  let fase: PartidoFuente['fase'] = 'otro';
  let corto: string | null = null;
  if (tipo === 'finished') {
    fase = 'post';
    corto = code === 100 ? 'FT' : code === 110 ? 'AET' : code === 120 ? 'PEN' : 'FT_OTRO';
  } else if (tipo === 'inprogress') { fase = 'in'; corto = 'LIVE'; }
  else if (tipo === 'notstarted') { fase = 'pre'; corto = 'NS'; }

  return {
    id,
    fecha: new Date(ts * 1000).toISOString(),
    local,
    visitante,
    abrevLocal: '',
    abrevVisitante: '',
    golesLocal: num(e.homeScore?.current),
    golesVisitante: num(e.awayScore?.current),
    estadoCorto: corto,
    minuto: null,
    extra: null,
    fase,
  };
}

/** @param fechaUtc YYYY-MM-DD */
async function traerSofascore(fechaUtc: string): Promise<PartidoFuente[]> {
  const data = await getJson(`https://api.sofascore.com/api/v1/sport/football/scheduled-events/${fechaUtc}`, 'Sofascore') as { events?: unknown } | null;
  const eventos = data?.events;
  if (!Array.isArray(eventos)) return [];
  return eventos.map(e => sofascoreAPartido(e as EventoSofa)).filter((e): e is PartidoFuente => e !== null);
}

// ---------------------------------------------------------------------------
// LiveScore (sin llave). Fecha UTC YYYYMMDD, offset 0.
// ---------------------------------------------------------------------------

interface EquipoLs { Nm?: string; Abr?: string }
interface EventoLs {
  Eid?: string | number;
  Esd?: number | string;
  T1?: EquipoLs[];
  T2?: EquipoLs[];
  Tr1?: string | number;
  Tr2?: string | number;
  Eps?: string;
}

/** 20261209170000 → '2026-12-09T17:00:00.000Z' (UTC). */
function esdAIso(esd: unknown): string | null {
  const s = String(esd ?? '');
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?$/.exec(s);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function hashId(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function livescoreAPartido(e: EventoLs | null | undefined): PartidoFuente | null {
  if (!e || typeof e !== 'object') return null;
  const fecha = esdAIso(e.Esd);
  if (!fecha) return null;
  const t1 = Array.isArray(e.T1) ? e.T1[0] : undefined;
  const t2 = Array.isArray(e.T2) ? e.T2[0] : undefined;
  const local = [t1?.Nm].filter((x): x is string => typeof x === 'string' && x.trim() !== '');
  const visitante = [t2?.Nm].filter((x): x is string => typeof x === 'string' && x.trim() !== '');
  if (local.length === 0 || visitante.length === 0) return null;
  const idNum = num(e.Eid);
  const id = idNum ?? (e.Eid != null ? hashId(String(e.Eid)) : null);
  if (id === null) return null;

  const eps = (e.Eps ?? '').trim();
  let fase: PartidoFuente['fase'];
  let corto: string | null;
  switch (eps) {
    case 'FT': fase = 'post'; corto = 'FT'; break;
    case 'AET': fase = 'post'; corto = 'AET'; break;
    case 'AP': fase = 'post'; corto = 'PEN'; break;
    case 'NS': fase = 'pre'; corto = 'NS'; break;
    case 'Postp.': fase = 'post'; corto = 'PST'; break;
    case 'Canc.': fase = 'post'; corto = 'CANC'; break;
    case 'Abd.': fase = 'post'; corto = 'ABD'; break;
    default: fase = eps ? 'in' : 'otro'; corto = eps ? 'LIVE' : null;
  }
  return {
    id,
    fecha,
    local,
    visitante,
    abrevLocal: t1?.Abr ?? '',
    abrevVisitante: t2?.Abr ?? '',
    golesLocal: num(e.Tr1),
    golesVisitante: num(e.Tr2),
    estadoCorto: corto,
    minuto: null,
    extra: null,
    fase,
  };
}

/** @param fechaUtc YYYYMMDD */
async function traerLiveScore(fechaUtc: string): Promise<PartidoFuente[]> {
  const data = await getJson(`https://prod-public-api.livescore.com/v1/api/app/date/soccer/${fechaUtc}/0?MD=1`, 'LiveScore') as { Stages?: unknown } | null;
  const stages = data?.Stages;
  if (!Array.isArray(stages)) return [];
  const out: PartidoFuente[] = [];
  for (const st of stages) {
    const evs = (st as { Events?: unknown })?.Events;
    if (!Array.isArray(evs)) continue;
    for (const e of evs) {
      const p = livescoreAPartido(e as EventoLs);
      if (p) out.push(p);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------

export interface FuenteSecundaria {
  nombre: string;
  /** Fechas en formato YYYYMMDD (UTC); cada una se consulta una sola vez. */
  traer: (fechasUtc: string[]) => Promise<PartidoFuente[]>;
}

function crearFuente(nombre: string, uno: (fecha: string) => Promise<PartidoFuente[]>, formato: (ymd: string) => string): FuenteSecundaria {
  return {
    nombre,
    traer: async (fechasUtc) => {
      const unicas = [...new Set(fechasUtc)];
      const res = await Promise.allSettled(unicas.map(f => uno(formato(f))));
      const porId = new Map<number, PartidoFuente>();
      for (const r of res) if (r.status === 'fulfilled') for (const e of r.value) porId.set(e.id, e);
      return [...porId.values()];
    },
  };
}

export const fuenteSecundaria: FuenteSecundaria[] = [
  crearFuente('Sofascore', traerSofascore, d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`),
  crearFuente('LiveScore', traerLiveScore, d => d),
];
