// NFL Playoffs 2026-27 — vista previa.
//
// Los equipos se definen cuando termina la temporada regular (enero de 2027),
// por eso los 13 partidos se muestran como "Por definir". Las fechas son las
// de ronda publicadas por la NFL. Cuando se apruebe el flujo completo, esta
// data se moverá a quiniela_partidos con temporada = NFL_TEMPORADA.

export const NFL_TEMPORADA = 'nfl2026';
export const NFL_CUOTA = 100;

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

export const NFL_REGLAS = [
  { puntos: '+1', titulo: 'Ganador',  detalle: 'Quién gana el partido.' },
  { puntos: '+1', titulo: 'Rango',    detalle: 'Diferencia: 1-7, 8-14 o 15+.' },
  { puntos: '+3', titulo: 'Campeón',  detalle: 'Un pick antes del playoff.' },
] as const;

export const NFL_NOTA_TIEMPO_EXTRA =
  'cuenta para el marcador final. El ganador y el rango se calculan con ese resultado.';

export const NFL_NOTA_VISTA_PREVIA =
  'Los pronósticos se abrirán cuando se publiquen los equipos. Esta vista previa no recibe pronósticos ni pagos.';

export const NFL_NOTA_POZO =
  'lo que se junte con las entradas de $100 por jugador.';
