'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { formatearFechaCDMX } from '@/lib/utils';
import {
  NFL_BONO_CAMPEON,
  NFL_CUOTA,
  NFL_EQUIPOS,
  NFL_RANGOS,
  NFL_REGLAS,
  NFL_RONDAS,
  NFL_TEMPORADA,
  NFL_TOTAL_PARTIDOS,
} from '@/lib/nfl';
import { JuegoCard } from '@/components/NflJuegoCard';
import { anilloSuperBowl } from '@/components/assets';

type EstadoPartido = 'pendiente' | 'en_curso' | 'finalizado';

interface PartidoNfl {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  fecha_hora: string;
  estado: EstadoPartido;
  clasificado: string | null;
  logo_local: string | null;
  logo_visitante: string | null;
}

interface PrediccionNfl {
  id: string;
  partido_id: string;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
  puntos_ganados: number | null;
}

interface Draft {
  ganador: string;
  rango: string;
}

const faseColorMap: Record<string, string> = {
  WC: '#0098B8',
  DIV: 'var(--ex)',
  CONF: 'var(--rs)',
  SB: 'var(--br)',
};

const faseNombreMap: Record<string, string> = {
  WC: 'Wild Card',
  DIV: 'Divisional',
  CONF: 'Finales de Conferencia',
  SB: 'Super Bowl',
};

