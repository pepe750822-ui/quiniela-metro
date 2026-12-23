'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { NFL_BONO_CAMPEON, NFL_RONDAS, NFL_TOTAL_PARTIDOS } from '@/lib/nfl';
import { useNflStandings } from '@/lib/useNflStandings';
import { NflEscudo, esPorDefinir, nombreCortoNfl } from '@/components/NflJuegoCard';

interface Pick {
  lleno: boolean;
  ganador: string | null;
  rango: string | null;
  ganadorPts: number;
  rangoPts: number;
  total: number;
}

interface Partido {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  estado: string;
  fecha_hora: string;
  logo_local: string | null;
  logo_visitante: string | null;
  clasificado: string | null;
  cerrado: boolean;
  ganador: string | null;
  rangoFinal: string | null;
  picks: Record<string, Pick>;
  /** Solo en «Si acabara hoy»: marcador supuesto. */
  supuesto?: boolean;
  enVivo?: boolean;
}

interface Participante {
  user_id: string;
  nombre: string;
  pagado: boolean;
  puntosPartidos: number;
  puntos: number;
  campeon: string | null;
  campeonElegido?: boolean;
  campeonPts: number;
  puntosSupuestos?: number;
  campeonSupuesto?: boolean;
}

interface Tabla {
  partidos: Partido[];
  participantes: Participante[];
  campeonReal: string | null;
  eliminadosPlayoffs: string[];
  terminado?: boolean;
}

const chipPuntos = (pts: number) =>
  pts >= 2 ? { background: '#F2B632', color: '#1A1203' }
    : pts === 1 ? { background: 'var(--ex)', color: 'var(--exI)' }
    : { background: 'var(--sf2)', color: 'var(--mut)' };

// Puntos supuestos: solo contorno.
const chipSupuesto = (pts: number) => ({
  border: `1px solid ${pts >= 2 ? '#F2B632' : pts === 1 ? 'var(--ex)' : 'var(--ln)'}`,
  color: pts === 1 ? 'var(--ex)' : pts >= 2 ? 'var(--ink)' : 'var(--mut)',
});

// Columnas de total (en medio y final); --brS es opaco, sirve para el encabezado fijo.
const estiloTotal = { minWidth: 68, background: 'var(--brS)', color: 'var(--br)' };

export function ReglaPuntosNfl() {
  return (
    <>
      <strong>2</strong> si aciertas ganador y rango, <strong>1</strong> si solo ganador, <strong>0</strong> si falla ganador aunque rango coincida. Campeón <strong>+{NFL_BONO_CAMPEON}</strong> al final. Solo compiten pagados.
    </>
  );
}

