-- ============================================================
-- Seguridad: evita que un jugador se auto-otorgue rol admin
-- o se sume créditos desde el cliente.
--
-- Detectado al probar el flujo NFL: la política RLS
-- "usuario_edita_su_perfil" permite UPDATE de cualquier columna
-- de la propia fila, incluido rol y creditos. Un usuario con
-- sesión podía hacer:
--   update quiniela_jugadores set rol='admin' where id=auth.uid()
-- y acceder al panel admin.
--
-- Este trigger conserva rol y creditos cuando quien actualiza
-- NO es admin. Los admins y service_role sí pueden cambiarlos.
--
-- Correr UNA VEZ en el Supabase SQL Editor. Es idempotente.
-- No se ejecutó automáticamente; queda pendiente de aprobación.
-- ============================================================

CREATE OR REPLACE FUNCTION public.proteger_rol_y_creditos_jugador()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_es_admin boolean := false;
BEGIN
  -- auth.uid() es null para service_role; en ese caso se permite.
  IF auth.uid() IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.quiniela_jugadores
      WHERE id = auth.uid() AND rol = 'admin'
    ) INTO v_es_admin;

    IF NOT v_es_admin THEN
      NEW.rol := OLD.rol;
      NEW.creditos := OLD.creditos;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_rol_y_creditos ON public.quiniela_jugadores;

CREATE TRIGGER trg_proteger_rol_y_creditos
  BEFORE UPDATE ON public.quiniela_jugadores
  FOR EACH ROW
  EXECUTE FUNCTION public.proteger_rol_y_creditos_jugador();

-- Verificación: debe devolver 1 fila.
SELECT tgname, tgrelid::regclass AS tabla, tgenabled
FROM pg_trigger
WHERE tgname = 'trg_proteger_rol_y_creditos';