export default function NflPage() {
  const reduceMotion = useReducedMotion();
  const [userId, setUserId] = useState<string | null>(null);
  const [partidos, setPartidos] = useState<PartidoNfl[]>([]);
  const [pozo, setPozo] = useState<{ total_mxn: number; participantes: number; estado: string; ganador_nombre: string | null } | null>(null);
  const [participacion, setParticipacion] = useState<{ id: string; pagado: boolean; monto: number; publicado: boolean } | null>(null);
  const [predicciones, setPredicciones] = useState<Record<string, PrediccionNfl>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [campeonPick, setCampeonPick] = useState('');
  const [campeonGuardado, setCampeonGuardado] = useState('');
  const [campeonActual, setCampeonActual] = useState<string | null>(null);
  const [lideres, setLideres] = useState<{ user_id: string; nombre: string; apodo: string | null; puntos: number; pagado: boolean; campeon: string | null; partidos: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [guardandoCampeon, setGuardandoCampeon] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Cargar los datos una vez.
  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const { data: partidosData } = await supabase
        .from('quiniela_partidos')
        .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, fecha_hora, estado, clasificado, logo_local, logo_visitante')
        .eq('temporada', NFL_TEMPORADA)
        .eq('jornada', 100)
        .order('fecha_hora');
      setPartidos((partidosData as PartidoNfl[]) ?? []);

      const [{ data: pozoData }, lideresRes] = await Promise.all([
        supabase
          .from('quiniela_pozo')
          .select('total_mxn, participantes, estado, ganador_nombre')
          .eq('jornada', 100)
          .eq('temporada', NFL_TEMPORADA)
          .maybeSingle(),
        fetch('/api/nfl/leaderboard')
          .then(r => r.json())
          .catch(() => ({ lideres: [], campeon: null })),
      ]);

      setPozo((pozoData as any) ?? null);
      setLideres(Array.isArray(lideresRes?.lideres) ? lideresRes.lideres : []);
      setCampeonActual(lideresRes?.campeon ?? null);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);

      if (user?.id) {
        const [{ data: participacionData }, { data: predsData }, { data: campeonData }] = await Promise.all([
          supabase
            .from('quiniela_participaciones')
            .select('id, pagado, monto, publicado')
            .eq('user_id', user.id)
            .eq('jornada', 100)
            .eq('temporada', NFL_TEMPORADA)
            .is('quiniela_extra_id', null)
            .maybeSingle(),
          supabase
            .from('quiniela_predicciones')
            .select('id, partido_id, clasificado_pred, como_termina_pred, puntos_ganados')
            .eq('user_id', user.id)
            .eq('temporada', NFL_TEMPORADA)
            .is('quiniela_extra_id', null),
          supabase
            .from('quiniela_campeones')
            .select('equipo')
            .eq('user_id', user.id)
            .eq('temporada', NFL_TEMPORADA)
            .is('quiniela_extra_id', null)
            .maybeSingle(),
        ]);

        setParticipacion((participacionData as any) ?? null);
        const mapa: Record<string, PrediccionNfl> = {};
        for (const p of (predsData as PrediccionNfl[]) ?? []) mapa[p.partido_id] = p;
        setPredicciones(mapa);

        const miCampeon = (campeonData as any)?.equipo ?? null;
        if (miCampeon) {
          setCampeonGuardado(miCampeon);
          setCampeonPick(miCampeon);
        }
      }
    } catch (e) {
      setErrorMsg('No se pudieron cargar los datos. Verifica tu conexión.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const asegurarParticipacion = async () => {
    if (!userId) {
      setMensaje('Inicia sesión para inscribirte.');
      return false;
    }
    const { data: part } = await supabase
      .from('quiniela_participaciones')
      .select('id')
      .eq('user_id', userId)
      .eq('jornada', 100)
      .eq('temporada', NFL_TEMPORADA)
      .is('quiniela_extra_id', null)
      .maybeSingle();
    if (part?.id) return true;
    const { error } = await supabase.from('quiniela_participaciones').insert({
      user_id: userId,
      temporada: NFL_TEMPORADA,
      jornada: 100,
      pagado: false,
      monto: NFL_CUOTA,
      publicado: false,
      predicciones_completas: false,
      quiniela_extra_id: null,
    });
    if (error && error.code !== '23505') {
      setMensaje('No se pudo crear la inscripción: ' + error.message);
      return false;
    }
    return true;
  };

  const guardarTodo = async () => {
    if (!userId) {
      setMensaje('Inicia sesión para guardar tus pronósticos.');
      return;
    }
    setGuardando(true);
    setMensaje('');
    setErrorMsg('');
    try {
      await asegurarParticipacion();
      // Upsert de cada parte predicha.
      for (const [partidoId, draftObj] of Object.entries(drafts)) {
        if (!draftObj.ganador || !draftObj.rango) continue;
        const { error } = await supabase.from('quiniela_predicciones').upsert(
          {
            user_id: userId,
            partido_id: partidoId,
            temporada: NFL_TEMPORADA,
            clasificado_pred: draftObj.ganador,
            como_termina_pred: draftObj.rango,
            quiniela_extra_id: null,
          },
          { onConflict: 'user_id,partido_id' },
        );
        if (error) throw error;
      }
      // Campeón.
      if (campeonPick && campeonPick !== campeonGuardado) {
        const { error } = await supabase.from('quiniela_campeones').upsert(
          {
            user_id: userId,
            temporada: NFL_TEMPORADA,
            equipo: campeonPick,
            quiniela_extra_id: null,
          },
          { onConflict: 'user_id,temporada' },
        );
        if (error) throw error;
        setCampeonGuardado(campeonPick);
      }
      setMensaje('✅ Pronósticos guardados');
      cargar();
    } catch (e: any) {
      setErrorMsg('Error al guardar: ' + (e?.message ?? 'intenta de nuevo'));
    } finally {
      setGuardando(false);
    }
  };

  const onDraft = (partidoId: string, draftObj: Draft) => {
    setDrafts(prev => ({ ...prev, [partidoId]: draftObj }));
  };

  const completados = partidos.filter(
    p => predicionesCompletas(p, drafts) || predicciones[p.id],
  ).length;

  function predicionesCompletas(p: PartidoNfl, d: Record<string, Draft>): boolean {
    const dr = d[p.id];
    return !!dr && !!dr.ganador && !!dr.rango;
  }

  const sinSesion = !userId;

  return (
    <main className="max-w-lg mx-auto px-4 pb-24 space-y-4" style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="flex items-center gap-3"
      >
        <motion.img
          src={anilloSuperBowl}
          alt="Anillo del campeón del Super Bowl"
          width={48}
          height={48}
          className="object-contain rounded-[10px] shrink-0"
          loading="lazy"
          animate={reduceMotion ? {} : { rotate: [0, 6, 0] }}
          transition={reduceMotion ? undefined : { duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="flex-1 min-w-0">
          <h1 className="font-display" style={{ fontSize: 32, lineHeight: 1, color: 'var(--ink)' }}>
            NFL Playoffs 2026-27
          </h1>
          <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
            {NFL_TOTAL_PARTIDOS} partidos · ${NFL_CUOTA} entrada · Campeón +{NFL_BONO_CAMPEON}
          </p>
        </div>
      </motion.div>

      <Link
        href="/nfl/tabla"
        className="flex items-center gap-2 rounded-[12px] px-3 py-2 text-[13px] font-bold"
        style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--ink)' }}
      >
        📊 Ver tabla de todos por partido
        <svg className="ml-auto" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </Link>

      {errorMsg && (
        <p className="rounded-[10px] px-3 py-2 text-[12px] font-semibold text-center" style={{ background: 'var(--sf)', border: '1px solid var(--rs)', color: 'var(--rs)' }}>
          {errorMsg}
        </p>
      )}

      {/* Pozo */}
      <div className="rounded-[16px] p-4" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-wide" style={{ opacity: 0.7 }}>Pozo acumulado</p>
            <p className="font-display" style={{ fontSize: 32, lineHeight: 1.05 }}>
              ${(pozo?.total_mxn ?? 0).toLocaleString('es-MX')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wide" style={{ opacity: 0.7 }}>Participantes</p>
            <p className="font-display" style={{ fontSize: 20 }}>
              {(pozo?.participantes ?? 0)} pagados
            </p>
          </div>
        </div>
        <p className="text-[11px] mt-2" style={{ opacity: 0.7 }}>
          {pozo?.estado === 'cerrado' ? 'Pozo cerrado' : 'Inscripciones abiertas · confirma tu pago con Jose'}
        </p>
        {sinSesion && (
          <Link href="/login" className="mt-3 inline-block">
            <span className="rounded-[10px] px-4 py-2 text-[13px] font-bold" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
              Inicia sesión para pronosticar
            </span>
          </Link>
        )}
      </div>

      {/* Campeón / seguimiento según diseño aprobado: jugador con balón ▸ en texto */}
      <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[18px]">🏆</span>
          <h2 className="font-display" style={{ fontSize: 20, color: 'var(--ink)' }}>Campeón del Super Bowl (+{NFL_BONO_CAMPEON})</h2>
        </div>
        {sinSesion ? (
          <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
            Elige a tu campeón antes de los playoffs. Se acredita +{NFL_BONO_CAMPEON} al final.
          </p>
        ) : (
          <>
            {campeonGuardado && (
              <div
                className="rounded-[12px] px-3 py-2.5 mb-3 flex items-center gap-2"
                style={{ background: 'rgba(201,162,68,0.14)', border: '1px solid #C9A244' }}
              >
                <span className="text-[20px] shrink-0">👑</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>
                    Tu campeón: <span style={{ color: '#B8860B' }}>{campeonGuardado}</span>
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--mut)' }}>
                    +{NFL_BONO_CAMPEON} si gana el Super Bowl
                  </p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {NFL_EQUIPOS.map(ab => {
                const guardado = campeonGuardado === ab;
                const activo = (campeonPick || campeonGuardado) === ab;
                return (
                  <button
                    key={ab}
                    type="button"
                    onClick={() => setCampeonPick(prev => (prev === ab ? '' : ab))}
                    className="rounded-[10px] px-3 py-1.5 text-[12px] font-bold transition-all"
                    style={{
                      background: activo ? 'var(--ink)' : 'var(--bg-card)',
                      color: activo ? 'var(--bg)' : 'var(--ink)',
                      border: `2px solid ${activo ? 'var(--ink)' : guardado ? '#C9A244' : 'var(--ln)'}`,
                      outline: guardado && !activo ? '1px solid #C9A244' : 'none',
                    }}
                    title={guardado ? 'Tu campeón actual' : ab}
                  >
                    {guardado && !activo ? '👑 ' : activo ? '✓ ' : ''}{ab}
                  </button>
                );
              })}
            </div>
            {!campeonGuardado && campeonActual && (
              <p className="text-[11px] mt-2" style={{ color: 'var(--mut)' }}>
                Elegido actualmente: <strong style={{ color: 'var(--ink)' }}>{campeonActual}</strong>
              </p>
            )}
          </>
        )}
      </section>

      {mensaje && (
        <p className="rounded-[10px] px-3 py-2 text-[12px] font-semibold text-center" style={{ background: 'rgba(0,180,120,0.12)', border: '1px solid var(--ex)', color: 'var(--ex)' }}>
          {mensaje}
        </p>
      )}

      {!sinSesion && (
        <button
          type="button"
          onClick={guardarTodo}
          disabled={guardando}
          className="w-full rounded-[14px] py-3 text-[14px] font-bold"
          style={{ background: 'var(--ink)', color: 'var(--bg)' }}
        >
          {guardando ? 'Guardando…' : '💾 Guardar pronósticos'}
        </button>
      )}

      {/* Pronósticos - rango explicado donde se pronostica */}
      <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="font-display" style={{ fontSize: 20, color: 'var(--ink)' }}>
            Pronósticos por partido
          </h2>
          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
            {completados}/{NFL_TOTAL_PARTIDOS} llenados
          </span>
        </div>
        <div className="rounded-[10px] px-3 py-2 text-[11px] mb-3" style={{ background: 'var(--bg-card)', border: '1px dashed var(--ln)', color: 'var(--ink)' }}>
          <strong>¿Cómo se puntúa?</strong> En cada partido puedes tener <strong>hasta 2 puntos, siempre y cuando tu equipo gane</strong>: 1 punto por acertar el <strong>ganador</strong> y, solo si tu equipo gana, participas por el otro punto del <strong>rango de diferencia</strong> (1-7 / 8-14 / 15+). Si tu equipo pierde, son <strong>0 puntos</strong> de ese partido aunque la diferencia caiga en tu rango.
          <br />
          <em>Ejemplo:</em> eliges <strong>Broncos gana por 8-14</strong> y el final es <strong>Broncos 24-14 Patriots</strong> (diferencia 10): ganaste el equipo (+1) y el rango (+1) = <strong>2 puntos</strong>. Si fuera 24-21 (diferencia 3) serían solo <strong>1 punto</strong>. Si ganara Patriots, serían <strong>0 puntos</strong>.
        </div>

        <div className="space-y-3">
          {NFL_RONDAS.map(ronda => {
            const juegos = partidos.filter(p => p.grupo === ronda.id);
            if (juegos.length === 0) return null;
            const color = faseColorMap[ronda.id] ?? ronda.color;
            return (
              <div key={ronda.id}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
                  <h3 className="font-display" style={{ fontSize: 18, color: 'var(--ink)' }}>
                    {faseNombreMap[ronda.id]}
                  </h3>
                  <span className="text-[11px]" style={{ color: 'var(--mut)' }}>{ronda.fecha}</span>
                </div>
                {juegos.map((p, i) => {
                  const bloqueado = p.estado === 'finalizado' || p.estado === 'en_curso' || participacion?.publicado === false;
                  return (
                    <JuegoCard
                      key={p.id}
                      partido={p}
                      faseId={ronda.id}
                      faseLabel={faseNombreMap[ronda.id]}
                      faseColor={color}
                      indice={i}
                      total={juegos.length}
                      draft={drafts[p.id] ?? { ganador: predicciones[p.id]?.clasificado_pred ?? '', rango: predicciones[p.id]?.como_termina_pred ?? '' }}
                      prediccion={predicciones[p.id] ?? null}
                      bloqueado={bloqueado}
                      equiposListos={false}
                      onDraft={onDraft}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>

      {/* Ranking con anillo de campeonato */}
      <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <div className="flex items-center gap-3 mb-3">
          <img src={anilloSuperBowl} alt="Anillo del campeón del Super Bowl" width={52} height={52} className="object-contain rounded-[8px]" loading="lazy" />
          <div>
            <h2 className="font-display" style={{ fontSize: 20, color: 'var(--ink)' }}>Ranking NFL</h2>
            <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
              El anillo de campeonato se lo lleva el #1
            </p>
          </div>
        </div>
        {lideres.length === 0 ? (
          <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
            Aún no hay participantes. Inscríbete para aparecer aquí.
          </p>
        ) : (
          <div className="space-y-2">
            {lideres.map((l, idx) => (
              <div key={l.user_id} className="flex items-center gap-2 rounded-[12px] px-3 py-2" style={{ background: idx === 0 ? 'rgba(180,140,20,0.10)' : 'var(--bg-card)', border: `1px solid ${idx === 0 ? '#C9A227' : 'var(--ln)'}` }}>
                <span className="w-6 text-center font-display text-[14px]" style={{ color: idx === 0 ? 'var(--rs)' : 'var(--mut)' }}>
                  {idx + 1}
                </span>
                {idx === 0 ? (
                  <img src={anilloSuperBowl} alt="" width={22} height={22} className="object-contain shrink-0" loading="lazy" />
                ) : (
                  <span className="text-[15px] shrink-0" style={{ color: 'var(--ink)' }}>🏈</span>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--ink)' }}>
                    {l.nombre}
                    {l.campeon && <span className="ml-1 text-[10px] font-bold" style={{ color: 'var(--rs)' }}>👑 {l.campeon}</span>}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
                    {l.partidos} partidos · {l.pagado ? 'pagado' : 'por pagar'}
                  </p>
                </div>
                <span className="font-display text-[18px]" style={{ color: 'var(--ex)' }}>{l.puntos}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reglas — resumen corto (la explicación completa vive junto a los pronósticos) */}
      <section className="rounded-[16px] p-4 space-y-2" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <h2 className="font-display" style={{ fontSize: 18, color: 'var(--ink)' }}>Puntuación</h2>
        <ul className="space-y-1.5">
          {NFL_REGLAS.map((r, i) => (
            <li key={i} className="flex items-start gap-2 text-[12px]" style={{ color: 'var(--mut)' }}>
              <span className="font-bold shrink-0" style={{ color: 'var(--ex)' }}>{r.puntos}</span>
              <span><strong style={{ color: 'var(--ink)' }}>{r.titulo}:</strong> {r.detalle}</span>
            </li>
          ))}
        </ul>
        <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
          El punto del rango solo cuenta si tu equipo gana. Máximo {NFL_TOTAL_PARTIDOS * 2 + NFL_BONO_CAMPEON} puntos (13×2 + campeón +{NFL_BONO_CAMPEON}).
          <strong className="mt-1 block" style={{ color: 'var(--ink)' }}>Explicación con ejemplo arriba, en «Pronósticos por partido».</strong>
        </p>
      </section>
    </main>
  );
}
