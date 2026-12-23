// «Si acabara hoy»: partidos reales terminados + supuestos, con jugadores inventados. No toca la base.
import { getRangoDiferencia, NFL_RANGOS, NFL_TOTAL_PARTIDOS, type NflRondaId } from '@/lib/nfl';
import { calcularPuntosNfl } from '@/lib/nflPuntos';
import type { NflConferenciaId, NflStandingEquipo, NflStandingsRespuesta } from '@/lib/nflStandings';
import { armarTablaNfl, type PartidoNfl, type PredNfl } from '@/lib/nflTabla';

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

const RONDAS: NflRondaId[] = ['WC', 'DIV', 'CONF', 'SB'];
const CONFS: NflConferenciaId[] = ['AFC', 'NFC'];
// Cruces por conferencia (el SB es uno solo) y posición del primer código de cada ronda.
const CRUCES: Record<NflRondaId, number> = { WC: 3, DIV: 2, CONF: 1, SB: 1 };
const INICIO: Record<NflRondaId, number> = { WC: 0, DIV: 6, CONF: 10, SB: 12 };

const porDefinir = (nombre: string) => !nombre || nombre.trim().toLowerCase().startsWith('por definir');
const porFecha = (a: PartidoNfl, b: PartidoNfl) => Date.parse(a.fecha_hora) - Date.parse(b.fecha_hora);
const porRonda = (a: PartidoNfl, b: PartidoNfl) =>
  RONDAS.indexOf(a.grupo as NflRondaId) - RONDAS.indexOf(b.grupo as NflRondaId) || porFecha(a, b);

interface Cruce {
  fila: PartidoNfl;
  equipos: NflStandingEquipo[]; // [mejor, peor]
}

