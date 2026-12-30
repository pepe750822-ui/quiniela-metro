// Standings NFL 2026 desde ESPN (API pública, sin llave).
//
// La página /nfl/posiciones consulta /api/nfl/standings, que a su vez lee ESPN
// en cada visita. Así la tabla divisional, la de comodín y la de conferencia
// se actualizan solas cada semana hasta playoffs, sin capturas manuales y sin
// tablas nuevas en Supabase. Los equipos clasificados/eliminados también salen
// de los campos clincher/clinchPlayoffDate de ESPN.

export const NFL_STANDINGS_SEASON = 2026;
export const NFL_STANDINGS_URL =
  `https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season=${NFL_STANDINGS_SEASON}`;
export const NFL_STANDINGS_FUENTE = 'ESPN';

// Bandera de revisión de la nueva tabla. Jose autorizó subirla al terminar.
export const NFL_STANDINGS_PREVIEW = false;

export type NflConferenciaId = 'AFC' | 'NFC';

export interface NflStandingEquipo {
  posicion: number;
  nombre: string;
  nombreCorto: string;
  abreviatura: string;
  logo: string | null;
  conferencia: NflConferenciaId;
  ganados: number;
  perdidos: number;
  empatados: number;
  record: string;
  porcentaje: string;
  diferencia: string;
  racha: string;
  division: string;
  divisionRecord: string;
  divisionPosicion: number;
  comodinPosicion: number | null;
  clasificado: boolean;
  eliminado: boolean;
  nota: string | null;
  clinchPlayoffDate: string | null;
  clinchDivisionDate: string | null;
  winPct: number;
  diff: number;
}

export interface NflConferencia {
  id: NflConferenciaId;
  nombre: string;
  equipos: NflStandingEquipo[];
}

export interface NflDivision {
  id: string;
  conferencia: NflConferenciaId;
  equipos: NflStandingEquipo[];
}

export interface NflComodin {
  id: NflConferenciaId;
  nombre: string;
  equipos: NflStandingEquipo[];
}

export interface NflStandingsData {
  conferencias: NflConferencia[];
  divisiones: NflDivision[];
  comodines: NflComodin[];
}

export type NflOrigen = 'espn' | 'respaldo' | 'manual' | 'fija';

export interface NflStandingsRespuesta extends NflStandingsData {
  ok: boolean;
  origen: NflOrigen;
  /** true mientras algún equipo lleve menos de 17 juegos. */
  provisional: boolean;
  /** Texto para el usuario cuando los datos no vienen de ESPN en vivo. */
  aviso?: string;
  temporada: number;
  actualizado: string;
  fuente: string;
  clasificados: NflStandingEquipo[];
  error?: string;
}

interface EspnStat {
  name?: string;
  displayValue?: string;
  description?: string;
  value?: number;
}

interface EspnTeam {
  displayName?: string;
  shortDisplayName?: string;
  name?: string;
  abbreviation?: string;
  logos?: { href?: string }[];
}

interface EspnEntry {
  team?: EspnTeam;
  stats?: EspnStat[];
}

interface EspnConference {
  abbreviation?: string;
  name?: string;
  standings?: { entries?: EspnEntry[] };
}

interface EspnRoot {
  children?: EspnConference[];
}

