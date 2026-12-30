import { NextResponse } from 'next/server';
import { NFL_JORNADA, NFL_TEMPORADA } from '@/lib/nfl';
import { clienteServicio, quienPide } from '@/lib/nflSiembraServer';

export const dynamic = 'force-dynamic';

const responder = (error: string | null, status = 200) =>
  NextResponse.json(error ? { ok: false, error } : { ok: true }, { status, headers: { 'Cache-Control': 'no-store' } });

// Quita el campeón propio. Va por servidor porque la tabla no tiene política RLS de borrado.
export async function DELETE(request: Request) {
  const quien = await quienPide(request);
  if (!quien) return responder('Inicia sesión para quitar tu campeón.', 401);

  const supabase = clienteServicio();
  const { data: partidos, error: errorPartidos } = await supabase
    .from('quiniela_partidos')
    .select('fecha_hora, estado')
    .eq('temporada', NFL_TEMPORADA)
    .eq('jornada', NFL_JORNADA);
  if (errorPartidos) {
    console.error('[nfl campeon]', errorPartidos.message);
    return responder('No se pudo verificar si la elección sigue abierta. Intenta de nuevo.', 500);
  }
  // Sin calendario no se puede verificar: se trata como cerrado.
  if (!partidos?.length) return responder('No se pudo verificar si la elección sigue abierta.', 409);

  const primerPartido = Math.min(...partidos.map(p => new Date(p.fecha_hora).getTime()));
  // Negado a propósito: una fecha inválida (NaN) también cierra.
  if (partidos.some(p => p.estado !== 'pendiente') || !(Date.now() < primerPartido)) {
    return responder('La elección de campeón ya cerró.', 409);
  }

  const { error } = await supabase
    .from('quiniela_prediccion_campeon_lc')
    .delete()
    .eq('user_id', quien.userId)
    .eq('temporada', NFL_TEMPORADA);
  if (error) {
    console.error('[nfl campeon]', error.message);
    return responder('No se pudo quitar tu campeón. Intenta de nuevo.', 500);
  }
  return responder(null);
}
