export const TEMPORADA_ACTIVA = 'ligamx2026';

// Champions (J15) + Liguilla son UNA sola jornada/competencia.
// La Liguilla se distingue por grupo = 'LIGUILLA', no por una jornada aparte.
export const JORNADA_CHAMPIONS_LIGUILLA = 15;

// J15 ya terminó (Champions + Liguilla): no se muestra en landing ni dashboard.
export const JORNADA_TERMINADA_INVISIBLE = 15;

export const LOGOS_LIGAMX: Record<string, string> = {
  // Liga MX — archivos locales
  'América':      '/logos/america.svg',
  'Guadalajara':  '/logos/guadalajara.svg',
  'Cruz Azul':    '/logos/cruzazul.svg',
  'Monterrey':    '/logos/monterrey.svg',
  'Tigres':       '/logos/tigres.svg',
  'Pumas':        '/logos/pumas.svg',
  'Toluca':       '/logos/toluca.svg',
  'Palmeiras':    '/logos/palmeiras.svg',
  'Mamelodi Sundowns':  '/logos/sundowns.svg',
  'Toluca o Palmeiras': '/logos/toluca-palmeiras.png',
  'Atlas':        '/logos/atlas.svg',
  'León':         '/logos/leon.svg',
  'Pachuca':      '/logos/pachuca.svg',
  'Santos':       '/logos/santos.svg',
  'Puebla':       '/logos/puebla.svg',
  'Querétaro':    '/logos/queretaro.svg',
  'Tijuana':      '/logos/tijuana.svg',
  'Juárez':       '/logos/juarez.svg',
  'San Luis':     '/logos/sanluis.svg',
  'Necaxa':       '/logos/necaxa.svg',
  'Atlante':      '/logos/atlante.svg',
  // MLS — archivos locales (descargados de Wikipedia)
  'Charlotte FC':       '/logos/charlottefc.svg',
  'Columbus Crew':      '/logos/columbuscrew.svg',
  'FC Dallas':          '/logos/fcdallas.svg',
  'Inter Miami':        '/logos/intermiami.svg',
  'New York City FC':   '/logos/newyorkcityfc.svg',
  'Real Salt Lake':     '/logos/realsaltlake.svg',
  'Seattle Sounders':   '/logos/seattlesounders.svg',
  'FC Cincinnati':      '/logos/fccincinnati.svg',
  'Minnesota United':   '/logos/minnesotaunited.svg',
  'Vancouver Whitecaps': '/logos/vancouverwhitecaps.svg',
  'Nashville SC':        '/logos/nashvillesc.svg',
  'Orlando City':        '/logos/orlandocity.svg',
  'LAFC':                '/logos/lafc.svg',
  'Philadelphia Union':  '/logos/philadelphiaunion.svg',
  'Chicago Fire':        '/logos/chicagofire.svg',
  'Austin FC':           '/logos/austinfc.svg',
  'San Diego FC':        '/logos/sandiegofc.svg',
  'Portland Timbers':    '/logos/portlandtimbers.svg',
  // LaLiga ESP
  'Espanyol':            '/logos/espanyol.svg',
  'Real Madrid':         '/logos/realmadrid.svg',
  'Elche':               '/logos/elche.svg',
  'Barcelona':           '/logos/barcelona.svg',
  'Real Sociedad':       '/logos/realsociedad.svg',
  'Celta':               '/logos/celta.svg',
  'Athletic':            '/logos/athletic.svg',
  // Premier League
  'Arsenal':             '/logos/arsenal.svg',
  'Chelsea':             '/logos/chelsea.svg',
  'Tottenham':           '/logos/tottenham.svg',
  'Tottenham Hotspur':   '/logos/tottenham.svg',
  'Spurs':               '/logos/tottenham.svg',
  'Brentford':           '/logos/brentford.svg',
  'Newcastle':           '/logos/newcastle.svg',
  'Sunderland':          '/logos/sunderland.svg',
  // Champions League
  'Inter de Milán':      '/logos/inter.svg',
  'Liverpool':           '/logos/liverpool.svg',
  'PSG':                 '/logos/psg.svg',
  'Bayern de Múnich':    '/logos/bayern.svg',
  'Manchester United':   '/logos/manchesterunited.svg',
  'Manchester City':     '/logos/manchestercity.svg',
  'Borussia Dortmund':   '/logos/dortmund.svg',
  'Napoli':              '/logos/napoli.svg',
  'Porto':               '/logos/porto.svg',
  // Champions League 2025/26 — logos oficiales
  'Atlético Madrid':     '/logos/atletico.svg',
  'Bayer Leverkusen':    '/logos/leverkusen.svg',
  'AC Milan':            '/logos/acmilan.svg',
  'Milan':               '/logos/acmilan.svg',
  'Juventus':            '/logos/juventus.svg',
  'Benfica':             '/logos/benfica.svg',
  'Ajax':                '/logos/ajax.svg',
  'Celtic':              '/logos/celtic.svg',
  'Sporting CP':         '/logos/sporting.svg',
  'PSV':                 '/logos/psv.svg',
  'Feyenoord':           '/logos/feyenoord.svg',
  'Galatasaray':         '/logos/galatasaray.svg',
  'Aston Villa':         '/logos/astonvilla.png',
  'Atlético de Madrid':  '/logos/atletico.svg',
  'Villarreal':          '/logos/villarreal.svg',
  'AS Roma':             '/logos/asroma.svg',
  'Lille':               '/logos/lille.svg',
  'Fenerbahçe':          '/logos/fenerbahce.svg',
  'VfB Stuttgart':       '/logos/stuttgart.png',
  'AEK Atenas':          '/logos/aek.png',
  'Club Brujas':         '/logos/brujas.png',
  'Real Betis':          '/logos/betis.png',
  'Levante':             '/logos/levante.png',
  'Osasuna':             '/logos/osasuna.png',
  'Málaga':              '/logos/malaga.png',
  'Eintracht Frankfurt': '/logos/frankfurt.png',
  'Viking Stavanger':    '/logos/viking.png',
  'Slovan Bratislava':   '/logos/slovan.png',
  'PSV Eindhoven':       '/logos/psv.svg',
  'Shakhtar Donetsk':    '/logos/shakhtar.png',
  'Slavia Praga':        '/logos/slavia.png',
  'Lens':                '/logos/lens.png',
  'Como':                '/logos/como.png',
  'RB Leipzig':          '/logos/leipzig.png',
  'Sabah FK':            '/logos/sabah.png',
  'Bodø/Glimt':          '/logos/bodo.png',
  'LASK Linz':           '/logos/lask.png',
  // Alias usados en Champions J2 (grupo UCL2)
  'Stuttgart':           '/logos/stuttgart.png',
  'Viking':              '/logos/viking.png',
  'Leipzig':             '/logos/leipzig.png',
  'LASK':                '/logos/lask.png',
  'Roma':                '/logos/asroma.svg',
};

