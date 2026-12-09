// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck -- imports con extensión .ts para node --experimental-strip-types
// Pruebas rápidas de decidirResultado. Ejecutar: node --experimental-strip-types scripts/probar-registro-auto.ts
import { decidirResultado, type EntradaDecision } from '../lib/registroAuto.ts';
import type { PartidoFuente } from '../lib/envivo.ts';

const T0 = Date.parse('2026-12-09T20:00:00Z');
const H = 3600_000;

const ev = (gl: number | null, gv: number | null, corto = 'FT', fase: PartidoFuente['fase'] = 'post'): PartidoFuente => ({
  id: 1, fecha: new Date(T0).toISOString(), local: ['x'], visitante: ['y'], abrevLocal: '', abrevVisitante: '',
  golesLocal: gl, golesVisitante: gv, estadoCorto: corto, minuto: null, extra: null, fase,
});
const fila = (o: Partial<EntradaDecision['partido']> = {}) => ({
  id: 'p1', jornada: 3, grupo: 'LMX', es_vuelta: false, equipo_local: 'A', equipo_visitante: 'B',
  fecha_hora: new Date(T0).toISOString(), estado: 'pendiente', ...o,
});
const base = (o: Partial<EntradaDecision> = {}): EntradaDecision => ({
  partido: fila(), espn: { evento: ev(1, 2), invertido: false },
  secundarias: [{ nombre: 'Sofascore', evento: ev(1, 2), invertido: false }, { nombre: 'LiveScore', evento: null, invertido: false }],
  ida: null, clasificadosPred: [], ahora: T0 + 2 * H, ...o,
});

let fallos = 0;
function ok(nombre: string, cond: boolean, extra?: unknown) {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${nombre}`);
  if (!cond) { fallos++; console.log('     ', JSON.stringify(extra)); }
}

let d = decidirResultado(base());
ok('FT coincide → registrar', d.accion === 'registrar' && d.update.goles_local === 1 && d.update.goles_visitante === 2 && d.update.estado === 'finalizado' && !('como_termino' in d.update), d);
d = decidirResultado(base({ partido: fila({ jornada: 5 }) }));
ok('jornada>=5 → como_termino reglamentario', d.accion === 'registrar' && d.update.como_termino === 'reglamentario', d);
d = decidirResultado(base({ secundarias: [{ nombre: 'Sofascore', evento: ev(1, 1), invertido: false }] }));
ok('desacuerdo → revisar', d.accion === 'revisar' && d.nota.includes('ESPN 1-2') && d.nota.includes('Sofascore 1-1'), d);
d = decidirResultado(base({ espn: { evento: ev(1, 1, 'AET'), invertido: false } }));
ok('ESPN AET → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ secundarias: [{ nombre: 'LiveScore', evento: ev(1, 2, 'AET'), invertido: false }] }));
ok('secundaria AET vs ESPN FT → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ secundarias: [{ nombre: 'Sofascore', evento: null, invertido: false }] }));
ok('secundaria sin datos <4h → esperar', d.accion === 'esperar', d);
d = decidirResultado(base({ secundarias: [{ nombre: 'Sofascore', evento: null, invertido: false }], ahora: T0 + 5 * H }));
ok('secundaria sin datos >4h → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ espn: null }));
ok('ESPN ausente <4h → esperar', d.accion === 'esperar', d);
d = decidirResultado(base({ espn: null, ahora: T0 + 5 * H }));
ok('ESPN ausente >4h → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ espn: { evento: ev(0, 0, 'NS', 'pre'), invertido: false } }));
ok('ESPN no terminado → esperar', d.accion === 'esperar', d);
d = decidirResultado(base({ espn: { evento: ev(null, null, 'PST'), invertido: false } }));
ok('ESPN PST → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ partido: fila({ equipo_local: 'Toluca o Palmeiras' }) }));
ok('placeholder <4h → esperar', d.accion === 'esperar', d);
d = decidirResultado(base({ partido: fila({ equipo_local: 'Toluca o Palmeiras' }), ahora: T0 + 5 * H }));
ok('placeholder >4h → revisar', d.accion === 'revisar', d);

const fifa = fila({ grupo: 'FIFA', es_vuelta: true, jornada: 1, equipo_local: 'Toluca', equipo_visitante: 'Palmeiras' });
d = decidirResultado(base({ partido: fifa }));
ok('FIFA 1-2 → clasificado Palmeiras', d.accion === 'registrar' && d.update.clasificado === 'Palmeiras' && d.update.como_termino === undefined, d);
d = decidirResultado(base({ partido: { ...fifa, jornada: 6 } }));
ok('FIFA jornada>=5 → como_termino', d.accion === 'registrar' && d.update.como_termino === 'reglamentario', d);
d = decidirResultado(base({
  partido: fifa, espn: { evento: ev(1, 1), invertido: false }, secundarias: [{ nombre: 'Sofascore', evento: ev(1, 1), invertido: false }],
}));
ok('FIFA empate → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ partido: fifa, clasificadosPred: ['Toluca', 'Chivas'] }));
ok('clasificadosPred sin coincidencia → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ partido: fifa, clasificadosPred: ['Palmeiras'] }));
ok('clasificadosPred coincide → registrar', d.accion === 'registrar', d);

// LIGUILLA: ida América 2-0 Chivas ; vuelta Chivas (local) vs América, 2-2 → pasa América
const lig = fila({ grupo: 'LIGUILLA', es_vuelta: true, jornada: 17, equipo_local: 'Chivas', equipo_visitante: 'América' });
const ida = { equipo_local: 'América', equipo_visitante: 'Chivas', goles_local: 2, goles_visitante: 0 };
const dos = { espn: { evento: ev(2, 2), invertido: false }, secundarias: [{ nombre: 'LiveScore', evento: ev(2, 2), invertido: false }] };
d = decidirResultado(base({ partido: lig, ida, ...dos }));
ok('LIGUILLA ida 2-0, vuelta 2-2 → América, sin como_termino', d.accion === 'registrar' && d.update.clasificado === 'América' && d.update.como_termino === undefined, d);
d = decidirResultado(base({ partido: lig, ida: { ...ida, goles_local: 1, goles_visitante: 1 }, ...dos }));
ok('LIGUILLA global empatado → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ partido: lig, ida: null, ...dos }));
ok('LIGUILLA sin ida → revisar', d.accion === 'revisar', d);
d = decidirResultado(base({ partido: lig, ida: { ...ida, equipo_local: 'Pumas' }, ...dos }));
ok('LIGUILLA ida con equipos distintos → revisar', d.accion === 'revisar', d);

// Orientación invertida: la fuente lista al revés (su local = nuestro visitante)
d = decidirResultado(base({
  espn: { evento: ev(2, 1), invertido: true },
  secundarias: [{ nombre: 'Sofascore', evento: ev(2, 1), invertido: true }],
}));
ok('invertido → goles intercambiados', d.accion === 'registrar' && d.update.goles_local === 1 && d.update.goles_visitante === 2, d);
d = decidirResultado(base({ secundarias: [{ nombre: 'Sofascore', evento: ev(2, 1), invertido: false }] }));
ok('orientación distinta entre fuentes → revisar', d.accion === 'revisar', d);

console.log(fallos === 0 ? '\nTodo OK' : `\n${fallos} fallo(s)`);
process.exit(fallos === 0 ? 0 : 1);
