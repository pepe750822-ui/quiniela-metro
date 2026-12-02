import { test, expect } from '@playwright/test';
import { partidoBloqueado } from '../lib/cierreReglas';

// Calendario real de la J16 (fecha_hora en UTC).
const J16 = [
  { equipos: 'Real Sociedad vs Real Madrid', fecha_hora: '2026-12-02T18:00:00Z' }, // 12:00 CDMX
  { equipos: 'Barcelona vs Atlético',        fecha_hora: '2026-12-02T20:30:00Z' },
  { equipos: 'Toluca vs Cruz Azul',          fecha_hora: '2026-12-03T02:00:00Z' },
].map(p => ({ ...p, estado: 'pendiente' as const }));

test.describe('Cierre de pronósticos por partido', () => {
  test('antes del primer partido (11:30 CDMX) todo sigue abierto', () => {
    const ahora = new Date('2026-12-02T17:30:00Z');
    expect(J16.map(p => partidoBloqueado(p, 'auto', ahora))).toEqual([false, false, false]);
  });

  test('ya empezado el primero, solo ese se bloquea', () => {
    const ahora = new Date('2026-12-02T18:30:00Z');
    expect(J16.map(p => partidoBloqueado(p, 'auto', ahora))).toEqual([true, false, false]);
  });

  test('se bloquea exactamente a la hora de inicio', () => {
    expect(partidoBloqueado(J16[1], 'auto', new Date('2026-12-02T20:29:59Z'))).toBe(false);
    expect(partidoBloqueado(J16[1], 'auto', new Date('2026-12-02T20:30:00Z'))).toBe(true);
  });

  test('control del admin: cerrado bloquea todo, abierto reabre todo', () => {
    const ahora = new Date('2026-12-02T18:30:00Z');
    expect(J16.every(p => partidoBloqueado(p, 'cerrado', ahora))).toBe(true);
    expect(J16.some(p => partidoBloqueado(p, 'abierto', ahora))).toBe(false);
  });

  test('un partido finalizado nunca se reabre', () => {
    const fin = { fecha_hora: '2026-12-02T18:00:00Z', estado: 'finalizado' as const };
    expect(partidoBloqueado(fin, 'abierto')).toBe(true);
  });
});
