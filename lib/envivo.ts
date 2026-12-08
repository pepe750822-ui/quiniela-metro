// Lógica pura del marcador en vivo (API-Football). Sin dependencias de React/Supabase.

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

// Nombre en nuestra BD → nombres posibles en la API
export const ALIAS_EQUIPOS: Record<string, string[]> = {
  'Bayern de Múnich': ['Bayern München', 'Bayern Munich'],
  'Slavia Praga': ['Slavia Praha', 'Slavia Prague'],
  'Club Brujas': ['Club Brugge KV', 'Club Brugge'],
  'AEK Atenas': ['AEK Athens FC', 'AEK Athens'],
  'Inter de Milán': ['Inter'],
  'Atlético de Madrid': ['Atletico Madrid'],
  'PSG': ['Paris Saint Germain'],
  'Guadalajara': ['Guadalajara Chivas', 'Chivas'],
  'Chivas': ['Guadalajara Chivas'],
  'AS Roma': ['AS Roma', 'Roma'],
  'Sabah FK': ['Sabah'],
  'Viking Stavanger': ['Viking'],
  'LASK Linz': ['LASK'],
  'Bodø/Glimt': ['Bodo/Glimt'],
  'Sporting CP': ['Sporting CP', 'Sporting Lisbon'],
  'América': ['Club America'],
  'Pumas': ['U.N.A.M. - Pumas', 'Pumas UNAM'],
  'Toluca': ['Toluca'],
  'Palmeiras': ['Palmeiras'],
  'Mamelodi Sundowns': ['Mamelodi Sundowns'],
  'Real Betis': ['Real Betis'],
  'Shakhtar Donetsk': ['Shakhtar Donetsk'],
};

// Alias adicionales: español (EQUIPOS invertido) → inglés de la API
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

export interface FixtureApi {
  fixture: { id: number; date: string; status: { short: string; elapsed: number | null; extra?: number | null } };
  teams: { home: { name: string }; away: { name: string } };
  goals: { home: number | null; away: number | null };
}

export interface FilaVentana {
  id: string;
  equipo_local: string;
  equipo_visitante: string;
  fecha_hora: string;
  api_fixture_id?: number | null;
}

const VENTANA_MATCH_MS = 20 * 60 * 1000;

/** Busca el fixture de la API que corresponde a una fila: por id, o por hora + ambos nombres. */
export function encontrarFixture(fila: FilaVentana, fixtures: FixtureApi[]): FixtureApi | null {
  if (fila.api_fixture_id != null) {
    const porId = fixtures.find(f => f.fixture.id === fila.api_fixture_id);
    if (porId) return porId;
  }
  const t = new Date(fila.fecha_hora).getTime();
  if (Number.isNaN(t)) return null;
  return fixtures.find(f =>
    Math.abs(new Date(f.fixture.date).getTime() - t) <= VENTANA_MATCH_MS &&
    mismoEquipo(fila.equipo_local, f.teams.home.name) &&
    mismoEquipo(fila.equipo_visitante, f.teams.away.name)
  ) ?? null;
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
