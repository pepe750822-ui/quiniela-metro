// Partidos y resultados de la NFL para /nfl, a partir del marcador de ESPN. PURO (sin red).

import { NFL_EQUIPOS } from './nfl';
import { PLATAFORMAS, canalesDePartido, type CanalNfl, type RondaNfl } from './nflCanales';
import type { TextoAdmin } from './nflCalendario';
import { parseEspnScoreboard, type NflEquipoSemana } from './nflSchedule';

export interface EquipoVista {
  nombre: string;
  abreviatura: string;
  logo: string | null;
  score: number;
  ganador: boolean;
  porDefinir: boolean;
}

export interface PartidoNflVista {
  id: string;
  /** ISO UTC */
  fecha: string;
  horaConfirmada: boolean;
  diasPosibles: string | null;
  estado: 'pre' | 'in' | 'post';
  aplazado: 'Aplazado' | 'Cancelado' | null;
  detalle: string;
  periodo: number;
  reloj: string;
  local: EquipoVista;
  visitante: EquipoVista;
  estadio: string | null;
  ciudad: string | null;
  canales: CanalNfl[];
  canalConfirmado: boolean;
  /** AFC o NFC en las finales de conferencia. */
  nota: string | null;
}

export interface SemanaNfl {
  clave: string;
  tipo: 2 | 3;
  semana: number;
  titulo: string;
  partidos: PartidoNflVista[];
  /** ISO de la consulta que produjo estos datos. */
  corte: string;
  origen: 'espn' | 'guardado';
}

export interface NflPartidosRespuesta {
  ok: boolean;
  temporada: number;
  actual: string;
  semanas: SemanaNfl[];
  incompleto: boolean;
  consultado: string;
}

export interface SemanaConsulta {
  tipo: 2 | 3;
  semana: number;
}

/** Semanas que se muestran; el Super Bowl siempre usa la clave 3-4. */
export const SEMANAS_NFL: SemanaConsulta[] = [
  ...[14, 15, 16, 17, 18].map(semana => ({ tipo: 2 as const, semana })),
  ...[1, 2, 3, 4].map(semana => ({ tipo: 3 as const, semana })),
];

const PLAYOFFS: Record<number, { titulo: string; ronda: RondaNfl }> = {
  1: { titulo: 'Comodines', ronda: 'Wild Card' },
  2: { titulo: 'Divisional', ronda: 'Divisional' },
  3: { titulo: 'Finales de conferencia', ronda: 'Final de Conferencia' },
  4: { titulo: 'Super Bowl', ronda: 'Super Bowl' },
};

export const claveSemana = (s: SemanaConsulta) => `${s.tipo}-${s.semana}`;
export const tituloSemana = (s: SemanaConsulta) => (s.tipo === 2 ? `Semana ${s.semana}` : PLAYOFFS[s.semana].titulo);

