-- ============================================================
-- Registro automático de resultados (9 dic 2026)
-- Pegar en Supabase → SQL Editor → Run.
-- ANTES: crea CRON_SECRET en Vercel (Settings → Environment Variables,
-- Production) y pon el MISMO valor abajo, en el paso 3.
-- ============================================================

-- 1) Columnas para el aviso / bitácora del registro automático
alter table public.quiniela_partidos
  add column if not exists auto_resultado text,          -- null | 'registrado' | 'revisar'
  add column if not exists auto_nota      text,          -- texto corto: 'Auto: ESPN = Sofascore 1-2', 'Revisar: ...'
  add column if not exists auto_revisado  timestamptz;

-- 2) Extensiones gratis de Supabase para correr solo cada 10 minutos
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 3) Guardar el secreto en el Vault (cambia el texto por tu CRON_SECRET real)
select vault.create_secret('PEGA_AQUI_TU_CRON_SECRET', 'quiniela_cron_secret');

-- 4) Tarea cada 10 min. Solo llama a la app si hay un partido sin resultado
--    que empezó hace más de 100 min (y menos de 24 h). Si no hay, no hace nada.
select cron.schedule(
  'registrar-resultados',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := 'https://quiniela-metro.vercel.app/api/cron/registrar-resultados',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'quiniela_cron_secret')
    ),
    timeout_milliseconds := 55000
  )
  where exists (
    select 1 from public.quiniela_partidos
     where estado in ('pendiente', 'en_curso')
       and auto_resultado is null
       and fecha_hora between now() - interval '24 hours' and now() - interval '100 minutes'
  );
  $$
);

-- Verificar:
--   select jobname, schedule, active from cron.job;
--   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
--   select status_code, left(content::text, 300) from net._http_response order by created desc limit 5;
-- Pausar:  select cron.unschedule('registrar-resultados');
