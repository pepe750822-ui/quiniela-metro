// Solo servidor: consulta las dos fuentes y aplica lo que decide lib/nflAuto.ts.
import { NFL_JORNADA, NFL_RONDAS, NFL_TEMPORADA } from './nfl';
import {
  SEGUNDA_FUENTE, SEMANAS_ESPN, decidirResultadoNfl, leerEspn, leerNflverse, planearCruces,
  type FilaNfl, type JuegoFuente,
} from './nflAuto';
import { recalcularPuntosNfl } from './nflPuntosServer';
import { NFL_SCOREBOARD_SEASON, NFL_SCOREBOARD_URL } from './nflSchedule';
import { clienteServicio } from './nflSiembraServer';

const NFLVERSE_URL = 'https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv';
const MIN_DESDE_INICIO_MS = 100 * 60_000;
const COLS = 'id, grupo, equipo_local, equipo_visitante, fecha_hora, estado, auto_resultado, auto_nota';

export interface ResumenNflAuto {
  ok: boolean;
  dry: boolean;
  simulacion?: number;
  /** Juegos de playoffs que trajo cada fuente; null si no respondió. */
  fuentes: Record<string, number | null>;
  cruces: string[];
  resultados: { partido: string; accion: 'registrar' | 'esperar' | 'revisar'; nota: string }[];
  esperas: string[];
  avisos: string[];
}

async function pedir(url: string): Promise<Response> {
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
    headers: { 'User-Agent': 'QuinielaMetro/1.0 (NFL)' },
  });
  if (!res.ok) throw new Error(`${new URL(url).hostname} respondió ${res.status}`);
  return res;
}

async function traerFuentes(temporada: number) {
  const [espn, segunda] = await Promise.allSettled([
    Promise.all(SEMANAS_ESPN.map(async semana =>
      leerEspn(await (await pedir(`${NFL_SCOREBOARD_URL}?dates=${temporada}&seasontype=3&week=${semana}`)).json(), semana),
    )).then(r => r.flat()),
    pedir(NFLVERSE_URL).then(r => r.text()).then(csv => leerNflverse(csv, temporada)),
  ]);
  for (const r of [espn, segunda]) if (r.status === 'rejected') console.warn('[nfl auto]', r.reason);
  const juegos = (r: PromiseSettledResult<JuegoFuente[]>) => (r.status === 'fulfilled' ? r.value : null);
  return { espn: juegos(espn), segunda: juegos(segunda) };
}

const nombreFila = (f: FilaNfl) => `${f.equipo_visitante} en ${f.equipo_local}`;

const vacio = (dry: boolean): ResumenNflAuto => ({
  ok: true, dry, fuentes: {}, cruces: [], resultados: [], esperas: [], avisos: [],
});

function anotarFuentes(resumen: ResumenNflAuto, f: Awaited<ReturnType<typeof traerFuentes>>) {
  resumen.fuentes = { ESPN: f.espn?.length ?? null, [SEGUNDA_FUENTE]: f.segunda?.length ?? null };
  for (const [nombre, n] of Object.entries(resumen.fuentes)) {
    if (n === null) resumen.avisos.push(`${nombre} no respondió; se vuelve a intentar solo.`);
  }
}

const listaParaResultado = (f: FilaNfl, ahora: number) =>
  ['pendiente', 'en_curso'].includes(f.estado)
  && (f.auto_resultado === null || f.auto_resultado === 'revisar')
  && new Date(f.fecha_hora).getTime() <= ahora - MIN_DESDE_INICIO_MS;

/**
 * Llena equipos y horarios, y registra resultados. Nunca toca pagos, pozo,
 * campeones ni los pronósticos (salvo puntos_ganados al recalcular).
 * `soloSiHayResultados`: sale sin consultar fuentes si ningún partido espera resultado.
 */
