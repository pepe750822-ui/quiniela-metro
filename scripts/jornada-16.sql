-- ============================================================
-- Jornada 16 — Semifinales de Liguilla + Europa
-- (miércoles 2 al domingo 6 de diciembre de 2026)
--
-- 13 partidos, $50 por jugador. Una sola participación y un
-- solo pozo para Liguilla + Europa (igual que J15).
--
--   * Liguilla: ida sin campo de pase; vuelta CON campo
--     "¿Quién pasa a la final?" (+2 si acierta al que avanza).
--   * Europa: LaLiga + Premier League, grupo = 'EUROPA'.
--   * La final NO va aquí: se juega en la J17 con Champions.
--
-- Horarios en hora del Centro de México (UTC-6 en diciembre).
-- Los 4 horarios de Liguilla son PROBABLES hasta que la Liga MX
-- publique el rol oficial (anuncio: lunes 30 de noviembre).
--
-- Correr UNA VEZ en el Supabase SQL Editor. Es idempotente.
-- ============================================================

-- 1. Los 13 partidos.
INSERT INTO quiniela_partidos
  (jornada, grupo, equipo_local, equipo_visitante, fecha_hora,
   estado, temporada, es_vuelta)
SELECT v.jornada, v.grupo, v.equipo_local, v.equipo_visitante,
       v.fecha_hora, 'pendiente', v.temporada, v.es_vuelta
FROM (VALUES
  -- ── Liguilla — Semifinales (ida) ──
  (16, 'LIGUILLA', 'Toluca',             'Cruz Azul',           '2026-12-02 21:00:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'LIGUILLA', 'Monterrey',          'Guadalajara',         '2026-12-03 21:00:00-06'::timestamptz, 'ligamx2026', false),
  -- ── Liguilla — Semifinales (vuelta, con pase a la final) ──
  (16, 'LIGUILLA', 'Cruz Azul',          'Toluca',              '2026-12-05 21:00:00-06'::timestamptz, 'ligamx2026', true),
  (16, 'LIGUILLA', 'Guadalajara',        'Monterrey',           '2026-12-06 19:07:00-06'::timestamptz, 'ligamx2026', true),
  -- ── Europa ──
  (16, 'EUROPA',   'Real Sociedad',      'Real Madrid',         '2026-12-02 12:00:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Barcelona',          'Atlético de Madrid',  '2026-12-02 14:30:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Chelsea',            'Liverpool',           '2026-12-05 06:30:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Brentford',          'Manchester City',     '2026-12-05 14:00:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Barcelona',          'Celta',               '2026-12-05 14:00:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Newcastle',          'Sunderland',          '2026-12-06 08:00:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Athletic',           'Real Madrid',         '2026-12-06 09:15:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Tottenham',          'Arsenal',             '2026-12-06 10:30:00-06'::timestamptz, 'ligamx2026', false),
  (16, 'EUROPA',   'Atlético de Madrid', 'Real Betis',          '2026-12-06 14:00:00-06'::timestamptz, 'ligamx2026', false)
) AS v(jornada, grupo, equipo_local, equipo_visitante, fecha_hora, temporada, es_vuelta)
WHERE NOT EXISTS (
  SELECT 1
  FROM quiniela_partidos p
  WHERE p.temporada = v.temporada
    AND p.jornada = v.jornada
    AND p.equipo_local = v.equipo_local
    AND p.equipo_visitante = v.equipo_visitante
);

-- 2. Pozo J16: $50 por jugador, una sola fila combinada.
INSERT INTO quiniela_pozo (jornada, total_mxn, participantes, estado, temporada)
SELECT 16, 0, 0, 'abierto', 'ligamx2026'
WHERE NOT EXISTS (
  SELECT 1 FROM quiniela_pozo
  WHERE jornada = 16 AND temporada = 'ligamx2026'
);

-- 3. Verificación: deben ser 13 partidos y 1 pozo.
SELECT
  grupo,
  equipo_local,
  equipo_visitante,
  es_vuelta,
  fecha_hora AT TIME ZONE 'America/Mexico_City' AS fecha_hora_cdmx,
  estado
FROM quiniela_partidos
WHERE temporada = 'ligamx2026' AND jornada = 16
ORDER BY fecha_hora;

SELECT COUNT(*) AS partidos_j16
FROM quiniela_partidos
WHERE temporada = 'ligamx2026' AND jornada = 16;
-- Debe devolver 13.

SELECT jornada, total_mxn, participantes, estado
FROM quiniela_pozo
WHERE temporada = 'ligamx2026' AND jornada = 16;
-- Debe devolver 1 fila abierta con $0.
