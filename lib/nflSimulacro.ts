// Datos inventados en memoria para revisar la Tabla completa NFL en vistas previas. No toca la base.
import { getRangoDiferencia, NFL_RANGOS, type NflRondaId } from '@/lib/nfl';
import type { NflConferenciaId, NflStandingEquipo, NflStandingsRespuesta } from '@/lib/nflStandings';
import { armarTablaNfl, type PartidoNfl, type PredNfl } from '@/lib/nflTabla';

export type ModoSimulacro = 'medio' | 'final';

// Quién gana (el mejor o el peor sembrado), sus puntos y los del perdedor. Primero AFC, luego NFC.
type Resultado = ['mejor' | 'peor', number, number];
const COMODIN: Resultado[][] = [
  [['mejor', 24, 14], ['peor', 23, 20], ['peor', 34, 17]],
  [['mejor', 27, 24], ['peor', 31, 13], ['peor', 30, 21]],
];
const DIVISIONAL: Resultado[][] = [
  [['mejor', 31, 17], ['peor', 23, 20]],
  [['mejor', 28, 10], ['peor', 27, 24]],
];
const CONFERENCIA: Resultado[] = [['mejor', 27, 24], ['mejor', 34, 20]];
const SUPER_BOWL: Resultado = ['mejor', 27, 23]; // "mejor" es el de la NFC

// Un código por partido: 2 ganador y rango, 1 solo ganador, 0 rango sin ganador, x nada.
const JUGADORES: { letra: string; pagado: boolean; campeon: [NflConferenciaId, number]; codigos: string }[] = [
  { letra: 'A', pagado: true, campeon: ['NFC', 1], codigos: '210121' + '1202' + '10' + '2' },
  { letra: 'B', pagado: true, campeon: ['AFC', 1], codigos: '222121' + '2121' + '11' + '0' },
  { letra: 'C', pagado: true, campeon: ['NFC', 1], codigos: '120212' + '1x21' + '01' + '2' },
  { letra: 'D', pagado: true, campeon: ['AFC', 5], codigos: '02x121' + '2010' + '12' + '1' },
  { letra: 'E', pagado: false, campeon: ['NFC', 5], codigos: '1102x0' + '21x1' + '20' + '1' },
];

// Fechas fijas en el orden de los 13 partidos.
const FECHAS = [
  '16T21:30', '17T01:00', '17T18:00', '17T21:30', '18T01:00', '18T21:00',
  '23T21:30', '24T01:00', '24T20:00', '24T23:30',
  '31T20:00', '31T23:30',
].map(f => `2027-01-${f}:00Z`).concat('2027-02-14T23:30:00Z');

/** Los cruces salen de la siembra; marcadores, jugadores y pronósticos son inventados. */
export function simularTablaNfl(modo: ModoSimulacro, siembra: NflStandingsRespuesta) {
  const jugados = modo === 'final' ? FECHAS.length : 6;
  const partidos: PartidoNfl[] = [];
  const marcadores: [number, number][] = [];

  // Agrega el partido (local el mejor sembrado) y devuelve a quien lo gana.
  const jugar = (grupo: NflRondaId, mejor: NflStandingEquipo, peor: NflStandingEquipo, [gana, pg, pp]: Resultado) => {
    const i = partidos.length;
    const final = i < jugados;
    const [gl, gv] = gana === 'mejor' ? [pg, pp] : [pp, pg];
    marcadores.push([gl, gv]);
    partidos.push({
      id: `sim-${i + 1}`,
      grupo,
      equipo_local: mejor.nombre,
      equipo_visitante: peor.nombre,
      goles_local: final ? gl : null,
      goles_visitante: final ? gv : null,
      estado: final ? 'finalizado' : 'pendiente',
      clasificado: null,
      fecha_hora: FECHAS[i],
    });
    return gana === 'mejor' ? mejor : peor;
  };

  const equipo = (conf: NflConferenciaId, semilla: number) =>
    siembra.conferencias.find(c => c.id === conf)!.equipos.find(e => e.posicion === semilla)!;
  const confs: NflConferenciaId[] = ['AFC', 'NFC'];

  const comodin = confs.map((conf, c) => ([[2, 7], [3, 6], [4, 5]] as const).map(
    ([alta, baja], i) => jugar('WC', equipo(conf, alta), equipo(conf, baja), COMODIN[c][i])));
  // Se vuelve a sembrar: la 1 contra el peor que siga vivo y los otros dos entre sí.
  const divisional = confs.map((conf, c) => {
    const [a, b, peor] = [...comodin[c]].sort((x, y) => x.posicion - y.posicion);
    return [
      jugar('DIV', equipo(conf, 1), peor, DIVISIONAL[c][0]),
      jugar('DIV', a, b, DIVISIONAL[c][1]),
    ];
  });
  const [afc, nfc] = divisional.map((vivos, c) => {
    const [a, b] = [...vivos].sort((x, y) => x.posicion - y.posicion);
    return jugar('CONF', a, b, CONFERENCIA[c]);
  });
  jugar('SB', nfc, afc, SUPER_BOWL);

  const predicciones: PredNfl[] = JUGADORES.flatMap(j => partidos.map((p, i) => {
    const codigo = j.codigos[i];
    const [gl, gv] = marcadores[i];
    const [ganador, perdedor] = gl > gv
      ? [p.equipo_local, p.equipo_visitante]
      : [p.equipo_visitante, p.equipo_local];
    const rango = getRangoDiferencia(gl, gv)!;
    return {
      user_id: `sim-${j.letra}`,
      partido_id: p.id,
      clasificado_pred: codigo === '2' || codigo === '1' ? ganador : perdedor,
      como_termina_pred: codigo === '2' || codigo === '0' ? rango : NFL_RANGOS.find(r => r !== rango)!,
    };
  }));

  const tabla = armarTablaNfl({
    participaciones: JUGADORES.map(j => ({ user_id: `sim-${j.letra}`, pagado: j.pagado })),
    partidos,
    predicciones,
    picksCampeon: JUGADORES.map(j => ({ user_id: `sim-${j.letra}`, equipo: equipo(...j.campeon).nombre })),
    jugadores: JUGADORES.map(j => ({ id: `sim-${j.letra}`, nombre: `Ejemplo ${j.letra}`, apodo: null })),
    solicitante: null,
    ahora: Date.parse(modo === 'final' ? '2027-02-15T12:00:00Z' : '2027-01-19T12:00:00Z'),
  });

  // Son datos inventados: también se muestran los pronósticos de partidos abiertos.
  for (const pred of predicciones) {
    const pick = tabla.partidos.find(p => p.id === pred.partido_id)!.picks[pred.user_id];
    pick.ganador = pred.clasificado_pred;
    pick.rango = pred.como_termina_pred;
  }
  return tabla;
}
