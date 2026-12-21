'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { NflStandingEquipo, NflStandingsRespuesta } from '@/lib/nflStandings';

/** Resumen de clasificados a playoffs + acceso a la tabla AFC/NFC. */
export default function NflClasificados() {
  const [clasificados, setClasificados] = useState<NflStandingEquipo[]>([]);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetch('/api/nfl/standings', { cache: 'no-store' })
      .then(r => r.json() as Promise<NflStandingsRespuesta>)
      .then(j => {
        if (vivo && j.ok) setClasificados(j.clasificados ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (vivo) setCargado(true);
      });
    return () => { vivo = false; };
  }, []);

  return (
    <Link
      href="/nfl/posiciones"
      className="block rounded-[16px] p-4"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
            🏈 Clasificados a playoffs
          </p>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Tabla AFC y NFC con récord y posición
          </p>
        </div>
        <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--br)' }}>
          Ver tabla →
        </span>
      </div>

      {clasificados.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {clasificados.map(c => (
            <span
              key={`${c.conferencia}-${c.abreviatura}`}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)', color: 'var(--ink)' }}
            >
              {c.logo && (
                <img src={c.logo} alt="" width={16} height={16} className="object-contain" loading="lazy" />
              )}
              {c.nombreCorto}
              <span style={{ color: 'var(--mut)' }}>{c.record}</span>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[11px] mt-2" style={{ color: 'var(--mut)' }}>
          {cargado ? 'Ver tabla AFC/NFC →' : 'Cargando clasificados…'}
        </p>
      )}
    </Link>
  );
}
