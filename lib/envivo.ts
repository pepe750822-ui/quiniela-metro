// Lógica pura del marcador en vivo (ESPN). Sin dependencias de React/Supabase.

// Diccionario inglés → español
export const EQUIPOS: Record<string, string> = {
  'Mexico': 'México',
  'South Africa': 'Sudáfrica',
  'South Korea': 'Corea del Sur',
  'Czech Republic': 'Chequia',
  'Canada': 'Canadá',
  'Bosnia': 'Bosnia y Herzegovina',
  'United States': 'Estados Unidos',
  'Paraguay': 'Paraguay',
  'Qatar': 'Catar',
  'Switzerland': 'Suiza',
  'Brazil': 'Brasil',
  'Morocco': 'Marruecos',
  'Haiti': 'Haití',
  'Scotland': 'Escocia',
  'Australia': 'Australia',
  'Turkey': 'Turquía',
  'Germany': 'Alemania',
  'Curacao': 'Curazao',
  'Ivory Coast': 'Costa de Marfil',
  'Ecuador': 'Ecuador',
  'Netherlands': 'Países Bajos',
  'Japan': 'Japón',
  'Sweden': 'Suecia',
  'Tunisia': 'Túnez',
  'Spain': 'España',
  'Cape Verde': 'Cabo Verde',
  'Belgium': 'Bélgica',
  'Egypt': 'Egipto',
  'Saudi Arabia': 'Arabia Saudita',
  'Uruguay': 'Uruguay',
  'Iran': 'Irán',
  'New Zealand': 'Nueva Zelanda',
  'France': 'Francia',
  'Senegal': 'Senegal',
  'Iraq': 'Irak',
  'Norway': 'Noruega',
  'Argentina': 'Argentina',
  'Algeria': 'Argelia',
  'Austria': 'Austria',
  'Jordan': 'Jordania',
  'Portugal': 'Portugal',
  'DR Congo': 'RD Congo',
  'England': 'Inglaterra',
  'Croatia': 'Croacia',
  'Ghana': 'Ghana',
  'Panama': 'Panamá',
  'Uzbekistan': 'Uzbekistán',
  'Colombia': 'Colombia',
}

export const ESTADOS_VIVO = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT', 'SUSP'] as const;
export const ESTADOS_FINAL = ['FT', 'AET', 'PEN'] as const;
export const ESTADOS_PENDIENTE = ['NS', 'TBD', 'PST', 'CANC', 'ABD', 'AWD', 'WO'] as const;

export type TipoEstadoApi = 'vivo' | 'final' | 'pendiente' | 'desconocido';

export function traducirEstado(short: string | null | undefined): TipoEstadoApi {
  if (!short) return 'desconocido';
  if ((ESTADOS_VIVO as readonly string[]).includes(short)) return 'vivo';
  if ((ESTADOS_FINAL as readonly string[]).includes(short)) return 'final';
  if ((ESTADOS_PENDIENTE as readonly string[]).includes(short)) return 'pendiente';
  return 'desconocido';
}

const STOPWORDS = new Set([
  'fc', 'cf', 'sc', 'ac', 'as', 'afc', 'club', 'de', 'del', 'la', 'el', 'the',
  'cd', 'sk', 'fk', 'kv', 'sv', 'vfb', 'vfl', 'bk', 'if',
]);

export function normalizarEquipo(s: string): string {
  return (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ø/g, 'o')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(t => t && !STOPWORDS.has(t))
    .join(' ')
    .trim();
}

// Nombre en nuestra BD → nombres posibles en ESPN
export const ALIAS_EQUIPOS: Record<string, string[]> = {
  'Bayern de Múnich': ['Bayern Munich', 'Bayern München'],
  'Slavia Praga': ['Slavia Prague', 'Slavia Praha'],
  'Club Brujas': ['Club Brugge'],
  'AEK Atenas': ['AEK Athens'],
  'Inter de Milán': ['Internazionale', 'Inter Milan'],
  'Atlético de Madrid': ['Atlético Madrid', 'Atletico Madrid'],
  'PSG': ['Paris Saint-Germain'],
  'Guadalajara': ['Guadalajara', 'Chivas'],
  'Chivas': ['Guadalajara', 'Chivas'],
  'AS Roma': ['AS Roma', 'Roma'],
  'Sabah FK': ['Sabah'],
  'Viking Stavanger': ['Viking FK', 'Viking'],
  'Feyenoord': ['Feyenoord Rotterdam'],
  'Fenerbahçe': ['Fenerbahce'],
  'LASK Linz': ['LASK'],
  'Bodø/Glimt': ['Bodo/Glimt', 'FK Bodo/Glimt'],
  'Sporting CP': ['Sporting CP', 'Sporting'],
  'América': ['América', 'Club América'],
  'Pumas': ['Pumas UNAM'],
  'Toluca': ['Toluca'],
  'Palmeiras': ['Palmeiras'],
  'Mamelodi Sundowns': ['Mamelodi Sundowns'],
  'Real Betis': ['Real Betis'],
  'Shakhtar Donetsk': ['Shakhtar Donetsk'],
};

