'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { NFL_BONO_CAMPEON, NFL_TEMPORADA } from '@/lib/nfl';
import { NflEscudo } from '@/components/NflJuegoCard';
import type { useNflStandings } from '@/lib/useNflStandings';

interface Props {
  standings: ReturnType<typeof useNflStandings>;
  /** undefined = todavía no se sabe si hay sesión. */
  userId: string | null | undefined;
  /** null = no se pudo cargar el calendario (no se permite cambiar). */
  abierto: boolean | null;
  eliminadosPlayoffs: string[];
  campeonReal: string | null;
  asegurarParticipacion: () => Promise<boolean>;
  onGuardado: () => void;
}

type Lectura = { uid: string; equipo: string | null; error: string | null };

const tarjeta = { background: 'var(--sf)', border: '1px solid var(--ln)' };

export default function NflCampeon({
  standings, userId, abierto, eliminadosPlayoffs, campeonReal, asegurarParticipacion, onGuardado,
}: Props) {
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [seleccion, setSeleccion] = useState('');
  const [confirmar, setConfirmar] = useState<'guardar' | 'quitar' | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const enCurso = useRef(false);
  const uidVigente = useRef(userId);

  const leer = useCallback((uid: string) => supabase
    .from('quiniela_prediccion_campeon_lc')
    .select('equipo')
    .eq('user_id', uid)
    .eq('temporada', NFL_TEMPORADA)
    .maybeSingle()
    .then(({ data, error }) => {
      setLectura({
        uid,
        equipo: (data as { equipo?: string } | null)?.equipo ?? null,
        error: error?.message ?? null,
      });
    }), []);

  useEffect(() => {
    uidVigente.current = userId;
    if (userId) void leer(userId);
  }, [userId, leer]);

  const actual = lectura && lectura.uid === userId ? lectura : null;
  const elegido = actual?.equipo ?? null;
  const datos = standings.data;
  const equipos = datos?.conferencias.flatMap(c => c.equipos) ?? [];
  const info = equipos.find(e => e.nombre === elegido);
  const fuera = (nombre: string) => {
    const e = equipos.find(x => x.nombre === nombre);
    return eliminadosPlayoffs.includes(nombre)
      || !!e && (e.eliminado || (!datos?.provisional && e.posicion > 7));
  };
  const eliminado = !!elegido && fuera(elegido);
  const selectorVisible = abierto === true && !!actual && !actual.error && (!elegido || eliminado || cambiando);

  const quitando = confirmar === 'quitar' && abierto === true && !!elegido;

  const guardar = async () => {
    if (!userId || !seleccion || enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    setAviso(null);
    try {
      if (!(await asegurarParticipacion())) return;
      const { error } = await supabase
        .from('quiniela_prediccion_campeon_lc')
        .upsert({ user_id: userId, temporada: NFL_TEMPORADA, equipo: seleccion }, { onConflict: 'user_id,temporada' });
      if (error) {
        setAviso({ ok: false, texto: `No se guardó tu campeón: ${error.message}` });
        return;
      }
      setLectura({ uid: userId, equipo: seleccion, error: null });
      setAviso({ ok: true, texto: `Campeón guardado: ${seleccion} (+${NFL_BONO_CAMPEON} si gana el Super Bowl).` });
      setCambiando(false);
      setSeleccion('');
      onGuardado();
    } catch {
      setAviso({ ok: false, texto: 'No se guardó tu campeón. Revisa tu conexión e intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setGuardando(false);
      setConfirmar(null);
    }
  };

  const quitar = async () => {
    const uid = userId;
    if (!uid || enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    setAviso(null);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session || data.session.user.id !== uid) {
        setAviso({ ok: false, texto: 'No se quitó tu campeón: inicia sesión de nuevo.' });
        return;
      }
      const res = await fetch('/api/nfl/campeon', {
        method: 'DELETE',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (uidVigente.current !== uid) return;
      if (!res.ok || !json?.ok) {
        setAviso({ ok: false, texto: json?.error ?? 'No se pudo quitar tu campeón. Intenta de nuevo.' });
        return;
      }
      setLectura({ uid, equipo: null, error: null });
      setCambiando(false);
      setSeleccion('');
      setConfirmar(null);
      setAviso({ ok: true, texto: `Quitaste a tu campeón. Elige otro antes del primer partido o te quedas sin el +${NFL_BONO_CAMPEON}.` });
      onGuardado();
    } catch {
      setAviso({ ok: false, texto: 'No se pudo quitar tu campeón. Revisa tu conexión e intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  };

  const pedirQuitar = () => { setConfirmar('quitar'); setAviso(null); };

  const mensaje = aviso && (
    <p role="status" className="text-[12px] font-semibold mt-2" style={{ color: aviso.ok ? 'var(--ex)' : 'var(--fl)' }}>{aviso.texto}</p>
  );
  // Junto a la confirmación de quitar (o donde estaba la tarjeta); si no, al final.
  const avisoArriba = quitando || (!!aviso?.ok && !elegido);

  return (
    <section id="campeon" aria-labelledby="nfl-campeon-titulo" className="nfl-reveal rounded-[16px] p-4" style={tarjeta}>
      <h2 id="nfl-campeon-titulo" className="font-display" style={{ fontSize: 22, color: 'var(--ink)' }}>
        🏆 Campeón del Super Bowl (+{NFL_BONO_CAMPEON})
      </h2>
      {campeonReal && (
        <p className="text-[13px] font-bold mt-1" style={{ color: 'var(--ex)' }}>Campeón real: {campeonReal}</p>
      )}

      {userId === null ? (
        <div className="mt-2">
          <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
            Elige a tu campeón antes de los playoffs. Se acredita +{NFL_BONO_CAMPEON} al final.
          </p>
          <Link href="/login" className="inline-flex items-center min-h-[44px] text-[13px] font-bold underline" style={{ color: 'var(--br)' }}>
            Inicia sesión para elegir
          </Link>
        </div>
      ) : !actual ? (
        <p className="text-[12px] mt-2" style={{ color: 'var(--mut)' }}>Revisando tu campeón…</p>
      ) : actual.error ? (
        <div className="mt-2">
          <p role="alert" className="text-[12px] font-semibold" style={{ color: 'var(--fl)' }}>
            No se pudo leer tu campeón: {actual.error}
          </p>
          <button type="button" onClick={() => { setLectura(null); void leer(actual.uid); }} className="min-h-[44px] px-4 mt-2 rounded-[10px] text-[13px] font-bold" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
            Reintentar
          </button>
        </div>
      ) : (
        <>
          {elegido && (
            <div className="mt-3 rounded-[14px] p-4 flex flex-col items-center text-center" style={{ background: 'var(--sf2)' }}>
              <span
                className="flex items-center justify-center rounded-full"
                style={{ width: 112, height: 112, background: '#FFFDF9', border: `5px solid ${eliminado ? 'var(--mut)' : '#F2B632'}`, filter: eliminado ? 'grayscale(1)' : 'none' }}
              >
                <NflEscudo nombre={elegido} logo={info?.logo} size={78} />
              </span>
              <p className="font-display mt-2" style={{ fontSize: 24, lineHeight: 1.05, color: eliminado ? 'var(--fl)' : 'var(--ink)' }}>
                {eliminado ? `${elegido} · Eliminado` : `Tu campeón: ${elegido}`}
              </p>
              <p className="text-[12px] mt-1" style={{ color: 'var(--mut)' }}>
                {eliminado
                  ? abierto ? 'Elige otro equipo que siga vivo antes de que empiece el primer partido.' : 'Ya cerró la elección de campeón.'
                  : `+${NFL_BONO_CAMPEON} si gana el Super Bowl`}
              </p>
              {abierto === true && (
                <div className={`grid ${eliminado ? 'grid-cols-1' : 'grid-cols-2'} gap-2 mt-3 w-full`}>
                  {!eliminado && (
                    <button
                      type="button"
                      onClick={() => { setSeleccion(cambiando ? '' : elegido); setCambiando(!cambiando); setConfirmar(null); setAviso(null); }}
                      disabled={guardando}
                      className="min-h-[44px] rounded-[10px] text-[13px] font-bold disabled:opacity-60"
                      style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--ink)' }}
                    >
                      {cambiando ? 'No cambiar' : 'Cambiar'}
                    </button>
                  )}
                  <button type="button" onClick={pedirQuitar} disabled={guardando} className="min-h-[44px] rounded-[10px] text-[13px] font-bold disabled:opacity-60" style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--fl)' }}>
                    Quitar
                  </button>
                </div>
              )}
            </div>
          )}

          {quitando && (
            <div className="mt-3 rounded-[12px] p-3" style={{ background: 'var(--sf2)' }}>
              <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>¿Quitar a {elegido} como tu campeón?</p>
              <p className="text-[12px] mt-1" style={{ color: 'var(--mut)' }}>Puedes elegir otro antes de que empiece el primer partido.</p>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <button type="button" autoFocus onClick={() => { setConfirmar(null); setAviso(null); }} disabled={guardando} className="min-h-[44px] rounded-[10px] text-[13px] font-bold" style={{ border: '1px solid var(--ln)', color: 'var(--ink)' }}>
                  No, volver
                </button>
                <button type="button" onClick={() => void quitar()} disabled={guardando} className="min-h-[44px] rounded-[10px] text-[13px] font-bold disabled:opacity-60" style={{ background: 'var(--br)', color: 'var(--brI)' }}>
                  {guardando ? 'Quitando…' : 'Sí, quitar'}
                </button>
              </div>
            </div>
          )}
          {avisoArriba && mensaje}

          {abierto === false && (
            <p className="text-[12px] mt-2" style={{ color: 'var(--mut)' }}>
              {elegido ? 'Solo lectura: ' : 'No elegiste campeón. '}el pick cerró al iniciar el primer partido del playoff.
            </p>
          )}
          {abierto === null && (
            <p className="text-[12px] mt-2" style={{ color: 'var(--mut)' }}>
              No se pudo verificar si la elección sigue abierta. Recarga la página.
            </p>
          )}

          {selectorVisible && !quitando && (!datos ? (
            <div className="mt-3">
              <p className="text-[12px] font-semibold" style={{ color: 'var(--fl)' }}>
                {standings.cargando ? 'Verificando quién sigue vivo…' : 'No se pudo verificar quién sigue vivo. Intenta de nuevo para elegir campeón.'}
              </p>
              {!standings.cargando && (
                <button type="button" onClick={() => void standings.refrescar()} disabled={standings.actualizando} className="min-h-[44px] px-4 mt-2 rounded-[10px] text-[13px] font-bold disabled:opacity-60" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                  Reintentar
                </button>
              )}
            </div>
          ) : (
            <div className="mt-3">
              {datos.aviso && <p className="text-[11px] mb-2" style={{ color: 'var(--mut)' }}>{datos.aviso}</p>}
              {datos.conferencias.map(conf => (
                <fieldset key={conf.id} className="mb-3">
                  <legend className="senal mb-1" style={{ color: 'var(--mut)' }}>{conf.id}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {conf.equipos.filter(e => !fuera(e.nombre)).map(e => {
                      const activo = seleccion === e.nombre;
                      return (
                        <button
                          key={e.nombre}
                          type="button"
                          aria-pressed={activo}
                          onClick={() => { setSeleccion(activo ? '' : e.nombre); setConfirmar(null); setAviso(null); }}
                          className="min-h-[92px] min-w-0 rounded-[12px] p-1.5 flex flex-col items-center justify-center gap-0.5"
                          style={{ background: activo ? 'var(--brS)' : 'var(--sf)', border: `2px solid ${activo ? 'var(--br)' : 'var(--ln)'}`, color: 'var(--ink)' }}
                        >
                          <NflEscudo nombre={e.nombre} logo={e.logo} size={34} />
                          <span className="text-[12px] font-bold truncate max-w-full">{e.nombreCorto}</span>
                          {e.nombre === elegido ? (
                            <span className="text-[11px] leading-tight font-bold" style={{ color: 'var(--br)' }}>Tu campeón</span>
                          ) : (
                            <span className="text-[11px] leading-tight" style={{ color: e.clasificado ? 'var(--ex)' : 'var(--mut)' }}>
                              #{e.posicion} · {e.clasificado ? 'Clasificado' : 'En pelea'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
              {confirmar === 'guardar' ? (
                <div className="rounded-[12px] p-3" style={{ background: 'var(--sf2)' }}>
                  <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>¿Confirmas a {seleccion} como tu campeón?</p>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <button type="button" onClick={() => setConfirmar(null)} disabled={guardando} className="min-h-[44px] rounded-[10px] text-[13px] font-bold" style={{ border: '1px solid var(--ln)', color: 'var(--ink)' }}>
                      No, volver
                    </button>
                    <button type="button" onClick={() => void guardar()} disabled={guardando} className="min-h-[44px] rounded-[10px] text-[13px] font-bold disabled:opacity-60" style={{ background: 'var(--br)', color: 'var(--brI)' }}>
                      {guardando ? 'Guardando…' : 'Sí, guardar'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => { if (seleccion) setConfirmar('guardar'); else pedirQuitar(); }}
                  disabled={guardando || (seleccion ? seleccion === elegido : !(cambiando && elegido && !eliminado))}
                  className="w-full min-h-[48px] rounded-[12px] text-[14px] font-bold disabled:opacity-50"
                  style={{ background: 'var(--br)', color: 'var(--brI)' }}
                >
                  {seleccion
                    ? seleccion === elegido ? 'Es tu campeón actual' : 'Guardar campeón'
                    : cambiando && elegido && !eliminado ? 'Quitar mi campeón' : 'Guardar campeón'}
                </button>
              )}
            </div>
          ))}
        </>
      )}

      {!avisoArriba && mensaje}
    </section>
  );
}
