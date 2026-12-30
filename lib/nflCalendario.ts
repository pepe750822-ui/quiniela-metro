// Partidos NFL ya definidos para /calendario, a partir del marcador de ESPN. PURO (sin red).

import { NFL_EQUIPOS, type NflRondaId } from './nfl';
import { canalesDePartido, type CanalNfl, type RondaNfl } from './nflCanales';
import { parseEspnScoreboard, type NflEquipoSemana, type NflPartidoSemana } from './nflSchedule';

export interface EquipoCalendario {
  nombre: string;
  abreviatura: string;
  logo: string | null;
  score: number;
}

export interface PartidoCalendarioNfl {
  id: string;
  temporada: number;
  tipo: 2 | 3;
  semana: number;
  ronda: RondaNfl;
  /** ISO UTC */
  fecha: string;
  estado: NflPartidoSemana['estado'];
  detalle: string;
  periodo: number;
  reloj: string;
  local: EquipoCalendario;
  visitante: EquipoCalendario;
  canales: CanalNfl[];
  confirmado: boolean;
  estadio: string | null;
  ciudad: string | null;
  /** Solo playoffs que están en la quiniela. */
  quinielaId: string | null;
  /** El admin ya capturó el resultado en la quiniela. */
  quinielaFinal: boolean;
}

export interface NflCalendarioRespuesta {
  ok: boolean;
  partidos: PartidoCalendarioNfl[];
  actualizado: string;
  /** Alguna semana no respondió. */
  incompleto: boolean;
}

export interface ConsultaSemana {
  temporada: number;
  tipo: number;
  semana: number;
}

export type TextoAdmin = (ronda: NflRondaId, equipoA: string, equipoB: string) => string | null;
export type PartidoQuiniela = (ronda: NflRondaId, equipoA: string, equipoB: string) => { id: string; final: boolean } | null;

// El Super Bowl es la semana 4 en el calendario 2026 de ESPN y la 5 en temporadas anteriores
// (cuando la 4 era el Pro Bowl, que se descarta porque AFC/NFC no están en NFL_EQUIPOS).
const PLAYOFFS: Record<number, { id: NflRondaId; nombre: RondaNfl }> = {
  1: { id: 'WC', nombre: 'Wild Card' },
  2: { id: 'DIV', nombre: 'Divisional' },
  3: { id: 'CONF', nombre: 'Final de Conferencia' },
  4: { id: 'SB', nombre: 'Super Bowl' },
  5: { id: 'SB', nombre: 'Super Bowl' },
};
export const SEMANAS_PLAYOFFS = Object.keys(PLAYOFFS).map(Number);

interface EspnCrudo {
  events?: {
    id?: string;
    competitions?: {
      timeValid?: boolean;
      status?: { type?: { name?: string } };
      venue?: { fullName?: string; address?: { city?: string } };
    }[];
    status?: { type?: { name?: string } };
  }[];
}

const esEquipo = (nombre: string) => (NFL_EQUIPOS as readonly string[]).includes(nombre);
const equipo = (e: NflEquipoSemana): EquipoCalendario => ({
  nombre: e.nombre, abreviatura: e.abreviatura, logo: e.logo, score: e.score,
});

/** Solo partidos con los dos equipos, fecha y hora confirmados. */
export function leerCalendario(
  json: unknown, consulta?: ConsultaSemana, textoAdmin?: TextoAdmin, partidoQuiniela?: PartidoQuiniela,
): PartidoCalendarioNfl[] {
  const base = parseEspnScoreboard(json);
  const temporada = consulta?.temporada ?? base.temporada;
  const tipo = consulta?.tipo ?? base.temporadaTipo;
  const semana = consulta?.semana ?? base.semana;
  if (tipo !== 2 && tipo !== 3) return [];
  const playoff = tipo === 3 ? PLAYOFFS[semana] : null;
  if (tipo === 3 && !playoff) return [];
  const ronda: RondaNfl = playoff ? playoff.nombre : `Semana ${semana}`;

  const crudos = new Map(((json as EspnCrudo).events ?? []).map(e => [String(e.id ?? ''), e]));

  return base.partidos.flatMap((p): PartidoCalendarioNfl[] => {
    const crudo = crudos.get(p.id);
    const competicion = crudo?.competitions?.[0];
    const estadoEspn = crudo?.status?.type?.name ?? competicion?.status?.type?.name ?? '';
    const fecha = new Date(p.fecha);
    if (
      !p.id
      || !esEquipo(p.local.nombre) || !esEquipo(p.visitante.nombre)
      || competicion?.timeValid !== true
      || Number.isNaN(fecha.getTime())
      || /POSTPONED|CANCEL/.test(estadoEspn)
    ) return [];

    const iso = fecha.toISOString();
    const quiniela = playoff ? partidoQuiniela?.(playoff.id, p.local.nombre, p.visitante.nombre) : null;
    return [{
      id: p.id,
      temporada,
      tipo,
      semana,
      ronda,
      fecha: iso,
      estado: p.estado,
      detalle: p.detalle,
      periodo: p.periodo,
      reloj: p.reloj,
      local: equipo(p.local),
      visitante: equipo(p.visitante),
      estadio: competicion.venue?.fullName ?? null,
      ciudad: competicion.venue?.address?.city ?? null,
      quinielaId: quiniela?.id ?? null,
      quinielaFinal: quiniela?.final ?? false,
      ...canalesDePartido({
        temporada, tipo, semana, ronda,
        visitante: p.visitante.abreviatura,
        local: p.local.abreviatura,
        fecha: iso,
        textoAdmin: playoff ? textoAdmin?.(playoff.id, p.local.nombre, p.visitante.nombre) : null,
      }),
    }];
  });
}

/** Junta la lista nueva con la anterior: si a ESPN le faltó una semana, no se pierden partidos. */
export function fusionarNfl(
  previos: PartidoCalendarioNfl[] | null, nuevos: PartidoCalendarioNfl[], incompleto: boolean,
): PartidoCalendarioNfl[] {
  if (!previos || !incompleto) return nuevos;
  const porId = new Map([...previos, ...nuevos].map(p => [p.id, p]));
  return [...porId.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export interface NovedadNfl {
  tipo: 'puntos' | 'final';
  texto: string;
}

const corto = (e: EquipoCalendario) => e.nombre.trim().split(' ').pop() ?? e.nombre;

/** Avisos al comparar dos cargas. Sin carga anterior (o partido nuevo) no hay avisos. */
export function novedadesNfl(
  previos: PartidoCalendarioNfl[] | null, nuevos: PartidoCalendarioNfl[],
): NovedadNfl[] {
  const antes = new Map((previos ?? []).map(p => [p.id, p]));
  return nuevos.flatMap((p): NovedadNfl[] => {
    const a = antes.get(p.id);
    if (!a) return [];
    const { local, visitante } = p;
    const marcador = `${local.score} - ${visitante.score}`;
    if (p.estado === 'post') {
      return a.estado === 'post' ? []
        : [{ tipo: 'final', texto: `Partido finalizado: ${corto(local)} ${marcador} ${corto(visitante)}` }];
    }
    if (p.estado !== 'in') return [];
    const anotaron = [
      ...(local.score > a.local.score ? [corto(local)] : []),
      ...(visitante.score > a.visitante.score ? [corto(visitante)] : []),
    ];
    return anotaron.map(equipo => ({
      tipo: 'puntos',
      texto: `¡Puntos de ${equipo}! ${corto(local)} vs ${corto(visitante)}: ${marcador}`,
    }));
  });
}
