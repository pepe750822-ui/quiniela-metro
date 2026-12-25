// Decisiones PURAS (sin red ni base) del registro automático de la NFL.
// Regla de la quiniela: nada se escribe si ESPN y una segunda fuente no coinciden.

import { NFL_EQUIPOS, getRangoDiferencia, type NflRondaId } from './nfl';

export interface JuegoFuente {
  id: string;
  ronda: NflRondaId;
  /** Nombre completo como en NFL_EQUIPOS, o null si la fuente aún no lo define. */
  local: string | null;
  visitante: string | null;
  /** ISO UTC, o null si la hora aún no está confirmada. */
  fecha: string | null;
  estado: 'pre' | 'in' | 'final' | 'anomalo';
  golesLocal: number | null;
  golesVisitante: number | null;
  detalle: string;
}

export interface FilaNfl {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  fecha_hora: string;
  estado: string;
  auto_resultado: string | null;
  auto_nota: string | null;
}

export const SEGUNDA_FUENTE = 'nflverse';
const COINCIDEN = `ESPN = ${SEGUNDA_FUENTE}`;
const NOTA_CRUCE = `Cruce auto: ${COINCIDEN} · `;

/** Un partido dura unas 3 h 15 min; pasado este margen se avisa al admin. */
const LIMITE_RESULTADO_MS = 8 * 3600_000;

/** nflverse a veces da el inicio de la transmisión (8:00) y ESPN la patada (8:15); se usa la de ESPN. */
const TOLERANCIA_HORA_MS = 30 * 60_000;

const porDefinir = (nombre: string) => !nombre || /^por definir/i.test(nombre);
const esEquipo = (n: string | null): n is string => n !== null && (NFL_EQUIPOS as readonly string[]).includes(n);
const clave = (a: string, b: string) => [a, b].sort().join('|');
const ms = (iso: string) => new Date(iso).getTime();

const HORA_CDMX = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
});
export const horaCdmx = (iso: string) => HORA_CDMX.format(new Date(iso));

// ── Lectura de las fuentes ────────────────────────────────

// En 2026 ESPN puso el Super Bowl en la semana 4; antes era la 5 y la 4 era el Pro Bowl (AFC/NFC no son equipos válidos).
const RONDA_POR_SEMANA_ESPN: Record<number, NflRondaId> = { 1: 'WC', 2: 'DIV', 3: 'CONF', 4: 'SB', 5: 'SB' };
export const SEMANAS_ESPN = Object.keys(RONDA_POR_SEMANA_ESPN).map(Number);

interface EspnPostemporada {
  events?: {
    id?: string;
    date?: string;
    competitions?: {
      timeValid?: boolean;
      status?: { type?: { name?: string; state?: string; completed?: boolean; detail?: string } };
      competitors?: { homeAway?: string; score?: string | number; team?: { displayName?: string } }[];
    }[];
  }[];
}

const entero = (x: unknown): number | null =>
  /^\d+$/.test(String(x ?? '').trim()) ? Number(x) : null;

export function leerEspn(json: unknown, semana: number): JuegoFuente[] {
  const ronda = RONDA_POR_SEMANA_ESPN[semana];
  if (!ronda) return [];
  return ((json as EspnPostemporada)?.events ?? []).flatMap((e): JuegoFuente[] => {
    const c = e.competitions?.[0];
    const local = c?.competitors?.find(t => t.homeAway === 'home');
    const visitante = c?.competitors?.find(t => t.homeAway === 'away');
    if (!e.id || !local || !visitante) return [];
    const tipo = c?.status?.type;
    const estado: JuegoFuente['estado'] =
      tipo?.name === 'STATUS_FINAL' && tipo.completed === true ? 'final'
        : tipo?.state === 'post' || /POSTPONED|CANCEL|SUSPENDED|FORFEIT/.test(tipo?.name ?? '') ? 'anomalo'
        : tipo?.state === 'in' ? 'in'
        : 'pre';
    const jugado = estado === 'in' || estado === 'final';
    const nombre = (t: typeof local) => {
      const n = t.team?.displayName ?? null;
      return esEquipo(n) ? n : null;
    };
    const fecha = e.date ? new Date(e.date) : null;
    return [{
      id: e.id,
      ronda,
      local: nombre(local),
      visitante: nombre(visitante),
      fecha: fecha && c?.timeValid !== false && !Number.isNaN(fecha.getTime()) ? fecha.toISOString() : null,
      estado,
      golesLocal: jugado ? entero(local.score) : null,
      golesVisitante: jugado ? entero(visitante.score) : null,
      detalle: tipo?.detail ?? tipo?.name ?? '',
    }];
  });
}