/** Arma el cuadro: lo real terminado manda y lo demás se supone. */
export function simularTablaNfl(siembra: NflStandingsRespuesta, reales: PartidoNfl[]) {
  const todos = siembra.conferencias.flatMap(c => c.equipos);
  const porNombre = new Map(todos.map(e => [e.nombre, e]));
  const semilla = (conf: NflConferenciaId, n: number) => todos.find(e => e.conferencia === conf && e.posicion === n);

  const armados = new Map<string, {
    juego: PartidoNfl; codigo: number; real: boolean; enVivo: boolean;
    ganador: string; perdedor: string; rango: string;
  }>();

  // Equipos vivos por conferencia (en el SB, un solo grupo con los dos campeones).
  let vivos = CONFS.map(conf => [2, 3, 4, 5, 6, 7].flatMap(n => semilla(conf, n) ?? []));

  for (const ronda of RONDAS) {
    const k = CRUCES[ronda];
    const esSB = ronda === 'SB';
    // En el SB "mejor" es el de la NFC.
    const orden = (a: NflStandingEquipo, b: NflStandingEquipo) =>
      esSB ? (a.conferencia === 'NFC' ? -1 : 1) : a.posicion - b.posicion;
    const usados = new Set<string>();
    const cruces: Cruce[][] = vivos.map(() => []);
    const libres: PartidoNfl[] = [];

    for (const fila of reales.filter(p => p.grupo === ronda).sort(porFecha)) {
      if (porDefinir(fila.equipo_local) || porDefinir(fila.equipo_visitante)) {
        if (fila.estado !== 'finalizado') libres.push(fila);
        continue;
      }
      const local = porNombre.get(fila.equipo_local);
      const visitante = porNombre.get(fila.equipo_visitante);
      if (!local || !visitante || local === visitante) continue;
      if ((local.conferencia === visitante.conferencia) === esSB) continue;
      if (usados.has(local.nombre) || usados.has(visitante.nombre)) continue;
      const grupo = cruces[esSB ? 0 : CONFS.indexOf(local.conferencia)];
      if (grupo.length >= k) continue;
      usados.add(local.nombre).add(visitante.nombre);
      grupo.push({ fila, equipos: [local, visitante].sort(orden) });
    }

    // Los vivos que sobran se cruzan mejor contra peor en las filas «Por definir».
    vivos.forEach((equipos, g) => {
      if (equipos.length !== 2 * k) return;
      const sobran = equipos.filter(e => !usados.has(e.nombre)).sort(orden);
      while (cruces[g].length < k && sobran.length >= 2 && libres.length) {
        const mejor = sobran.shift()!;
        const peor = sobran.pop()!;
        cruces[g].push({
          fila: { ...libres.shift()!, equipo_local: mejor.nombre, equipo_visitante: peor.nombre },
          equipos: [mejor, peor],
        });
      }
    });

    const ganadores = cruces.map((grupo, g) => grupo
      .sort((a, b) => orden(a.equipos[0], b.equipos[0]))
      .flatMap(({ fila, equipos: [mejor, peor] }, i) => {
        const [gana, pg, pp] = ronda === 'WC' ? COMODIN[g][i]
          : ronda === 'DIV' ? DIVISIONAL[g][i]
          : ronda === 'CONF' ? CONFERENCIA[g]
          : SUPER_BOWL;
        const [ganador, perdedor] = gana === 'mejor' ? [mejor, peor] : [peor, mejor];
        const [gl, gv] = ganador.nombre === fila.equipo_local ? [pg, pp] : [pp, pg];
        const real = fila.estado === 'finalizado' && fila.goles_local != null && fila.goles_visitante != null;
        const juego = real
          ? fila
          : { ...fila, goles_local: gl, goles_visitante: gv, estado: 'finalizado', clasificado: null };
        armados.set(fila.id, {
          juego,
          codigo: INICIO[ronda] + g * k + i,
          real,
          enVivo: fila.estado === 'en_curso',
          ganador: ganador.nombre,
          perdedor: perdedor.nombre,
          rango: getRangoDiferencia(gl, gv)!,
        });
        const avanza = porNombre.get(calcularPuntosNfl(juego, null).ganador ?? '');
        return avanza ?? [];
      }));

    if (ronda === 'WC') vivos = CONFS.map((conf, c) => [...(semilla(conf, 1) ? [semilla(conf, 1)!] : []), ...ganadores[c]]);
    else if (ronda === 'CONF') vivos = [ganadores.flat()];
    else vivos = ganadores;
  }

  const filas = reales.filter(p => RONDAS.includes(p.grupo as NflRondaId)).sort(porFecha);
  const juegos = filas.map(p => armados.get(p.id)?.juego ?? {
    ...p,
    equipo_local: 'Por definir',
    equipo_visitante: 'Por definir',
    goles_local: null,
    goles_visitante: null,
    estado: 'pendiente',
    clasificado: null,
  });

  const predicciones: PredNfl[] = JUGADORES.flatMap(j => Array.from(armados, ([id, a]) => {
    const codigo = j.codigos[a.codigo];
    return {
      user_id: `sim-${j.letra}`,
      partido_id: id,
      clasificado_pred: codigo === '2' || codigo === '1' ? a.ganador : a.perdedor,
      como_termina_pred: codigo === '2' || codigo === '0' ? a.rango : NFL_RANGOS.find(r => r !== a.rango)!,
    };
  }));

  // Sin fecha límite: los jugadores son inventados y todo se puede ver.
  const tabla = armarTablaNfl({
    participaciones: JUGADORES.map(j => ({ user_id: `sim-${j.letra}`, pagado: j.pagado })),
    partidos: juegos,
    predicciones,
    picksCampeon: JUGADORES.flatMap(j => {
      const equipo = semilla(...j.campeon)?.nombre;
      return equipo ? [{ user_id: `sim-${j.letra}`, equipo }] : [];
    }),
    jugadores: JUGADORES.map(j => ({ id: `sim-${j.letra}`, nombre: `Ejemplo ${j.letra}`, apodo: null })),
    solicitante: null,
    ahora: Infinity,
  });

  const partidos = tabla.partidos.map(p => {
    const a = armados.get(p.id);
    const real = a?.real ?? false;
    const enVivo = !real && (a?.enVivo ?? false);
    return {
      ...p,
      estado: real ? 'finalizado' : enVivo ? 'en_curso' : 'pendiente',
      cerrado: Boolean(a),
      esFinal: real,
      supuesto: !real,
      enVivo,
    };
  });

  const superBowl = partidos.find(p => p.grupo === 'SB');
  const campeonSupuesto = superBowl?.supuesto ?? true;
  const participantes = tabla.participantes.map(u => {
    const suma = (supuesto: boolean) => partidos.reduce(
      (total, p) => total + (p.supuesto === supuesto ? p.picks[u.user_id].total : 0), 0);
    return { ...u, puntosPartidos: suma(false), puntosSupuestos: suma(true), campeonSupuesto };
  });

  const finalizados = partidos.filter(p => !p.supuesto).length;
  return { ...tabla, partidos, participantes, finalizados, terminado: finalizados === NFL_TOTAL_PARTIDOS };
}

export type TablaSimulacroNfl = ReturnType<typeof simularTablaNfl>;

/**
 * Solo vistas previas: da por terminados los primeros `n` partidos con marcadores
 * de prueba, para revisar cómo se mueve la tabla.
 */
export function avancePrueba(siembra: NflStandingsRespuesta, reales: PartidoNfl[], n: number) {
  let actuales = reales;
  for (let i = 0; i < n; i++) {
    const p = simularTablaNfl(siembra, actuales).partidos.sort(porRonda)[i];
    if (!p?.supuesto || p.goles_local == null || p.goles_visitante == null) continue;
    let [gl, gv] = [p.goles_local, p.goles_visitante];
    // Unos cambian de ganador, otros de diferencia y algunos salen como se supuso.
    if (i % 2 === 0) [gl, gv] = [gv, gl];
    else if (i % 4 === 1) [gl, gv] = gl > gv ? [gl + 10, gv] : [gl, gv + 10];
    actuales = actuales.map(f => f.id !== p.id ? f : {
      ...f,
      equipo_local: p.equipo_local,
      equipo_visitante: p.equipo_visitante,
      goles_local: gl,
      goles_visitante: gv,
      estado: 'finalizado',
      clasificado: null,
    });
  }
  return actuales;
}
