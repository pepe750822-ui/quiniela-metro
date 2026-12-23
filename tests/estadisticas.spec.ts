import { test, expect } from '@playwright/test';
import { buscarLiga, parseStandings, sinJuegos, vistaConferencia, traducirNota } from '../lib/estadisticas';

// Todos los equipos y números de este archivo son INVENTADOS, solo para probar el parser.
const liga = (id: string) => buscarLiga(id)!;
const st = (name: string, value: number, displayValue = String(value)) => ({ name, value, displayValue });
const equipo = (nombre: string, stats: object[], extra: object = {}) => ({
  team: { displayName: nombre, shortDisplayName: nombre, abbreviation: nombre.slice(0, 3).toUpperCase() },
  stats,
  ...extra,
});

const futbol = (entries: object[]) => ({
  children: [{ name: 'Liga Inventada', standings: { season: 2026, seasonDisplayName: '2026-27', entries } }],
});

const nfl = {
  name: 'NFL',
  children: [{
    name: 'American Football Conference',
    abbreviation: 'AFC',
    children: [
      { name: 'AFC East', standings: { entries: [
        equipo('Uno', [st('playoffSeed', 5), st('wins', 9), st('losses', 6), { name: 'clincher', displayValue: 'x' }, st('streak', 3, 'W3')]),
        equipo('Dos', [st('playoffSeed', 2), st('wins', 11), st('losses', 4)]),
      ] } },
      { name: 'AFC West', standings: { entries: [
        equipo('Tres', [st('playoffSeed', 1), st('wins', 12), st('losses', 3)]),
        equipo('Cuatro', [st('playoffSeed', 16), st('wins', 2), st('losses', 13), { name: 'clincher', displayValue: 'e' }, st('streak', -2, 'L2')]),
      ] } },
    ],
  }],
};

test.describe('Parser de estadísticas', () => {
  test('futbol: campos, temporada y zona traducida', () => {
    const t = parseStandings(futbol([
      equipo('Alfa', [st('rank', 2), st('points', 20)]),
      equipo('Beta', [st('rank', 1), st('gamesPlayed', 10), st('points', 25), st('pointDifferential', 7, '+7')],
        { note: { color: '#81D6AC', description: 'Quarterfinals', rank: 1 } }),
    ]), liga('ligamx'));
    expect(t.temporada).toBe('2026-27');
    expect(t.anio).toBe(2026);
    expect(t.grupos).toHaveLength(1);
    expect(t.grupos[0].padre).toBeNull();
    const [primero] = t.grupos[0].equipos;
    expect(primero.nombre).toBe('Beta');
    expect(primero.dif.t).toBe('+7');
    expect(primero.zona).toEqual({ color: '#81D6AC', texto: 'Liguilla' });
  });

  test('sin rank ordena por puntos, diferencia y goles a favor', () => {
    const e = (n: string, pts: number, dif: number, gf: number) =>
      equipo(n, [st('points', pts), st('pointDifferential', dif), st('pointsFor', gf)]);
    const t = parseStandings(futbol([e('C', 10, 1, 5), e('D', 12, 0, 1), e('B', 10, 1, 9), e('A', 10, 3, 2)]), liga('premier'));
    expect(t.grupos[0].equipos.map(x => x.nombre)).toEqual(['D', 'A', 'B', 'C']);
  });

  test('dato faltante es «–», nunca 0; busca también por type', () => {
    const t = parseStandings(futbol([equipo('Sola', [{ name: 'x', type: 'WINS', value: 4 }])]), liga('espana'));
    const [e] = t.grupos[0].equipos;
    expect(e.g).toEqual({ v: 4, t: '4' });
    expect(e.pts).toEqual({ v: null, t: '–' });
    expect(e.racha).toBe('–');
    expect(e.clasificado || e.eliminado).toBe(false);
  });

  test('NFL level=3: divisiones con padre, clincher y racha', () => {
    const t = parseStandings(nfl, liga('nfl'));
    expect(t.grupos.map(g => [g.nombre, g.padre])).toEqual([['AFC Este', 'AFC'], ['AFC Oeste', 'AFC']]);
    expect(t.grupos[0].equipos.map(e => e.nombre)).toEqual(['Dos', 'Uno']);
    const todos = t.grupos.flatMap(g => g.equipos);
    const uno = todos.find(e => e.nombre === 'Uno')!;
    const cuatro = todos.find(e => e.nombre === 'Cuatro')!;
    expect([uno.clasificado, uno.eliminado, uno.racha]).toEqual([true, false, 'G3']);
    expect([cuatro.clasificado, cuatro.eliminado, cuatro.racha]).toEqual([false, true, 'P2']);

    const [afc] = vistaConferencia(t.grupos);
    expect(afc.porSiembra).toBe(true);
    expect(afc.equipos.map(e => e.nombre)).toEqual(['Tres', 'Dos', 'Uno', 'Cuatro']);
  });

  test('sin sembrado completo la conferencia se ordena por récord', () => {
    const t = parseStandings({ children: [{ name: 'Eastern Conference', standings: { entries: [
      equipo('Baja', [st('winPercent', 0.2, '.200')]),
      equipo('Alta', [st('winPercent', 0.8, '.800'), st('playoffSeed', 1)]),
    ] } }] }, liga('nba'));
    const [este] = vistaConferencia(t.grupos);
    expect(este.nombre).toBe('Conferencia Este');
    expect(este.porSiembra).toBe(false);
    expect(este.equipos.map(e => e.nombre)).toEqual(['Alta', 'Baja']);
  });

  test('sinJuegos', () => {
    const l = liga('premier');
    expect(sinJuegos(parseStandings(futbol([equipo('A', [st('gamesPlayed', 0)])]), l))).toBe(true);
    expect(sinJuegos(parseStandings(futbol([equipo('A', [st('gamesPlayed', 3)])]), l))).toBe(false);
    expect(sinJuegos(parseStandings(futbol([equipo('A', [])]), l))).toBe(false);
    expect(sinJuegos(parseStandings({}, l))).toBe(true);
  });

  test('nota desconocida se muestra tal cual', () => {
    expect(traducirNota('Algo nuevo', 'premier')).toBe('Algo nuevo');
    expect(traducirNota('Relegation', 'premier')).toBe('Descenso');
  });
});
