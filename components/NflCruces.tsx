'use client';

import type { useNflStandings } from '@/lib/useNflStandings';
import { formatoCorte, type NflStandingEquipo } from '@/lib/nflStandings';

const ORO = '#F2B632';
const CLARO = '#F4F1EA';
const TENUE = '#B9B4A8';

const CRUCES = [[2, 7], [3, 6], [4, 5]] as const;

function Equipo({ equipo }: { equipo?: NflStandingEquipo }) {
  if (!equipo) return <p className="px-2 py-2 text-[13px]" style={{ color: TENUE }}>Por definir</p>;
  return (
    <div className="flex min-h-11 items-center gap-2 px-2 py-1.5">
      <span className="w-5 shrink-0 text-center text-[13px] font-bold tabular-nums" style={{ color: ORO }}>
        <span className="sr-only">Semilla </span>{equipo.posicion}
      </span>
      {equipo.logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={equipo.logo} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 shrink-0" />
      )}
      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold" style={{ color: CLARO }}>{equipo.nombreCorto}</span>
      <span className="text-[12px] tabular-nums" style={{ color: TENUE }}>{equipo.record}</span>
      <span className="w-4 shrink-0 text-center text-[13px] font-bold" style={{ color: ORO }}>
        {equipo.clasificado && <><span aria-hidden="true">✓</span><span className="sr-only">Ya clasificó</span></>}
      </span>
    </div>
  );
}

export default function NflCruces({ standings }: { standings: ReturnType<typeof useNflStandings> }) {
  const { data, cargando, error } = standings;

  return (
    <section id="cruces" aria-labelledby="cruces-titulo" className="rounded-[18px] p-3"
      style={{
        background: `radial-gradient(120% 60% at 50% 0%, rgba(242,182,50,.16), transparent 70%), #0B0D12`,
        border: '1px solid rgba(242,182,50,.35)',
        color: CLARO,
      }}>
      <h2 id="cruces-titulo" className="font-display text-center" style={{ fontSize: 24, lineHeight: 1.05, color: ORO }}>
        Así quedarían los playoffs si acabara hoy
      </h2>
      {data && (
        <p className="mt-1 text-center text-[11px]" style={{ color: TENUE }}>
          {data.provisional ? 'Provisional · ' : ''}Corte: {formatoCorte(data.actualizado)} (CDMX) · {data.fuente}
        </p>
      )}
      {data?.aviso && <p role="status" className="mt-1 text-center text-[11px]" style={{ color: ORO }}>{data.aviso}</p>}

      {!data ? (
        <p className="py-6 text-center text-[12px]" style={{ color: TENUE }}>
          {cargando ? 'Cargando cruces…' : error ?? 'Sin datos por ahora.'}
        </p>
      ) : (
        <>
          {data.conferencias.map(conf => {
            const semilla = (n: number) => conf.equipos.find(e => e.posicion === n);
            return (
              <div key={conf.id} className="mt-4">
                <h3 className="font-display mb-2 text-center" style={{ fontSize: 22, letterSpacing: 2, color: CLARO }}>{conf.id}</h3>
                <div className="rounded-[12px]" style={{ border: `1px solid ${ORO}`, background: 'rgba(242,182,50,.10)' }}>
                  <p className="pt-2 text-center text-[11px] font-bold uppercase tracking-widest" style={{ color: ORO }}>Descansa</p>
                  <Equipo equipo={semilla(1)} />
                </div>
                <ol className="mt-2 space-y-2">
                  {CRUCES.map(([alta, baja]) => (
                    <li key={alta} className="flex items-stretch">
                      <div className="min-w-0 flex-1 rounded-[12px]" style={{ background: '#151924', border: '1px solid #2A3040' }}>
                        <Equipo equipo={semilla(alta)} />
                        <div style={{ borderTop: '1px solid #2A3040' }}>
                          <Equipo equipo={semilla(baja)} />
                        </div>
                      </div>
                      {/* Llave del bracket */}
                      <div aria-hidden="true" className="my-5 w-3 rounded-r-[6px]"
                        style={{ borderTop: `2px solid ${ORO}`, borderRight: `2px solid ${ORO}`, borderBottom: `2px solid ${ORO}` }} />
                      <div aria-hidden="true" className="w-2 self-center" style={{ borderTop: `2px solid ${ORO}` }} />
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
          <p className="mt-3 text-center text-[11px]" style={{ color: TENUE }}>
            <span style={{ color: ORO }}>✓</span> ya clasificó · El de arriba juega en casa
          </p>
        </>
      )}
    </section>
  );
}
