'use client';

import { useCallback, useEffect, useState } from 'react';

// Vista previa: los equipos seguidos viven en este dispositivo (localStorage).
// Cuando Jose apruebe, se pueden mover a una tabla por usuario.
const KEY = 'nfl-equipos-seguidos-v1';

export function useNflFavoritos() {
  const [favoritos, setFavoritos] = useState<string[]>([]);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setFavoritos(parsed.filter((x): x is string => typeof x === 'string'));
        }
      }
    } catch {
      // localStorage no disponible: seguimos sin favoritos.
    }
    setListo(true);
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
      return next;
    });
  }, []);

  return { favoritos, toggleFavorito, listo };
}
