// Regla única de puntos NFL: +1 ganador y +1 rango, el rango solo si acertó el ganador.
import { getRangoDiferencia, type NflRango } from './nfl';

export interface PartidoPuntuable {
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  estado: string;
  clasificado: string | null;
}

export interface PronosticoNfl {
  clasificado_pred: string | null;
  como_termina_pred: string | null;
}

export interface PuntosNfl {
  ganadorPts: number;
  rangoPts: number;
  total: number;
  ganador: string | null;
  rangoFinal: NflRango | null;
}

export function calcularPuntosNfl(
  partido: PartidoPuntuable,
  pred: PronosticoNfl | null | undefined,
): PuntosNfl {
  const { goles_local: gl, goles_visitante: gv } = partido;
  if (partido.estado !== 'finalizado' || gl == null || gv == null) {
    return { ganadorPts: 0, rangoPts: 0, total: 0, ganador: null, rangoFinal: null };
  }
  const ganador = gl > gv ? partido.equipo_local
    : gv > gl ? partido.equipo_visitante
    : partido.clasificado;
  const rangoFinal = getRangoDiferencia(gl, gv);
  const ganadorPts = ganador && pred?.clasificado_pred === ganador ? 1 : 0;
  const rangoPts = ganadorPts && rangoFinal && pred?.como_termina_pred === rangoFinal ? 1 : 0;
  return { ganadorPts, rangoPts, total: ganadorPts + rangoPts, ganador, rangoFinal };
}
