-- Quiniela de las jornadas 1 y 2 del Clausura 2027 + Europa (jornada 18 en la base).
-- Una sola entrada de $100 y un solo pozo. Correr SOLO con el «súbelo» de José: se ve en vivo.
-- Una segunda corrida se detiene con error sin cambiar nada; no hay borrados.
-- Respaldo de la tabla del Apertura (31 dic): respaldos/ligamx_posiciones_apertura_31dic.csv, en los archivos del proyecto.
-- Horas en UTC (CDMX = UTC-6). Fuentes: ESPN + Excélsior/De10, Infobae, DAZN, Lega Serie A, DFB, 101greatgoals.
begin;

-- Guarda: si ya se corrió (o la base no está como se espera), se detiene todo.
do $$
begin
  if exists (select 1 from quiniela_partidos where temporada = 'ligamx2026' and jornada = 18) then
    raise exception 'Ya hay partidos en la jornada 18: no se cambió nada.';
  end if;
  if exists (select 1 from quiniela_pozo where temporada = 'ligamx2026' and jornada = 18) then
    raise exception 'Ya existe el pozo de la jornada 18: no se cambió nada.';
  end if;
  if exists (select 1 from ligamx_posiciones where temporada = 'ligamx2026-apertura') then
    raise exception 'La tabla del Apertura ya está respaldada: no se cambió nada.';
  end if;
  if (select count(*) from ligamx_posiciones where temporada = 'ligamx2026') <> 18 then
    raise exception 'La tabla de posiciones no tiene 18 equipos: no se cambió nada.';
  end if;
end
$$;

insert into quiniela_partidos
  (temporada, jornada, grupo, liga, equipo_local, equipo_visitante, fecha_hora, estado, es_vuelta)
select 'ligamx2026', 18, v.grupo, v.liga, v.loc, v.vis, v.fecha::timestamptz, 'pendiente', false
from (values
  -- Jornada 1
  ('LMXC1',  'Liga MX',        'Atlante',             'Querétaro',         '2027-01-09T01:00Z'),
  ('LMXC1',  'Liga MX',        'Atlas',               'León',              '2027-01-09T03:00Z'),
  ('LMXC1',  'Liga MX',        'Juárez',              'Cruz Azul',         '2027-01-09T03:00Z'),
  ('LMXC1',  'Liga MX',        'San Luis',            'Pumas',             '2027-01-09T23:00Z'),
  ('LMXC1',  'Liga MX',        'América',             'Necaxa',            '2027-01-10T01:00Z'),
  ('LMXC1',  'Liga MX',        'Tigres',              'Santos',            '2027-01-10T01:00Z'),
  ('LMXC1',  'Liga MX',        'Tijuana',             'Guadalajara',       '2027-01-10T03:00Z'),
  ('LMXC1',  'Liga MX',        'Toluca',              'Puebla',            '2027-01-11T00:00Z'),
  ('LMXC1',  'Liga MX',        'Pachuca',             'Monterrey',         '2027-01-11T02:00Z'),
  -- Europa, 9 y 10 de enero
  ('EUROPA', 'Serie A',        'Roma',                'AC Milan',          '2027-01-09T17:00Z'),
  ('EUROPA', 'LaLiga',         'Real Madrid',         'Levante',           '2027-01-09T20:00Z'),
  ('EUROPA', 'Serie A',        'Inter de Milán',      'Juventus',          '2027-01-10T19:45Z'),
  ('EUROPA', 'LaLiga',         'Osasuna',             'Barcelona',         '2027-01-10T20:00Z'),
  -- Jornada 2
  ('LMXC2',  'Liga MX',        'Necaxa',              'Tigres',            '2027-01-16T01:00Z'),
  ('LMXC2',  'Liga MX',        'Puebla',              'Querétaro',         '2027-01-16T03:00Z'),
  ('LMXC2',  'Liga MX',        'Tijuana',             'América',           '2027-01-16T03:00Z'),
  ('LMXC2',  'Liga MX',        'Guadalajara',         'San Luis',          '2027-01-16T23:07Z'),
  ('LMXC2',  'Liga MX',        'Monterrey',           'Atlas',             '2027-01-17T01:00Z'),
  ('LMXC2',  'Liga MX',        'Cruz Azul',           'Pachuca',           '2027-01-17T03:00Z'),
  ('LMXC2',  'Liga MX',        'Pumas',               'Juárez',            '2027-01-17T18:00Z'),
  ('LMXC2',  'Liga MX',        'Santos',              'Toluca',            '2027-01-17T23:00Z'),
  ('LMXC2',  'Liga MX',        'León',                'Atlante',           '2027-01-18T01:00Z'),
  -- Europa, 16 de enero
  ('EUROPA', 'LaLiga',         'Atlético de Madrid',  'Real Sociedad',     '2027-01-16T15:15Z'),
  ('EUROPA', 'Premier League', 'Aston Villa',         'Manchester United', '2027-01-16T17:30Z'),
  ('EUROPA', 'Bundesliga',     'Eintracht Frankfurt', 'Bayern de Múnich',  '2027-01-16T17:30Z'),
  ('EUROPA', 'LaLiga',         'Málaga',              'Real Madrid',       '2027-01-16T20:00Z')
) as v(grupo, liga, loc, vis, fecha)
where not exists (
  select 1 from quiniela_partidos where temporada = 'ligamx2026' and jornada = 18
);

insert into quiniela_pozo (temporada, jornada, total_mxn, participantes, estado)
values ('ligamx2026', 18, 0, 0, 'abierto')
on conflict (jornada, temporada) do nothing;

-- La tabla de posiciones de Liga MX arranca en cero: la del Apertura se guarda con otro nombre
-- (no se borra) y así el trigger no suma los puntos nuevos sobre los viejos.
update ligamx_posiciones set temporada = 'ligamx2026-apertura'
where temporada = 'ligamx2026'
  and not exists (select 1 from ligamx_posiciones where temporada = 'ligamx2026-apertura');

insert into ligamx_posiciones (temporada, equipo, pj, g, e, p, gf, gc, dg, pts)
select 'ligamx2026', a.equipo, 0, 0, 0, 0, 0, 0, 0, 0
from ligamx_posiciones a
where a.temporada = 'ligamx2026-apertura'
on conflict (temporada, equipo) do nothing;

-- Verificación final: si algo no cuadra, se deshace todo.
do $$
begin
  if (select count(*) <> 26
          or count(*) filter (where grupo = 'LMXC1') <> 9
          or count(*) filter (where grupo = 'LMXC2') <> 9
          or count(*) filter (where grupo = 'EUROPA') <> 8
      from quiniela_partidos where temporada = 'ligamx2026' and jornada = 18) then
    raise exception 'Los partidos no quedaron 26 (9, 9 y 8): no se cambió nada.';
  end if;
  if (select count(*) <> 1 or count(*) filter (where estado = 'abierto') <> 1
      from quiniela_pozo where temporada = 'ligamx2026' and jornada = 18) then
    raise exception 'No quedó un solo pozo abierto: no se cambió nada.';
  end if;
  if (select count(*) from ligamx_posiciones where temporada = 'ligamx2026-apertura') <> 18 then
    raise exception 'El respaldo del Apertura no tiene 18 filas: no se cambió nada.';
  end if;
  if (select count(*) <> 18
          or count(*) filter (where pj = 0 and pts = 0) <> 18
      from ligamx_posiciones where temporada = 'ligamx2026') then
    raise exception 'La tabla nueva no quedó con 18 equipos en cero: no se cambió nada.';
  end if;
end
$$;

commit;
