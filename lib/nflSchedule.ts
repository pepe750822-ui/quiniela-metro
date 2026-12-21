// Calendario / marcadores de la semana NFL desde ESPN (API pública, sin llave).
// La página /nfl/semana consulta /api/nfl/scoreboard, que lee ESPN en cada visita.

export const NFL_SCOREBOARD_URL =
  'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
export const NFL_SCOREBOARD_SEASON = 2026;

export interface NflEquipoSemana {
  nombre: string;
  nombreCorto: string;
  abreviatura: string;
  logo: string | null;
  record: string;
  score: number;
  ganador: boolean;
  local: boolean;
}

export interface NflPartidoSemana {
  id: string;
  fecha: string;
  estado: 'pre' | 'in' | 'post';
  estadoTexto: string;
  reloj: string;
  periodo: number;
  detalle: string;
  local: NflEquipoSemana;
  visitante: NflEquipoSemana;
  transmision: string | null;
}

export interface NflSemanaRespuesta {
  ok: boolean;
  temporada: number;
  temporadaTipo: number;
  semana: number;
  actualizado: string;
  fuente: string;
  partidos: NflPartidoSemana[];
  error?: string;
}

interface EspnScoreTeam {
  displayName?: string;
  shortDisplayName?: string;
  name?: string;
  abbreviation?: string;
  logo?: string;
  logos?: { href?: string }[];
}

interface EspnRecord {
  name?: string;
  summary?: string;
}

interface EspnCompetitor {
  homeAway?: string;
  team?: EspnScoreTeam;
  score?: number | string;
  winner?: boolean;
  records?: EspnRecord[];
}

interface EspnStatus {
  displayClock?: string;
  period?: number;
  type?: { state?: string; description?: string; detail?: string; shortDetail?: string; completed?: boolean };
}

interface EspnEvent {
  id?: string;
  date?: string;
  week?: { number?: number };
  status?: EspnStatus;
  competitions?: {
    competitors?: EspnCompetitor[];
    status?: EspnStatus;
    broadcasts?: { names?: string[] }[];
  }[];
}

interface EspnScoreboardRoot {
  season?: { year?: number; type?: number };
  week?: { number?: number };
  events?: EspnEvent[];
}

function mapEquipo(comp: EspnCompetitor | undefined, local: boolean): NflEquipoSemana {
  const team = comp?.team ?? {};
  const nombre = team.displayName ?? team.name ?? 'Equipo';
  return {
    nombre,
    nombreCorto: team.shortDisplayName ?? team.name ?? nombre,
    abreviatura: team.abbreviation ?? '',
    logo: team.logo ?? team.logos?.find(l => Boolean(l.href))?.href ?? null,
    record: comp?.records?.find(r => r.name === 'overall')?.summary ?? '',
    score: Number(comp?.score ?? 0) || 0,
    ganador: comp?.winner === true,
    local,
  };
}

export function parseEspnScoreboard(json: unknown): {
  temporada: number;
  temporadaTipo: number;
  semana: number;
  partidos: NflPartidoSemana[];
} {
  const root = json as EspnScoreboardRoot;
  const eventos = root.events ?? [];

  const partidos: NflPartidoSemana[] = eventos.map(evento => {
    const competicion = evento.competitions?.[0];
    const competidores = competicion?.competitors ?? [];
    const status = evento.status ?? competicion?.status;
    const estadoRaw = status?.type?.state ?? 'pre';
    const estado: NflPartidoSemana['estado'] =
      estadoRaw === 'in' ? 'in' : estadoRaw === 'post' ? 'post' : 'pre';
    const transmision = competicion?.broadcasts
      ?.flatMap(b => b.names ?? [])
      .filter(Boolean)
      .join(' / ') || null;

    return {
      id: String(evento.id ?? ''),
      fecha: evento.date ?? '',
      estado,
      estadoTexto: status?.type?.shortDetail ?? status?.type?.description ?? '',
      reloj: status?.displayClock ?? '',
      periodo: Number(status?.period ?? 0) || 0,
      detalle: status?.type?.detail ?? '',
      local: mapEquipo(competidores.find(c => c.homeAway === 'home'), true),
      visitante: mapEquipo(competidores.find(c => c.homeAway === 'away'), false),
      transmision,
    };
  });

  partidos.sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

  return {
    temporada: root.season?.year ?? 2026,
    // 2 = temporada regular; 3 = playoffs. ESPN lo manda en la raíz.
    temporadaTipo: root.season?.type ?? 2,
    semana: root.week?.number ?? eventos[0]?.week?.number ?? 0,
    partidos,
  };
}