interface EspnCrudo {
  season?: { type?: number };
  week?: { number?: number };
  events?: {
    id?: string;
    status?: { type?: { name?: string } };
    competitions?: {
      timeValid?: boolean;
      status?: { type?: { name?: string } };
      venue?: { fullName?: string; address?: { city?: string } };
      notes?: { headline?: string }[];
    }[];
  }[];
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function diasFlex(titular: string): string | null {
  const m = /flex game:\s*(\d{1,2})\/(\d{1,2})\s*or\s*(\d{1,2})\/(\d{1,2})/i.exec(titular);
  if (!m) return null;
  const [mes1, dia1, mes2, dia2] = m.slice(1).map(Number);
  if (!MESES[mes1 - 1] || !MESES[mes2 - 1]) return null;
  return mes1 === mes2
    ? `${dia1} o ${dia2} de ${MESES[mes1 - 1]}`
    : `${dia1} de ${MESES[mes1 - 1]} o ${dia2} de ${MESES[mes2 - 1]}`;
}

function equipoVista(e: NflEquipoSemana): EquipoVista {
  if (!(NFL_EQUIPOS as readonly string[]).includes(e.nombre)) {
    return { nombre: 'Por definir', abreviatura: '', logo: null, score: 0, ganador: false, porDefinir: true };
  }
  return { nombre: e.nombre, abreviatura: e.abreviatura, logo: e.logo, score: e.score, ganador: e.ganador, porDefinir: false };
}

const esConferencia = (e: NflEquipoSemana) => /^(AFC|NFC)\b/.test(e.abreviatura) || /^(AFC|NFC)\b/.test(e.nombre);

/** Partidos de una semana de ESPN. Lista vacía si la respuesta no corresponde a la semana pedida. */
export function leerSemana(
  json: unknown, consulta: SemanaConsulta & { temporada: number }, textoAdmin?: TextoAdmin,
): PartidoNflVista[] {
  const crudo = json as EspnCrudo;
  const { temporada, tipo, semana } = consulta;
  if (crudo.season?.type != null && crudo.season.type !== tipo) return [];
  const pedida = crudo.week?.number;
  // El Super Bowl de temporadas viejas viene en la semana 5.
  if (pedida != null && pedida !== semana && !(tipo === 3 && semana === 4 && pedida === 5)) return [];

  const playoff = tipo === 3 ? PLAYOFFS[semana] : null;
  const ronda: RondaNfl = playoff ? playoff.ronda : `Semana ${semana}`;
  const crudos = new Map((crudo.events ?? []).map(e => [String(e.id ?? ''), e]));

  return parseEspnScoreboard(json).partidos.flatMap((p): PartidoNflVista[] => {
    const evento = crudos.get(p.id);
    const competicion = evento?.competitions?.[0];
    const titular = competicion?.notes?.[0]?.headline ?? '';
    const fecha = new Date(p.fecha);
    if (!p.id || Number.isNaN(fecha.getTime())) return [];
    if (/pro bowl/i.test(titular) || esConferencia(p.local) || esConferencia(p.visitante)) return [];

    const estadoEspn = evento?.status?.type?.name ?? competicion?.status?.type?.name ?? '';
    const horaConfirmada = competicion?.timeValid === true;
    const iso = fecha.toISOString();
    const local = equipoVista(p.local);
    const visitante = equipoVista(p.visitante);
    const { canales, confirmado } = canalesDePartido({
      temporada, tipo, semana, ronda,
      visitante: visitante.abreviatura,
      local: local.abreviatura,
      // Sin hora confirmada no se deduce canal por horario.
      fecha: horaConfirmada ? iso : '',
      textoAdmin: playoff ? textoAdmin?.(
        semana === 1 ? 'WC' : semana === 2 ? 'DIV' : semana === 3 ? 'CONF' : 'SB', local.nombre, visitante.nombre,
      ) : null,
    });

    return [{
      id: p.id,
      fecha: iso,
      horaConfirmada,
      diasPosibles: horaConfirmada ? null : diasFlex(titular),
      estado: p.estado,
      aplazado: /POSTPONED/.test(estadoEspn) ? 'Aplazado' : /CANCEL/.test(estadoEspn) ? 'Cancelado' : null,
      detalle: p.detalle,
      periodo: p.periodo,
      reloj: p.reloj,
      local,
      visitante,
      estadio: competicion?.venue?.fullName ?? null,
      ciudad: competicion?.venue?.address?.city ?? null,
      canales,
      canalConfirmado: confirmado,
      nota: tipo === 3 && semana === 3 ? /\b(AFC|NFC)\b/.exec(titular)?.[1] ?? null : null,
    }];
  });
}

/** Semana en curso según las fechas: la primera cuyo último partido no pasó hace más de un día. */
export function deducirActual(semanas: SemanaNfl[], ahora: number): string {
  const viva = semanas.find(s => s.partidos.some(p => new Date(p.fecha).getTime() + 24 * 3600_000 >= ahora));
  return (viva ?? semanas[semanas.length - 1])?.clave ?? claveSemana(SEMANAS_NFL[0]);
}

const corto = (e: EquipoVista) => e.nombre.trim().split(' ').pop() ?? e.nombre;
const puntos = (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

export function ganadorDe(p: PartidoNflVista): 'local' | 'visitante' | null {
  if (p.estado !== 'post' || p.aplazado) return null;
  if (p.local.score > p.visitante.score || (p.local.score === p.visitante.score && p.local.ganador)) return 'local';
  if (p.visitante.score > p.local.score || p.visitante.ganador) return 'visitante';
  return null;
}

export function resumenResultado(p: PartidoNflVista): string | null {
  if (p.estado !== 'post' || p.aplazado) return null;
  const lado = ganadorDe(p);
  if (!lado) return `Empate a ${puntos(p.local.score)}`;
  const diferencia = Math.abs(p.local.score - p.visitante.score);
  return diferencia ? `Ganó ${corto(p[lado])} por ${puntos(diferencia)}` : `Ganó ${corto(p[lado])}`;
}

/** Por semana gana el corte más reciente; una semana vacía no pisa una con partidos. */
export function fusionarSemanas(previas: SemanaNfl[], nuevas: SemanaNfl[]): SemanaNfl[] {
  const porClave = new Map(previas.map(s => [s.clave, s]));
  for (const nueva of nuevas) {
    const previa = porClave.get(nueva.clave);
    const sirve = !previa || !previa.partidos.length
      || (nueva.partidos.length > 0 && Date.parse(nueva.corte) >= Date.parse(previa.corte));
    if (sirve) porClave.set(nueva.clave, nueva);
  }
  return [...porClave.values()].sort((a, b) => a.tipo - b.tipo || a.semana - b.semana);
}

type Objeto = Record<string, unknown>;
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null;
const esTexto = (v: unknown) => typeof v === 'string';
const esTextoONulo = (v: unknown) => v === null || typeof v === 'string';
const esFecha = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const URLS_OFICIALES = new Set<string>(Object.values(PLATAFORMAS).map(p => p.url));

const esEquipoVista = (v: unknown) => esObjeto(v) && esTexto(v.nombre) && esTexto(v.abreviatura)
  && esTextoONulo(v.logo) && typeof v.score === 'number'
  && typeof v.ganador === 'boolean' && typeof v.porDefinir === 'boolean';

const esPartidoVista = (v: unknown) => esObjeto(v) && esTexto(v.id) && esFecha(v.fecha)
  && typeof v.horaConfirmada === 'boolean' && esTextoONulo(v.diasPosibles)
  && ['pre', 'in', 'post'].includes(v.estado as string)
  && [null, 'Aplazado', 'Cancelado'].includes(v.aplazado as string | null)
  && esTexto(v.detalle) && typeof v.periodo === 'number' && esTexto(v.reloj)
  && esEquipoVista(v.local) && esEquipoVista(v.visitante)
  && esTextoONulo(v.estadio) && esTextoONulo(v.ciudad) && esTextoONulo(v.nota)
  && typeof v.canalConfirmado === 'boolean' && Array.isArray(v.canales)
  // Solo se aceptan enlaces a las plataformas oficiales.
  && v.canales.every(c => esObjeto(c) && esTexto(c.id) && esTexto(c.nombre) && URLS_OFICIALES.has(c.url as string));

const esSemana = (v: unknown): v is SemanaNfl => esObjeto(v) && esTexto(v.clave) && (v.tipo === 2 || v.tipo === 3)
  && typeof v.semana === 'number' && esTexto(v.titulo) && esFecha(v.corte)
  && (v.origen === 'espn' || v.origen === 'guardado')
  && Array.isArray(v.partidos) && v.partidos.every(esPartidoVista);

/** Forma de una respuesta de la ruta o de lo guardado en el navegador. */
export function esRespuestaPartidos(v: unknown): v is NflPartidosRespuesta {
  return esObjeto(v) && typeof v.ok === 'boolean' && typeof v.temporada === 'number' && esTexto(v.actual)
    && typeof v.incompleto === 'boolean' && esFecha(v.consultado)
    && Array.isArray(v.semanas) && v.semanas.every(esSemana);
}
