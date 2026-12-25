'use client';

import { Fragment, useState } from 'react';
import { SIN_DATO, type Celda, type Corte, type Equipo } from '@/lib/estadisticas';

function Logo({ equipo }: { equipo: Equipo }) {
  const [fallo, setFallo] = useState<string | null>(null);
  if (!equipo.logo || fallo === equipo.logo) {
    return (
      <span aria-hidden="true" className="flex items-center justify-center shrink-0 rounded-full text-[8px] font-bold overflow-hidden"
        style={{ width: 20, height: 20, background: 'var(--sf2)', color: 'var(--ink2)' }}>
        {equipo.abreviatura.slice(0, 3)}
      </span>
    );
  }
  return (
    <img src={equipo.logo} alt="" width={20} height={20} loading="lazy" className="object-contain shrink-0"
      style={{ width: 20, height: 20 }} onError={() => setFallo(equipo.logo)} />
  );
}

const TH = 'px-1 py-2 text-center text-[11px] font-bold uppercase';
const TD = 'px-1 py-2 text-center text-[13px] tabular-nums whitespace-nowrap';

function Marco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[14px] overflow-hidden"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)', boxShadow: '0 8px 20px -14px rgba(0,0,0,.45)' }}>
      <table className="w-full border-collapse" style={{ color: 'var(--ink)' }}>
        <caption className="sr-only">Posiciones: {titulo}</caption>
        {children}
      </table>
    </div>
  );
}

function CeldaEquipo({ equipo, detalle }: { equipo: Equipo; detalle?: React.ReactNode }) {
  return (
    <th scope="row" className="w-full max-w-0 px-1 py-1.5 text-left font-semibold">
      <span className="flex items-center gap-1.5">
        <Logo equipo={equipo} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px]" title={equipo.nombre}>{equipo.corto}</span>
          {detalle}
        </span>
      </span>
    </th>
  );
}