// Alias adicionales: español (EQUIPOS invertido) → inglés
const ALIAS_NORM: Map<string, string[]> = (() => {
  const m = new Map<string, string[]>();
  const add = (k: string, v: string) => {
    const nk = normalizarEquipo(k);
    const nv = normalizarEquipo(v);
    if (!nk || !nv) return;
    const arr = m.get(nk) ?? [];
    if (!arr.includes(nv)) arr.push(nv);
    m.set(nk, arr);
  };
  for (const [db, apis] of Object.entries(ALIAS_EQUIPOS)) apis.forEach(a => add(db, a));
  for (const [en, es] of Object.entries(EQUIPOS)) add(es, en);
  return m;
})();

function contieneTokens(largo: string, corto: string): boolean {
  if (!corto || !largo) return false;
  return ` ${largo} `.includes(` ${corto} `);
}

export function mismoEquipo(db: string, api: string): boolean {
  const a = normalizarEquipo(db);
  const b = normalizarEquipo(api);
  if (!a || !b) return false;
  if (a === b) return true;
  const alias = ALIAS_NORM.get(a) ?? [];
  if (alias.includes(b)) return true;
  const [corto, largo] = a.length <= b.length ? [a, b] : [b, a];
  if (corto.length >= 4 && contieneTokens(largo, corto)) return true;
  return alias.some(x => x.length >= 4 && (x === b || contieneTokens(b, x) || contieneTokens(x, b)));
}

/** Abreviatura de ESPN: solo igualdad exacta normalizada (nombre BD o alias), nunca subcadena. */
function mismaAbreviatura(db: string, abrev: string): boolean {
  const a = normalizarEquipo(db);
  const b = normalizarEquipo(abrev);
  if (!a || !b) return false;
  return a === b || (ALIAS_NORM.get(a) ?? []).includes(b);
}

// ---------------------------------------------------------------------------
// ESPN scoreboard (site.api.espn.com), sin llave
// ---------------------------------------------------------------------------

export interface EquipoEspn {
  homeAway?: string;
  score?: string | number | null;
  team?: { displayName?: string; shortDisplayName?: string; name?: string; abbreviation?: string };
}

export interface EventoEspn {
  id: string;
  date: string;
  status?: {
    displayClock?: string;
    period?: number;
    type?: { state?: string; name?: string; completed?: boolean; shortDetail?: string };
  };
  competitions?: { competitors?: EquipoEspn[] }[];
}

/** Forma neutral de un partido de la fuente (independiente del proveedor). */
export interface PartidoFuente {
  id: number;
  fecha: string;
  local: string[];
  visitante: string[];
  abrevLocal: string;
  abrevVisitante: string;
  golesLocal: number | null;
  golesVisitante: number | null;
  estadoCorto: string | null;
  minuto: number | null;
  extra: number | null;
  fase: 'pre' | 'in' | 'post' | 'otro';
}

