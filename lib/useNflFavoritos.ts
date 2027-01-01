'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { obtenerUsuario } from '@/lib/sesion';

// Si hay sesión en la quiniela, los equipos seguidos se guardan en el
// user_metadata de Supabase (mismo login, sin cuenta nueva). Si no hay sesión,
// se guardan en este dispositivo. La vista previa no toca datos de pago.
const KEY = 'nfl-equipos-seguidos-v1';

export function useNflFavoritos() {
  const [favoritos, setFavoritos] = useState<string[]>([]);
  const [listo, setListo] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const metaRef = useRef<Record<string, unknown>>({});

  useEffect(() => {
    let vivo = true;
    let inicial: string[] = [];

    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          inicial = parsed.filter((x): x is string => typeof x === 'string');
        }
      }
    } catch {
      // localStorage no disponible.
    }

    (async () => {
      try {
        const { data: { user } } = await obtenerUsuario();
        if (user) {
          const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
          metaRef.current = meta;
          setUserId(user.id);
          const guardados = meta.nfl_equipos_seguidos;
          if (Array.isArray(guardados)) {
            inicial = guardados.filter((x): x is string => typeof x === 'string');
          }
        }
      } catch {
        // Sin sesión o sin red: se queda lo local.
      }
      if (vivo) {
        setFavoritos(inicial);
        setListo(true);
      }
    })();

    return () => { vivo = false; };
  }, []);

  const toggleFavorito = useCallback((abreviatura: string) => {
    setFavoritos(prev => {
      const next = prev.includes(abreviatura)
        ? prev.filter(x => x !== abreviatura)
        : [...prev, abreviatura];

      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // sin persistencia local; el estado de la sesión sigue funcionando.
      }

      if (userId) {
        const nextMeta = { ...metaRef.current, nfl_equipos_seguidos: next };
        metaRef.current = nextMeta;
        supabase.auth.updateUser({ data: nextMeta }).catch(() => {
          // Si falla la red, al menos queda guardado en este dispositivo.
        });
      }

      return next;
    });
  }, [userId]);

  return { favoritos, toggleFavorito, listo };
}
