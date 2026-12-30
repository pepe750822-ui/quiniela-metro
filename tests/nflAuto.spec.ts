import { test, expect } from '@playwright/test';
import {
  decidirResultadoNfl, leerEspn, leerNflverse, planearCruces, type FilaNfl, type JuegoFuente,
} from '../lib/nflAuto';
import { nombrePartidoNfl } from '../lib/nflStandings';

// Partidos y marcadores INVENTADOS, solo para probar las reglas.
const H = 3600_000;
const T0 = '2027-01-16T21:30:00.000Z';
const t0 = Date.parse(T0);

const juego = (o: Partial<JuegoFuente> = {}): JuegoFuente => ({
  id: '1', ronda: 'WC', local: 'Chicago Bears', visitante: 'Detroit Lions', fecha: T0,
  estado: 'pre', golesLocal: null, golesVisitante: null, detalle: '', ...o,
});
const final = (gl: number, gv: number, o: Partial<JuegoFuente> = {}) =>
  juego({ estado: 'final', golesLocal: gl, golesVisitante: gv, ...o });
const fila = (o: Partial<FilaNfl> = {}): FilaNfl => ({
  id: 'a', grupo: 'WC', equipo_local: 'Chicago Bears', equipo_visitante: 'Detroit Lions', fecha_hora: T0,
  estado: 'pendiente', auto_resultado: null, auto_nota: null, ...o,
});
const libre = (o: Partial<FilaNfl> = {}) => fila({ equipo_local: 'Por definir A', equipo_visitante: 'Por definir B', ...o });

test.describe('resultado NFL', () => {
  const decidir = (e: JuegoFuente[], s: JuegoFuente[], horas = 4, f = fila()) => decidirResultadoNfl(f, e, s, t0 + horas * H);

  test('registra solo si las dos fuentes coinciden', () => {
    const d = decidir([final(27, 20)], [final(27, 20)]);
    expect(d).toMatchObject({ accion: 'registrar', update: { goles_local: 27, goles_visitante: 20, clasificado: 'Chicago Bears', estado: 'finalizado' } });
    expect(d.nota).toContain('1-7');
  });
  test('acomoda el marcador si una fuente lista los equipos al revés', () => {
    const alReves = final(20, 27, { local: 'Detroit Lions', visitante: 'Chicago Bears' });
    expect(decidir([final(27, 20)], [alReves]).accion).toBe('registrar');
    expect(decidir([alReves], [final(27, 20)])).toMatchObject({ update: { goles_local: 27, goles_visitante: 20, clasificado: 'Chicago Bears' } });
  });
  test('si no coinciden o falta una, espera y luego avisa', () => {
    for (const segunda of [[final(27, 21)], [juego()], []]) {
      expect(decidir([final(27, 20)], segunda).accion).toBe('esperar');
      expect(decidir([final(27, 20)], segunda, 9).accion).toBe('revisar');
    }
    expect(decidir([], [final(27, 20)]).accion).toBe('esperar');
  });
  test('no registra un partido en juego, empatado, pospuesto o sin equipos', () => {
    expect(decidir([juego({ estado: 'in', golesLocal: 27, golesVisitante: 20 })], [final(27, 20)]).accion).toBe('esperar');
    expect(decidir([final(20, 20)], [final(20, 20)]).accion).toBe('revisar');
    expect(decidir([juego({ estado: 'anomalo', detalle: 'Postponed' })], []).accion).toBe('revisar');
    expect(decidir([final(27, 20)], [final(27, 20)], 4, libre()).accion).toBe('esperar');
  });
  test('no usa un partido de otra ronda', () => {
    expect(decidir([final(27, 20, { ronda: 'DIV' })], [final(27, 20)]).accion).toBe('esperar');
  });
});