const EQUIPO_NFLVERSE: Record<string, string> = {
  ARI: 'Arizona Cardinals', ATL: 'Atlanta Falcons', BAL: 'Baltimore Ravens', BUF: 'Buffalo Bills',
  CAR: 'Carolina Panthers', CHI: 'Chicago Bears', CIN: 'Cincinnati Bengals', CLE: 'Cleveland Browns',
  DAL: 'Dallas Cowboys', DEN: 'Denver Broncos', DET: 'Detroit Lions', GB: 'Green Bay Packers',
  HOU: 'Houston Texans', IND: 'Indianapolis Colts', JAX: 'Jacksonville Jaguars', KC: 'Kansas City Chiefs',
  LA: 'Los Angeles Rams', LAC: 'Los Angeles Chargers', LV: 'Las Vegas Raiders', MIA: 'Miami Dolphins',
  MIN: 'Minnesota Vikings', NE: 'New England Patriots', NO: 'New Orleans Saints', NYG: 'New York Giants',
  NYJ: 'New York Jets', PHI: 'Philadelphia Eagles', PIT: 'Pittsburgh Steelers', SEA: 'Seattle Seahawks',
  SF: 'San Francisco 49ers', TB: 'Tampa Bay Buccaneers', TEN: 'Tennessee Titans', WAS: 'Washington Commanders',
};
const RONDA_NFLVERSE: Record<string, NflRondaId> = { WC: 'WC', DIV: 'DIV', CON: 'CONF', SB: 'SB' };
const COLUMNAS_NFLVERSE = [
  'game_id', 'season', 'game_type', 'gameday', 'gametime', 'away_team', 'away_score', 'home_team', 'home_score',
] as const;

/** Lanza error si el archivo cambió de formato: mejor no registrar que leer mal. */
export function leerNflverse(csv: string, temporada: number): JuegoFuente[] {
  const lineas = csv.split(/\r?\n/);
  const encabezado = lineas[0].split(',');
  const col = Object.fromEntries(COLUMNAS_NFLVERSE.map(c => [c, encabezado.indexOf(c)])) as
    Record<(typeof COLUMNAS_NFLVERSE)[number], number>;
  if (Object.values(col).some(i => i < 0)) throw new Error(`${SEGUNDA_FUENTE} cambió de formato`);

  return lineas.flatMap((linea): JuegoFuente[] => {
    if (!linea.startsWith(`${temporada}_`)) return [];
    // Ninguna columna que se usa lleva comas; las que podrían (estadio, nombres) van al final.
    const celdas = linea.split(',');
    const v = (c: (typeof COLUMNAS_NFLVERSE)[number]) => (celdas[col[c]] ?? '').trim();
    const ronda = RONDA_NFLVERSE[v('game_type')];
    if (!ronda || v('season') !== String(temporada)) return [];
    // La hora viene del Este de EE. UU.; en enero y febrero siempre es UTC-5.
    const conHora = /^\d{4}-\d{2}-\d{2}$/.test(v('gameday')) && /^\d{2}:\d{2}$/.test(v('gametime'));
    const golesLocal = entero(v('home_score'));
    const golesVisitante = entero(v('away_score'));
    return [{
      id: v('game_id'),
      ronda,
      local: EQUIPO_NFLVERSE[v('home_team')] ?? null,
      visitante: EQUIPO_NFLVERSE[v('away_team')] ?? null,
      fecha: conHora ? new Date(`${v('gameday')}T${v('gametime')}:00-05:00`).toISOString() : null,
      estado: golesLocal !== null && golesVisitante !== null ? 'final' : 'pre',
      golesLocal,
      golesVisitante,
      detalle: '',
    }];
  });
}

