'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Partido } from '@/types';
import { traducirEstado } from '@/lib/envivo';

interface EntradaVivo {
  id: string;
  api_fixture_id: number | null;
  goles_local_vivo: number | null;
  goles_visitante_vivo: number | null;
  minuto_en_vivo: number | null;
  minuto_extra_vivo: number | null;
  estado_vivo: string | null;
}

const PERIODO_MS = 60_000;

function enVentana(p: Partido, ahora: number): boolean {
  if (p.estado === 'finalizado') return false;
  if (p.estado === 'en_curso') return true;
  if (traducirEstado(p.estado_vivo) === 'vivo') return true;
  const t = new Date(p.fecha_hora).getTime();
  return ahora >= t - 5 * 60_000 && ahora <= t + 3 * 3600_000;
}

/** Devuelve los partidos con el marcador en vivo mezclado. Nunca toca estado ni goles oficiales. */
export function useMarcadorEnVivo<T extends Partido>(partidos: T[]): T[] {
  const [vivo, setVivo] = useState<Record<string, EntradaVivo>>({});
  const partidosRef = useRef(partidos);
  const tickRef = useRef<(() => void) | null>(null);
  useEffect(() => { partidosRef.current = partidos; }, [partidos]);
  // al cargar/cambiar la lista, evalúa la ventana de inmediato (no espera 60 s)
  useEffect(() => { tickRef.current?.(); }, [partidos.length]);

  useEffect(() => {
    let activo = true;
    let enCurso = false;

    const tick = async () => {
      if (!activo || enCurso) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const ahora = Date.now();
      if (!partidosRef.current.some(p => enVentana(p, ahora))) return;
      enCurso = true;
      try {
        const res = await fetch('/api/live');
        if (!res.ok) return;
        const json = await res.json();
        if (!activo || !json?.ok || !Array.isArray(json.partidos)) return;
        const mapa: Record<string, EntradaVivo> = {};
        for (const e of json.partidos as EntradaVivo[]) mapa[e.id] = e;
        setVivo(prev => ({ ...prev, ...mapa }));
      } catch {
        // se conserva el último dato bueno
      } finally {
        enCurso = false;
      }
    };

    tickRef.current = tick;
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    tick();
    const intervalo = setInterval(tick, PERIODO_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      activo = false;
      tickRef.current = null;
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return useMemo(() => {
    return partidos.map(p => {
      const e = vivo[p.id];
      if (!e || p.estado === 'finalizado') return p;
      return {
        ...p,
        api_fixture_id: e.api_fixture_id,
        goles_local_vivo: e.goles_local_vivo,
        goles_visitante_vivo: e.goles_visitante_vivo,
        minuto_en_vivo: e.minuto_en_vivo,
        minuto_extra_vivo: e.minuto_extra_vivo,
        estado_vivo: e.estado_vivo,
      } as T;
    });
  }, [partidos, vivo]);
}
