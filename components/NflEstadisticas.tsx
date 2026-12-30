'use client';

import { useState } from 'react';
import type { useNflStandings } from '@/lib/useNflStandings';
import {
  estadoEquipo,
  formatoCorte,
  type NflConferenciaId,
  type NflEstadoEquipo,
  type NflStandingEquipo,
} from '@/lib/nflStandings';

type Vista = 'divisional' | 'comodin';

const DIVISIONES = [
  ['East', 'Este'], ['North', 'Norte'], ['South', 'Sur'], ['West', 'Oeste'],
] as const;

const CHIP: Record<NflEstadoEquipo, { texto: string; fondo: string; color: string }> = {
  clasificado: { texto: 'Clasificado', fondo: 'var(--ex)', color: 'var(--exI)' },
  pelea: { texto: 'En pelea', fondo: 'var(--sf2)', color: 'var(--ink2)' },
  eliminado: { texto: 'Eliminado', fondo: 'var(--flS)', color: 'var(--fl)' },
};

function Selector<T extends string>({ etiqueta, opciones, valor, onChange }: {
  etiqueta: string;
  opciones: readonly (readonly [T, string])[];
  valor: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="grid grid-cols-2 gap-1 rounded-[12px] p-1" style={{ background: 'var(--sf2)' }}>
      {opciones.map(([id, texto]) => (
        <button
          key={id}
          type="button"
          aria-pressed={valor === id}
          onClick={() => onChange(id)}
          className="min-h-11 rounded-[9px] text-[13px] font-bold"
          style={valor === id ? { background: 'var(--br)', color: 'var(--brI)' } : { color: 'var(--ink2)' }}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

function Tabla({ titulo, equipos, corte }: { titulo: string; equipos: NflStandingEquipo[]; corte?: boolean }) {
  return (
    <div className="overflow-hidden rounded-[12px]" style={{ border: '1px solid var(--ln)' }}>
      <table className="w-full table-fixed border-collapse tabular-nums" style={{ color: 'var(--ink)' }}>
        <caption className="px-2 py-2 text-left text-[12px] font-bold uppercase tracking-wide" style={{ background: 'var(--sf2)' }}>
          {titulo}
        </caption>
        <thead>
          <tr className="text-[11px]" style={{ color: 'var(--mut)' }}>
            <th scope="col" className="px-2 py-1 text-left font-semibold">Equipo</th>
            <th scope="col" className="w-7 py-1 text-center font-semibold"><abbr title="Ganados">G</abbr></th>
            <th scope="col" className="w-7 py-1 text-center font-semibold"><abbr title="Perdidos">P</abbr></th>
            <th scope="col" className="w-7 py-1 text-center font-semibold"><abbr title="Empatados">E</abbr></th>
            <th scope="col" className="w-12 py-1 pr-2 text-right font-semibold"><abbr title="Porcentaje">%</abbr></th>
          </tr>
        </thead>
        <tbody>
          {equipos.flatMap(e => {
            const chip = CHIP[estadoEquipo(e)];
            const enZona = e.posicion <= 7;
            const fila = (
              <tr key={e.nombre} style={{ borderTop: '1px solid var(--ln)' }}>
                <th scope="row" className="px-2 py-2 text-left font-normal">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                      style={enZona
                        ? { background: 'var(--rs)', color: '#2B1D00' }
                        : { border: '1px solid var(--ln)', color: 'var(--mut)' }}
                      title={`Semilla ${e.posicion}`}
                    >
                      <span className="sr-only">Semilla </span>{e.posicion}
                    </span>
                    {e.logo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={e.logo} alt="" width={24} height={24} loading="lazy" className="h-6 w-6 shrink-0" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">{e.nombreCorto}</span>
                      <span className="inline-block rounded-full px-1.5 text-[11px] font-semibold" style={{ background: chip.fondo, color: chip.color }}>
                        {chip.texto}
                      </span>
                    </span>
                  </span>
                </th>
                <td className="text-center text-[13px]">{e.ganados}</td>
                <td className="text-center text-[13px]">{e.perdidos}</td>
                <td className="text-center text-[13px]">{e.empatados}</td>
                <td className="pr-2 text-right text-[12px]">{e.porcentaje}</td>
              </tr>
            );
            if (!corte || e.posicion !== 7) return [fila];
            return [fila, (
              <tr key="corte">
                <td colSpan={5} className="px-2 py-1 text-center text-[11px] font-bold uppercase tracking-wide"
                  style={{ borderTop: '3px dashed var(--br)', color: 'var(--br)' }}>
                  Línea de corte · pasan las semillas 1 a 7
                </td>
              </tr>
            )];
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function NflEstadisticas({ standings }: { standings: ReturnType<typeof useNflStandings> }) {
  const { data, cargando, actualizando, error, refrescar } = standings;
  const [vista, setVista] = useState<Vista>('divisional');
  const [conf, setConf] = useState<NflConferenciaId>('AFC');
  const equipos = data?.conferencias.find(c => c.id === conf)?.equipos ?? [];

  return (
    <section id="siembra" aria-labelledby="siembra-titulo" className="space-y-3 rounded-[16px] p-3" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="siembra-titulo" className="font-display" style={{ fontSize: 26, lineHeight: 1, color: 'var(--ink)' }}>
            Estadísticas NFL
          </h2>
          {data?.provisional && (
            <p className="mt-1 text-[11px]" style={{ color: 'var(--ink2)' }}>
              <strong className="mr-1 rounded px-1.5 py-0.5" style={{ background: 'var(--rs)', color: '#2B1D00' }}>PROVISIONAL</strong>
              hasta que termine la Semana 18
            </p>
          )}
          {data && (
            <p className="mt-1 text-[11px]" style={{ color: 'var(--mut)' }}>
              Corte: {formatoCorte(data.actualizado)} (CDMX) · Fuente: {data.fuente}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => refrescar()}
          disabled={actualizando || cargando}
          className="min-h-11 shrink-0 rounded-[10px] px-3 text-[12px] font-bold disabled:opacity-50"
          style={{ background: 'var(--ink)', color: 'var(--bg)' }}
        >
          {actualizando ? 'Actualizando…' : '↻ Actualizar'}
        </button>
      </div>

      {data?.aviso && (
        <p role="status" className="rounded-[10px] px-3 py-2 text-[12px]" style={{ background: 'var(--flS)', color: 'var(--fl)' }}>{data.aviso}</p>
      )}
      {error && <p role="alert" className="text-[12px]" style={{ color: 'var(--fl)' }}>{error}</p>}

      {cargando ? (
        <p className="py-6 text-center text-[12px]" style={{ color: 'var(--mut)' }}>Cargando posiciones…</p>
      ) : data && (
        <>
          <Selector etiqueta="Tipo de tabla" valor={vista} onChange={setVista}
            opciones={[['divisional', 'Divisional'], ['comodin', 'Comodín']]} />
          <Selector etiqueta="Conferencia" valor={conf} onChange={setConf}
            opciones={[['AFC', 'AFC'], ['NFC', 'NFC']]} />
          {vista === 'divisional' ? (
            DIVISIONES.map(([clave, nombre]) => (
              <Tabla
                key={`${conf}-${clave}`}
                titulo={`${conf} ${nombre}`}
                equipos={data.divisiones.find(d => d.id === `${conf} ${clave}`)?.equipos ?? []}
              />
            ))
          ) : (
            <>
              <Tabla titulo={`${conf} · Líderes de división`} equipos={equipos.filter(e => e.posicion <= 4)} />
              <Tabla titulo={`${conf} · Comodín`} equipos={equipos.filter(e => e.posicion >= 5)} corte />
            </>
          )}
        </>
      )}
    </section>
  );
}
