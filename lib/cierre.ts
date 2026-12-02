import { supabase } from '@/lib/supabase';

import type { ModoCierre } from '@/lib/cierreReglas';

export { partidoBloqueado } from '@/lib/cierreReglas';
export type { ModoCierre } from '@/lib/cierreReglas';

export const TABLA_CIERRE = 'quiniela_cierre_jornada';

export async function cargarModoCierre(temporada: string, jornada: number): Promise<ModoCierre> {
  const { data, error } = await supabase
    .from(TABLA_CIERRE)
    .select('modo')
    .eq('temporada', temporada)
    .eq('jornada', jornada)
    .maybeSingle();
  if (error || !data) return 'auto';
  const m = (data as { modo?: string }).modo;
  return m === 'abierto' || m === 'cerrado' ? m : 'auto';
}

export async function cargarModosCierre(temporada: string): Promise<Record<number, ModoCierre>> {
  const { data, error } = await supabase
    .from(TABLA_CIERRE)
    .select('jornada, modo')
    .eq('temporada', temporada);
  if (error || !data) return {};
  const out: Record<number, ModoCierre> = {};
  for (const r of data as { jornada: number; modo: string }[]) {
    out[r.jornada] = r.modo === 'abierto' || r.modo === 'cerrado' ? r.modo : 'auto';
  }
  return out;
}
