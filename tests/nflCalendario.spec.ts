import { test, expect } from '@playwright/test';
import { PLATAFORMAS, canalesDePartido, parsearCanales, type DatosCanales } from '../lib/nflCanales';
import { fusionarNfl, leerCalendario, novedadesNfl, type PartidoCalendarioNfl } from '../lib/nflCalendario';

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

  test('semana 17: solo los confirmados; el resto sigue por confirmar', () => {
    const s17 = (visitante: string, local: string) => ids({ semana: 17, visitante, local, fecha: '2027-01-03T18:00:00Z' });
    expect(s17('DET', 'CHI')).toEqual(['canal5']);
    expect(s17('SEA', 'CAR')).toEqual(['nueve']);
    expect(s17('NYG', 'DAL')).toEqual(['foxone']);
    expect(s17('LV', 'ARI')).toEqual([]);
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

test.describe('calendario NFL: detalles y avisos', () => {
  const juego = (estado: PartidoCalendarioNfl['estado'], l: number, v: number, id = '1'): PartidoCalendarioNfl => {
    const p = leerCalendario(semana(2, 16, [evento(id, 'Chicago Bears', 'Green Bay Packers')]))[0];
    return { ...p, estado, local: { ...p.local, score: l }, visitante: { ...p.visitante, score: v } };
  };

  test('trae el estadio y el partido de la quiniela solo en playoffs', () => {
    const e = evento('1', 'Chicago Bears', 'Detroit Lions');
    Object.assign(e.competitions[0], { venue: { fullName: 'Soldier Field', address: { city: 'Chicago' } } });
    const q = () => ({ id: 'q1', final: false });
    expect(leerCalendario(semana(3, 1, [e]), undefined, undefined, q)[0])
      .toMatchObject({ estadio: 'Soldier Field', ciudad: 'Chicago', quinielaId: 'q1', quinielaFinal: false });
    expect(leerCalendario(semana(2, 16, [e]), undefined, undefined, q)[0].quinielaId).toBeNull();
  });

  test('sin avisos en la primera carga, sin cambios ni con partidos nuevos', () => {
    expect(novedadesNfl(null, [juego('in', 7, 0)])).toEqual([]);
    expect(novedadesNfl([], [juego('post', 7, 0)])).toEqual([]);
    expect(novedadesNfl([juego('in', 7, 0)], [juego('in', 7, 0)])).toEqual([]);
    expect(novedadesNfl([juego('post', 7, 0)], [juego('post', 7, 0)])).toEqual([]);
  });

  test('avisa puntos y final', () => {
    expect(novedadesNfl([juego('pre', 0, 0)], [juego('in', 7, 0)]))
      .toEqual([{ tipo: 'puntos', texto: '¡Puntos de Bears! Bears vs Packers: 7 - 0' }]);
    expect(novedadesNfl([juego('in', 14, 7)], [juego('in', 14, 10)]))
      .toEqual([{ tipo: 'puntos', texto: '¡Puntos de Packers! Bears vs Packers: 14 - 10' }]);
    expect(novedadesNfl([juego('in', 14, 7)], [juego('post', 14, 10)]))
      .toEqual([{ tipo: 'final', texto: 'Partido finalizado: Bears 14 - 10 Packers' }]);
  });

  test('una carga incompleta actualiza sin perder partidos', () => {
    const previos = [juego('in', 0, 0), juego('pre', 0, 0, '2')];
    expect(fusionarNfl(previos, [juego('in', 7, 0)], true).map(p => [p.id, p.local.score])).toEqual([['1', 7], ['2', 0]]);
    expect(fusionarNfl(previos, [juego('in', 7, 0)], false)).toHaveLength(1);
  });
});
