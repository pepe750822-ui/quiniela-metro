-- Respaldo de la siembra NFL. NO se ejecuta solo: requiere autorización de Jose.
-- Solo el service role (servidor) lee y escribe; se usa la fila más reciente.

create table if not exists public.nfl_siembra (
  id         bigint generated always as identity primary key,
  tipo       text not null check (tipo in ('respaldo', 'manual')),
  datos      jsonb not null,
  corte      timestamptz not null,
  creado_por uuid,
  created_at timestamptz not null default now()
);

-- RLS activada SIN políticas: anon y authenticated no pueden ver ni escribir.
alter table public.nfl_siembra enable row level security;
revoke all on table public.nfl_siembra from anon, authenticated;

-- Verificación: rls = true, politicas = 0, anon_lee = false, auth_lee = false.
select
  c.relrowsecurity as rls,
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = 'nfl_siembra') as politicas,
  has_table_privilege('anon', 'public.nfl_siembra', 'select') as anon_lee,
  has_table_privilege('authenticated', 'public.nfl_siembra', 'select') as auth_lee
from pg_class c
where c.oid = 'public.nfl_siembra'::regclass;

-- Rollback (borra los respaldos guardados):
-- drop table if exists public.nfl_siembra;
