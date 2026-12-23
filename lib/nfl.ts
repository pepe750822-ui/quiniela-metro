// NFL Playoffs 2026-27 — flujo completo en vista previa.
//
// Para no tocar el esquema de Liga MX/Mundial, NFL usa las mismas tablas con
// temporada = 'nfl2026' y una jornada propia (NFL_JORNADA = 100). La puntuación
// se recalcula en /api/nfl/score y NO se deja ranking NFL en quiniela_ranking
// para no contaminar el ranking general de la quiniela de Liga MX.

export const NFL_TEMPORADA = 'nfl2026';
export const NFL_JORNADA = 100;
export const NFL_CUOTA = 100;
export const NFL_BONO_CAMPEON = 5;

// Bandera de revisión: la rama se despliega primero como preview. Cuando Jose
// apruebe, se pone en false y se promueve a producción.
export const NFL_MODO_PREVIEW = false;

export type NflRondaId = 'WC' | 'DIV' | 'CONF' | 'SB';

export interface NflRonda {
  id: NflRondaId;
  nombre: string;
  fecha: string;
  partidos: number;
  color: string;
}

export const NFL_RONDAS: NflRonda[] = [
  { id: 'WC',   nombre: 'Wild Card',              fecha: '16-18 de enero de 2027',  partidos: 6, color: '#0098B8' },
  { id: 'DIV',  nombre: 'Divisional',              fecha: '23-24 de enero de 2027',  partidos: 4, color: 'var(--ex)' },
  { id: 'CONF', nombre: 'Finales de Conferencia',  fecha: '31 de enero de 2027',     partidos: 2, color: 'var(--rs)' },
  { id: 'SB',   nombre: 'Super Bowl',              fecha: '14 de febrero de 2027',   partidos: 1, color: 'var(--br)' },
];

export const NFL_TOTAL_PARTIDOS = NFL_RONDAS.reduce((total, ronda) => total + ronda.partidos, 0);

export const NFL_RANGOS = ['1-7', '8-14', '15+'] as const;
export type NflRango = (typeof NFL_RANGOS)[number];

/** Rango de diferencia a partir del marcador final (incluye tiempo extra). */
export function getRangoDiferencia(local: number, visitante: number): NflRango | null {
  const diferencia = Math.abs(local - visitante);
  if (diferencia <= 0) return null;
  if (diferencia <= 7) return '1-7';
  if (diferencia <= 14) return '8-14';
  return '15+';
}

// 32 equipos NFL. Se usan para el pick de campeón y para que el admin asigne
// los equipos reales cuando se definan los clasificados.
export const NFL_EQUIPOS = [
  // AFC East
  'Buffalo Bills', 'Miami Dolphins', 'New England Patriots', 'New York Jets',
  // AFC North
  'Baltimore Ravens', 'Cincinnati Bengals', 'Cleveland Browns', 'Pittsburgh Steelers',
  // AFC South
  'Houston Texans', 'Indianapolis Colts', 'Jacksonville Jaguars', 'Tennessee Titans',
  // AFC West
  'Denver Broncos', 'Kansas City Chiefs', 'Las Vegas Raiders', 'Los Angeles Chargers',
  // NFC East
  'Dallas Cowboys', 'New York Giants', 'Philadelphia Eagles', 'Washington Commanders',
  // NFC North
  'Chicago Bears', 'Detroit Lions', 'Green Bay Packers', 'Minnesota Vikings',
  // NFC South
  'Atlanta Falcons', 'Carolina Panthers', 'New Orleans Saints', 'Tampa Bay Buccaneers',
  // NFC West
  'Arizona Cardinals', 'Los Angeles Rams', 'San Francisco 49ers', 'Seattle Seahawks',
] as const;

export const NFL_REGLAS = [
  { puntos: '+1', titulo: 'Ganador',  detalle: 'Quién gana el partido.' },
  { puntos: '+1', titulo: 'Rango',    detalle: 'Acierta la diferencia de puntos (ver explicación en Pronósticos).' },
  { puntos: `+${NFL_BONO_CAMPEON}`, titulo: 'Campeón',  detalle: 'Elígelo antes de que empiecen los playoffs.' },
] as const;

export const NFL_NOTA_TIEMPO_EXTRA =
  'cuenta para el marcador final. El ganador y el rango se calculan con ese resultado.';

export const NFL_NOTA_VISTA_PREVIA =
  'Inscripciones y pronósticos de prueba. El pozo se abrirá al grupo cuando el administrador lo apruebe.';

export const NFL_NOTA_POZO =
  'lo que se junte con las entradas de $100 por jugador.';
