// Tablas de posiciones de 9 ligas (incluye Fórmula 1) desde ESPN (API pública, sin llave).
// Módulo puro: lo usan la ruta /api/estadisticas, la página /estadisticas y las pruebas.

export type Deporte = 'soccer' | 'football' | 'basketball' | 'baseball' | 'racing';
export type TipoBalon = 'futbol' | 'americano' | 'basquetbol' | 'beisbol' | 'llanta';
export type LigaId = 'ligamx' | 'champions' | 'premier' | 'italia' | 'espana' | 'nfl' | 'nba' | 'mlb' | 'f1';

export interface Liga {
  id: LigaId;
  nombre: string;
  deporte: Deporte;
  ruta: string;
  icono: TipoBalon;
}

/** El orden de este arreglo es el orden en pantalla. */
export const LIGAS: readonly Liga[] = [
  { id: 'ligamx', nombre: 'Liga MX', deporte: 'soccer', ruta: 'soccer/mex.1', icono: 'futbol' },
  { id: 'champions', nombre: 'Champions', deporte: 'soccer', ruta: 'soccer/uefa.champions', icono: 'futbol' },
  { id: 'premier', nombre: 'Premier League', deporte: 'soccer', ruta: 'soccer/eng.1', icono: 'futbol' },
  { id: 'italia', nombre: 'Liga Italiana', deporte: 'soccer', ruta: 'soccer/ita.1', icono: 'futbol' },
  { id: 'espana', nombre: 'Liga Española', deporte: 'soccer', ruta: 'soccer/esp.1', icono: 'futbol' },
  { id: 'nfl', nombre: 'NFL', deporte: 'football', ruta: 'football/nfl', icono: 'americano' },
  { id: 'nba', nombre: 'NBA', deporte: 'basketball', ruta: 'basketball/nba', icono: 'basquetbol' },
  { id: 'mlb', nombre: 'Béisbol', deporte: 'baseball', ruta: 'baseball/mlb', icono: 'beisbol' },
  { id: 'f1', nombre: 'Fórmula 1', deporte: 'racing', ruta: 'racing/f1', icono: 'llanta' },
];

export const buscarLiga = (id: string | null | undefined): Liga | undefined =>
  LIGAS.find(l => l.id === id);

export function urlStandings(liga: Liga, temporada?: number): string {
  const q = new URLSearchParams();
  if (liga.deporte !== 'soccer' && liga.deporte !== 'racing') q.set('level', '3'); // divisiones dentro de conferencias
  if (temporada !== undefined) q.set('season', String(temporada));
  const qs = q.toString();
  return `https://site.api.espn.com/apis/v2/sports/${liga.ruta}/standings${qs ? `?${qs}` : ''}`;
}

export const SIN_DATO = '–';

/** Una estadística: número para ordenar y texto para mostrar. Sin dato = null y «–». */
export interface Celda {
  v: number | null;
  t: string;
}

export interface Zona {
  color: string;
  texto: string;
}

export interface Equipo {
  nombre: string;
  corto: string;
  abreviatura: string;
  logo: string | null;
  posicion: Celda;
  jj: Celda;
  g: Celda;
  e: Celda;
  p: Celda;
  gf: Celda;
  gc: Celda;
  dif: Celda;
  pts: Celda;
  pct: Celda;
  jv: Celda;
  racha: string;
  siembra: number | null;
  clasificado: boolean;
  eliminado: boolean;
  zona: Zona | null;
}

export interface Grupo {
  nombre: string;
  /** Conferencia o liga que contiene a la división; null si no tiene. */
  padre: string | null;
  equipos: Equipo[];
}

export interface Tablas {
  temporada: string | null;
  anio: number | null;
  grupos: Grupo[];
}

export interface RespuestaEstadisticas {
  ok: true;
  liga: LigaId;
  temporada: string | null;
  temporadaAnterior: boolean;
  /** Momento (ISO) en que se leyó ESPN. */
  actualizado: string;
  fuente: 'ESPN';
  grupos: Grupo[];
}

/* ── Lectura segura de JSON desconocido ─────────────── */

type Objeto = Record<string, unknown>;

