import { test, expect } from '@playwright/test';
import { esDeQuinielaNueva, esVigente, jornadasArchivadas } from '../lib/archivo';

const lmxVieja = { grupo: 'LMX', fecha_hora: '2026-08-04T23:45:00+00:00' };
const champions = { grupo: 'UCL6', fecha_hora: '2026-12-09T20:00:00+00:00' };
const lmxNueva = { grupo: 'LMX1', fecha_hora: '2027-01-09T01:00:00+00:00' };

test('la Champions sigue completa en Calendario aunque el partido ya haya terminado', () => {
  expect(esVigente(champions)).toBe(true);
  expect(esVigente({ grupo: 'UCL', fecha_hora: '2026-09-08T16:45:00+00:00' })).toBe(true);
});

test('lo anterior al corte queda archivado, incluida la vuelta de la final', () => {
  for (const p of [
    lmxVieja,
    { grupo: 'LIGUILLA', fecha_hora: '2026-12-14T02:07:00+00:00' },
    { grupo: 'UEFA', fecha_hora: '2026-09-24T18:45:00+00:00' },
    { grupo: 'FIFA', fecha_hora: '2026-12-12T17:00:00+00:00' },
    { grupo: 'A', fecha_hora: '2026-06-11T19:00:00+00:00' },
    { grupo: null, fecha_hora: '2026-11-01T00:00:00+00:00' },
  ]) expect(esVigente(p)).toBe(false);
});

test('la nueva Liga MX aparece sola', () => {
  expect(esVigente(lmxNueva)).toBe(true);
});

test('las quinielas arrancan de cero: la Champions ya jugada no cuenta, la que viene sí', () => {
  expect(esDeQuinielaNueva(champions)).toBe(false);
  expect(esDeQuinielaNueva(lmxNueva)).toBe(true);
  expect(esDeQuinielaNueva({ grupo: 'UCL7', fecha_hora: '2027-01-19T20:00:00+00:00' })).toBe(true);
});

test('una jornada se archiva si todos sus partidos son de quinielas pasadas', () => {
  const r = jornadasArchivadas([
    { jornada: 1, ...lmxVieja },
    { jornada: 17, ...lmxVieja },
    { jornada: 17, ...champions },
    { jornada: 18, ...champions },
    { jornada: 18, ...lmxNueva },
  ]);
  expect([...r]).toEqual([1, 17]);
});