export function TablaFutbol({ titulo, equipos }: { titulo: string; equipos: Equipo[] }) {
  const columnas: { id: string; titulo: string; nombre: string; valor: (e: Equipo) => Celda; ancho?: boolean }[] = [
    { id: 'jj', titulo: 'JJ', nombre: 'Juegos jugados', valor: e => e.jj },
    { id: 'g', titulo: 'G', nombre: 'Ganados', valor: e => e.g },
    { id: 'e', titulo: 'E', nombre: 'Empatados', valor: e => e.e },
    { id: 'p', titulo: 'P', nombre: 'Perdidos', valor: e => e.p },
    { id: 'gf', titulo: 'GF', nombre: 'Goles a favor', valor: e => e.gf, ancho: true },
    { id: 'gc', titulo: 'GC', nombre: 'Goles en contra', valor: e => e.gc, ancho: true },
    { id: 'dif', titulo: 'DIF', nombre: 'Diferencia de goles', valor: e => e.dif },
    { id: 'pts', titulo: 'PTS', nombre: 'Puntos', valor: e => e.pts },
  ];

  return (
    <Marco titulo={titulo}>
      <thead style={{ background: 'var(--sf2)', color: 'var(--mut)' }}>
        <tr>
          <th scope="col" className={`${TH} pl-2`}>#</th>
          <th scope="col" className={`${TH} text-left`}>Equipo</th>
          {columnas.map(c => (
            <th key={c.id} scope="col" title={c.nombre} className={`${TH} ${c.ancho ? 'hidden sm:table-cell' : ''}`}>{c.titulo}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {equipos.map((e, i) => (
          <tr key={e.nombre} style={{ borderTop: '1px solid var(--ln)' }}>
            <td className={`${TD} pl-2`} style={{ color: 'var(--mut)', boxShadow: e.zona ? `inset 4px 0 0 ${e.zona.color}` : undefined }}>
              {e.posicion.v ?? i + 1}
            </td>
            <CeldaEquipo equipo={e} />
            {columnas.map(c => (
              <td key={c.id}
                className={`${TD} ${c.ancho ? 'hidden sm:table-cell' : ''} ${c.id === 'pts' ? 'font-bold pr-2' : ''}`}>
                {c.valor(e).t}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Marco>
  );
}

export function LeyendaZonas({ equipos }: { equipos: Equipo[] }) {
  // ESPN usa dos tonos para una misma zona (playoffs de Champions): un renglón con ambos colores.
  const zonas = new Map<string, Set<string>>();
  for (const { zona } of equipos) {
    if (zona) zonas.set(zona.texto, (zonas.get(zona.texto) ?? new Set()).add(zona.color));
  }
  if (!zonas.size) return null;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]" style={{ color: 'var(--ink2)' }} aria-label="Zonas de la tabla">
      {[...zonas].map(([texto, colores]) => (
        <li key={texto} className="flex items-center gap-1.5">
          {[...colores].map(c => (
            <span key={c} aria-hidden="true" className="inline-block rounded-sm" style={{ width: 10, height: 10, background: c }} />
          ))}
          {texto}
        </li>
      ))}
    </ul>
  );
}

function Insignia({ equipo }: { equipo: Equipo }) {
  if (!equipo.clasificado && !equipo.eliminado) return null;
  return (
    <span className="rounded px-1 font-bold"
      style={equipo.clasificado
        ? { background: 'var(--ex)', color: 'var(--exI)' }
        : { background: 'var(--flS)', color: 'var(--fl)' }}>
      {equipo.clasificado ? '✓ Clasificado' : 'Eliminado'}
    </span>
  );
}

/** NFL, NBA y béisbol. `cortes` dibuja líneas punteadas después de esas posiciones. */
export function TablaAmericana({
  titulo, equipos, esNfl, cortes = [], usarSiembra = false,
}: {
  titulo: string;
  equipos: Equipo[];
  esNfl: boolean;
  cortes?: Corte[];
  usarSiembra?: boolean;
}) {
  return (
    <Marco titulo={titulo}>
      <thead style={{ background: 'var(--sf2)', color: 'var(--mut)' }}>
        <tr>
          <th scope="col" className={`${TH} pl-2`}>#</th>
          <th scope="col" className={`${TH} text-left`}>Equipo</th>
          <th scope="col" title="Ganados" className={TH}>G</th>
          <th scope="col" title="Perdidos" className={TH}>P</th>
          {esNfl && <th scope="col" title="Empatados" className={TH}>E</th>}
          <th scope="col" title="Porcentaje de victorias" className={TH}>%</th>
          {!esNfl && <th scope="col" title="Juegos de ventaja" className={TH}>JV</th>}
          <th scope="col" title="Diferencia de puntos" className={`${TH} ${esNfl ? '' : 'hidden sm:table-cell'}`}>DIF</th>
          <th scope="col" className={`${TH} hidden sm:table-cell`}>Racha</th>
        </tr>
      </thead>
      <tbody>
        {equipos.map((e, i) => {
          const corte = cortes.find(c => c.tras === i + 1 && i + 1 < equipos.length);
          return (
            <Fragment key={e.nombre}>
              <tr style={{ borderTop: '1px solid var(--ln)' }}>
                <td className={`${TD} pl-2`} style={{ color: 'var(--mut)' }}>{usarSiembra ? e.siembra : i + 1}</td>
                <CeldaEquipo equipo={e} detalle={
                  <span className={`flex flex-wrap gap-x-1.5 whitespace-nowrap text-[10px] font-medium ${e.clasificado || e.eliminado ? '' : 'sm:hidden'}`}
                    style={{ color: 'var(--mut)' }}>
                    <Insignia equipo={e} />
                    {e.racha !== SIN_DATO && <span className="sm:hidden">Racha {e.racha}</span>}
                    {!esNfl && e.dif.t !== SIN_DATO && <span className="sm:hidden">DIF {e.dif.t}</span>}
                  </span>
                } />
                <td className={`${TD} font-bold`}>{e.g.t}</td>
                <td className={TD}>{e.p.t}</td>
                {esNfl && <td className={TD}>{e.e.t}</td>}
                <td className={TD}>{e.pct.t}</td>
                {!esNfl && <td className={`${TD} pr-2 sm:pr-1`}>{e.jv.t}</td>}
                <td className={`${TD} ${esNfl ? 'pr-2 sm:pr-1' : 'hidden sm:table-cell'}`}>{e.dif.t}</td>
                <td className={`${TD} hidden sm:table-cell`}>{e.racha}</td>
              </tr>
              {corte && (
                <tr>
                  <td colSpan={8} className="px-2 py-1">
                    <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--br)' }}>
                      <span aria-hidden="true" className="flex-1 border-t-2 border-dashed" style={{ borderColor: 'var(--br)' }} />
                      {corte.texto}
                      <span aria-hidden="true" className="flex-1 border-t-2 border-dashed" style={{ borderColor: 'var(--br)' }} />
                    </span>
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </Marco>
  );
}

export function TablaF1({ titulo, equipos, columna }: { titulo: string; equipos: Equipo[]; columna: 'Piloto' | 'Escudería' }) {
  return (
    <Marco titulo={titulo}>
      <thead style={{ background: 'var(--sf2)', color: 'var(--mut)' }}>
        <tr>
          <th scope="col" className={`${TH} pl-2`}>#</th>
          <th scope="col" className={`${TH} text-left`}>{columna}</th>
          <th scope="col" title="Puntos" className={TH}>PTS</th>
          <th scope="col" title="Puntos detrás del líder" className={`${TH} pr-2 whitespace-nowrap`}>Dif. líder</th>
        </tr>
      </thead>
      <tbody>
        {equipos.map((e, i) => (
          <tr key={e.nombre} style={{ borderTop: '1px solid var(--ln)' }}>
            <td className={`${TD} pl-2`} style={{ color: 'var(--mut)', boxShadow: e.zona ? `inset 4px 0 0 ${e.zona.color}` : undefined }}>
              {e.posicion.v ?? i + 1}
            </td>
            <CeldaEquipo equipo={e} detalle={e.clasificado && (
              <span className="block text-[10px]">
                <span className="rounded px-1 font-bold" style={{ background: 'var(--ex)', color: 'var(--exI)' }}>🏆 Campeón</span>
              </span>
            )} />
            <td className={`${TD} font-bold`}>{e.pts.t}</td>
            <td className={`${TD} pr-2`}>{e.dif.t}</td>
          </tr>
        ))}
      </tbody>
    </Marco>
  );
}
