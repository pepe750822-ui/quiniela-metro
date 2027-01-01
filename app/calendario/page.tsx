'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { obtenerUsuario } from '@/lib/sesion';
import { toast } from 'sonner';
import { Bandera } from '@/components/Bandera';
import LigaLink from '@/components/LigaLink';
import NflCalendarioCard from '@/components/NflCalendarioCard';
import { fusionarNfl, novedadesNfl, type NflCalendarioRespuesta, type PartidoCalendarioNfl } from '@/lib/nflCalendario';
import { esVigente } from '@/lib/archivo';
import { formatearFechaCDMX, formatearDiaCDMX, formatearHoraCDMX, getFechaCDMX, TEMPORADA_ACTIVA, getEtiquetaGrupoClausura } from '@/lib/utils';
import { ChipPuntos } from '@/components/ui/Puntos';
import { partidoBloqueado } from '@/lib/cierre';
import { BANDERAS_EQUIPOS } from '@/lib/utils';
import { marcadorVisible } from '@/lib/envivo';
import { useMarcadorEnVivo } from '@/lib/useMarcadorEnVivo';
import Metrin, { MetrinCargando } from '@/components/ui/Metrin';

interface Partido {
  id: string;
  jornada: number;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  bandera_local: string;
  bandera_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  fecha_hora: string;
  estado: 'pendiente' | 'en_curso' | 'finalizado';
  estadio?: string | null;
  ciudad?: string | null;
  pais_sede?: string | null;
  tv_abierta?: string | null;
  tv_paga?: string | null;
  streaming?: string | null;
  clasificado?: string | null;
  como_termino?: string | null;
  es_vuelta?: boolean | null;
  marcador_penales?: string | null;
  marcador_tiempo_extra?: string | null;
  api_fixture_id?: number | null;
  goles_local_vivo?: number | null;
  goles_visitante_vivo?: number | null;
  minuto_en_vivo?: number | null;
  minuto_extra_vivo?: number | null;
  estado_vivo?: string | null;
  vivo_actualizado?: string | null;
}

interface MiPrediccion {
  partido_id: string;
  goles_local_pred: number;
  goles_visitante_pred: number;
  puntos_ganados: number | null;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
}

/** Partido NFL acomodado en la misma lista por día que el fútbol. */
interface NflEnLista {
  id: string;
  fecha_hora: string;
  nfl: PartidoCalendarioNfl;
}

const FILTROS = [
  { id: 'todos', nombre: 'Todos' },
  { id: 'futbol', nombre: 'Fútbol' },
  { id: 'nfl', nombre: 'NFL' },
] as const;
type Filtro = (typeof FILTROS)[number]['id'];

const PRED_COLS = 'partido_id, goles_local_pred, goles_visitante_pred, puntos_ganados, clasificado_pred, como_termina_pred';

