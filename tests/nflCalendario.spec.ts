import { test, expect } from '@playwright/test';
import { PLATAFORMAS, canalesDePartido, parsearCanales, type DatosCanales } from '../lib/nflCanales';
import { leerCalendario } from '../lib/nflCalendario';

// Partidos INVENTADOS (salvo las claves confirmadas), solo para probar las reglas.
const ids = (o: Partial<DatosCanales> = {}) => canalesDePartido({
  temporada: 2026, tipo: 2, semana: 10, ronda: 'Semana 10', visitante: 'DET', local: 'CHI',
  fecha: '2026-11-15T18:00:00Z', ...o,
}).canales.map(c => c.id);

test.describe('canales NFL en México', () => {
  test('prioridad: admin > confirmado > regla > nada', () => {
    const snf = { semana: 16, visitante: 'SF', local: 'KC', fecha: '2026-12-28T01:20:00Z' };
    expect(ids({ ...snf, textoAdmin: 'ViX' })).toEqual(['vix']);
    expect(ids({ ...snf, textoAdmin: 'canal por definir' })).toEqual(['canal5']);
    expect(ids(snf)).toEqual(['canal5']);
    expect(ids({ ...snf, temporada: 2027 })).toEqual(['espn', 'disney']);
    expect(ids()).toEqual([]);
  });

  test('reglas con el día de CDMX, no el de UTC', () => {
    // Domingo 19:20 CDMX ya es lunes en UTC.
    expect(ids({ fecha: '2026-11-16T01:20:00Z' })).toEqual(['espn', 'disney']);
    // Jueves 19:15 CDMX ya es viernes en UTC.
    expect(ids({ fecha: '2026-11-20T01:15:00Z' })).toEqual(['foxone']);
    expect(ids({ fecha: '2026-11-16T23:00:00Z' })).toEqual(['espn', 'disney']); // lunes 17:00
    expect(ids({ fecha: '2026-11-16T22:59:00Z' })).toEqual([]);
    expect(ids({ fecha: '2026-11-15T18:00:00Z' })).toEqual([]); // domingo al mediodía
  });

  test('sin reglas en 24 y 25 de diciembre ni en la semana 18', () => {
    expect(ids({ semana: 16, fecha: '2026-12-25T01:15:00Z' })).toEqual([]); // jueves 24
    expect(ids({ semana: 16, fecha: '2026-12-26T01:15:00Z' })).toEqual([]); // viernes 25
    expect(ids({ semana: 18, fecha: '2027-01-11T01:20:00Z' })).toEqual([]);
  });

  test('playoffs', () => {
    for (const ronda of ['Wild Card', 'Divisional', 'Final de Conferencia'] as const) {
      expect(ids({ tipo: 3, semana: 1, ronda })).toEqual(['tudn']);
    }
    expect(ids({ tipo: 3, semana: 4, ronda: 'Super Bowl' })).toEqual(['canal5', 'espn', 'foxone']);
    expect(canalesDePartido({ temporada: 2026, tipo: 2, semana: 18, ronda: 'Semana 18', visitante: 'A', local: 'B', fecha: '' }))
      .toEqual({ canales: [], confirmado: false });
  });

  test('todas las ligas son https', () => {
    for (const { url } of Object.values(PLATAFORMAS)) expect(url).toMatch(/^https:\/\//);
  });

  test('reconoce nombres en texto libre e ignora lo desconocido', () => {
    expect(parsearCanales(['CANAL 5 y Canal Nueve', 'Vix / FOX Sports', null])).toEqual(['canal5', 'nueve', 'vix', 'foxone']);
    expect(parsearCanales(['NFL Game Pass', 'DAZN', 'Disney+'])).toEqual(['disney', 'gamepass']);
    expect(parsearCanales(['Roja Directa', 'https://pirlotv.example', undefined])).toEqual([]);
  });
});

const evento = (id: string, local: string, visitante: string, o: { timeValid?: boolean; name?: string; date?: string } = {}) => ({
  id,
  date: o.date ?? '2027-01-16T21:30:00Z',
  competitions: [{
    ...('timeValid' in o ? { timeValid: o.timeValid } : { timeValid: true }),
    status: { type: { name: o.name ?? 'STATUS_SCHEDULED', state: 'pre' } },
    competitors: [
      { homeAway: 'home', team: { displayName: local, abbreviation: 'L' } },
      { homeAway: 'away', team: { displayName: visitante, abbreviation: 'V' } },
    ],
  }],
});
const semana = (tipo: number, n: number, events: unknown[]) =>
  ({ season: { year: 2026, type: tipo }, week: { number: n }, events });

test.describe('calendario NFL', () => {
  const bueno = evento('1', 'Chicago Bears', 'Detroit Lions');

  test('solo deja partidos definidos', () => {
    const r = leerCalendario(semana(3, 1, [
      bueno,
      evento('2', 'TBD', 'TBD'),
      evento('3', 'Chicago Bears', 'TBD'),
      evento('4', 'Buffalo Bills', 'Miami Dolphins', { timeValid: false }),
      evento('5', 'Buffalo Bills', 'Miami Dolphins', { timeValid: undefined }),
      evento('6', 'Buffalo Bills', 'Miami Dolphins', { date: 'sin fecha' }),
      evento('7', 'Buffalo Bills', 'Miami Dolphins', { name: 'STATUS_POSTPONED' }),
      evento('8', 'Buffalo Bills', 'Miami Dolphins', { name: 'STATUS_CANCELED' }),
    ]));
    expect(r.map(p => p.id)).toEqual(['1']);
    expect(r[0]).toMatchObject({ tipo: 3, ronda: 'Wild Card', confirmado: true, local: { nombre: 'Chicago Bears' } });
  });

  test('nombra las rondas, descarta el Pro Bowl y pretemporada', () => {
    expect(leerCalendario(semana(3, 4, [evento('9', 'NFC', 'AFC')]))).toEqual([]);
    expect(leerCalendario(semana(3, 4, [bueno]))[0].ronda).toBe('Super Bowl');
    expect(leerCalendario(semana(3, 5, [bueno]))[0].ronda).toBe('Super Bowl');
    expect(leerCalendario(semana(2, 17, [bueno]))[0].ronda).toBe('Semana 17');
    expect(leerCalendario(semana(1, 2, [bueno]))).toEqual([]);
  });

  test('usa el texto del admin solo en playoffs', () => {
    const texto = () => 'ViX';
    expect(leerCalendario(semana(3, 2, [bueno]), undefined, texto)[0].canales.map(c => c.id)).toEqual(['vix']);
    expect(leerCalendario(semana(2, 17, [bueno]), undefined, texto)[0].canales).toEqual([]);
  });
});
