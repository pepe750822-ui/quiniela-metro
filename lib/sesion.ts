import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

// Misma clave con la que supabase-js guarda la sesión en localStorage.
const claveSesion = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
};

function usuarioGuardado(): User | null {
  try {
    const guardada = JSON.parse(window.localStorage.getItem(claveSesion()) ?? 'null');
    return guardada?.refresh_token && guardada.user?.id ? guardada.user : null;
  } catch {
    return null;
  }
}

/**
 * Usuario de la sesión. Igual que supabase.auth.getUser(), pero una falla de red o del servidor
 * (típica al abrir la app en el celular) no cuenta como «sin sesión»: se usa el usuario guardado.
 * Si el servidor rechaza la sesión, devuelve null como siempre. Solo sirve para la interfaz:
 * los permisos los sigue validando la base con el token.
 */
export async function obtenerUsuario(): Promise<{ data: { user: User | null } }> {
  const { data, error } = await supabase.auth.getUser();
  if (data.user || !error) return { data: { user: data.user } };
  const status = error.status ?? 0;
  const fallaTemporal = error.name === 'AuthRetryableFetchError' || status === 429 || status >= 500;
  return { data: { user: fallaTemporal ? usuarioGuardado() : null } };
}