export const emailCorto = (email: string) => email.split('@')[0];

export const mostrarNombre = (jugador: { nombre: string; apodo?: string | null }) =>
  jugador.apodo || jugador.nombre.split(' ')[0];

export const formatearFechaCDMX = (fechaHora: string) => {
  return new Date(fechaHora).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

export const formatearHoraCDMX = (fechaHora: string) => {
  return new Date(fechaHora).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

export const formatearDiaCDMX = (fechaHora: string) => {
  return new Date(fechaHora).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
};

export const getFechaCDMX = (fechaHora: string) => {
  return new Date(fechaHora).toLocaleDateString('es-MX', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
};

export const getNombreJornada = (j: number) => {
  if (j === 4) return 'Dieciseisavos';
  if (j === 5) return 'Octavos de final';
  if (j === 6) return 'Fase Final';
  return `J${j}`;
};

// Clausura 2027: en la base sigue la numeración (1-17 son del Apertura, ver lib/archivo.ts).
// La 18 junta las jornadas 1 y 2 en una sola quiniela con un solo pozo.
export const JORNADA_CLAUSURA_1_2 = 18;

/** Número que ve el jugador: la 18 de la base es la "1-2" del Clausura. */
export const getNumeroJornada = (j: number): string =>
  TEMPORADA_ACTIVA === 'ligamx2026' && j === JORNADA_CLAUSURA_1_2 ? '1-2' : String(j);

/** Encabezado de los grupos del Clausura 2027 (la base guarda LMXC1, LMXC2...). */
export const getEtiquetaGrupoClausura = (grupo?: string | null): string | null => {
  const m = /^LMXC(\d+)$/.exec(grupo ?? '');
  return m ? `Liga MX J${m[1]}` : null;
};

export const getNombreJornadaLigaMX = (j: number) => {
  if (j === 1) return 'Leagues Cup F1';
  if (j === 2) return 'Leagues Cup F2';
  if (j === 3) return 'J3';
  if (j === 6) return 'J6+LC Cuartos';
  if (j === 7) return 'J7+LC Semis';
  if (j === 8) return 'J8+Champions';
  if (j === 9) return 'J9+J10+Selección+UEFA';
  if (j === 10) return 'J11 + Champions J2';
  if (j === 11) return 'J12 + Champions J3';
  if (j === 12) return 'Liga MX J14 + J15 + Europa';
  if (j === JORNADA_CHAMPIONS_LIGUILLA) return 'Champions + Liguilla';
  if (j === 16) return 'Liguilla + Europa';
  if (j === 17) return 'Final + Champions';
  if (j === JORNADA_CLAUSURA_1_2) return 'J1 + J2 + Europa';
  return `J${j}`;
};

// Ronda a la que se avanza en la vuelta de Liguilla según la jornada.
// J15 = cuartos (pasa a semifinales); J16 = semifinales (pasa a la final).
export const getFasePase = (jornada: number): string =>
  jornada >= 17 ? 'campeón' : jornada >= 16 ? 'la final' : 'semifinales';

// Partidos donde se elige quién pasa: vueltas de Liguilla y eliminatorias FIFA
// (ej. Toluca vs Palmeiras, J17) marcadas con es_vuelta = true.
// Final Liga MX (J17): se elige al campeón y vale +3; los demás pases valen +2.
type PartidoPaseInfo = { jornada: number; grupo?: string | null; es_vuelta?: boolean | null };
const GRUPOS_CON_PASE = ['LIGUILLA', 'FIFA'];
export const tienePase = (p?: PartidoPaseInfo | null): boolean =>
  !!p && p.es_vuelta === true && GRUPOS_CON_PASE.includes(p.grupo ?? '');
export const esFinalLigaMX = (p: PartidoPaseInfo): boolean => p.grupo === 'LIGUILLA' && p.jornada >= 17;
export const getBonoPase = (p: PartidoPaseInfo): number => (esFinalLigaMX(p) ? 3 : 2);
export const getDestinoPase = (p: PartidoPaseInfo): string =>
  p.grupo === 'FIFA' ? 'la siguiente ronda' : getFasePase(p.jornada);
export const getPreguntaPase = (p: PartidoPaseInfo): string =>
  esFinalLigaMX(p) ? '¿Quién será el campeón?' : `¿Quién pasa a ${getDestinoPase(p)}?`;
// Etiqueta corta junto al escudo elegido: "Campeón" en la final Liga MX, "Pasa" en los demás.
export const getEtiquetaPick = (p: PartidoPaseInfo): string => (esFinalLigaMX(p) ? 'Campeón' : 'Pasa');
// Texto para avisar qué falta elegir en una lista de partidos con pase.
export const getFaltaElegir = (ps: PartidoPaseInfo[]): string => {
  const hayFinal = ps.some(esFinalLigaMX);
  const hayPase = ps.some(p => !esFinalLigaMX(p));
  return hayFinal && hayPase ? 'quién pasa / el campeón' : hayFinal ? 'al campeón' : 'quién pasa';
};
export const getEtiquetaLiguilla = (jornada: number): string =>
  jornada >= 17 ? '🏆 Gran Final Liga MX' : jornada >= 16 ? '🏆 Semifinales Liguilla' : '🏆 Liguilla Cuartos';

export const labelJornada = (j: number) =>
  TEMPORADA_ACTIVA === 'ligamx2026' ? getNombreJornadaLigaMX(j) : getNombreJornada(j);

export const getMontoJornada = (j: number): number => {
  // J15 incluye Champions + Liguilla: $50 por jugador.
  // J17 (Final + Champions): $100, confirmado por José el 7 dic.
  if (TEMPORADA_ACTIVA === 'ligamx2026' && j === 17) return 100;
  // J1 + J2 del Clausura: $100 por las dos, confirmado por José el 31 dic.
  if (TEMPORADA_ACTIVA === 'ligamx2026' && j === JORNADA_CLAUSURA_1_2) return 100;
  if (TEMPORADA_ACTIVA === 'ligamx2026' && j >= 6) return 50;
  if (j === 15) return 0; // J15 ya no cobra
  if (j >= 5) return 100;
  return 50;
};

export const getFechaKey = (fecha: string) => {
  const d = new Date(fecha);
  return d.toISOString().slice(0, 16);
};

export const equiposE32: Record<string, { local: string; visitante: string }> = {
  '2026-06-28T19:00': { local: 'Sudáfrica',      visitante: 'Canadá' },
  '2026-06-29T17:00': { local: 'Brasil',          visitante: 'Japón' },
  '2026-06-29T20:30': { local: 'Alemania',        visitante: 'Paraguay' },
  '2026-06-30T01:00': { local: 'Países Bajos',    visitante: 'Marruecos' },
  '2026-07-01T01:00': { local: 'México',          visitante: 'Ecuador' },
  '2026-07-02T00:00': { local: 'Estados Unidos',  visitante: 'Bosnia y Herzegovina' },
  '2026-07-03T03:00': { local: 'Suiza',           visitante: 'Argelia' },
  '2026-07-03T22:00': { local: 'Argentina',       visitante: 'Cabo Verde' },
};

export const BANDERAS_EQUIPOS: Record<string, string> = {
  'México': '🇲🇽',
  'España': '🇪🇸',
  'Argentina': '🇦🇷',
  'Brasil': '🇧🇷',
  'Francia': '🇫🇷',
  'Alemania': '🇩🇪',
  'Portugal': '🇵🇹',
  'Inglaterra': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'Estados Unidos': '🇺🇸',
  'USA': '🇺🇸',
  'Holland': '🇳🇱',
  'Holanda': '🇳🇱',
  'England': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'Germany': '🇩🇪',
  'France': '🇫🇷',
  'Italy': '🇮🇹',
  'Spain': '🇪🇸',
  'Países Bajos': '🇳🇱', // NL
  'Uruguay': '🇺🇾',
  'Colombia': '🇨🇴',
  'Japón': '🇯🇵',
  'Marruecos': '🇲🇦',
  'Senegal': '🇸🇳',
  'Australia': '🇦🇺',
  'Suiza': '🇨🇭',
  'Croacia': '🇭🇷',
  'Ecuador': '🇪🇨',
  'Canadá': '🇨🇦',
  'Corea del Sur': '🇰🇷',
  'Ghana': '🇬🇭',
  'Túnez': '🇹🇳',
  'Polonia': '🇵🇱',
  'Dinamarca': '🇩🇰',
  'Serbia': '🇷🇸',
  'Camerún': '🇨🇲',
  'Costa Rica': '🇨🇷',
  'Arabia Saudita': '🇸🇦',
  'Turquía': '🇹🇷',
  'Noruega': '🇳🇴',
  'Suecia': '🇸🇪',
  'Escocia': '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  'Ucrania': '🇺🇦',
  'Irán': '🇮🇷',
  'Bosnia y Herzegovina': '🇧🇦',
  'Sudáfrica': '🇿🇦',
  'Chequia': '🇨🇿',
  'Rumania': '🇷🇴',
  'Bélgica': '🇧🇪',
  'Costa de Marfil': '🇨🇮',
  'Venezuela': '🇻🇪',
  'Chile': '🇨🇱',
  'Paraguay': '🇵🇾',
  'Bolivia': '🇧🇴',
  'Perú': '🇵🇪',
  'Honduras': '🇭🇳',
  'Guatemala': '🇬🇹',
  'Jamaica': '🇯🇲',
  'Haití': '🇭🇹',
  'Cuba': '🇨🇺',
  'Panamá': '🇵🇦',
  'Trinidad y Tobago': '🇹🇹',
  'Curazao': '🇨🇼',
  'Catar': '🇶🇦',
  'Irak': '🇮🇶',
  'Jordania': '🇯🇴',
  'Egipto': '🇪🇬',
  'Nigeria': '🇳🇬',
  'Argelia': '🇩🇿',
  'Cabo Verde': '🇨🇻',
  'Nueva Zelanda': '🇳🇿',
  'Uzbekistán': '🇺🇿',
  'RD Congo': '🇨🇩',
  'Italia': '🇮🇹',
  'El Salvador': '🇸🇻',
  'Gales': '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
  'Hungría': '🇭🇺',
  'Eslovenia': '🇸🇮',
  'Georgia': '🇬🇪',
  'Eslovaquia': '🇸🇰',
  'Albania': '🇦🇱',
  'Austria': '🇦🇹',
  'Kazakhstan': '🇰🇿',
};
