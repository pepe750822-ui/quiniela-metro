// Decisión PURA (sin I/O) para registrar automáticamente el resultado oficial de un partido.
// Conservador: solo registra si ESPN y una segunda fuente independiente coinciden en un FT.
// Ante la duda → 'revisar' (lo ve el admin) o 'esperar'.

import type { PartidoFuente } from './envivo';

export interface FilaAuto {
  id: string;
  jornada: number;
  grupo: string | null;
  es_vuelta?: boolean | null;
  equipo_local: string;
  equipo_visitante: string;
  fecha_hora: string;
  estado: string;
}

export interface Encontrado {
  evento: PartidoFuente;
  /** true si la fuente lista al revés (nuestro local es su visitante). */
  invertido: boolean;
}


export interface IdaFinalizada {
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
}

export interface EntradaDecision {
  partido: FilaAuto;
  espn: Encontrado | null;
  secundarias: { nombre: string; evento: PartidoFuente | null; invertido: boolean }[];
  ida: IdaFinalizada | null;
  clasificadosPred: string[];
  ahora: number;
}

export interface UpdateResultado {
  goles_local: number;
  goles_visitante: number;
  estado: 'finalizado';
  como_termino?: 'reglamentario';
  clasificado?: string;
}

export type Decision =
  | { accion: 'registrar'; update: UpdateResultado; nota: string }
  | { accion: 'esperar'; nota: string }
  | { accion: 'revisar'; nota: string };

const LIMITE_MS = 4 * 3600_000;
const GRUPOS_CON_PASE = ['LIGUILLA', 'FIFA'];

const cortar = (s: string) => (s.length > 200 ? s.slice(0, 197) + '...' : s);

function orientar(e: Encontrado): { gl: number | null; gv: number | null } {
  return e.invertido
    ? { gl: e.evento.golesVisitante, gv: e.evento.golesLocal }
    : { gl: e.evento.golesLocal, gv: e.evento.golesVisitante };
}

const esPlaceholder = (n: string) => / o /i.test(n) || /^\s*a definir\s*$/i.test(n);

export function decidirResultado(inp: EntradaDecision): Decision {
  const { partido: p, espn, secundarias, ida, clasificadosPred, ahora } = inp;
  const t0 = new Date(p.fecha_hora).getTime();
  const pasoLimite = Number.isFinite(t0) && ahora > t0 + LIMITE_MS;
  const esperarORevisar = (motivo: string): Decision =>
    pasoLimite ? { accion: 'revisar', nota: cortar(`Revisar: ${motivo}`) } : { accion: 'esperar', nota: cortar(`Esperando: ${motivo}`) };

  if (esPlaceholder(p.equipo_local) || esPlaceholder(p.equipo_visitante)) {
    return esperarORevisar('equipos por definir');
  }
  if (!espn) return esperarORevisar('ESPN sin datos');
  const ev = espn.evento;
  if (ev.fase !== 'post') return esperarORevisar('el partido no ha terminado en ESPN');

  const est = ev.estadoCorto;
  if (est === 'PST' || est === 'CANC' || est === 'ABD') {
    return { accion: 'revisar', nota: `Revisar: ESPN reporta partido ${est === 'PST' ? 'pospuesto' : est === 'CANC' ? 'cancelado' : 'abandonado'}` };
  }
  if (est === 'AET' || est === 'PEN') {
    return { accion: 'revisar', nota: `Revisar: terminó en ${est === 'AET' ? 'tiempo extra' : 'penales'}; definir si cuenta 90' o 120'` };
  }
  if (est !== 'FT') return { accion: 'revisar', nota: `Revisar: estado inesperado en ESPN (${est ?? 'desconocido'})` };

  const e = orientar(espn);
  if (e.gl === null || e.gv === null) return { accion: 'revisar', nota: 'Revisar: ESPN sin marcador' };
  const marcadorEspn = `${e.gl}-${e.gv}`;

  // Segundas fuentes que ya lo tienen terminado
  const terminadas = secundarias.filter(s => s.evento && s.evento.fase === 'post');
  const discrepancias: string[] = [];
  const coinciden: string[] = [];
  for (const s of terminadas) {
    const o = orientar({ evento: s.evento as PartidoFuente, invertido: s.invertido });
    const estS = (s.evento as PartidoFuente).estadoCorto;
    if (estS === 'AET' || estS === 'PEN') {
      discrepancias.push(`${s.nombre} ${estS}${o.gl !== null ? ` ${o.gl}-${o.gv}` : ''}`);
    } else if (estS !== 'FT' || o.gl === null || o.gv === null || o.gl !== e.gl || o.gv !== e.gv) {
      discrepancias.push(`${s.nombre} ${o.gl !== null && o.gv !== null ? `${o.gl}-${o.gv}` : 'sin marcador'}${estS !== 'FT' ? ` (${estS ?? '?'})` : ''}`);
    } else {
      coinciden.push(s.nombre);
    }
  }
  if (discrepancias.length > 0) {
    return { accion: 'revisar', nota: cortar(`Revisar: ESPN ${marcadorEspn} ≠ ${discrepancias.join(', ')}`) };
  }
  if (coinciden.length === 0) return esperarORevisar('segunda fuente sin datos');

  const update: UpdateResultado = { goles_local: e.gl, goles_visitante: e.gv, estado: 'finalizado' };
  if (p.jornada >= 5 && p.grupo !== 'LIGUILLA') update.como_termino = 'reglamentario';

  const tienePase = p.es_vuelta === true && GRUPOS_CON_PASE.includes(p.grupo ?? '');
  if (tienePase) {
    let ganador: string;
    if (p.grupo === 'LIGUILLA') {
      if (!ida || ida.goles_local === null || ida.goles_visitante === null) {
        return { accion: 'revisar', nota: 'Revisar: falta el resultado de la ida para definir quién avanza' };
      }
      if (ida.equipo_local !== p.equipo_visitante || ida.equipo_visitante !== p.equipo_local) {
        return { accion: 'revisar', nota: 'Revisar: los equipos de la ida no coinciden con la vuelta' };
      }
      const globalLocal = e.gl + ida.goles_visitante;
      const globalVisit = e.gv + ida.goles_local;
      if (globalLocal === globalVisit) {
        return { accion: 'revisar', nota: `Revisar: global empatado ${globalLocal}-${globalVisit}; definir quién avanza` };
      }
      ganador = globalLocal > globalVisit ? p.equipo_local : p.equipo_visitante;
    } else {
      if (e.gl === e.gv) return { accion: 'revisar', nota: `Revisar: empate ${marcadorEspn} en partido con pase; definir quién avanza` };
      ganador = e.gl > e.gv ? p.equipo_local : p.equipo_visitante;
    }
    if (clasificadosPred.length > 0 && !clasificadosPred.includes(ganador)) {
      return { accion: 'revisar', nota: cortar(`Revisar: el clasificado "${ganador}" no coincide con los nombres de las predicciones (${clasificadosPred.join(', ')})`) };
    }
    update.clasificado = ganador;
  }

  const nombres = ['ESPN', ...coinciden].join(' = ');
  return { accion: 'registrar', update, nota: cortar(`Auto: ${nombres} ${marcadorEspn}${update.clasificado ? ` · pasa ${update.clasificado}` : ''}`) };
}
