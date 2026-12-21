'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { NflStandingEquipo, NflStandingsRespuesta } from '@/lib/nflStandings';

/** Resumen AFC/NFC + clasificados + acceso a la tabla completa. */
export default function NflClasificados() {
  const [data, setData] = useState<NflStandingsRespuesta | null>(null);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetch('/api/nfl/standings', { cache: 'no-store' })
      .then(r => r.json() as Promise<NflStandingsRespuesta>)
      .then(j => {
        if (vivo && j.ok) setData(j);
      })
      .catch(() => {})
      .finally(() => {
        if (vivo) setCargado(true);
      });
    return () => { vivo = false; };
  }, []);

  const clasificados: NflStandingEquipo[] = data?.clasificados ?? [];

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
            Tabla AFC y NFC · récord y posición
          </p>
        </div>
        <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--br)' }}>
          Ver tabla →
        </span>
      </div>

      {clasificados.length > 0 && (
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
      )}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {data.conferencias.map(conf => (
              <div
                key={conf.id}
                className="rounded-[10px] p-2"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)' }}
              >
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--mut)' }}>
                  {conf.id}
                </p>
                {conf.equipos.slice(0, 7).map(e => (
                  <div key={e.abreviatura || e.nombre} className="flex items-center gap-1 leading-[17px] text-[10px]">
                    <span className="w-3 text-right shrink-0" style={{ color: 'var(--mut)' }}>{e.posicion}</span>
                    <span
                      className="flex-1 truncate font-semibold"
                      style={{ color: e.clasificado ? 'var(--ex)' : 'var(--ink)' }}
                    >
                      {e.nombreCorto}{e.clasificado ? ' *' : ''}
                    </span>
                    <span className="shrink-0" style={{ color: 'var(--mut)' }}>{e.record}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="text-[9px] mt-1" style={{ color: 'var(--mut)' }}>
            Siembra provisional 1-7 · * ya clasificado
          </p>
          <p className="text-[9px] mt-1 leading-snug" style={{ color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--ink)' }}>En la pelea:</strong>{' '}
            {data.conferencias.map(c => {
              const vivos = c.equipos
                .filter(e => e.posicion > 7 && !e.eliminado)
                .map(e => e.nombreCorto)
                .join(', ');
              return `${c.id}: ${vivos || '—'}`;
            }).join(' · ')}
          </p>
          <p className="text-[9px] mt-1 leading-snug" style={{ color: 'var(--mut)' }}>
            <strong>Eliminados:</strong>{' '}
            {data.conferencias.map(c => {
              const fuera = c.equipos.filter(e => e.eliminado).map(e => e.nombreCorto).join(', ');
              return `${c.id}: ${fuera || '—'}`;
            }).join(' · ')}
          </p>
        </>
      ) : (
        <p className="text-[11px] mt-2" style={{ color: 'var(--mut)' }}>
          {cargado ? 'Ver tabla AFC/NFC →' : 'Cargando clasificados…'}
        </p>
      )}
    </Link>
  );
}