export async function correrNflAuto(
  { dry, soloSiHayResultados = false }: { dry: boolean; soloSiHayResultados?: boolean },
): Promise<ResumenNflAuto> {
  const supabase = clienteServicio();
  const ahora = Date.now();
  const ahoraIso = new Date(ahora).toISOString();
  const resumen = vacio(dry);

  const { data, error } = await supabase
    .from('quiniela_partidos')
    .select(COLS)
    .eq('temporada', NFL_TEMPORADA)
    .eq('jornada', NFL_JORNADA)
    .order('fecha_hora');
  if (error) throw new Error(error.message);
  const filas = (data ?? []) as FilaNfl[];

  const porRegistrar = filas.filter(f => listaParaResultado(f, ahora));
  if (soloSiHayResultados && porRegistrar.length === 0) return resumen;

  let recalcular = !soloSiHayResultados && filas.some(f => f.estado === 'finalizado');

  if (filas.some(f => f.estado !== 'finalizado')) {
    const fuentes = await traerFuentes(NFL_SCOREBOARD_SEASON);
    anotarFuentes(resumen, fuentes);
    const espn = fuentes.espn ?? [];
    const segunda = fuentes.segunda ?? [];

    for (const fila of porRegistrar) {
      const d = decidirResultadoNfl(fila, espn, segunda, ahora);
      resumen.resultados.push({ partido: nombreFila(fila), accion: d.accion, nota: d.nota });
      if (dry || (d.accion !== 'registrar' && d.nota === fila.auto_nota)) continue;
      const { data: escritas, error: fallo } = await supabase
        .from('quiniela_partidos')
        .update({
          ...(d.accion === 'registrar' ? { ...d.update, auto_resultado: 'registrado' } : {}),
          ...(d.accion === 'revisar' ? { auto_resultado: 'revisar' } : {}),
          auto_nota: d.nota,
          auto_revisado: ahoraIso,
        })
        .eq('id', fila.id)
        .eq('equipo_local', fila.equipo_local)
        .eq('equipo_visitante', fila.equipo_visitante)
        .in('estado', ['pendiente', 'en_curso'])
        .select('id');
      if (fallo) {
        resumen.ok = false;
        resumen.avisos.push(`${nombreFila(fila)}: no se pudo guardar (${fallo.message}).`);
      } else if (d.accion === 'registrar' && escritas?.length) {
        recalcular = true;
        console.log(`[nfl auto] ${nombreFila(fila)}: ${d.nota}`);
      }
    }

    // Sin alguna de las dos fuentes no hay con qué comparar.
    if (fuentes.espn && fuentes.segunda) {
      const plan = planearCruces(filas, espn, segunda, ahora);
      resumen.avisos.push(...plan.avisos);
      resumen.esperas.push(...plan.esperas);
      for (const c of plan.cambios) {
        if (!dry) {
          const { data: escritas, error: fallo } = await supabase
            .from('quiniela_partidos')
            .update({ ...c.update, auto_revisado: ahoraIso })
            .eq('id', c.id)
            .eq('estado', 'pendiente')
            .eq('equipo_local', c.previo.equipo_local)
            .eq('equipo_visitante', c.previo.equipo_visitante)
            .eq('fecha_hora', c.previo.fecha_hora)
            .select('id');
          if (fallo || !escritas?.length) {
            resumen.ok = resumen.ok && !fallo;
            resumen.avisos.push(`${c.texto}: no se guardó (${fallo?.message ?? 'cambió mientras se revisaba'}).`);
            continue;
          }
          console.log(`[nfl auto] cruce ${c.texto}`);
        }
        resumen.cruces.push(c.texto);
      }
    }
  }

  if (recalcular && !dry) {
    // El trigger de fútbol pone puntos con su propia regla: el recálculo no se puede quedar a medias.
    for (let intento = 1; ; intento++) {
      try {
        await recalcularPuntosNfl(supabase);
        break;
      } catch (e) {
        if (intento < 3) continue;
        console.error('[nfl auto] recálculo falló', e);
        resumen.ok = false;
        resumen.avisos.push('Falló el recálculo de puntos: toca «Recalcular puntos».');
        break;
      }
    }
  }
  return resumen;
}

/** Repite unos playoffs ya jugados con las fuentes reales. No lee ni escribe la base. */
export async function simularNflAuto(temporada: number): Promise<ResumenNflAuto> {
  const resumen: ResumenNflAuto = { ...vacio(true), simulacion: temporada };
  const fuentes = await traerFuentes(temporada);
  anotarFuentes(resumen, fuentes);
  if (!fuentes.espn || !fuentes.segunda) return { ...resumen, ok: false };

  const inicio = Date.UTC(temporada + 1, 0, 1);
  const lugares: FilaNfl[] = NFL_RONDAS.flatMap((r, i) =>
    Array.from({ length: r.partidos }, (_, n) => ({
      id: `${r.id}-${n}`,
      grupo: r.id,
      equipo_local: 'Por definir A',
      equipo_visitante: 'Por definir B',
      fecha_hora: new Date(inicio + (10 + i * 7) * 86400_000 + n * 3600_000).toISOString(),
      estado: 'pendiente',
      auto_resultado: null,
      auto_nota: null,
    })));

  // Antes del primer juego: las fuentes todavía sin marcador.
  const sinJugar = (juegos: JuegoFuente[]) =>
    juegos.map(j => ({ ...j, estado: 'pre' as const, golesLocal: null, golesVisitante: null }));
  const plan = planearCruces(lugares, sinJugar(fuentes.espn), sinJugar(fuentes.segunda), inicio);
  resumen.cruces = plan.cambios.map(c => c.texto);
  resumen.avisos.push(...plan.avisos);
  resumen.esperas = plan.esperas;

  const llenas = lugares
    .map(f => ({ ...f, ...plan.cambios.find(c => c.id === f.id)?.update }))
    .sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora));
  for (const f of llenas) {
    const d = decidirResultadoNfl(f, fuentes.espn, fuentes.segunda, new Date(f.fecha_hora).getTime() + 4 * 3600_000);
    resumen.resultados.push({ partido: nombreFila(f), accion: d.accion, nota: d.nota });
  }
  return resumen;
}