export function slugEspn(liga: string): string {
  const l = (liga ?? '').trim();
  if (l.startsWith('Liga MX')) return 'mex.1';
  switch (l) {
    case 'Champions League': return 'uefa.champions';
    case 'LaLiga': return 'esp.1';
    case 'Premier League': return 'eng.1';
    case 'Serie A': return 'ita.1';
    case 'Bundesliga': return 'ger.1';
    case 'Ligue 1': return 'fra.1';
    case 'Europa League': return 'uefa.europa';
    case 'Conference League': return 'uefa.europa.conf';
    case 'Leagues Cup': return 'concacaf.leagues.cup';
    case 'Copa Intercontinental': return 'fifa.intercontinental_cup';
    default: return 'all';
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0');
function ymd(d: Date): string {
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
}

/** Fecha YYYYMMDD en UTC. */
export function fechaUtc(iso: string): string {
  return ymd(new Date(iso));
}

/** Fecha YYYYMMDD en Ciudad de México (UTC-6 fijo, sin horario de verano). */
export function fechaCdmx(iso: string): string {
  return ymd(new Date(new Date(iso).getTime() - 6 * 3600_000));
}

/** Código corto (los que entiende la UI) a partir del estado de ESPN. */
export function estadoCortoEspn(ev: EventoEspn): { corto: string | null; fase: PartidoFuente['fase'] } {
  const st = ev.status;
  const state = (st?.type?.state ?? '').toLowerCase();
  const name = (st?.type?.name ?? '').toUpperCase();
  const has = (k: string) => name.includes(k);
  if (state === 'pre') return { corto: 'NS', fase: 'pre' };
  if (state === 'in') {
    let c: string;
    if (has('SHOOTOUT')) c = 'P';
    else if (has('HALFTIME_ET') || has('END_OF_REGULATION') || has('END_OF_EXTRATIME')) c = 'BT';
    else if (has('HALFTIME')) c = 'HT';
    else if (has('EXTRA') || has('OVERTIME')) c = 'ET';
    else if (has('SUSPENDED') || has('DELAYED')) c = 'SUSP';
    else if (st?.period === 1 || has('FIRST')) c = '1H';
    else if (st?.period === 2 || has('SECOND')) c = '2H';
    else c = 'LIVE';
    return { corto: c, fase: 'in' };
  }
  if (state === 'post') {
    let c: string;
    if (has('POSTPONED')) c = 'PST';
    else if (has('CANCEL')) c = 'CANC';
    else if (has('ABANDON')) c = 'ABD';
    else if (has('PEN')) c = 'PEN';
    else if (has('AET') || has('EXTRA')) c = 'AET';
    else c = 'FT';
    return { corto: c, fase: 'post' };
  }
  return { corto: null, fase: 'otro' };
}

/** "45'+2'" → {45, 2}; "35'" → {35, null}; "HT"/"" → nulls. */
export function parsearReloj(clock: string | null | undefined): { minuto: number | null; extra: number | null } {
  const m = /(\d+)\s*'?\s*(?:\+\s*(\d+))?/.exec(clock ?? '');
  if (!m) return { minuto: null, extra: null };
  return { minuto: parseInt(m[1], 10), extra: m[2] ? parseInt(m[2], 10) : null };
}

function nombresEquipo(c: EquipoEspn): string[] {
  const t = c.team ?? {};
  return [t.displayName, t.shortDisplayName, t.name].filter((x): x is string => typeof x === 'string' && x.trim() !== '');
}

function golesDe(c: EquipoEspn): number | null {
  const n = parseInt(String(c.score ?? ''), 10);
  return Number.isNaN(n) ? null : n;
}

/** Adapta un evento de ESPN; null si está mal formado. */
export function espnAPartido(ev: EventoEspn | null | undefined): PartidoFuente | null {
  if (!ev || typeof ev !== 'object') return null;
  const id = Number(ev.id);
  if (!Number.isFinite(id) || typeof ev.date !== 'string') return null;
  const comps = ev.competitions?.[0]?.competitors;
  if (!Array.isArray(comps)) return null;
  const home = comps.find(c => c?.homeAway === 'home');
  const away = comps.find(c => c?.homeAway === 'away');
  if (!home || !away) return null;
  const { corto, fase } = estadoCortoEspn(ev);
  const { minuto, extra } = fase === 'in' ? parsearReloj(ev.status?.displayClock) : { minuto: null, extra: null };
  return {
    id,
    fecha: ev.date,
    local: nombresEquipo(home),
    visitante: nombresEquipo(away),
    abrevLocal: home.team?.abbreviation ?? '',
    abrevVisitante: away.team?.abbreviation ?? '',
    golesLocal: golesDe(home),
    golesVisitante: golesDe(away),
    estadoCorto: corto,
    minuto,
    extra,
    fase,
  };
}

function equipoCoincide(db: string, nombres: string[], abrev: string): boolean {
  return nombres.some(n => mismoEquipo(db, n)) || (abrev !== '' && mismaAbreviatura(db, abrev));
}

export interface FilaVentana {
  id: string;
  equipo_local: string;
  equipo_visitante: string;
  fecha_hora: string;
  api_fixture_id?: number | null;
}

const VENTANA_MATCH_MS = 20 * 60 * 1000;

export interface EventoEncontrado {
  evento: PartidoFuente;
  /** true si ESPN lista al revés (nuestro local es su visitante): hay que intercambiar los goles. */
  invertido: boolean;
}

/** Busca el evento de ESPN de una fila: por id, o por hora (±20 min) + ambos equipos (en cualquier orientación). */
export function encontrarEvento(fila: FilaVentana, eventos: PartidoFuente[]): EventoEncontrado | null {
  const orientacion = (e: PartidoFuente): boolean | null => {
    const l = (n: string[], a: string) => equipoCoincide(fila.equipo_local, n, a);
    const v = (n: string[], a: string) => equipoCoincide(fila.equipo_visitante, n, a);
    if (l(e.local, e.abrevLocal) && v(e.visitante, e.abrevVisitante)) return false;
    if (l(e.visitante, e.abrevVisitante) && v(e.local, e.abrevLocal)) return true;
    return null;
  };
  if (fila.api_fixture_id != null) {
    const porId = eventos.find(e => e.id === fila.api_fixture_id);
    if (porId) return { evento: porId, invertido: orientacion(porId) === true };
  }
  const t = new Date(fila.fecha_hora).getTime();
  if (Number.isNaN(t)) return null;
  for (const e of eventos) {
    if (Math.abs(new Date(e.fecha).getTime() - t) > VENTANA_MATCH_MS) continue;
    const o = orientacion(e);
    if (o !== null) return { evento: e, invertido: o };
  }
  return null;
}

export interface DatosVivo {
  estado_vivo?: string | null;
  minuto_en_vivo?: number | null;
  minuto_extra_vivo?: number | null;
}

export function textoMinuto(d: DatosVivo): string {
  const s = d.estado_vivo;
  const min = d.minuto_en_vivo;
  const extra = d.minuto_extra_vivo;
  const minTxt = min != null ? `${min}${extra ? `+${extra}` : ''}'` : '';
  switch (s) {
    case '1H': case '2H': case 'LIVE': return minTxt;
    case 'HT': return 'Descanso';
    case 'ET': return minTxt ? `Prórroga · ${minTxt}` : 'Prórroga';
    case 'BT': return 'Descanso prórroga';
    case 'P': return 'Penales';
    case 'SUSP': case 'INT': return 'Suspendido';
    case 'FT': case 'AET': case 'PEN': return 'Final';
    default: return '';
  }
}

export interface PartidoVivoCampos extends DatosVivo {
  estado: string;
  goles_local: number | null;
  goles_visitante: number | null;
  goles_local_vivo?: number | null;
  goles_visitante_vivo?: number | null;
  fecha_hora?: string | null;
}

// Si el feed dejó de actualizar (nadie tenía la app abierta al final), después de
// 3.5 h del inicio no seguimos mostrando un minuto viejo: queda "por confirmar".
const VIVO_CADUCA_MS = 3.5 * 3600_000;

export interface MarcadorVisible {
  enVivo: boolean;
  gl: number;
  gv: number;
  minutoTxt: string;
  porConfirmar: boolean;
}

export function marcadorVisible(p: PartidoVivoCampos): MarcadorVisible {
  if (p.estado === 'finalizado') {
    return { enVivo: false, gl: p.goles_local ?? 0, gv: p.goles_visitante ?? 0, minutoTxt: '', porConfirmar: false };
  }
  let tipo = traducirEstado(p.estado_vivo);
  if (tipo === 'vivo' && p.fecha_hora && Date.now() - new Date(p.fecha_hora).getTime() > VIVO_CADUCA_MS) {
    tipo = 'final';
  }
  if (tipo === 'vivo') {
    return {
      enVivo: true,
      gl: p.goles_local_vivo ?? p.goles_local ?? 0,
      gv: p.goles_visitante_vivo ?? p.goles_visitante ?? 0,
      minutoTxt: textoMinuto(p),
      porConfirmar: false,
    };
  }
  if (tipo === 'final') {
    return {
      enVivo: false,
      gl: p.goles_local_vivo ?? p.goles_local ?? 0,
      gv: p.goles_visitante_vivo ?? p.goles_visitante ?? 0,
      minutoTxt: 'Final · por confirmar',
      porConfirmar: true,
    };
  }
  if (p.estado === 'en_curso') {
    return { enVivo: true, gl: p.goles_local ?? 0, gv: p.goles_visitante ?? 0, minutoTxt: '', porConfirmar: false };
  }
  return { enVivo: false, gl: p.goles_local ?? 0, gv: p.goles_visitante ?? 0, minutoTxt: '', porConfirmar: false };
}