const DIVISIONES_NFL: { id: string; conferencia: NflConferenciaId; equipos: string[] }[] = [
  { id: 'AFC East',  conferencia: 'AFC', equipos: ['Buffalo Bills', 'Miami Dolphins', 'New England Patriots', 'New York Jets'] },
  { id: 'AFC North', conferencia: 'AFC', equipos: ['Baltimore Ravens', 'Cincinnati Bengals', 'Cleveland Browns', 'Pittsburgh Steelers'] },
  { id: 'AFC South', conferencia: 'AFC', equipos: ['Houston Texans', 'Indianapolis Colts', 'Jacksonville Jaguars', 'Tennessee Titans'] },
  { id: 'AFC West',  conferencia: 'AFC', equipos: ['Denver Broncos', 'Kansas City Chiefs', 'Las Vegas Raiders', 'Los Angeles Chargers'] },
  { id: 'NFC East',  conferencia: 'NFC', equipos: ['Dallas Cowboys', 'New York Giants', 'Philadelphia Eagles', 'Washington Commanders'] },
  { id: 'NFC North', conferencia: 'NFC', equipos: ['Chicago Bears', 'Detroit Lions', 'Green Bay Packers', 'Minnesota Vikings'] },
  { id: 'NFC South', conferencia: 'NFC', equipos: ['Atlanta Falcons', 'Carolina Panthers', 'New Orleans Saints', 'Tampa Bay Buccaneers'] },
  { id: 'NFC West',  conferencia: 'NFC', equipos: ['Arizona Cardinals', 'Los Angeles Rams', 'San Francisco 49ers', 'Seattle Seahawks'] },
];

export const NFL_DIVISION_POR_EQUIPO: Record<string, string> = Object.fromEntries(
  DIVISIONES_NFL.flatMap(d => d.equipos.map(e => [e, d.id]))
);

const conferenciaDe = (juego?: { equipo_local: string; equipo_visitante: string }) =>
  juego && (NFL_DIVISION_POR_EQUIPO[juego.equipo_local] ?? NFL_DIVISION_POR_EQUIPO[juego.equipo_visitante])?.slice(0, 3);

/** Título de un partido dentro de su ronda. En las finales manda la conferencia de los equipos, no el orden. */
export function nombrePartidoNfl(
  ronda: string | null, indice: number, juegos: { equipo_local: string; equipo_visitante: string }[],
): string {
  if (ronda === 'SB') return 'Super Bowl LXI';
  if (ronda !== 'CONF') return `Juego ${indice + 1}`;
  const propia = conferenciaDe(juegos[indice]);
  const otra = conferenciaDe(juegos[1 - indice]);
  return `Final de la ${propia ?? (otra ? (otra === 'AFC' ? 'NFC' : 'AFC') : indice === 0 ? 'NFC' : 'AFC')}`;
}

function stat(entry: EspnEntry, name: string): EspnStat | undefined {
  return entry.stats?.find(s => s.name === name);
}

