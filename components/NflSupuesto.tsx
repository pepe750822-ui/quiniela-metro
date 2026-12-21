'use client';

import { useCallback, useEffect, useState } from 'react';
import type { NflConferencia, NflStandingEquipo, NflStandingsRespuesta } from '@/lib/nflStandings';

const formatoCorte = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

function NombreEquipo({ equipo }: { equipo?: NflStandingEquipo }) {
  if (!equipo) return <>—</>;
  return (
    <>
      {equipo.nombreCorto}
      {equipo.clasificado && <span style={{ color: 'var(--ex)' }}> *</span>}
    </>
  );
}

/**
 * Supuesto de playoffs con la siembra de hoy (seed de ESPN).
 * Es solo visual: no escribe en Supabase ni es el cuadro oficial del pozo.
 */
export default function NflSupuesto() {
  const [data, setData] = useState<NflStandingsRespuesta | null>(null);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const res = await fetch('/api/nfl/standings', { cache: 'no-store' });
      const json = (await res.json()) as NflStandingsRespuesta;
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? 'No se pudo cargar ESPN');
      }
      setData(json);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar ESPN');
    } finally {
      setCargando(false);
      setActualizando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const refrescar = () => {
    setActualizando(true);
    cargar();
  };

  const conferencias: NflConferencia[] = data?.conferencias ?? [];

  return (
    <section
      aria-labelledby="nfl-supuesto"
      className="rounded-[16px] p-4"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="senal mb-1" style={{ color: 'var(--orange)' }}>
            Supuesto de playoffs
          </p>
          <h2
            id="nfl-supuesto"
            className="font-display"
            style={{ fontSize: 24, lineHeight: 1, color: 'var(--ink)' }}
          >
            Si hoy terminara la temporada
          </h2>
        </div>
        <span
          className="rounded-full px-2 py-1 text-[9px] font-bold shrink-0"
          style={{ background: 'var(--rs)', color: '#2B1D00' }}
        >
          PROVISIONAL
        </span>
      </div>

      {error && data && (
        <p
          className="rounded-[10px] p-2 mt-2 text-[11px] font-semibold leading-snug"
          style={{ background: 'var(--flS)', color: 'var(--fl)' }}
        >
          No se pudo actualizar. Mostrando el último corte del {formatoCorte(data.actualizado)} — datos desactualizados.
        </p>
      )}

      {cargando && !data ? (
        <p className="text-center py-6 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
          Cargando supuesto de playoffs…
        </p>
      ) : error && !data ? (
        <div className="py-4 text-center">
          <p className="text-[12px] font-bold" style={{ color: 'var(--ink)' }}>
            No se pudo cargar el supuesto
          </p>
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </p>
          <button
            type="button"
            onClick={() => { setCargando(true); cargar(); }}
            className="mt-3 h-8 px-4 rounded-lg text-[11px] font-bold"
            style={{ background: 'var(--br)', color: 'var(--brI)' }}
          >
            Reintentar
          </button>
        </div>
      ) : data ? (
        <>
          {conferencias.map(conf => {
            const seeds = conf.equipos.slice(0, 7);
            const porSeed = (n: number) => seeds.find(e => e.posicion === n);
            const bye = porSeed(1);
            const cruces: [number, number][] = [[2, 7], [3, 6], [4, 5]];
            return (
              <div key={conf.id} className="mt-3">
                <h3 className="font-display" style={{ fontSize: 22, lineHeight: 1, color: 'var(--ink)' }}>
                  {conf.id}
                </h3>
                <div
                  className="mt-1 rounded-[12px] p-2.5"
                  style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)' }}
                >
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--ex)' }}>
                    Descansa 1: <NombreEquipo equipo={bye} />{bye ? ` (${bye.record})` : ''}
                  </p>
                  {cruces.map(([a, b]) => {
                    const ea = porSeed(a);
                    const eb = porSeed(b);
                    return (
                      <div key={`${a}-${b}`} className="flex items-center gap-1.5 mt-1.5 text-[12px]">
                        <span className="font-bold shrink-0" style={{ color: 'var(--ink)' }}>
                          ({a}) <NombreEquipo equipo={ea} />
                        </span>
                        <span style={{ color: 'var(--mut)' }}>vs</span>
                        <span className="font-bold shrink-0" style={{ color: 'var(--ink)' }}>
                          ({b}) <NombreEquipo equipo={eb} />
                        </span>
                        <span className="ml-auto text-[10px] shrink-0" style={{ color: 'var(--mut)' }}>
                          {ea?.record ?? '—'} / {eb?.record ?? '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <p className="text-[11px] mt-2 leading-snug" style={{ color: 'var(--text-secondary)' }}>
            1 descansa (bye); 2 vs 7, 3 vs 6 y 4 vs 5. Después de cada ronda el cuadro se re-siembra.
            <span style={{ color: 'var(--ex)' }}> *</span> ya clasificado.
          </p>
          <p className="text-[10px] mt-1 leading-snug" style={{ color: 'var(--mut)' }}>
            Se actualiza con ESPN al abrir esta página; la siembra se reacomoda cada semana hasta la Semana 18.
            No es el cuadro oficial.
          </p>
          <p className="text-[11px] mt-1.5 font-semibold" style={{ color: 'var(--ink)' }}>
            Corte: {formatoCorte(data.actualizado)} (CDMX) · Fuente: ESPN
          </p>
        </>
      ) : null}

      <div className="flex items-center justify-end mt-2">
        {data && (
          <button
            type="button"
            onClick={refrescar}
            disabled={actualizando || cargando}
            className="h-8 px-3 rounded-full text-[11px] font-bold disabled:opacity-50"
            style={{ background: 'var(--bg-card)', color: 'var(--ink)', border: '1px solid var(--border)' }}
          >
            {actualizando ? 'Actualizando…' : '↻ Actualizar'}
          </button>
        )}
      </div>
    </section>
  );
}
