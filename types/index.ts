export type EstadoPartido = 'pendiente' | 'en_curso' | 'finalizado';
export type RolJugador = 'jugador' | 'admin';

export interface Partido {
  id: string;
  jornada: number;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  bandera_local: string | null;
  bandera_visitante: string | null;
  goles_local: number | null;
  goles_visitante: number | null;
  fecha_hora: string;
  estado: EstadoPartido;
  clasificado?: string | null;
  como_termino?: string | null;
  es_vuelta?: boolean | null;
  marcador_penales?: string | null;
  marcador_tiempo_extra?: string | null;
  estadio?: string | null;
  ciudad?: string | null;
  pais_sede?: string | null;
  tv_abierta?: string | null;
  tv_paga?: string | null;
  streaming?: string | null;
  liga?: string | null;
  marcador_url?: string | null;
  api_fixture_id?: number | null;
  goles_local_vivo?: number | null;
  goles_visitante_vivo?: number | null;
  minuto_en_vivo?: number | null;
  minuto_extra_vivo?: number | null;
  estado_vivo?: string | null;
  vivo_actualizado?: string | null;
  auto_resultado?: string | null;
  auto_nota?: string | null;
}

export interface Prediccion {
  id: string;
  user_id: string;
  partido_id: string;
  goles_local_pred: number;
  goles_visitante_pred: number;
  puntos_ganados: number;
  quiniela_extra_id?: string | null;
  clasificado_pred?: string | null;
  como_termina_pred?: string | null;
  publicado?: boolean;
  created_at: string;
  updated_at: string;
  partido?: Partido;
}

export interface DraftPrediccion {
  goles_local_pred: number;
  goles_visitante_pred: number;
  puntos_ganados: number;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
}

export interface Jugador {
  id: string;
  nombre: string;
  apodo: string | null;
  email: string;
  rol: RolJugador;
  avatar_url: string | null;
  creditos: number;
  created_at: string;
  last_seen?: string | null;
  ultima_pagina?: string | null;
  referencia_admin?: string | null;
  quiniela_nombre?: string | null;
  campeon_pick?: string | null;
  badge_ultimo?: string | null;
  badge_campeon?: string | null;
}

export interface Pago {
  id: string;
  user_id: string;
  creditos: number;
  monto: number;
  concepto: string | null;
  activado_por: string | null;
  created_at: string;
}

export interface Ranking {
  id: string;
  user_id: string;
  jornada: number | null;
  puntos_total: number;
  exactos: number;
  updated_at: string;
  jugador?: Jugador;
}

export interface Pozo {
  id: string;
  jornada: number;
  total_mxn: number;
  participantes: number;
  ganador_id: string | null;
  ganador_nombre: string | null;
  estado: 'abierto' | 'cerrado' | 'pagado';
  created_at: string;
}

export interface Participacion {
  id: string;
  user_id: string;
  jornada: number;
  pagado: boolean;
  monto: number;
  predicciones_completas: boolean;
  publicado: boolean;
  quiniela_extra_id?: string | null;
  created_at: string;
  pagado_at?: string | null;
  jugador?: Jugador;
}

export interface PrediccionConPartido extends Prediccion {
  partido: Partido;
}

export interface RankingConJugador extends Ranking {
  jugador: Jugador;
}