const buscar = (juegos: JuegoFuente[], ronda: string | null, a: string, b: string) =>
  juegos.find(j => j.ronda === ronda && j.local && j.visitante && clave(j.local, j.visitante) === clave(a, b)) ?? null;

// ── Equipos y horarios ────────────────────────────────────

export interface CambioCruce {
  id: string;
  /** Valores con los que se decidió; si cambiaron mientras tanto, no se escribe. */
  previo: { equipo_local: string; equipo_visitante: string; fecha_hora: string };
  update: { equipo_local?: string; equipo_visitante?: string; fecha_hora: string; auto_nota: string };
  texto: string;
}

export interface PlanCruces {
  cambios: CambioCruce[];
  /** Algo que el admin debe revisar. */
  avisos: string[];
  /** Normal: todavía falta que una fuente publique. */
  esperas: string[];
}

/** Solo las fechas que puso el registro automático se vuelven a mover solas. */
const fechaEsAutomatica = (f: FilaNfl) =>
  f.auto_nota?.startsWith(NOTA_CRUCE) === true && ms(f.auto_nota.slice(NOTA_CRUCE.length)) === ms(f.fecha_hora);

export function planearCruces(
  filas: FilaNfl[], espn: JuegoFuente[], segunda: JuegoFuente[], ahora: number,
): PlanCruces {
  const plan: PlanCruces = { cambios: [], avisos: [], esperas: [] };

  for (const ronda of ['WC', 'DIV', 'CONF', 'SB'] as const) {
    const deRonda = filas.filter(f => f.grupo === ronda);
    const completas = deRonda.filter(f => !porDefinir(f.equipo_local) && !porDefinir(f.equipo_visitante));
    const libres = deRonda.filter(f => !completas.includes(f) && f.estado === 'pendiente');
    const juegosEspn = espn.filter(j => j.ronda === ronda);
    const publicados = juegosEspn
      .filter((j): j is JuegoFuente & { local: string; visitante: string } => esEquipo(j.local) && esEquipo(j.visitante))
      .sort((a, b) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9'));

    if (publicados.length > 0 && publicados.length === juegosEspn.length) {
      for (const f of completas) {
        if (f.estado === 'pendiente' && !buscar(publicados, ronda, f.equipo_local, f.equipo_visitante)) {
          plan.avisos.push(`${f.equipo_local} vs ${f.equipo_visitante}: ESPN no tiene ese cruce en esta ronda.`);
        }
      }
    }

    for (const j of publicados) {
      const nombre = `${j.visitante} en ${j.local}`;
      const existente = completas.find(f => clave(f.equipo_local, f.equipo_visitante) === clave(j.local, j.visitante));
      if (existente && existente.estado !== 'pendiente') continue;

      const otro = buscar(segunda, ronda, j.local, j.visitante);
      if (!j.fecha || !otro?.fecha) {
        if (!existente) plan.esperas.push(`${nombre}: falta que ${!j.fecha ? 'ESPN' : SEGUNDA_FUENTE} confirme ${otro || !j.fecha ? 'la hora' : 'el cruce'}.`);
        continue;
      }
      if (Math.abs(ms(otro.fecha) - ms(j.fecha)) > TOLERANCIA_HORA_MS) {
        // Con el partido ya empezado, ESPN puede ajustar la hora real de inicio.
        if (j.estado === 'pre') plan.avisos.push(`${nombre}: ESPN dice ${horaCdmx(j.fecha)} y ${SEGUNDA_FUENTE} ${horaCdmx(otro.fecha)}`);
        continue;
      }

      const auto_nota = NOTA_CRUCE + j.fecha;
      if (existente) {
        if (ms(existente.fecha_hora) === ms(j.fecha)) continue;
        if (!fechaEsAutomatica(existente)) {
          plan.avisos.push(`${nombre}: la hora capturada a mano es ${horaCdmx(existente.fecha_hora)}; ESPN dice ${horaCdmx(j.fecha)}`);
        } else if (ms(existente.fecha_hora) <= ahora || ms(j.fecha) <= ahora) {
          plan.avisos.push(`${nombre}: cambió de hora a ${horaCdmx(j.fecha)}, pero los pronósticos ya cerraron.`);
        } else {
          plan.cambios.push({
            id: existente.id, previo: existente, update: { fecha_hora: j.fecha, auto_nota },
            texto: `${nombre}: nueva hora, ${horaCdmx(j.fecha)}`,
          });
        }
        continue;
      }

      if (j.estado !== 'pre' || ms(j.fecha) <= ahora) {
        plan.avisos.push(`${nombre}: ya empezó y no está en la quiniela; captúralo a mano.`);
        continue;
      }
      const conocido = (f: FilaNfl) => [f.equipo_local, f.equipo_visitante].find(n => !porDefinir(n));
      const inicio = ms(j.fecha);
      const lugar = libres.find(f => [j.local, j.visitante].includes(conocido(f) ?? ''))
        ?? libres.filter(f => !conocido(f))
          .sort((a, b) => Math.abs(ms(a.fecha_hora) - inicio) - Math.abs(ms(b.fecha_hora) - inicio))[0];
      if (!lugar) {
        plan.avisos.push(`${nombre}: no hay lugar libre en la ronda.`);
        continue;
      }
      libres.splice(libres.indexOf(lugar), 1);
      plan.cambios.push({
        id: lugar.id, previo: lugar,
        update: { equipo_local: j.local, equipo_visitante: j.visitante, fecha_hora: j.fecha, auto_nota },
        texto: `${nombre}: ${horaCdmx(j.fecha)}`,
      });
    }
  }
  return plan;
}

// ── Resultados ────────────────────────────────────────────

export type DecisionNfl =
  | {
      accion: 'registrar';
      update: { goles_local: number; goles_visitante: number; clasificado: string; estado: 'finalizado'; como_termino: null };
      nota: string;
    }
  | { accion: 'esperar' | 'revisar'; nota: string };

/** Marcador en el orden de nuestra fila, aunque la fuente liste al revés. */
const orientar = (j: JuegoFuente, local: string) =>
  j.local === local ? [j.golesLocal, j.golesVisitante] : [j.golesVisitante, j.golesLocal];

export function decidirResultadoNfl(
  fila: FilaNfl, espn: JuegoFuente[], segunda: JuegoFuente[], ahora: number,
): DecisionNfl {
  const vencido = ahora > ms(fila.fecha_hora) + LIMITE_RESULTADO_MS;
  const pendiente = (motivo: string): DecisionNfl =>
    vencido ? { accion: 'revisar', nota: `Revisar: ${motivo}` } : { accion: 'esperar', nota: `Esperando: ${motivo}` };

  const { equipo_local: local, equipo_visitante: visitante } = fila;
  if (porDefinir(local) || porDefinir(visitante)) return pendiente('equipos por definir');

  const a = buscar(espn, fila.grupo, local, visitante);
  if (!a) return pendiente('ESPN no tiene este partido');
  if (a.estado === 'anomalo') return { accion: 'revisar', nota: `Revisar: ESPN reporta ${a.detalle}` };
  if (a.estado !== 'final') return pendiente('no ha terminado en ESPN');

  const [gl, gv] = orientar(a, local);
  if (gl === null || gv === null) return pendiente('ESPN sin marcador');
  if (gl === gv) return { accion: 'revisar', nota: `Revisar: ESPN da empate ${gl}-${gv}` };

  const b = buscar(segunda, fila.grupo, local, visitante);
  if (!b || b.estado !== 'final') return pendiente(`ESPN ${gl}-${gv}; falta ${SEGUNDA_FUENTE}`);
  const [bl, bv] = orientar(b, local);
  if (bl !== gl || bv !== gv) return pendiente(`ESPN ${gl}-${gv}, ${SEGUNDA_FUENTE} ${bl}-${bv}`);

  const clasificado = gl > gv ? local : visitante;
  return {
    accion: 'registrar',
    update: { goles_local: gl, goles_visitante: gv, clasificado, estado: 'finalizado', como_termino: null },
    nota: `Auto: ${COINCIDEN} ${gl}-${gv} · gana ${clasificado} por ${getRangoDiferencia(gl, gv)}`,
  };
}