export default function CalendarioPage() {
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [loading, setLoading] = useState(true);
  const partidosVivo = useMarcadorEnVivo(partidos);
  const partidosRef = useRef<Partido[]>([]);
  useEffect(() => { partidosRef.current = partidosVivo; }, [partidosVivo]);
  const [userId, setUserId] = useState<string | null>(null);
  const [predicciones, setPredicciones] = useState<Record<string, MiPrediccion>>({});

  // Usuario de la sesión (mismo patrón que /predicciones); sin sesión no se muestra nada extra
  useEffect(() => {
    obtenerUsuario().then(({ data }) => {
      setUserId(data.user?.id ?? null);
    });
  }, []);

  const cargarPredicciones = useCallback(async (uid: string, ids: string[]): Promise<Record<string, MiPrediccion>> => {
    if (ids.length === 0) return {};
    const lotes: string[][] = [];
    for (let i = 0; i < ids.length; i += 100) lotes.push(ids.slice(i, i + 100));
    const resultados = await Promise.all(lotes.map(lote =>
      supabase
        .from('quiniela_predicciones')
        .select(PRED_COLS)
        .eq('user_id', uid)
        .is('quiniela_extra_id', null)
        .in('partido_id', lote)
    ));
    const mapa: Record<string, MiPrediccion> = {};
    for (const { data, error } of resultados) {
      if (error) { console.error(error); continue; }
      for (const r of (data ?? []) as MiPrediccion[]) mapa[r.partido_id] = r;
    }
    return mapa;
  }, []);

  const idsKey = partidos.map(p => p.id).join(',');
  useEffect(() => {
    if (!userId || !idsKey) return;
    let vivo = true;
    cargarPredicciones(userId, idsKey.split(',')).then(m => { if (vivo) setPredicciones(prev => ({ ...prev, ...m })); });
    return () => { vivo = false; };
  }, [userId, idsKey, cargarPredicciones]);

  // Los puntos los calcula un trigger en BD: al finalizar un partido se refresca
  const [refreshTick, setRefreshTick] = useState(0);
  useEffect(() => {
    if (!userId || refreshTick === 0 || !idsKey) return;
    cargarPredicciones(userId, idsKey.split(',')).then(m => setPredicciones(prev => ({ ...prev, ...m })));
  }, [refreshTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPartidos = async () => {
    const { data, error } = await supabase
      .from('quiniela_partidos')
      .select('*')
      .eq('temporada', TEMPORADA_ACTIVA)
      .order('fecha_hora', { ascending: true });
    
    if (error) {
      toast.error('Error al cargar el calendario');
      console.error(error);
    } else {
      setPartidos((data || []).filter(esVigente));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPartidos();

    // Suscripción en tiempo real
    const channel = supabase
      .channel('partidos-cambios')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'quiniela_partidos' },
        (payload) => {
          const updatedPartido = payload.new as Partido;
          const previo = partidosRef.current.find(p => p.id === updatedPartido.id);
          setPartidos(prev => prev.map(p => p.id === updatedPartido.id ? updatedPartido : p));

          const nombre = `${updatedPartido.equipo_local} vs ${updatedPartido.equipo_visitante}`;
          if (updatedPartido.estado === 'finalizado') {
            if (previo && previo.estado !== 'finalizado') {
              // el trigger de BD puede tardar un instante en calcular puntos
              setTimeout(() => setRefreshTick(t => t + 1), 1500);
              toast.success(`Partido finalizado: ${updatedPartido.equipo_local} ${updatedPartido.goles_local} - ${updatedPartido.goles_visitante} ${updatedPartido.equipo_visitante}`);
            }
          } else if (previo) {
            const antes = marcadorVisible(previo);
            const ahora = marcadorVisible(updatedPartido);
            if (ahora.enVivo && (ahora.gl > antes.gl || ahora.gv > antes.gv)) {
              toast.info(`¡Gol! ${nombre}: ${ahora.gl} - ${ahora.gv}`);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Partidos NFL: cada 30 s si hay juego (60 s si no) y al volver a la pestaña. Si falla se conserva lo último.
  const [nfl, setNfl] = useState<PartidoCalendarioNfl[] | null>(null);
  const [errorNfl, setErrorNfl] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [ahora, setAhora] = useState(() => Date.now());
  const [ultimaCargaNfl, setUltimaCargaNfl] = useState(0);

  useEffect(() => {
    let vivo = true;
    let enVuelo = false;
    let ultimoIntento = 0;
    let actualizado = '';
    let lista: PartidoCalendarioNfl[] | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const programar = () => {
      clearTimeout(timer);
      const hayJuego = (lista ?? []).some(p => p.estado === 'in'
        || (p.estado !== 'post' && new Date(p.fecha).getTime() <= Date.now()));
      timer = setTimeout(() => {
        programar();
        if (document.visibilityState === 'visible') cargar();
      }, hayJuego ? 30_000 : 60_000);
    };

    const cargar = async () => {
      // Nunca dos peticiones a la vez ni más de una cada 5 s.
      if (enVuelo || Date.now() - ultimoIntento < 5_000) return;
      enVuelo = true;
      ultimoIntento = Date.now();
      try {
        const res = await fetch('/api/nfl/calendario', { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
        const data = (await res.json()) as NflCalendarioRespuesta;
        if (!res.ok || !data.ok) throw new Error('Calendario NFL no disponible');
        // Una copia más vieja que la ya mostrada se ignora.
        if (!vivo || data.actualizado < actualizado) return;
        actualizado = data.actualizado;
        const siguiente = fusionarNfl(lista, data.partidos, data.incompleto);
        for (const n of novedadesNfl(lista, siguiente)) {
          if (n.tipo === 'final') toast.success(n.texto);
          else toast.info(n.texto);
        }
        lista = siguiente;
        setNfl(siguiente);
        setErrorNfl(false);
        setUltimaCargaNfl(Date.now());
        setAhora(Date.now());
      } catch {
        if (vivo) setErrorNfl(true);
      } finally {
        enVuelo = false;
        if (vivo) programar();
      }
    };

    const alVolver = () => {
      if (document.visibilityState !== 'visible') return;
      setAhora(Date.now());
      cargar();
    };

    cargar();
    programar();
    const reloj = setInterval(() => setAhora(Date.now()), 15_000);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    window.addEventListener('pageshow', alVolver);
    return () => {
      vivo = false;
      clearTimeout(timer);
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
      window.removeEventListener('pageshow', alVolver);
    };
  }, []);

  // Mis pronósticos de los playoffs que están en la quiniela; se recargan cuando uno termina.
  const [predNfl, setPredNfl] = useState<Record<string, MiPrediccion | null>>({});
  const enQuiniela = (nfl ?? []).filter(p => p.quinielaId);
  const idsNflKey = enQuiniela.map(p => p.quinielaId).join(',');
  const finalesNflKey = enQuiniela.filter(p => p.estado === 'post').map(p => `${p.quinielaId}:${p.quinielaFinal}`).join(',');
  useEffect(() => {
    if (!userId || !idsNflKey) return;
    let vivo = true;
    const ids = idsNflKey.split(',');
    // Al terminar, se da un instante para que se calculen los puntos.
    const timer = setTimeout(() => {
      cargarPredicciones(userId, ids).then(m => {
        if (vivo) setPredNfl(prev => ({ ...prev, ...Object.fromEntries(ids.map(id => [id, m[id] ?? prev[id] ?? null])) }));
      });
    }, finalesNflKey ? 1500 : 0);
    return () => { vivo = false; clearTimeout(timer); };
  }, [userId, idsNflKey, finalesNflKey, cargarPredicciones]);

  // Auto-scroll al primer partido sin terminar (de cualquier deporte). Los refrescos de la NFL
  // no lo repiten: solo su primera carga, el filtro o cambios en el fútbol.
  const nflListo = nfl !== null;
  useEffect(() => {
    if (loading) return;
    const futbol = filtro === 'nfl' ? [] : partidos
      .filter(p => p.estado === 'pendiente' || p.estado === 'en_curso')
      .map(p => ({ el: `partido-${p.id}`, t: new Date(p.fecha_hora).getTime() }));
    const americano = filtro === 'futbol' ? [] : (nfl ?? [])
      .filter(p => p.estado !== 'post')
      .map(p => ({ el: `nfl-${p.id}`, t: new Date(p.fecha).getTime() }));
    const siguiente = [...futbol, ...americano].sort((a, b) => a.t - b.t)[0];
    if (!siguiente) return;
    const timer = setTimeout(() => {
      document.getElementById(siguiente.el)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 600);
    return () => clearTimeout(timer);
  }, [partidos, loading, nflListo, filtro]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deduplicar por id antes de renderizar
  const partidosUnicos = partidosVivo.filter(
    (p, index, self) => index === self.findIndex(t => t.id === p.id)
  );

  // Agrupar por fecha CDMX en orden cronológico (fútbol y NFL); "A definir" al final
  const futbol = filtro === 'nfl' ? [] : partidosUnicos;
  const americano: NflEnLista[] = filtro === 'futbol' ? [] : (nfl ?? []).map(p => ({ id: `nfl-${p.id}`, fecha_hora: p.fecha, nfl: p }));
  const definidos = [...futbol.filter(p => p.equipo_local && p.equipo_local !== 'A definir'), ...americano]
    .sort((a, b) => new Date(a.fecha_hora).getTime() - new Date(b.fecha_hora).getTime());
  const porDefinir = futbol.filter(p => !p.equipo_local || p.equipo_local === 'A definir');
  const partidosPorFecha = [...definidos, ...porDefinir].reduce((acc, partido) => {
    const key = getFechaCDMX(partido.fecha_hora);
    if (!acc[key]) acc[key] = [];
    acc[key].push(partido);
    return acc;
  }, {} as Record<string, (Partido | NflEnLista)[]>);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <MetrinCargando texto="Metrín trae el calendario…" />
      </div>
    );
  }

  return (
    <main className="min-h-screen pb-24 px-4 sm:px-6 relative" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
      <div className="relative z-10 max-w-4xl mx-auto" style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}>
        <h1 className="font-display" style={{ fontSize: 32, lineHeight: 1, color: 'var(--ink)' }}>
          Calendario
        </h1>
        <p className="text-[14px] font-medium mt-1 mb-6" style={{ color: 'var(--mut)' }}>
          Horarios en hora de CDMX
        </p>
        <Metrin accion="reloj" className="-mt-2 mb-6" consejos={[
          'Todos los horarios ya están en hora de CDMX. ¡Que no se te vaya el tren!',
          'Checa el calendario y llena tu quiniela con tiempo.',
        ]} />

        <div role="group" aria-label="Filtrar por deporte" className="flex gap-2 mb-4">
          {FILTROS.map(f => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className="h-[44px] px-4 rounded-full text-[14px] font-bold"
              style={{
                background: filtro === f.id ? 'var(--ink)' : 'var(--sf)',
                color: filtro === f.id ? 'var(--bg)' : 'var(--ink)',
                border: `2px solid ${filtro === f.id ? 'var(--ink)' : 'var(--ln)'}`,
              }}
            >
              {f.nombre}
            </button>
          ))}
        </div>

        {errorNfl && nfl === null && filtro !== 'futbol' && (
          <p className="text-[13px] mb-4" style={{ color: 'var(--mut)' }}>No se pudieron cargar los partidos de la NFL</p>
        )}

        <div className="space-y-6">
          {Object.entries(partidosPorFecha).map(([key, lista]) => (
            <div key={key} className="space-y-4" style={{ animation: 'fadeInUp 0.6s ease-out' }}>
              <div className="sticky top-0 z-20 py-2" style={{ background: 'var(--bg)' }}>
                <h2 className="inline-flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 senal" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                  <span className="rounded-full" style={{ width: 12, height: 12, border: '3px solid var(--bg)' }} />
                  {formatearDiaCDMX(lista[0].fecha_hora)}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lista.map(partido => { if ('nfl' in partido) return (
                  <NflCalendarioCard
                    key={partido.id}
                    partido={partido.nfl}
                    ahora={ahora}
                    fresco={ahora - ultimaCargaNfl < 3 * 60_000}
                    pronostico={userId && partido.nfl.quinielaId ? predNfl[partido.nfl.quinielaId] : undefined}
                  />
                ); const mv = marcadorVisible(partido); return partido.equipo_local === 'A definir' || !partido.equipo_local ? (
                  <div key={partido.id} id={`partido-${partido.id}`} className="opacity-40 text-slate-500 text-xs rounded-2xl p-3 border border-white/5 bg-white/[0.02] flex items-center justify-between">
                    <span>Por definir</span>
                    <span>{formatearFechaCDMX(partido.fecha_hora)}</span>
                  </div>
                ) : (
                  <div key={partido.id} id={`partido-${partido.id}`} className="relative bg-white/5 backdrop-blur-md rounded-2xl p-5 border border-white/10 hover:border-orange-500/50 transition-all duration-300">
                    
                    {mv.enVivo && (
                      <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-red-500/20 text-red-500 text-xs font-bold px-2 py-1 rounded-md animate-pulse">
                        <div className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                        EN VIVO
                      </div>
                    )}
                    
                    {partido.estado === 'finalizado' && (
                      <div className="absolute top-3 left-3 bg-green-600/20 text-green-700 dark:text-green-400 text-xs font-bold px-2 py-1 rounded-md">
                        FINAL
                      </div>
                    )}

                    <div className="flex justify-end mb-1">
                      <LigaLink partido={partido} />
                    </div>
                    <div className="text-right text-xs text-gray-400 mb-2 font-semibold tracking-wider">
                      {partido.grupo === 'LIGUILLA'
                        ? `LIGUILLA · ${partido.es_vuelta ? 'VUELTA' : 'IDA'}`
                        : getEtiquetaGrupoClausura(partido.grupo)?.toUpperCase()
                          ?? (partido.grupo === 'EUROPA' ? 'EUROPA'
                            : partido.grupo ? `GRUPO ${partido.grupo}` : `JORNADA ${partido.jornada}`)}
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      <div className="flex flex-col items-center gap-2 w-1/3">
                        <Bandera emoji={partido.bandera_local} nombre={partido.equipo_local} size="md" />
                        <span className="text-sm font-bold text-center text-slate-900 dark:text-white">{partido.equipo_local}</span>
                      </div>

                      <div className="flex flex-col items-center justify-center w-1/3">
                        {(mv.enVivo || mv.porConfirmar || partido.estado === 'finalizado') ? (
                          <>
                            <div className="text-3xl font-black text-slate-900 dark:text-white flex gap-3">
                              <span className={mv.enVivo ? 'text-orange-400' : ''}>{mv.gl}</span>
                              <span className="text-gray-600">-</span>
                              <span className={mv.enVivo ? 'text-orange-400' : ''}>{mv.gv}</span>
                            </div>
                            {partido.estado !== 'finalizado' && mv.minutoTxt && (
                              <span className={`mt-1 text-xs font-semibold tabular-nums ${mv.enVivo ? 'text-orange-400' : 'text-gray-500'}`} data-testid="minuto-vivo">
                                {mv.minutoTxt}
                              </span>
                            )}
                          </>
                        ) : (
                          <div className="text-sm font-semibold text-gray-500 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5">
                            {formatearHoraCDMX(partido.fecha_hora)}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-2 w-1/3">
                        <Bandera emoji={partido.bandera_visitante} nombre={partido.equipo_visitante} size="md" />
                        <span className="text-sm font-bold text-center text-slate-900 dark:text-white">{partido.equipo_visitante}</span>
                      </div>
                    </div>

                    {partido.estado === 'finalizado' && partido.clasificado && partido.como_termino && partido.como_termino !== 'reglamentario' && (
                      <div className="mt-2 text-center text-xs font-semibold" style={{ color: 'var(--mut)', fontFamily: 'var(--font-sans)' }}>
                        {partido.como_termino === 'penales' ? '🥅' : partido.como_termino === 'tiempo_extra' ? '⏩' : '⏱️'} {partido.clasificado} avanza{partido.como_termino === 'penales' ? ' en penales' : ' en prórroga'}{partido.como_termino === 'penales' && partido.marcador_penales ? ` (${partido.marcador_penales})` : partido.como_termino === 'tiempo_extra' && partido.marcador_tiempo_extra ? ` (${partido.marcador_tiempo_extra})` : ''}
                      </div>
                    )}

                    {userId && (() => {
                      const pred = predicciones[partido.id];
                      const bloqueado = partido.estado !== 'pendiente' || partidoBloqueado(partido);
                      const fechaP = new Date(partido.fecha_hora);
                      const esLeaguesCup = TEMPORADA_ACTIVA === 'ligamx2026'
                        && fechaP >= new Date('2026-08-04T00:00:00Z')
                        && fechaP < new Date('2026-08-14T06:00:00Z');
                      const mostrarTerminacion = partido.jornada >= 5 || esLeaguesCup;
                      if (!pred) {
                        const sinPred = <span className="text-[11px]" style={{ color: 'var(--mut)' }}>Sin predicción</span>;
                        return (
                          <div className="mt-3 pt-2 text-center" style={{ borderTop: '2px dashed var(--ln)' }}>
                            {bloqueado ? sinPred : (
                              <Link href="/predicciones" className="text-[11px] underline underline-offset-2" style={{ color: 'var(--mut)' }}>
                                Sin predicción · Predecir
                              </Link>
                            )}
                          </div>
                        );
                      }
                      const contenido = (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[13px] font-medium shrink-0" style={{ color: 'var(--mut)' }}>Mi predicción</span>
                            <span style={{ fontFamily: 'var(--font-display)', fontSize: 24, color: 'var(--ink)', lineHeight: 1 }}>
                              {pred.goles_local_pred}–{pred.goles_visitante_pred}
                            </span>
                            {bloqueado && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-label="Bloqueada" style={{ color: 'var(--mut)' }}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                            )}
                            {mostrarTerminacion && pred.como_termina_pred && (
                              <span className="text-xs" style={{ color: 'var(--mut)' }}>
                                {pred.como_termina_pred === 'reglamentario' ? '⏱️' : pred.como_termina_pred === 'tiempo_extra' ? '⏩' : '🥅'}
                              </span>
                            )}
                            {mostrarTerminacion && pred.clasificado_pred && (
                              <Bandera emoji={BANDERAS_EQUIPOS[pred.clasificado_pred] ?? ''} nombre={pred.clasificado_pred} size="sm" />
                            )}
                          </div>
                          {partido.estado === 'finalizado' && (
                            <ChipPuntos pts={pred.puntos_ganados ?? 0} className="shrink-0" />
                          )}
                        </div>
                      );
                      return (
                        <div className="mt-3 pt-3" style={{ borderTop: '2px dashed var(--ln)' }}>
                          {bloqueado ? contenido : <Link href="/predicciones" className="block">{contenido}</Link>}
                        </div>
                      );
                    })()}

                    {partido.estadio && (
                      <div className="mt-2 text-xs text-slate-500 text-center space-y-0.5">
                        <p>🏟️ {partido.estadio} · {partido.ciudad}</p>
                        <p>{partido.pais_sede}</p>
                        {partido.tv_abierta && (
                          <p className="text-green-400">📺 {partido.tv_abierta}</p>
                        )}
                        {partido.tv_paga && (
                          <p className="text-blue-400">📡 {partido.tv_paga}</p>
                        )}
                        {partido.streaming && (
                          <p className="text-purple-400">📱 {partido.streaming}</p>
                        )}
                      </div>
                    )}
                  </div>
                ); })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
