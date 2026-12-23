// Datos inventados en memoria para revisar la Tabla completa NFL en vistas previas. No toca la base.
import { getRangoDiferencia, NFL_RANGOS, type NflRondaId } from '@/lib/nfl';
import { armarTablaNfl, type PartidoNfl, type PredNfl } from '@/lib/nflTabla';

// Ronda, local, visitante, marcador final. Cada ronda la juegan los ganadores de la anterior.
const JUEGOS: [NflRondaId, string, string, number, number][] = [
  ['WC', 'Denver Broncos', 'New England Patriots', 24, 14],
  ['WC', 'Jacksonville Jaguars', 'Pittsburgh Steelers', 20, 23],
  ['WC', 'Cincinnati Bengals', 'Kansas City Chiefs', 17, 34],
  ['WC', 'Chicago Bears', 'Seattle Seahawks', 27, 24],
  ['WC', 'New York Giants', 'Minnesota Vikings', 13, 31],
  ['WC', 'Carolina Panthers', 'Detroit Lions', 21, 30],
  ['DIV', 'Buffalo Bills', 'Pittsburgh Steelers', 31, 17],
  ['DIV', 'Denver Broncos', 'Kansas City Chiefs', 20, 23],
  ['DIV', 'San Francisco 49ers', 'Minnesota Vikings', 28, 10],
  ['DIV', 'Chicago Bears', 'Detroit Lions', 24, 27],
  ['CONF', 'Buffalo Bills', 'Kansas City Chiefs', 27, 24],
  ['CONF', 'San Francisco 49ers', 'Detroit Lions', 34, 20],
  ['SB', 'San Francisco 49ers', 'Buffalo Bills', 27, 23],
];

// Un código por partido: 2 ganador y rango, 1 solo ganador, 0 rango sin ganador, x nada, - sin llenar.
const JUGADORES = [
  { letra: 'A', pagado: true, campeon: 'San Francisco 49ers', codigos: '210-21' + '1202' + '10' + '2' },
  { letra: 'B', pagado: true, campeon: 'Buffalo Bills', codigos: '222121' + '2121' + '11' + '0' },
  { letra: 'C', pagado: true, campeon: 'San Francisco 49ers', codigos: '120212' + '1x21' + '01' + '2' },
  { letra: 'D', pagado: true, campeon: 'Kansas City Chiefs', codigos: '02x121' + '2010' + '12' + '1' },
  { letra: 'E', pagado: false, campeon: 'Detroit Lions', codigos: '1102x0' + '21x1' + '20' + '1' },
];

const DIA = 86_400_000;

export function simularTablaNfl(modo: 'medio' | 'final') {
  const ahora = Date.now();
  const jugados = modo === 'final' ? JUEGOS.length : 6;

  const partidos: PartidoNfl[] = JUEGOS.map(([grupo, local, visitante, gl, gv], i) => {
    const final = i < jugados;
    const definido = final || grupo === 'DIV';
    return {
      id: `sim-${i + 1}`,
      grupo,
      equipo_local: definido ? local : 'Por definir A',
      equipo_visitante: definido ? visitante : 'Por definir B',
      goles_local: final ? gl : null,
      goles_visitante: final ? gv : null,
      estado: final ? 'finalizado' : 'pendiente',
      clasificado: null,
      fecha_hora: new Date(ahora + (final ? i - JUEGOS.length : i + 1) * DIA).toISOString(),
    };
  });

  const predicciones: PredNfl[] = JUGADORES.flatMap(j => JUEGOS.flatMap(([, local, visitante, gl, gv], i) => {
    const codigo = j.codigos[i];
    if (codigo === '-' || partidos[i].equipo_local !== local) return [];
    const [ganador, perdedor] = gl > gv ? [local, visitante] : [visitante, local];
    const rango = getRangoDiferencia(gl, gv)!;
    return [{
      user_id: `sim-${j.letra}`,
      partido_id: `sim-${i + 1}`,
      clasificado_pred: codigo === '2' || codigo === '1' ? ganador : perdedor,
      como_termina_pred: codigo === '2' || codigo === '0' ? rango : NFL_RANGOS.find(r => r !== rango)!,
    }];
  }));

  return armarTablaNfl({
    participaciones: JUGADORES.map(j => ({ user_id: `sim-${j.letra}`, pagado: j.pagado })),
    partidos,
    predicciones,
    picksCampeon: JUGADORES.map(j => ({ user_id: `sim-${j.letra}`, equipo: j.campeon })),
    jugadores: JUGADORES.map(j => ({ id: `sim-${j.letra}`, nombre: `Ejemplo ${j.letra}`, apodo: null })),
    solicitante: null,
    ahora,
  });
}