function numero(entry: EspnEntry, name: string): number {
  const value = Number(stat(entry, name)?.value ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function texto(entry: EspnEntry, name: string): string {
  return stat(entry, name)?.displayValue ?? '';
}

/** Convierte la respuesta de ESPN en conferencias, divisiones y comodines. */
export function parseEspnStandings(json: unknown): NflStandingsData {
  const root = json as EspnRoot;
  const conferencias: NflConferencia[] = [];

  for (const conf of root.children ?? []) {
    const id: NflConferenciaId = conf.abbreviation === 'NFC' ? 'NFC' : 'AFC';
    const equipos: NflStandingEquipo[] = [];

    for (const entry of conf.standings?.entries ?? []) {
      const team = entry.team ?? {};
      const posicion = numero(entry, 'playoffSeed');
      const ganados = numero(entry, 'wins');
      const perdidos = numero(entry, 'losses');
      const empatados = numero(entry, 'ties');
      const clinchPlayoffDate = texto(entry, 'clinchPlayoffDate') || null;
      const clinchDivisionDate = texto(entry, 'clinchDivisionDate') || null;
      const clincher = stat(entry, 'clincher');
      const eliminado = clincher?.displayValue === 'e'
        || (clincher?.description ?? '').toLowerCase().includes('eliminated');
      const clasificado = Boolean(clinchPlayoffDate) && !eliminado;
      const nombre = team.displayName ?? team.name ?? 'Equipo';
      const division = NFL_DIVISION_POR_EQUIPO[nombre] ?? `${id} Division`;

      equipos.push({
        posicion,
        nombre,
        nombreCorto: team.shortDisplayName ?? team.name ?? nombre,
        abreviatura: team.abbreviation ?? '',
        logo: team.logos?.find(l => Boolean(l.href))?.href ?? null,
        conferencia: id,
        ganados,
        perdidos,
        empatados,
        record: `${ganados}-${perdidos}${empatados > 0 ? `-${empatados}` : ''}`,
        porcentaje: texto(entry, 'winPercent'),
        diferencia: texto(entry, 'pointDifferential'),
        racha: texto(entry, 'streak'),
        division,
        divisionRecord: texto(entry, 'divisionRecord') || '0-0',
        divisionPosicion: 0,
        comodinPosicion: null,
        clasificado,
        eliminado,
        nota: clasificado
          ? (clinchDivisionDate || clincher?.displayValue === 'z'
              ? 'Campeón de división'
              : 'Clasificado a playoffs')
          : eliminado ? 'Eliminado' : 'En la pelea',
        clinchPlayoffDate,
        clinchDivisionDate,
        winPct: numero(entry, 'winPercent'),
        diff: numero(entry, 'pointDifferential'),
      });
    }

    equipos.sort((a, b) => a.posicion - b.posicion || b.ganados - a.ganados);
    conferencias.push({
      id,
      nombre: conf.name ?? (id === 'AFC' ? 'American Football Conference' : 'National Football Conference'),
      equipos,
    });
  }

  return armarStandings(conferencias);
}

/** Arma divisiones y comodines a partir de las dos tablas de conferencia. */
export function armarStandings(conferencias: NflConferencia[]): NflStandingsData {
  for (const conf of conferencias) {
    conf.equipos.sort((a, b) => a.posicion - b.posicion || b.ganados - a.ganados);
  }
  conferencias.sort((a, b) => (a.id === 'AFC' ? -1 : 1) - (b.id === 'AFC' ? -1 : 1));

  // Tabla divisional: el orden lo manda el seed de conferencia de ESPN
  // (el líder de división siempre queda 1-4; el resto, por récord global).
  const divisiones: NflDivision[] = DIVISIONES_NFL.map(div => {
    const equipos = conferencias
      .flatMap(c => c.equipos)
      .filter(e => e.division === div.id)
      .sort((a, b) => a.posicion - b.posicion || b.winPct - a.winPct || b.diff - a.diff);
    equipos.forEach((e, i) => { e.divisionPosicion = i + 1; });
    return { id: div.id, conferencia: div.conferencia, equipos };
  });

  // Tabla de comodín: todos los que NO son líderes de división (seed 5-16).
  const comodines: NflComodin[] = conferencias.map(conf => {
    const equipos = conf.equipos
      .filter(e => e.posicion >= 5)
      .sort((a, b) => a.posicion - b.posicion || b.ganados - a.ganados);
    equipos.forEach((e, i) => { e.comodinPosicion = i + 1; });
    return { id: conf.id, nombre: conf.nombre, equipos };
  });

  return { conferencias, divisiones, comodines };
}

export const NFL_JUEGOS_TEMPORADA = 17;

/** Une los datos con su procedencia; calcula `provisional` y `clasificados`. */
export function armarRespuesta(
  data: NflStandingsData,
  meta: { temporada: number; actualizado: string; fuente: string; origen: NflOrigen; aviso?: string },
): NflStandingsRespuesta {
  const todos = data.conferencias.flatMap(c => c.equipos);
  return {
    ok: true,
    ...meta,
    provisional: todos.some(e => e.ganados + e.perdidos + e.empatados < NFL_JUEGOS_TEMPORADA),
    ...data,
    clasificados: todos.filter(e => e.clasificado),
  };
}

/** ESPN sano: exactamente AFC y NFC con 16 equipos cada una. */
export function standingsCompletos(data: { conferencias: NflConferencia[] }): boolean {
  const c = data.conferencias;
  return Array.isArray(c) && c.length === 2
    && new Set(c.map(x => x.id)).size === 2
    && c.every(x => x.equipos?.length === 16);
}

/** Fecha y hora del centro de México. */
export function formatoCorte(iso: string): string {
  return new Date(iso).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type NflEstadoEquipo = 'clasificado' | 'pelea' | 'eliminado';

export interface NflCapturaEquipo {
  nombre: string;
  posicion: number;
  ganados: number;
  perdidos: number;
  empatados: number;
  estado: NflEstadoEquipo;
}

export const estadoEquipo = (e: NflStandingEquipo): NflEstadoEquipo =>
  e.clasificado ? 'clasificado' : e.eliminado ? 'eliminado' : 'pelea';

/**
 * Valida la captura manual del admin y reconstruye las tablas.
 * `catalogo` aporta nombre corto, abreviatura y logo de los 32 equipos.
 */
export function validarSiembraManual(
  entrada: unknown,
  catalogo: NflStandingEquipo[],
): { ok: true; data: NflStandingsData } | { ok: false; error: string } {
  const mal = (error: string) => ({ ok: false as const, error });
  if (!Array.isArray(entrada) || entrada.length !== 32) return mal('Se necesitan los 32 equipos.');

  const porNombre = new Map(catalogo.map(e => [e.nombre, e]));
  const vistos = new Set<string>();
  const equipos: NflStandingEquipo[] = [];

  for (const fila of entrada as Partial<NflCapturaEquipo>[]) {
    const nombre = typeof fila?.nombre === 'string' ? fila.nombre : '';
    const base = porNombre.get(nombre);
    const division = NFL_DIVISION_POR_EQUIPO[nombre];
    if (!base || !division) return mal(`Equipo desconocido: ${nombre || '(sin nombre)'}`);
    if (vistos.has(nombre)) return mal(`Equipo repetido: ${nombre}`);
    vistos.add(nombre);

    const { posicion, ganados, perdidos, empatados, estado } = fila as NflCapturaEquipo;
    if (!Number.isInteger(posicion) || posicion < 1 || posicion > 16) {
      return mal(`${nombre}: la semilla debe ser un entero de 1 a 16.`);
    }
    if (![ganados, perdidos, empatados].every(n => Number.isInteger(n) && n >= 0 && n <= NFL_JUEGOS_TEMPORADA)) {
      return mal(`${nombre}: G, P y E deben ser enteros de 0 a 17.`);
    }
    const jugados = ganados + perdidos + empatados;
    if (jugados > NFL_JUEGOS_TEMPORADA) return mal(`${nombre}: G + P + E no puede pasar de 17.`);
    if (!['clasificado', 'pelea', 'eliminado'].includes(estado)) return mal(`${nombre}: estado no válido.`);

    const winPct = jugados > 0 ? (ganados + empatados / 2) / jugados : 0;
    equipos.push({
      posicion,
      nombre,
      nombreCorto: base.nombreCorto,
      abreviatura: base.abreviatura,
      logo: base.logo,
      conferencia: division.startsWith('AFC') ? 'AFC' : 'NFC',
      ganados,
      perdidos,
      empatados,
      record: `${ganados}-${perdidos}${empatados > 0 ? `-${empatados}` : ''}`,
      porcentaje: winPct.toFixed(3).replace(/^0/, ''),
      diferencia: '—',
      racha: '—',
      division,
      divisionRecord: '—',
      divisionPosicion: 0,
      comodinPosicion: null,
      clasificado: estado === 'clasificado',
      eliminado: estado === 'eliminado',
      nota: estado === 'clasificado' ? 'Clasificado a playoffs'
        : estado === 'eliminado' ? 'Eliminado' : 'En la pelea',
      clinchPlayoffDate: null,
      clinchDivisionDate: null,
      winPct,
      diff: 0,
    });
  }

  const conferencias: NflConferencia[] = [];
  for (const id of ['AFC', 'NFC'] as const) {
    const lista = equipos.filter(e => e.conferencia === id);
    if (new Set(lista.map(e => e.posicion)).size !== 16) return mal(`${id}: hay semillas repetidas.`);
    const lideres = new Set(lista.filter(e => e.posicion <= 4).map(e => e.division));
    if (lideres.size !== 4) return mal(`${id}: las semillas 1 a 4 deben ser una por división.`);
    conferencias.push({
      id,
      nombre: id === 'AFC' ? 'American Football Conference' : 'National Football Conference',
      equipos: lista,
    });
  }

  return { ok: true, data: armarStandings(conferencias) };
}