export default function NflTablaCompleta({ simulacro, aviso }: { simulacro?: Tabla; aviso?: React.ReactNode }) {
  const { data: standings } = useNflStandings();
  const [consultada, setTabla] = useState<Tabla | null>(null);
  const [error, setError] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const contenedor = useRef<HTMLDivElement>(null);
  const tabla = simulacro ?? consultada;

  const cargar = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      setUserId(data.session?.user.id ?? null);
      const res = await fetch('/api/nfl/tabla', {
        cache: 'no-store',
        headers: data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {},
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error();
      setTabla(json as Tabla);
      setError('');
    } catch {
      setError('No se pudo actualizar la tabla.');
    }
  }, []);

  useEffect(() => {
    if (simulacro) return;
    const refrescar = () => {
      if (document.visibilityState === 'visible') void cargar();
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado se actualiza después de consultar el servidor
    void cargar();
    const id = window.setInterval(refrescar, 60000);
    document.addEventListener('visibilitychange', refrescar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', refrescar);
    };
  }, [cargar, simulacro]);

  // Recorre solo la zona de en medio (scrollLeft) hasta la columna indicada.
  const irA = useCallback((columna: string) => {
    const caja = contenedor.current;
    const th = caja?.querySelector<HTMLElement>(`[data-col="${columna}"]`);
    const fija = caja?.querySelector<HTMLElement>('thead .nfl-fija');
    if (!caja || !th || !fija) return;
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    caja.scrollTo({ left: th.offsetLeft - fija.offsetWidth, behavior: suave ? 'smooth' : 'auto' });
  }, []);

  // Los finalizados van antes del total de en medio; el resto, después.
  const finalizados = tabla?.partidos.filter(p => p.estado === 'finalizado') ?? [];
  const porJugar = tabla?.partidos.filter(p => p.estado !== 'finalizado') ?? [];
  const nFinalizados = finalizados.length;
  const destino = !tabla ? null
    : simulacro ? 'total-medio'
    : nFinalizados === 0 ? porJugar[0]?.id ?? 'campeon'
    : porJugar.length > 0 ? 'total-medio' : 'total-final';

  // nFinalizados: la columna de en medio se recorre con cada partido que termina.
  useEffect(() => {
    if (destino) irA(destino);
  }, [destino, nFinalizados, irA]);

  const equipos = standings?.conferencias.flatMap(c => c.equipos) ?? [];
  const logoDe = (nombre: string, propio?: string | null) =>
    esPorDefinir(nombre) ? null : propio || equipos.find(e => e.nombre === nombre)?.logo || null;

  const filas = [...(tabla?.participantes ?? [])].sort(
    (a, b) => Number(b.pagado) - Number(a.pagado) || b.puntos - a.puntos || a.nombre.localeCompare(b.nombre)
  );

  const encabezadoPartido = (p: Partido) => {
    const final = p.estado === 'finalizado';
    return (
      <th key={p.id} scope="col" data-col={p.id} className="px-1 py-2 align-top" style={{ minWidth: 76 }}>
        <span className="block text-[11px] font-bold" style={{ color: 'var(--mut)' }}>{p.grupo}</span>
        <span className="flex items-center justify-center gap-1 mt-1">
          {[[p.equipo_local, p.logo_local], [p.equipo_visitante, p.logo_visitante]].map(([nombre, logo], i) => (
            <span key={i} className="rounded-full inline-flex p-0.5" style={{ border: `2px solid ${final && p.ganador === nombre ? '#F2B632' : 'transparent'}` }}>
              <NflEscudo nombre={nombre as string} logo={logoDe(nombre as string, logo)} size={24} />
            </span>
          ))}
        </span>
        {final ? (
          <span className="block text-[13px] font-bold mt-0.5">
            <span style={{ color: p.ganador === p.equipo_local ? 'var(--ex)' : 'var(--mut)' }}>{p.goles_local}</span>
            {' - '}
            <span style={{ color: p.ganador === p.equipo_visitante ? 'var(--ex)' : 'var(--mut)' }}>{p.goles_visitante}</span>
          </span>
        ) : p.supuesto ? (
          p.goles_local != null && (
            <>
              <span className="block text-[13px] mt-0.5" style={{ color: 'var(--mut)', opacity: 0.75 }}>{p.goles_local} - {p.goles_visitante}</span>
              <span className="block text-[11px]" style={{ color: p.enVivo ? 'var(--fl)' : 'var(--mut)', fontWeight: p.enVivo ? 700 : 400 }}>
                {p.enVivo ? 'EN VIVO' : 'supuesto'}
              </span>
            </>
          )
        ) : p.estado === 'en_curso' ? (
          <span className="block text-[11px] font-bold mt-0.5" style={{ color: 'var(--fl)' }}>EN VIVO</span>
        ) : null}
      </th>
    );
  };

  const celdaPartido = (p: Partido, userIdFila: string) => {
    const pick = p.picks[userIdFila];
    const logo = pick?.ganador === p.equipo_local ? p.logo_local : p.logo_visitante;
    return (
      <td key={p.id} className="px-1 py-1" style={{ height: 58 }}>
        {pick?.lleno && pick.ganador ? (
          <span className="flex flex-col items-center gap-0.5">
            <NflEscudo nombre={pick.ganador} logo={logoDe(pick.ganador, logo)} size={24} />
            <span className="flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap">
              {pick.rango}{!p.cerrado && ' 🔒'}
              {(p.estado === 'finalizado' || p.supuesto) && (
                <span className="rounded px-1 font-bold" style={(p.supuesto ? chipSupuesto : chipPuntos)(pick.total)}>{pick.total}</span>
              )}
            </span>
          </span>
        ) : pick?.lleno ? (
          <span className="text-[11px] whitespace-nowrap" style={{ color: 'var(--mut)' }}>Listo 🔒</span>
        ) : (
          <span style={{ color: 'var(--mut)' }} aria-label={p.cerrado ? 'No llenó' : 'Pendiente'}>{p.cerrado ? '—' : '·'}</span>
        )}
      </td>
    );
  };

  return (
    <main className="max-w-3xl mx-auto px-2 pb-24 space-y-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
      <div className="flex items-center gap-3 px-1">
        <Link href="/nfl" className="inline-flex items-center min-h-[44px] text-[13px] font-bold" style={{ color: 'var(--br)' }}>← NFL</Link>
        <h1 className="font-display flex-1" style={{ fontSize: 26, color: 'var(--ink)' }}>Tabla completa</h1>
      </div>
      {aviso}
      <p className="text-[12px] px-1" style={{ color: 'var(--mut)' }}>
        {!simulacro && 'Los pronósticos de los demás se ven cuando cierra cada partido. '}<ReglaPuntosNfl />
      </p>

      {error && (
        <p role="alert" className="text-[12px] font-semibold px-1" style={{ color: 'var(--fl)' }}>
          {error}{' '}
          <button type="button" onClick={() => void cargar()} className="min-h-[44px] underline">Reintentar</button>
        </p>
      )}

      {!tabla ? (
        !error && <p className="text-center py-10 text-[13px]" style={{ color: 'var(--mut)' }}>Cargando tabla NFL…</p>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-2">
            {NFL_RONDAS.map(r => {
              const primero = [...finalizados, ...porJugar].find(p => p.grupo === r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={!primero}
                  onClick={() => primero && irA(primero.id)}
                  aria-label={`Ir a ${r.nombre}`}
                  className="min-h-[44px] rounded-[10px] text-[13px] font-bold disabled:opacity-40"
                  style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--ink)' }}
                >
                  {r.id}
                </button>
              );
            })}
          </div>

          {filas.length === 0 ? (
            <p className="text-center py-10 text-[13px]" style={{ color: 'var(--mut)' }}>Aún no hay participantes.</p>
          ) : (
            <div ref={contenedor} className="relative overflow-auto rounded-[12px]" style={{ maxHeight: 'calc(100svh - 150px)', border: '1px solid var(--ln)', background: 'var(--sf)' }}>
              <table className="nfl-matriz text-center" style={{ color: 'var(--ink)' }}>
                <thead>
                  <tr>
                    <th scope="col" className="nfl-fija px-2 py-2 text-left">
                      <span className="flex justify-between text-[12px] font-bold"><span># Jugador</span><span>{simulacro ? 'TOTAL' : 'PTS'}</span></span>
                    </th>
                    {finalizados.map(encabezadoPartido)}
                    <th scope="col" data-col="total-medio" className="px-1 py-2 font-display text-[20px]" style={estiloTotal}>
                      PTS
                      <span className="block text-[11px]">{nFinalizados} de {NFL_TOTAL_PARTIDOS}</span>
                    </th>
                    {porJugar.map(encabezadoPartido)}
                    <th scope="col" data-col="campeon" className="px-2 py-2 text-[12px] font-bold" style={{ minWidth: 92, color: 'var(--br)' }}>
                      Campeón +{NFL_BONO_CAMPEON}
                    </th>
                    <th scope="col" data-col="total-final" className="px-1 py-2 font-display text-[20px]" style={estiloTotal}>
                      TOTAL
                      <span className="block text-[11px]">
                        {simulacro ? (tabla.terminado ? 'final' : 'si acabara hoy')
                          : tabla.campeonReal ? `+${NFL_BONO_CAMPEON} incluido` : 'va así'}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((u, idx) => {
                    const yo = u.user_id === userId;
                    const campeonFuera = !!u.campeon
                      && (tabla.eliminadosPlayoffs.includes(u.campeon)
                        || (!simulacro && !!equipos.find(e => e.nombre === u.campeon)?.eliminado));
                    return (
                      <tr key={u.user_id} style={{ opacity: u.pagado ? 1 : 0.7 }}>
                        <th scope="row" className="nfl-fija px-2 py-1 text-left" style={yo ? { background: 'var(--brS)' } : undefined}>
                          <span className="flex items-center gap-1.5">
                            <span className="w-5 text-[12px] shrink-0" style={{ color: 'var(--mut)' }}>{u.pagado ? idx + 1 : '–'}</span>
                            <span className="flex-1 min-w-0">
                              <span className="block truncate text-[12px] font-bold">{u.nombre}</span>
                              {!u.pagado && <span className="block text-[11px] font-normal" style={{ color: 'var(--fl)' }}>por pagar</span>}
                            </span>
                            <span className="font-display text-[18px] shrink-0">{u.puntos}</span>
                          </span>
                        </th>
                        {finalizados.map(p => celdaPartido(p, u.user_id))}
                        <td data-col="total-medio" className="px-1 py-1 font-display text-[20px]" style={estiloTotal}>
                          {u.puntosPartidos}
                        </td>
                        {porJugar.map(p => celdaPartido(p, u.user_id))}
                        <td className="px-1 py-1">
                          {u.campeon ? (
                            <span className="flex flex-col items-center gap-0.5">
                              <NflEscudo nombre={u.campeon} logo={logoDe(u.campeon)} size={24} />
                              <span className="text-[11px] font-semibold" style={{ color: campeonFuera ? 'var(--fl)' : 'var(--ink)', textDecoration: campeonFuera ? 'line-through' : 'none' }}>
                                {nombreCortoNfl(u.campeon)}
                              </span>
                              {tabla.campeonReal && (
                                <span className="rounded px-1 text-[11px] font-bold" style={(u.campeonSupuesto ? chipSupuesto : chipPuntos)(u.campeonPts > 0 ? 2 : 0)}>
                                  {u.campeonPts > 0 ? `+${u.campeonPts}` : '0'}
                                </span>
                              )}
                              {tabla.campeonReal && u.campeonSupuesto && (
                                <span className="text-[11px]" style={{ color: 'var(--mut)' }}>supuesto</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[11px]" style={{ color: 'var(--mut)' }}>{u.campeonElegido ? 'Listo 🔒' : '—'}</span>
                          )}
                        </td>
                        <td data-col="total-final" className="px-1 py-1 font-display text-[20px]" style={estiloTotal}>
                          {u.puntos}
                          {simulacro ? (
                            <span className="block text-[11px] whitespace-nowrap">{u.puntosPartidos} + {u.puntosSupuestos} + {u.campeonPts}</span>
                          ) : (
                            tabla.campeonReal && <span className="block text-[11px]">{u.puntosPartidos} + {u.campeonPts}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}
