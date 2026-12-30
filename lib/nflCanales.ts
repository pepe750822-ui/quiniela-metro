// Canales oficiales de la NFL en México. PURO (sin red).
// Solo se enlaza a las direcciones de PLATAFORMAS; nunca a una URL que venga de datos externos.
// El campo `broadcasts` de ESPN NO se usa: son canales de Estados Unidos.

export const PLATAFORMAS = {
  canal5: { nombre: 'Canal 5', url: 'https://www.televisa.com/canal5/en-vivo' },
  nueve: { nombre: 'Nu9ve', url: 'https://www.tudn.com/mx' },
  tudn: { nombre: 'TUDN', url: 'https://www.tudn.com/mx' },
  vix: { nombre: 'ViX', url: 'https://vix.com/' },
  espn: { nombre: 'ESPN', url: 'https://www.espn.com.mx/' },
  disney: { nombre: 'Disney+', url: 'https://www.disneyplus.com/es-mx' },
  foxone: { nombre: 'FOX One', url: 'https://www.foxone.mx/' },
  netflix: { nombre: 'Netflix', url: 'https://www.netflix.com/mx/' },
  tubi: { nombre: 'Tubi', url: 'https://tubitv.com/' },
  gamepass: { nombre: 'NFL Game Pass (DAZN)', url: 'https://www.dazn.com/en-MX/l/nfl-game-pass/' },
} as const;

export type PlataformaId = keyof typeof PLATAFORMAS;

export interface CanalNfl {
  id: PlataformaId;
  nombre: string;
  url: string;
}

export type RondaNfl = 'Wild Card' | 'Divisional' | 'Final de Conferencia' | 'Super Bowl' | `Semana ${number}`;

// Clave: temporada-semana-VISITANTE@LOCAL (abreviaturas de ESPN), temporada regular.
// Siempre con al menos dos fuentes. Semana 16, el 25 dic 2026: SDP Noticias, La Lista, De10.
const CONFIRMADOS: Record<string, PlataformaId[]> = {
  '2026-16-HOU@PHI': ['foxone'],
  '2026-16-GB@CHI': ['netflix'],
  '2026-16-BUF@DEN': ['netflix'],
  '2026-16-LAR@SEA': ['foxone', 'tubi'],
  '2026-16-CIN@IND': ['gamepass'],
  '2026-16-WSH@MIN': ['gamepass'],
  '2026-16-TB@ATL': ['gamepass'],
  '2026-16-LAC@MIA': ['gamepass'],
  '2026-16-ARI@NO': ['gamepass'],
  '2026-16-NE@NYJ': ['foxone'],
  '2026-16-CLE@BAL': ['foxone'],
  '2026-16-CAR@PIT': ['nueve'],
  '2026-16-TEN@LV': ['foxone'],
  '2026-16-SF@KC': ['canal5'],
  '2026-16-JAX@DAL': ['espn', 'disney'],
  '2026-16-NYG@DET': ['espn', 'disney'],
  // Semana 17, confirmados el 30 dic 2026: Periódico AM y ABC Noticias; KC@LAC, Periódico AM y chiefs.com.
  // Los que faltan solo tenían un medio o ninguno: siguen como «Canal por confirmar».
  '2026-17-KC@LAC': ['gamepass'],
  '2026-17-SEA@CAR': ['nueve'],
  '2026-17-NYG@DAL': ['foxone'],
  '2026-17-PIT@TEN': ['foxone'],
  '2026-17-DET@CHI': ['canal5'],
  '2026-17-PHI@SF': ['foxone'],
};

const PATRONES: [PlataformaId, RegExp][] = [
  ['canal5', /\bcanal ?5\b/],
  ['nueve', /\bnu9ve\b|\bcanal ?9\b|\bcanal nueve\b/],
  ['tudn', /\btudn\b/],
  ['vix', /\bvix\b/],
  ['espn', /\bespn/],
  ['disney', /\bdisney/],
  ['foxone', /\bfox/],
  ['netflix', /\bnetflix\b/],
  ['tubi', /\btubi\b/],
  ['gamepass', /\bgame ?pass\b|\bdazn\b/],
];

/** Reconoce plataformas conocidas en texto libre; lo demás se ignora. */
export function parsearCanales(textos: (string | null | undefined)[]): PlataformaId[] {
  const texto = textos.filter(Boolean).join(' | ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return PATRONES.filter(([, patron]) => patron.test(texto)).map(([id]) => id);
}

const PARTES_CDMX = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Mexico_City', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23',
});

/** Reglas por horario (NFL.com «ways to watch» para México, Infobae y Sopitas). */
function porHorario(fecha: string): PlataformaId[] {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return [];
  const partes = Object.fromEntries(PARTES_CDMX.formatToParts(d).map(p => [p.type, p.value]));
  const hora = Number(partes.hour);
  // 24 y 25 de diciembre tienen reparto especial (Netflix): no se deduce nada.
  if (partes.month === '12' && (partes.day === '24' || partes.day === '25')) return [];
  if (partes.weekday === 'Thu' && hora >= 18) return ['foxone'];
  if (partes.weekday === 'Sun' && hora >= 18) return ['espn', 'disney'];
  if (partes.weekday === 'Mon' && hora >= 17) return ['espn', 'disney'];
  return [];
}

export interface DatosCanales {
  temporada: number;
  /** 2 = temporada regular; 3 = playoffs. */
  tipo: 2 | 3;
  semana: number;
  ronda: RondaNfl;
  /** Abreviaturas de ESPN. */
  visitante: string;
  local: string;
  fecha: string;
  /** Lo capturado por el admin en la base; manda sobre lo demás. */
  textoAdmin?: string | null;
}

/** Prioridad: texto del admin > confirmados > reglas. Sin dato, lista vacía (no se inventa). */
export function canalesDePartido(p: DatosCanales): { canales: CanalNfl[]; confirmado: boolean } {
  let ids = parsearCanales([p.textoAdmin]);
  if (ids.length === 0 && p.tipo === 2) {
    ids = CONFIRMADOS[`${p.temporada}-${p.semana}-${p.visitante}@${p.local}`]
      ?? (p.semana >= 1 && p.semana <= 17 ? porHorario(p.fecha) : []);
  }
  // En playoffs TUDN/Televisa transmite todo hasta las finales de conferencia.
  if (ids.length === 0 && p.tipo === 3) {
    ids = p.ronda === 'Super Bowl' ? ['canal5', 'espn', 'foxone'] : ['tudn'];
  }
  return { canales: ids.map(id => ({ id, ...PLATAFORMAS[id] })), confirmado: ids.length > 0 };
}