const obj = (x: unknown): Objeto => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Objeto) : {});
const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string => (typeof x === 'string' ? x.trim() : '');
const num = (x: unknown): number | null => {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  if (typeof x === 'string' && x.trim() !== '') {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

/** Busca una estadística por `name` y, si no, por `type` (sin distinguir mayúsculas). */
function buscarStat(stats: Objeto[], alias: readonly string[]): Objeto | undefined {
  for (const campo of ['name', 'type']) {
    for (const a of alias) {
      const hallada = stats.find(s => str(s[campo]).toLowerCase() === a.toLowerCase());
      if (hallada) return hallada;
    }
  }
  return undefined;
}

function celda(stats: Objeto[], ...alias: string[]): Celda {
  const s = buscarStat(stats, alias);
  if (!s) return { v: null, t: SIN_DATO };
  const texto = str(s.displayValue);
  const v = num(s.value) ?? num(texto);
  return { v, t: texto || (v === null ? SIN_DATO : String(v)) };
}

/* ── Traducciones ───────────────────────────────────── */

const FRASES: [RegExp, string][] = [
  [/American Football Conference/i, 'Conferencia Americana (AFC)'],
  [/National Football Conference/i, 'Conferencia Nacional (NFC)'],
  [/Eastern Conference/i, 'Conferencia Este'],
  [/Western Conference/i, 'Conferencia Oeste'],
  [/American League/i, 'Liga Americana'],
  [/National League/i, 'Liga Nacional'],
  [/League Phase/i, 'Fase de liga'],
  [/Driver Standings/i, 'Pilotos'],
  [/Constructor Standings/i, 'Escuderías'],
  [/^(\d{4}) Torneo (\S+)$/i, 'Torneo $2 $1'],
];

const REGIONES: [RegExp, string][] = [
  [/\bSoutheast\b/i, 'Sureste'],
  [/\bSouthwest\b/i, 'Suroeste'],
  [/\bNortheast\b/i, 'Noreste'],
  [/\bNorthwest\b/i, 'Noroeste'],
  [/\bNorth\b/i, 'Norte'],
  [/\bSouth\b/i, 'Sur'],
  [/\bEast\b/i, 'Este'],
  [/\bWest\b/i, 'Oeste'],
  [/\bAtlantic\b/i, 'Atlántico'],
  [/\bPacific\b/i, 'Pacífico'],
];

export function traducirGrupo(nombre: string): string {
  let t = nombre;
  for (const [re, es] of [...FRASES, ...REGIONES]) t = t.replace(re, es);
  return t.replace(/^(.+?)\s+Division$/i, 'División $1');
}

/** Traduce la descripción de una zona de la tabla. Lo que no se reconoce se muestra tal cual. */
export function traducirNota(descripcion: string, liga: LigaId): string {
  const d = descripcion.toLowerCase();
  const previa = /qualif/.test(d) ? 'Previa de ' : '';
  if (/eliminat/.test(d)) return 'Eliminado';
  if (/relegat/.test(d)) return /play-?offs?/.test(d) ? 'Repechaje por el descenso' : 'Descenso';
  if (d.includes('champions league')) return `${previa}Champions League`;
  if (d.includes('europa league')) return `${previa}Europa League`;
  if (d.includes('conference league')) return `${previa}Conference League`;
  if (/knockout.*play-?offs?/.test(d)) return 'Playoffs de eliminación';
  if (/round of 16/.test(d)) return 'Octavos de final';
  if (/play-?in/.test(d)) return 'Play-in';
  if (/quarter-?finals?/.test(d)) return liga === 'ligamx' ? 'Liguilla' : 'Cuartos de final';
  if (/play-?offs?/.test(d)) return liga === 'ligamx' ? 'Liguilla' : 'Playoffs';
  return descripcion;
}

const RACHAS: Record<string, string> = { W: 'G', L: 'P', T: 'E', D: 'E' };

export const traducirRacha = (r: string): string =>
  /^-?$/.test(r.trim()) ? SIN_DATO : r.replace(/^([WLTD])(\d+)$/i, (_, letra: string, n: string) => `${RACHAS[letra.toUpperCase()]}${n}`);

export const esColorHex = (c: string): boolean => /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);

/* ── Parser ─────────────────────────────────────────── */

function parseClincher(stats: Objeto[]): { clasificado: boolean; eliminado: boolean } {
  const s = buscarStat(stats, ['clincher']);
  const valor = str(s?.displayValue).toLowerCase();
  const descripcion = str(s?.description).toLowerCase();
  if (valor === 'e' || descripcion.includes('eliminated')) return { clasificado: false, eliminado: true };
  // Vacío o guion no es dato; asegurar el play-in todavía no es clasificar.
  const sinDato = valor === '' || /^[-–—]+$/.test(valor);
  const soloPlayIn = valor === 'pb' || /clinched play-?in/.test(descripcion);
  return { clasificado: !sinDato && !soloPlayIn, eliminado: false };
}

function parseEquipo(entry: unknown, liga: LigaId): Equipo | null {
  const e = obj(entry);
  const team = obj(e.team);
  const nombre = str(team.displayName) || str(team.name) || str(team.shortDisplayName);
  if (!nombre) return null;
  const stats = lista(e.stats).map(obj);
  const logo = lista(team.logos).map(l => str(obj(l).href)).find(h => /^https?:\/\//i.test(h)) ?? null;
  const nota = obj(e.note);
  const color = str(nota.color);
  const descripcion = str(nota.description);
  const siembra = celda(stats, 'playoffSeed').v;
  const racha = celda(stats, 'streak').t;

  return {
    nombre,
    corto: str(team.shortDisplayName) || nombre,
    abreviatura: str(team.abbreviation) || nombre.slice(0, 3).toUpperCase(),
    logo,
    posicion: celda(stats, 'rank'),
    jj: celda(stats, 'gamesPlayed'),
    g: celda(stats, 'wins'),
    e: celda(stats, 'ties', 'draws'),
    p: celda(stats, 'losses'),
    gf: celda(stats, 'pointsFor', 'goalsFor'),
    gc: celda(stats, 'pointsAgainst', 'goalsAgainst'),
    dif: celda(stats, 'pointDifferential', 'goalDifferential', 'differential'),
    pts: celda(stats, 'points'),
    pct: celda(stats, 'winPercent'),
    jv: celda(stats, 'gamesBehind'),
    racha: traducirRacha(racha),
    siembra: siembra !== null && siembra > 0 ? siembra : null,
    ...parseClincher(stats),
    zona: esColorHex(color) && descripcion ? { color, texto: traducirNota(descripcion, liga) } : null,
  };
}

/* ── Fórmula 1 ──────────────────────────────────────── */

const SIN_CELDA: Celda = { v: null, t: SIN_DATO };

/** Un piloto (`athlete`) o una escudería (`team`). Las carreras son las stats que traen `played`. */
export function parseF1(entry: unknown): Equipo | null {
  const e = obj(entry);
  const esEscuderia = e.team !== undefined;
  const quien = obj(esEscuderia ? e.team : e.athlete);
  const nombre = str(quien.displayName) || str(quien.name);
  if (!nombre) return null;
  const stats = lista(e.stats).map(obj);
  const carreras = stats.filter(s => typeof s.played === 'boolean');
  const corridas = carreras.filter(s => s.played === true).length;
  const bandera = str(obj(quien.flag).href);
  const color = `#${str(quien.color)}`;

  return {
    nombre,
    corto: nombre,
    // La abreviatura de las escuderías en ESPN no sirve.
    abreviatura: (!esEscuderia && str(quien.abbreviation)) || nombre.slice(0, 3).toUpperCase(),
    logo: /^https?:\/\//i.test(bandera) ? bandera : null,
    posicion: celda(stats, 'rank'),
    jj: carreras.length ? { v: corridas, t: String(corridas) } : SIN_CELDA,
    g: SIN_CELDA,
    e: SIN_CELDA,
    p: SIN_CELDA,
    gf: SIN_CELDA,
    gc: SIN_CELDA,
    dif: SIN_CELDA,
    pts: celda(stats, 'championshipPts', 'points'),
    pct: SIN_CELDA,
    jv: SIN_CELDA,
    racha: SIN_DATO,
    siembra: null,
    clasificado: false,
    eliminado: false,
    zona: esEscuderia && esColorHex(color) ? { color, texto: nombre } : null,
  };
}

/**
 * ¿Ya se corrió la última carrera del calendario? Las canceladas quedan `played: false` en medio,
 * por eso se mira la última. `played` es por participante: basta con que alguien la haya corrido.
 */
function calendarioTerminado(entries: unknown[]): boolean {
  return entries.some(x => lista(obj(x).stats).map(obj).filter(s => typeof s.played === 'boolean').at(-1)?.played === true);
}

/** Ordena por posición y calcula la distancia al líder; `clasificado` marca solo al campeón. */
function tablaF1(entries: unknown[]): Equipo[] {
  const equipos = ordenarFutbol(entries.map(parseF1).filter((e): e is Equipo => e !== null));
  const lider = equipos[0]?.pts.v ?? null;
  const segundo = equipos[1]?.pts.v ?? null;
  const campeon = calendarioTerminado(entries) && lider !== null && segundo !== null && lider > segundo;
  return equipos.map((e, i) => {
    if (lider === null || e.pts.v === null) return e;
    const v = e.pts.v - lider;
    return { ...e, dif: { v, t: i === 0 ? SIN_DATO : String(v) }, clasificado: i === 0 && campeon };
  });
}

/* ── Orden ──────────────────────────────────────────── */

const desc = (a: number | null, b: number | null) => (b ?? -Infinity) - (a ?? -Infinity) || 0;

export function ordenarFutbol(equipos: Equipo[]): Equipo[] {
  const conRank = equipos.every(e => (e.posicion.v ?? 0) > 0);
  return [...equipos].sort((a, b) =>
    conRank
      ? (a.posicion.v as number) - (b.posicion.v as number)
      : desc(a.pts.v, b.pts.v) || desc(a.dif.v, b.dif.v) || desc(a.gf.v, b.gf.v));
}

function porcentaje(e: Equipo): number | null {
  if (e.pct.v !== null) return e.pct.v;
  if (e.g.v === null || e.p.v === null) return null;
  const jugados = e.g.v + e.p.v + (e.e.v ?? 0);
  return jugados > 0 ? (e.g.v + (e.e.v ?? 0) / 2) / jugados : 0;
}

/** Por sembrado de ESPN si todos lo tienen y no se repite; si no, por porcentaje. */
export function ordenarAmericano(equipos: Equipo[]): { equipos: Equipo[]; porSiembra: boolean } {
  const porSiembra = equipos.length > 0
    && equipos.every(e => e.siembra !== null)
    && new Set(equipos.map(e => e.siembra)).size === equipos.length;
  return {
    porSiembra,
    equipos: [...equipos].sort((a, b) =>
      porSiembra
        ? (a.siembra as number) - (b.siembra as number)
        : desc(porcentaje(a), porcentaje(b)) || desc(a.g.v, b.g.v)),
  };
}

/** Junta las divisiones de cada conferencia (o liga, en béisbol). */
export function vistaConferencia(grupos: Grupo[]): { nombre: string; equipos: Equipo[]; porSiembra: boolean }[] {
  const mapa = new Map<string, Equipo[]>();
  for (const g of grupos) {
    const clave = g.padre ?? g.nombre;
    mapa.set(clave, [...(mapa.get(clave) ?? []), ...g.equipos]);
  }
  return [...mapa].map(([nombre, equipos]) => ({ nombre, ...ordenarAmericano(equipos) }));
}

export interface Corte {
  tras: number;
  texto: string;
}

export const CORTES: Partial<Record<LigaId, Corte[]>> = {
  nfl: [{ tras: 7, texto: 'Corte de playoffs' }],
  nba: [{ tras: 6, texto: 'Directo a playoffs' }, { tras: 10, texto: 'Play-in' }],
  mlb: [{ tras: 6, texto: 'Corte de playoffs' }],
};

/* ── Árbol de ESPN ──────────────────────────────────── */

function nombrePadre(nodo: Objeto): string {
  const abreviatura = str(nodo.abbreviation);
  return /^(AFC|NFC)$/i.test(abreviatura) ? abreviatura.toUpperCase() : traducirGrupo(str(nodo.name) || abreviatura);
}

function recorrer(nodo: Objeto, padre: string | null, profundidad: number, liga: Liga, grupos: Grupo[]): void {
  const antes = grupos.length;
  for (const hijo of lista(nodo.children)) {
    recorrer(obj(hijo), profundidad > 0 ? nombrePadre(nodo) : null, profundidad + 1, liga, grupos);
  }
  if (grupos.length > antes) return; // ya salieron los grupos de más abajo
  const entries = lista(obj(nodo.standings).entries);
  const equipos = liga.deporte === 'racing'
    ? tablaF1(entries)
    : entries.map(e => parseEquipo(e, liga.id)).filter((e): e is Equipo => e !== null);
  if (!equipos.length) return;
  grupos.push({
    nombre: traducirGrupo(str(nodo.name) || liga.nombre),
    padre,
    equipos: liga.deporte === 'racing' ? equipos // ya vienen ordenados
      : liga.deporte === 'soccer' ? ordenarFutbol(equipos) : ordenarAmericano(equipos).equipos,
  });
}

function primerStandings(nodo: Objeto): Objeto | null {
  const s = obj(nodo.standings);
  if (s.season !== undefined || s.seasonDisplayName !== undefined) return s;
  for (const hijo of lista(nodo.children)) {
    const hallado = primerStandings(obj(hijo));
    if (hallado) return hallado;
  }
  return null;
}

export function parseStandings(json: unknown, liga: Liga): Tablas {
  const root = obj(json);
  const grupos: Grupo[] = [];
  recorrer(root, null, 0, liga, grupos);

  const tabla = primerStandings(root) ?? {};
  const actual = obj(root.season);
  const anio = num(tabla.season) ?? num(actual.year);
  // `seasons` es el catálogo completo: solo sirve la que coincide con el año mostrado.
  const catalogo = lista(root.seasons).map(obj);
  const deCatalogo = anio === null ? catalogo[0] : catalogo.find(s => num(s.year) === anio);
  const temporada = str(tabla.seasonDisplayName)
    || (num(actual.year) === anio ? str(actual.displayName) : '')
    || str(deCatalogo?.displayName)
    || (anio === null ? '' : String(anio));

  return { temporada: temporada || null, anio: anio ?? num(deCatalogo?.year), grupos };
}

/** true si ningún equipo ha jugado. Si ESPN no manda el dato de nadie, no se asume. */
export function sinJuegos(data: { grupos: Grupo[] }): boolean {
  const jugados = data.grupos.flatMap(g => g.equipos).map(e => {
    if (e.jj.v !== null) return e.jj.v;
    const partes = [e.g.v, e.e.v, e.p.v].filter((v): v is number => v !== null);
    return partes.length ? partes.reduce((a, b) => a + b, 0) : null;
  });
  if (!jugados.length) return true;
  return jugados.some(n => n !== null) && jugados.every(n => n === null || n === 0);
}

/* ── Respaldo local y formato ───────────────────────── */

const CELDAS = ['posicion', 'jj', 'g', 'e', 'p', 'gf', 'gc', 'dif', 'pts', 'pct', 'jv'] as const;

function esEquipo(x: unknown): boolean {
  const e = obj(x);
  const zona = e.zona === null ? null : obj(e.zona);
  return ['nombre', 'corto', 'abreviatura', 'racha'].every(k => typeof e[k] === 'string')
    && (e.logo === null || /^https?:\/\//i.test(str(e.logo)))
    && CELDAS.every(k => typeof obj(e[k]).t === 'string')
    && (e.siembra === null || typeof e.siembra === 'number')
    && typeof e.clasificado === 'boolean' && typeof e.eliminado === 'boolean'
    && (zona === null || (esColorHex(str(zona.color)) && typeof zona.texto === 'string'));
}

/** Valida una respuesta (de la API o guardada en el teléfono) antes de usarla. */
export function esRespuesta(x: unknown, liga: LigaId): x is RespuestaEstadisticas {
  const r = obj(x);
  return r.ok === true && r.liga === liga && r.fuente === 'ESPN'
    && typeof r.temporadaAnterior === 'boolean'
    && (r.temporada === null || typeof r.temporada === 'string')
    && !Number.isNaN(Date.parse(str(r.actualizado)))
    && Array.isArray(r.grupos) && r.grupos.length > 0
    && r.grupos.every(g => {
      const o = obj(g);
      return typeof o.nombre === 'string' && (o.padre === null || typeof o.padre === 'string')
        && Array.isArray(o.equipos) && o.equipos.every(esEquipo);
    });
}

export const formatearFecha = (iso: string): string =>
  new Date(iso).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
  });
