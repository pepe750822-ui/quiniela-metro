'use client';

import { useCallback, useEffect, useState } from 'react';
import type { NflStandingsRespuesta } from '@/lib/nflStandings';

async function pedirStandings(): Promise<NflStandingsRespuesta> {
  const res = await fetch('/api/nfl/standings', { cache: 'no-store' });
  const json = (await res.json().catch(() => null)) as NflStandingsRespuesta | null;
  if (!res.ok || !json?.ok) throw new Error(json?.error ?? 'No se pudieron cargar las posiciones');
  return json;
}

const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'No se pudieron cargar las posiciones');

/** Siembra NFL. Llamar una sola vez por página y pasar el resultado por props. */
export function useNflStandings() {
  const [data, setData] = useState<NflStandingsRespuesta | null>(null);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    pedirStandings()
      .then(json => { if (vivo) setData(json); })
      .catch(e => { if (vivo) setError(mensaje(e)); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, []);

  const refrescar = useCallback(async () => {
    setActualizando(true);
    try {
      setData(await pedirStandings());
      setError(null);
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setActualizando(false);
    }
  }, []);

  return { data, cargando, actualizando, error, refrescar };
}
