import { test, expect } from '@playwright/test';
import { buscarLiga, parseStandings, sinJuegos, vistaConferencia, traducirNota, urlStandings, LIGAS } from '../lib/estadisticas';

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

// Fórmula 1: `carreras` marca cada carrera como corrida o no, en orden de calendario.
const carreras = (corridas: boolean[]) => [
  ...corridas.map((played, i) => ({ name: `C${i}`, played, value: 0 })),
  { name: 'overall', type: 'overall' },
];
const piloto = (nombre: string, rank: number, pts: number, corridas: boolean[]) => ({
  athlete: { displayName: nombre, abbreviation: `${nombre[0]}XX`, flag: { href: 'https://ejemplo.test/bandera.png' } },
  stats: [st('rank', rank), st('championshipPts', pts), ...carreras(corridas)],
});
const escuderia = (nombre: string, rank: number, pts: number, color: string) => ({
  team: { displayName: nombre, abbreviation: 'ZZ', color },
  stats: [st('rank', rank), st('points', pts), ...carreras([true, false, true])],
});
const f1 = (pilotos: object[], escuderias: object[] = []) => ({
  children: [
    { name: 'Driver Standings', standings: { season: '2026', entries: pilotos } },
    { name: 'Constructor Standings', standings: { season: '2026', entries: escuderias } },
  ],
});

test.describe('Fórmula 1', () => {
  const l = liga('f1');

  test('es la novena liga y su URL no lleva level', () => {
    expect(LIGAS).toHaveLength(9);
    expect(LIGAS.at(-1)).toBe(l);
    expect(urlStandings(l)).toBe('https://site.api.espn.com/apis/v2/sports/racing/f1/standings');
    expect(urlStandings(l, 2025)).toBe('https://site.api.espn.com/apis/v2/sports/racing/f1/standings?season=2025');
  });

  test('pilotos y escuderías: campos, orden, diferencia y carreras', () => {
    const t = parseStandings(f1(
      [piloto('Segundo', 2, 90, [true, false, false]), piloto('Primero', 1, 191, [true, false, true]), piloto('Tercero', 3, 90, [true, false, true])],
      [escuderia('Roja', 2, 100, 'DC0000'), escuderia('Verde', 1, 100, 'no-es')],
    ), l);
    expect(t.anio).toBe(2026);
    expect(t.grupos.map(g => g.nombre)).toEqual(['Pilotos', 'Escuderías']);
    const [pilotos, escuderias] = t.grupos.map(g => g.equipos);
    expect(pilotos.map(e => e.nombre)).toEqual(['Primero', 'Segundo', 'Tercero']);
    expect(pilotos.map(e => e.dif.t)).toEqual(['–', '-101', '-101']);
    expect(pilotos[0].dif.v).toBe(0);
    expect(pilotos.map(e => e.jj.v)).toEqual([2, 1, 2]);
    expect([pilotos[0].abreviatura, pilotos[0].logo, pilotos[0].zona]).toEqual(['PXX', 'https://ejemplo.test/bandera.png', null]);
    expect(escuderias.map(e => [e.nombre, e.abreviatura, e.logo, e.dif.t])).toEqual([['Verde', 'VER', null, '–'], ['Roja', 'ROJ', null, '0']]);
    expect(escuderias[0].zona).toBeNull();
    expect(escuderias[1].zona).toEqual({ color: '#DC0000', texto: 'Roja' });
  });

  test('campeón solo si la última carrera ya se corrió y hay ventaja', () => {
    const campeones = (a: number, b: number, corridas: boolean[]) =>
      parseStandings(f1([piloto('A', 1, a, corridas), piloto('B', 2, b, corridas)]), l)
        .grupos[0].equipos.map(e => e.clasificado);
    expect(campeones(50, 40, [true, false, true])).toEqual([true, false]); // cancelada en medio
    expect(campeones(50, 40, [true, true, false])).toEqual([false, false]);
    expect(campeones(50, 50, [true, false, true])).toEqual([false, false]);
  });

  test('sinJuegos cuando nadie ha corrido', () => {
    expect(sinJuegos(parseStandings(f1([piloto('A', 1, 0, [false, false])]), l))).toBe(true);
    expect(sinJuegos(parseStandings(f1([piloto('A', 1, 5, [true, false])]), l))).toBe(false);
  });
});