test.describe('cruces NFL', () => {
  const antes = t0 - 72 * H;
  const despues = '2027-01-17T01:00:00.000Z';

  test('llena el lugar libre con equipos y hora', () => {
    const p = planearCruces([libre()], [juego({ fecha: despues })], [juego({ fecha: despues })], antes);
    expect(p.cambios).toHaveLength(1);
    expect(p.cambios[0].update).toMatchObject({ equipo_local: 'Chicago Bears', equipo_visitante: 'Detroit Lions', fecha_hora: despues });
  });
  test('sin la segunda fuente, sin hora o con horas distintas no escribe', () => {
    expect(planearCruces([libre()], [juego()], [], antes)).toMatchObject({ cambios: [], avisos: [], esperas: [expect.any(String)] });
    expect(planearCruces([libre()], [juego({ fecha: null })], [juego()], antes).cambios).toEqual([]);
    expect(planearCruces([libre()], [juego()], [juego({ fecha: despues })], antes)).toMatchObject({ cambios: [], avisos: [expect.any(String)] });
  });
  test('acepta 15 minutos de diferencia y usa la hora de ESPN', () => {
    const p = planearCruces([libre()], [juego()], [juego({ fecha: '2027-01-16T21:15:00.000Z' })], antes);
    expect(p).toMatchObject({ avisos: [], cambios: [{ update: { fecha_hora: T0 } }] });
  });
  test('correr dos veces no repite ni duplica', () => {
    const f = libre();
    const { update } = planearCruces([f], [juego()], [juego()], antes).cambios[0];
    const vacia = libre({ id: 'b' });
    expect(planearCruces([{ ...f, ...update }, vacia], [juego()], [juego()], antes)).toEqual({ cambios: [], avisos: [], esperas: [] });
  });
  test('mueve la hora que puso solo, pero no la capturada a mano', () => {
    const nuevas = [juego({ fecha: despues })];
    const auto = { ...libre(), ...planearCruces([libre()], [juego()], [juego()], antes).cambios[0].update };
    expect(planearCruces([auto], nuevas, nuevas, antes).cambios[0].update).toMatchObject({ fecha_hora: despues });
    expect(planearCruces([fila()], nuevas, nuevas, antes)).toMatchObject({ cambios: [], avisos: [expect.any(String)] });
    // Si alguien editó la fecha después del registro automático, también cuenta como manual.
    expect(planearCruces([{ ...auto, fecha_hora: '2027-01-16T20:00:00Z' }], nuevas, nuevas, antes).cambios).toEqual([]);
    // Con los pronósticos cerrados no se reabre.
    expect(planearCruces([auto], nuevas, nuevas, t0 + 60_000)).toMatchObject({ cambios: [], avisos: [expect.any(String)] });
  });
  test('completa el partido al que ya le pusieron un equipo', () => {
    const medio = libre({ id: 'm', equipo_visitante: 'Detroit Lions', fecha_hora: '2027-01-18T21:30:00Z' });
    expect(planearCruces([libre(), medio], [juego()], [juego()], antes).cambios.map(c => c.id)).toEqual(['m']);
  });
  test('no llena un partido que ya empezó ni toca uno terminado', () => {
    expect(planearCruces([libre()], [juego()], [juego()], t0 + H)).toMatchObject({ cambios: [], avisos: [expect.any(String)] });
    expect(planearCruces([fila({ estado: 'finalizado' })], [juego({ fecha: despues })], [juego({ fecha: despues })], antes).cambios).toEqual([]);
  });
});

test.describe('lectura de fuentes', () => {
  test('ESPN: equipos TBD y hora sin confirmar quedan vacíos', () => {
    const json = { events: [{ id: '9', date: '2027-01-16T05:00Z', competitions: [{
      timeValid: false, status: { type: { name: 'STATUS_SCHEDULED', state: 'pre' } },
      competitors: [{ homeAway: 'home', score: '0', team: { displayName: 'TBD' } }, { homeAway: 'away', score: '0', team: { displayName: 'TBD' } }],
    }] }] };
    expect(leerEspn(json, 1)).toEqual([juego({ id: '9', local: null, visitante: null, fecha: null, detalle: 'STATUS_SCHEDULED' })]);
  });
  test('ESPN: el Super Bowl vale en la semana 4 (2026) o 5, y el Pro Bowl no trae equipos válidos', () => {
    const json = (home: string, away: string) => ({ events: [{ id: '9', date: '2027-02-14T23:30Z', competitions: [{
      timeValid: true, status: { type: { name: 'STATUS_SCHEDULED', state: 'pre' } },
      competitors: [{ homeAway: 'home', team: { displayName: home } }, { homeAway: 'away', team: { displayName: away } }],
    }] }] });
    for (const semana of [4, 5]) {
      expect(leerEspn(json('Chicago Bears', 'Buffalo Bills'), semana)).toMatchObject([{ ronda: 'SB', local: 'Chicago Bears', visitante: 'Buffalo Bills' }]);
    }
    expect(leerEspn(json('AFC', 'NFC'), 4)).toMatchObject([{ local: null, visitante: null }]);
  });
  test('nflverse: hora del Este a UTC y error si cambian las columnas', () => {
    const csv = 'game_id,season,game_type,gameday,gametime,away_team,away_score,home_team,home_score\n'
      + '2026_19_DET_CHI,2026,WC,2027-01-16,16:30,DET,20,CHI,27\n2026_01_LA_SF,2026,REG,2026-09-10,20:15,LA,1,SF,2\n';
    expect(leerNflverse(csv, 2026)).toEqual([final(27, 20, { id: '2026_19_DET_CHI' })]);
    expect(() => leerNflverse('otra,cosa\n', 2026)).toThrow();
  });
});

test('la final de conferencia se nombra por sus equipos, no por el orden', () => {
  const afc = { equipo_local: 'Buffalo Bills', equipo_visitante: 'Denver Broncos' };
  const nada = { equipo_local: 'Por definir A', equipo_visitante: 'Por definir B' };
  expect([0, 1].map(i => nombrePartidoNfl('CONF', i, [afc, nada]))).toEqual(['Final de la AFC', 'Final de la NFC']);
  expect([0, 1].map(i => nombrePartidoNfl('CONF', i, [nada, nada]))).toEqual(['Final de la NFC', 'Final de la AFC']);
});
