// Arma la respuesta de la Tabla completa NFL. Sin consultas: la usan la ruta y el simulacro.
import { NFL_BONO_CAMPEON } from '@/lib/nfl';
import { calcularPuntosNfl, type PartidoPuntuable, type PronosticoNfl } from '@/lib/nflPuntos';
import siembraFija from '@/lib/data/nflSiembraFija.json';

export interface PartidoNfl extends PartidoPuntuable {
  id: string;
  grupo: string | null;
  fecha_hora: string;
}

export interface PredNfl extends PronosticoNfl {
  user_id: string;
  partido_id: string;
}

export interface DatosTablaNfl {
  participaciones: { user_id: string; pagado: boolean }[];
  partidos: PartidoNfl[];
  predicciones: PredNfl[];
  picksCampeon: { user_id: string; equipo: string }[];
  jugadores: { id: string; nombre: string; apodo: string | null }[];
  solicitante: { userId: string } | null;
  ahora: number;
}

// quiniela_partidos no guarda logos: salen del nombre del equipo.
const LOGOS = new Map<string, string>(
  siembraFija.conferencias.flatMap(c => c.equipos.map(e => [e.nombre, e.logo] as [string, string])),
);

/**
 * Los pronósticos ajenos (ganador/rango) solo se entregan cuando el partido ya
 * cerró; antes, cada quien ve únicamente el suyo.
 */
export function armarTablaNfl({
  participaciones, partidos: listaPartidos, predicciones, picksCampeon, jugadores, solicitante, ahora,
}: DatosTablaNfl) {
  const userIds = Array.from(new Set(participaciones.map(p => p.user_id)));
  const predDe = new Map(predicciones.map(p => [`${p.partido_id}:${p.user_id}`, p]));
  const jugMap = new Map(jugadores.map(j => [j.id, j]));
  const pickDe = new Map(picksCampeon.map(p => [p.user_id, p.equipo]));

  const puntos = new Map<string, number>();
  const eliminados = new Set<string>();

  const partidos = listaPartidos.map(p => {
    const cerrado = p.estado !== 'pendiente' || new Date(p.fecha_hora).getTime() <= ahora;
    const { ganador, rangoFinal } = calcularPuntosNfl(p, null);
    const esFinal = p.estado === 'finalizado';
    if (ganador) eliminados.add(ganador === p.equipo_local ? p.equipo_visitante : p.equipo_local);

    const picks = Object.fromEntries(userIds.map(userId => {
      const pred = predDe.get(`${p.id}:${userId}`);
      const visible = cerrado || solicitante?.userId === userId;
      const { ganadorPts, rangoPts, total } = calcularPuntosNfl(p, pred);
      puntos.set(userId, (puntos.get(userId) ?? 0) + total);
      return [userId, {
        lleno: Boolean(pred?.clasificado_pred && pred.como_termina_pred),
        ganador: visible ? pred?.clasificado_pred ?? null : null,
        rango: visible ? pred?.como_termina_pred ?? null : null,
        ganadorPts,
        rangoPts,
        total,
      }];
    }));

    return {
      ...p,
      logo_local: LOGOS.get(p.equipo_local) ?? null,
      logo_visitante: LOGOS.get(p.equipo_visitante) ?? null,
      cerrado,
      esFinal,
      marcador: esFinal && p.goles_local != null && p.goles_visitante != null
        ? `${p.goles_local}-${p.goles_visitante}`
        : null,
      ganador,
      rangoFinal,
      picks,
    };
  });

  const superBowl = listaPartidos.find(p => p.grupo === 'SB');
  const campeonReal = superBowl ? calcularPuntosNfl(superBowl, null).ganador : null;

  const participantes = userIds.map(userId => {
    const jugador = jugMap.get(userId);
    const pick = pickDe.get(userId) ?? null;
    const campeonPts = campeonReal && pick === campeonReal ? NFL_BONO_CAMPEON : 0;
    const puntosPartidos = puntos.get(userId) ?? 0;
    return {
      user_id: userId,
      nombre: jugador?.apodo || jugador?.nombre || 'Jugador',
      pagado: participaciones.some(p => p.user_id === userId && p.pagado === true),
      puntosPartidos,
      puntos: puntosPartidos + campeonPts,
      campeon: pick,
      campeonElegido: pick !== null,
      campeonPts,
    };
  });

  participantes.sort((a, b) =>
    Number(b.pagado) - Number(a.pagado) || b.puntos - a.puntos || a.nombre.localeCompare(b.nombre));

  return { partidos, participantes, campeonReal, eliminadosPlayoffs: Array.from(eliminados) };
}

export type TablaNfl = ReturnType<typeof armarTablaNfl>;
