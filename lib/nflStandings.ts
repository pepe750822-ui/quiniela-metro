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

export interface NflStandingsRespuesta extends NflStandingsData {
  ok: boolean;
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
