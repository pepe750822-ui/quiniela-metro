import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import {
  LOGOS_LIGAMX, getEtiquetaGrupoClausura, getMontoJornada, getNombreJornadaLigaMX, getNumeroJornada,
} from '../lib/utils';
import { esDeQuinielaNueva, jornadasArchivadas } from '../lib/archivo';
import { slugEspn } from '../lib/envivo';

const sql = readFileSync('scripts/jornada-18-clausura-j1-j2.sql', 'utf8');
const partidos = [...sql.matchAll(/\('(\w+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'(2027[^']+)'\)/g)]
  .map(([, grupo, liga, local, visitante, fecha_hora]) => ({ jornada: 18, grupo, liga, local, visitante, fecha_hora }));

test('J1 + J2 es una sola entrada de $100; lo demás no cambia', () => {
  expect(getMontoJornada(18)).toBe(100);
  expect(getMontoJornada(16)).toBe(50);
  expect(getMontoJornada(17)).toBe(100);
  expect(getMontoJornada(19)).toBe(50);
});

test('el jugador nunca ve "18"', () => {
  expect(getNumeroJornada(18)).toBe('1-2');
  expect(getNumeroJornada(17)).toBe('17');
  expect(getNombreJornadaLigaMX(18)).toBe('J1 + J2 + Europa');
  expect(getEtiquetaGrupoClausura('LMXC2')).toBe('Liga MX J2');
  expect(getEtiquetaGrupoClausura('LMX17')).toBeNull();
});

test('los 26 partidos: 9 + 9 de Liga MX y 8 de Europa, con logo, liga y sin archivar', () => {
  const cuenta = (g: string) => partidos.filter(p => p.grupo === g).length;
  expect([cuenta('LMXC1'), cuenta('LMXC2'), cuenta('EUROPA')]).toEqual([9, 9, 8]);
  for (const g of ['LMXC1', 'LMXC2']) {
    const equipos = partidos.filter(p => p.grupo === g).flatMap(p => [p.local, p.visitante]);
    expect(new Set(equipos).size).toBe(18);
  }
  for (const p of partidos) {
    for (const e of [p.local, p.visitante]) expect(existsSync(`public${LOGOS_LIGAMX[e]}`), e).toBe(true);
    expect(slugEspn(p.liga)).not.toBe('all');
    expect(esDeQuinielaNueva(p)).toBe(true);
  }
  expect(jornadasArchivadas(partidos).size).toBe(0);
});
