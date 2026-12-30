import { esRespuesta, type LigaId, type RespuestaEstadisticas } from '@/lib/estadisticas';

const clave = (liga: LigaId) => `qm:estadisticas:v1:${liga}`;
const ESPERA_MS = 20000; // la ruta puede consultar ESPN dos veces (8 s cada una)

function leerRespaldo(liga: LigaId): RespuestaEstadisticas | null {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(clave(liga)) ?? 'null');
    return esRespuesta(x, liga) ? x : null;
  } catch {
    return null;
  }
}

/** Pide la tabla; si falla, devuelve la última guardada en el teléfono. Nunca lanza. */
export async function cargarLiga(
  liga: LigaId, signal: AbortSignal,
): Promise<{ data: RespuestaEstadisticas | null; fallo: boolean }> {
  const ctrl = new AbortController();
  const abortar = () => ctrl.abort();
  signal.addEventListener('abort', abortar);
  const reloj = setTimeout(abortar, ESPERA_MS);
  try {
    const res = await fetch(`/api/estadisticas?liga=${liga}`, { cache: 'no-store', signal: ctrl.signal });
    const json: unknown = await res.json();
    if (!res.ok || !esRespuesta(json, liga)) throw new Error('sin datos');
    try {
      localStorage.setItem(clave(liga), JSON.stringify(json));
    } catch { /* almacenamiento lleno o bloqueado */ }
    return { data: json, fallo: false };
  } catch {
    return { data: leerRespaldo(liga), fallo: true };
  } finally {
    clearTimeout(reloj);
    signal.removeEventListener('abort', abortar);
  }
}
