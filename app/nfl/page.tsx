'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { obtenerUsuario } from '@/lib/sesion';
import {
  NFL_BONO_CAMPEON,
  NFL_CUOTA,
  NFL_JORNADA,
  NFL_NOTA_TIEMPO_EXTRA,
  NFL_REGLAS,
  NFL_RONDAS,
  NFL_TEMPORADA,
  NFL_TOTAL_PARTIDOS,
} from '@/lib/nfl';
import { useNflStandings } from '@/lib/useNflStandings';
import { useNflFavoritos } from '@/lib/useNflFavoritos';
import NflHero, { type EstadoCarga, type PozoNfl } from '@/components/NflHero';
import NflPartidos from '@/components/NflPartidos';
import NflCampeon from '@/components/NflCampeon';
import NflCruces from '@/components/NflCruces';
import NflEstadisticas from '@/components/NflEstadisticas';
import NflVideoMetrin from '@/components/NflVideoMetrin';
import NflPlegable from '@/components/NflPlegable';
import { JuegoCard, esPorDefinir, type DraftNfl, type PartidoNfl, type PrediccionNfl } from '@/components/NflJuegoCard';
import { anilloSuperBowl } from '@/components/assets';
import './nfl.css';

interface Participacion {
  id: string;
  pagado: boolean;
  monto: number;
  publicado: boolean;
}

interface Lider {
  user_id: string;
  nombre: string;
  apodo: string | null;
  puntos: number;
  pagado: boolean;
  campeon: string | null;
  campeonElegido?: boolean;
  partidos: number;
}

const COLOR_FASE: Record<string, string> = { WC: '#0098B8', DIV: 'var(--ex)', CONF: 'var(--rs)', SB: 'var(--br)' };
const tarjeta = { background: 'var(--sf)', border: '1px solid var(--ln)' };
const esqueleto = 'inline-block max-w-full rounded-[6px] bg-[var(--sf2)] text-transparent select-none animate-pulse motion-reduce:animate-none';

// Una recarga que falla no tapa datos que ya estaban en pantalla.
const trasFallo = (previo: EstadoCarga): EstadoCarga => (previo === 'cargado' ? 'cargado' : 'error');
const alReintentar = (previo: EstadoCarga): EstadoCarga => (previo === 'error' ? 'cargando' : previo);

const cerrado = (p: PartidoNfl, ahora: number) =>
  p.estado !== 'pendiente' || new Date(p.fecha_hora).getTime() <= ahora;

const ANCLAS = ['cruces', 'inscripcion', 'campeon', 'pronosticos', 'partidos', 'ranking', 'siembra', 'puntuacion'];

/** /nfl#seccion: abre su fila y se queda en ella mientras cargan los datos de arriba. */
function useAncla(abrir: (id: string) => void) {
  useEffect(() => {
    let soltar = () => {};
    const ir = () => {
      soltar();
      const id = window.location.hash.slice(1);
      const destino = ANCLAS.includes(id) ? document.getElementById(id) : null;
      if (!destino) return;
      if (id !== 'cruces') abrir(id);
      const mostrar = () => destino.scrollIntoView({ block: 'start' });
      const observador = new ResizeObserver(mostrar);
      observador.observe(document.body);
      const gestos = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      const limite = window.setTimeout(() => soltar(), 5000);
      soltar = () => {
        observador.disconnect();
        window.clearTimeout(limite);
        gestos.forEach(g => window.removeEventListener(g, soltar));
      };
      gestos.forEach(g => window.addEventListener(g, soltar, { passive: true }));
    };
    ir();
    window.addEventListener('hashchange', ir);
    return () => {
      soltar();
      window.removeEventListener('hashchange', ir);
    };
  }, [abrir]);
}

export default function NflPage() {
  const standings = useNflStandings();
  const { favoritos, toggleFavorito } = useNflFavoritos();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState(false);
  const [partidos, setPartidos] = useState<PartidoNfl[]>([]);
  const [partidosOk, setPartidosOk] = useState<boolean | null>(null);
  const [pozo, setPozo] = useState<PozoNfl | null>(null);
  const [pozoEstado, setPozoEstado] = useState<EstadoCarga>('cargando');
  const [participacion, setParticipacion] = useState<Participacion | null>(null);
  const [predicciones, setPredicciones] = useState<Record<string, PrediccionNfl>>({});
  const [misDatosOk, setMisDatosOk] = useState(false);
  // Solo lo que el jugador ha tocado y aún no se guarda: recargar datos no lo borra.
  const [drafts, setDrafts] = useState<Record<string, DraftNfl>>({});
  const [lideres, setLideres] = useState<Lider[]>([]);
  const [lideresEstado, setLideresEstado] = useState<EstadoCarga>('cargando');
  // Descarta respuestas viejas si una recarga más nueva ya salió.
  const consultaRanking = useRef(0);
  const [campeonReal, setCampeonReal] = useState<string | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [errorCarga, setErrorCarga] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [inscribiendo, setInscribiendo] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set());
  useAncla(useCallback((id: string) => setAbiertas(previas => new Set(previas).add(id)), []));

  useEffect(() => {
    obtenerUsuario().then(async ({ data }) => {
      setUserId(data.user?.id ?? null);
      if (!data.user) return;
      const { data: jugador } = await supabase.from('quiniela_jugadores').select('rol').eq('id', data.user.id).maybeSingle();
      setIsAdmin(jugador?.rol === 'admin');
    });
    const id = window.setInterval(() => setAhora(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Pozo y ranking se consultan por separado: si uno falla o tarda, el otro se muestra.
  const cargarRanking = useCallback(async () => {
    const consulta = ++consultaRanking.current;
    const vigente = () => consulta === consultaRanking.current;

    const cargarPozo = async () => {
      try {
        const { data, error } = await supabase
          .from('quiniela_pozo')
          .select('total_mxn, participantes, estado, ganador_nombre')
          .eq('jornada', NFL_JORNADA)
          .eq('temporada', NFL_TEMPORADA)
          .maybeSingle();
        if (error) throw error;
        if (!vigente()) return;
        setPozo((data as PozoNfl | null) ?? null);
        setPozoEstado('cargado');
      } catch {
        if (vigente()) setPozoEstado(trasFallo);
      }
    };

    const cargarLideres = async () => {
      try {
        const respuesta = await fetch('/api/nfl/leaderboard', { cache: 'no-store' });
        const res = await respuesta.json();
        if (!respuesta.ok || !res.ok || !Array.isArray(res.lideres)) throw new Error();
        if (!vigente()) return;
        setLideres(res.lideres as Lider[]);
        setCampeonReal((res.campeon as string | null) ?? null);
        setLideresEstado('cargado');
      } catch {
        if (vigente()) setLideresEstado(trasFallo);
      }
    };

    await Promise.all([cargarPozo(), cargarLideres()]);
  }, []);

  const reintentarRanking = () => {
    setPozoEstado(alReintentar);
    setLideresEstado(alReintentar);
    void cargarRanking();
  };

  useEffect(() => {
    void cargarRanking();
  }, [cargarRanking]);

  const cargar = useCallback(async (uid: string | null) => {
    const { data, error } = await supabase
      .from('quiniela_partidos')
      .select('*')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .order('fecha_hora');
    const lista = (data as PartidoNfl[] | null) ?? [];
    setPartidosOk(!error);
    if (!error) setPartidos(lista);
    let fallo = error ? 'No se pudieron cargar los partidos. Verifica tu conexión.' : '';

    if (uid && !error) {
      const [part, preds] = await Promise.all([
        supabase
          .from('quiniela_participaciones')
          .select('id, pagado, monto, publicado')
          .eq('user_id', uid)
          .eq('jornada', NFL_JORNADA)
          .eq('temporada', NFL_TEMPORADA)
          .is('quiniela_extra_id', null)
          .maybeSingle(),
        lista.length
          ? supabase
              .from('quiniela_predicciones')
              .select('id, partido_id, clasificado_pred, como_termina_pred')
              .eq('user_id', uid)
              .in('partido_id', lista.map(p => p.id))
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (part.error || preds.error) {
        fallo = 'No se pudieron cargar tu inscripción y pronósticos. Recarga antes de guardar.';
        setMisDatosOk(false);
      } else {
        setParticipacion((part.data as Participacion | null) ?? null);
        const mapa: Record<string, PrediccionNfl> = {};
        for (const p of (preds.data ?? []) as PrediccionNfl[]) mapa[p.partido_id] = p;
        setPredicciones(mapa);
        setMisDatosOk(true);
      }
    }
    setErrorCarga(fallo);
  }, []);

  // Después de un cambio del jugador se refrescan sus datos, el pozo y el ranking.
  const recargar = (uid: string | null) => Promise.all([cargar(uid), cargarRanking()]);

  useEffect(() => {
    if (userId === undefined) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado se actualiza después de consultar Supabase
    void cargar(userId);
  }, [userId, cargar]);

  const asegurarParticipacion = async () => {
    if (!userId) return false;
    if (participacion) return true;
    const { error } = await supabase.from('quiniela_participaciones').insert({
      user_id: userId,
      jornada: NFL_JORNADA,
      temporada: NFL_TEMPORADA,
      pagado: false,
      monto: NFL_CUOTA,
      publicado: false,
      predicciones_completas: false,
      quiniela_extra_id: null,
    });
    if (error && error.code !== '23505') {
      setErrores([`No se pudo crear la inscripción: ${error.message}`]);
      return false;
    }
    return true;
  };

  const handleInscribir = async () => {
    setInscribiendo(true);
    setErrores([]);
    if (await asegurarParticipacion()) await recargar(userId ?? null);
    setInscribiendo(false);
  };

  const guardadoDe = (id: string): DraftNfl => ({
    ganador: predicciones[id]?.clasificado_pred ?? '',
    rango: predicciones[id]?.como_termina_pred ?? '',
  });
  const cambios = partidos.filter(p => {
    const d = drafts[p.id];
    if (!d || cerrado(p, ahora)) return false;
    const g = guardadoDe(p.id);
    return d.ganador !== g.ganador || d.rango !== g.rango;
  });

  const handleGuardar = async () => {
    if (!userId) return;
    setGuardando(true);
    setMensaje('');
    setErrores([]);
    try {
      if (!(await asegurarParticipacion())) return;

      // Lectura fresca para no duplicar filas (no hay índice único por usuario y partido).
      const { data: previas, error: errorPrevias } = await supabase
        .from('quiniela_predicciones')
        .select('id, partido_id')
        .eq('user_id', userId)
        .in('partido_id', cambios.map(p => p.id));
      if (errorPrevias) {
        setErrores([`No se guardó nada: ${errorPrevias.message}`]);
        return;
      }
      const ids = new Map((previas ?? []).map(p => [p.partido_id as string, p.id as string]));

      const fallos: string[] = [];
      const listos: Record<string, DraftNfl> = {};
      for (const partido of cambios) {
        const draft = drafts[partido.id];
        const nombre = `${partido.equipo_local} vs ${partido.equipo_visitante}`;
        if (!draft.ganador || !draft.rango) {
          fallos.push(`${nombre}: falta elegir ${draft.ganador ? 'el rango' : 'el ganador'}.`);
          continue;
        }
        if (cerrado(partido, Date.now())) {
          fallos.push(`${nombre}: ya cerró.`);
          continue;
        }
        if (esPorDefinir(partido.equipo_local) || esPorDefinir(partido.equipo_visitante)) continue;

        const payload = {
          clasificado_pred: draft.ganador,
          como_termina_pred: draft.rango,
          publicado: true,
          goles_local_pred: 0,
          goles_visitante_pred: 0,
          updated_at: new Date().toISOString(),
        };
        const existente = ids.get(partido.id);
        const { data: filas, error } = existente
          ? await supabase.from('quiniela_predicciones').update(payload).eq('id', existente).select('id')
          : await supabase
              .from('quiniela_predicciones')
              .insert({ ...payload, user_id: userId, partido_id: partido.id, quiniela_extra_id: null })
              .select('id');
        if (error || !filas?.length) {
          fallos.push(`${nombre}: ${error?.message ?? 'la base de datos no aceptó el cambio'}.`);
          continue;
        }
        listos[partido.id] = draft;
        setPredicciones(prev => ({
          ...prev,
          [partido.id]: { id: filas[0].id, partido_id: partido.id, clasificado_pred: draft.ganador, como_termina_pred: draft.rango },
        }));
      }

      const guardados = Object.keys(listos).length;
      if (guardados > 0) {
        setDrafts(prev => {
          const resto = { ...prev };
          for (const [id, d] of Object.entries(listos)) if (resto[id] === d) delete resto[id];
          return resto;
        });
        const jugables = partidos.filter(p => !esPorDefinir(p.equipo_local) && !esPorDefinir(p.equipo_visitante));
        const completas = jugables.length > 0 && jugables.every(p => listos[p.id] || predicciones[p.id]);
        const { error } = await supabase
          .from('quiniela_participaciones')
          .update({ publicado: true, predicciones_completas: completas })
          .eq('user_id', userId)
          .eq('jornada', NFL_JORNADA)
          .eq('temporada', NFL_TEMPORADA)
          .is('quiniela_extra_id', null);
        if (error) fallos.push(`Tus pronósticos entraron, pero no se actualizó tu inscripción: ${error.message}`);
      }

      setErrores(fallos);
      if (fallos.length === 0) setMensaje(`✅ Pronósticos guardados (${guardados})`);
      else if (guardados > 0) setMensaje(`Se guardaron ${guardados}; revisa los que faltan.`);
      await recargar(userId);
    } catch {
      setErrores(['No se pudo guardar. Revisa tu conexión e intenta de nuevo.']);
    } finally {
      setGuardando(false);
    }
  };

  const primerPartido = partidos.length ? Math.min(...partidos.map(p => new Date(p.fecha_hora).getTime())) : null;
  const campeonAbierto = partidosOk
    ? !partidos.some(p => p.estado !== 'pendiente') && (primerPartido == null || ahora < primerPartido)
    : null;

  const eliminadosPlayoffs = partidos.flatMap(p => {
    if (p.estado !== 'finalizado' || p.goles_local == null || p.goles_visitante == null) return [];
    const ganador = p.goles_local > p.goles_visitante ? p.equipo_local
      : p.goles_visitante > p.goles_local ? p.equipo_visitante : p.clasificado;
    return ganador ? [ganador === p.equipo_local ? p.equipo_visitante : p.equipo_local] : [];
  });

  const logos = new Map(
    (standings.data?.conferencias ?? []).flatMap(c => c.equipos).map(e => [e.nombre, e.logo])
  );

  const llenados = partidos.filter(p => {
    const d = drafts[p.id] ?? guardadoDe(p.id);
    return d.ganador && d.rango;
  }).length;

  const barraVisible = !!userId && misDatosOk && cambios.length > 0;

  // Con sus filas cerradas, los avisos flotan sobre la navegación para que siempre se vean.
  const pronosticosCerrados = !abiertas.has('pronosticos');
  const mensajeFlotante = pronosticosCerrados && !(barraVisible && errores.length) ? mensaje : '';
  const erroresFlotantes = pronosticosCerrados && !abiertas.has('inscripcion') && !barraVisible ? errores : [];
  const avisoFlotante = !!mensajeFlotante || erroresFlotantes.length > 0;

  const estadoInscripcion = userId === null ? 'Inicia sesión'
    : !misDatosOk ? (errorCarga ? 'Sin datos de inscripción' : 'Revisando…')
    : !participacion ? 'No inscrito · Inscríbete'
    : participacion.pagado ? 'Pagado' : 'Pago pendiente';

  const fila = (id: string) => ({
    id,
    abierto: abiertas.has(id),
    onAlternar: () => setAbiertas(previas => {
      const siguientes = new Set(previas);
      if (!siguientes.delete(id)) siguientes.add(id);
      return siguientes;
    }),
  });

  return (
    <main
      className="max-w-lg mx-auto px-3 space-y-4"
      style={{ paddingTop: 'max(12px, env(safe-area-inset-top))', paddingBottom: barraVisible ? 140 : 96 }}
    >
      <NflHero pozo={pozo} estado={pozoEstado} onReintentar={reintentarRanking} sinSesion={userId === null} />

      {errorCarga && (
        <p role="alert" className="rounded-[10px] px-3 py-2 text-[12px] font-semibold text-center" style={{ ...tarjeta, border: '1px solid var(--fl)', color: 'var(--fl)' }}>
          {errorCarga}
        </p>
      )}

      <NflVideoMetrin />

      <NflCruces standings={standings} />

      <div className="space-y-2">
        <NflPlegable {...fila('inscripcion')} titulo="Mi inscripción" detalle={estadoInscripcion}>
          <section className="rounded-[16px] p-4" style={tarjeta}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="sr-only">Inscripción al pozo</h3>
                <p className="text-[12px] mt-0.5" style={{ color: 'var(--ink2)' }}>
                  Entrada de ${NFL_CUOTA} por jugador. El pozo es lo que se junte.
                </p>
              </div>
              {userId && misDatosOk && (
                <span
                  className="rounded-full px-2 py-1 text-[11px] font-bold shrink-0"
                  style={participacion?.pagado
                    ? { background: 'var(--ex)', color: 'var(--exI)' }
                    : participacion ? { background: 'var(--rs)', color: '#2B1D00' } : { background: 'var(--brS)', color: 'var(--br)' }}
                >
                  {participacion ? (participacion.pagado ? 'PAGADO' : 'PAGO PENDIENTE') : 'NO INSCRITO'}
                </span>
              )}
            </div>

            {userId === null ? (
              <Link href="/login" className="inline-flex items-center min-h-[44px] text-[13px] font-bold underline" style={{ color: 'var(--br)' }}>
                Inicia sesión para inscribirte y pronosticar
              </Link>
            ) : !misDatosOk ? (
              <p className="text-[12px] mt-2" style={{ color: 'var(--mut)' }}>{errorCarga ? 'Sin datos de inscripción.' : 'Revisando tu inscripción…'}</p>
            ) : !participacion ? (
              <button
                type="button"
                onClick={handleInscribir}
                disabled={inscribiendo}
                className="w-full mt-3 min-h-[48px] rounded-[12px] font-bold text-[15px] disabled:opacity-60"
                style={{ background: 'var(--br)', color: 'var(--brI)' }}
              >
                {inscribiendo ? 'Creando inscripción…' : `Inscribirme ($${NFL_CUOTA})`}
              </button>
            ) : !participacion.pagado ? (
              <div className="mt-3 rounded-[12px] p-3 text-[12px] leading-snug" style={{ background: 'var(--sf2)', color: 'var(--ink2)' }}>
                <p className="font-bold" style={{ color: 'var(--ink)' }}>Pago pendiente de confirmación</p>
                <p className="mt-1">Transfiere <strong style={{ color: 'var(--ink)' }}>${NFL_CUOTA} MXN</strong> a:</p>
                <p className="mt-1" style={{ color: 'var(--ink)' }}>
                  Banco Santander · Jose Luis Gonzalez Perez<br />
                  CLABE: <strong className="select-all">014180565546539842</strong>
                </p>
                <p className="mt-1">
                  Envía tu comprobante por WhatsApp al <strong style={{ color: 'var(--ink)' }}>55 2326 9241</strong> con tu correo de Google y tu nombre o apodo.
                </p>
                <p className="mt-1 text-[11px]" style={{ color: 'var(--mut)' }}>Tu lugar entra al pozo cuando el admin confirme tu pago.</p>
              </div>
            ) : (
              <p className="mt-3 text-[12px] font-semibold" style={{ color: 'var(--ex)' }}>✅ Pago confirmado. Estás dentro del pozo NFL.</p>
            )}

            {errores.length > 0 && (
              <ul role="alert" className="mt-2 text-[12px] font-semibold space-y-1" style={{ color: 'var(--fl)' }}>
                {errores.map(e => <li key={e}>{e}</li>)}
              </ul>
            )}
          </section>
        </NflPlegable>

        <NflPlegable {...fila('campeon')} titulo="Mi campeón (+5)" detalle={'Quién gana el Super Bowl'}>
          <NflCampeon
            standings={standings}
            userId={userId}
            abierto={campeonAbierto}
            eliminadosPlayoffs={eliminadosPlayoffs}
            campeonReal={campeonReal}
            asegurarParticipacion={asegurarParticipacion}
            onGuardado={() => void recargar(userId ?? null)}
          />
        </NflPlegable>

        <NflPlegable {...fila('pronosticos')} titulo="Mis pronósticos" detalle={`${userId === null || misDatosOk ? llenados : '…'}/${NFL_TOTAL_PARTIDOS} llenados`}>
          <section aria-labelledby="nfl-pronosticos-titulo">
            <h2 id="nfl-pronosticos-titulo" className="sr-only">Pronósticos por partido</h2>
            <div className="rounded-[10px] px-3 py-2 text-[12px] mb-3" style={{ background: 'var(--sf)', border: '1px dashed var(--ln)', color: 'var(--ink)' }}>
              <strong>¿Cómo se puntúa?</strong> En cada partido puedes tener <strong>hasta 2 puntos, siempre y cuando tu equipo gane</strong>: 1 punto por acertar el <strong>ganador</strong> y, solo si tu equipo gana, participas por el otro punto del <strong>rango de diferencia</strong> (1-7 / 8-14 / 15+). Si tu equipo pierde, son <strong>0 puntos</strong> de ese partido aunque la diferencia caiga en tu rango.
              <br />
              <em>Ejemplo:</em> eliges <strong>Broncos gana por 8-14</strong> y el final es <strong>Broncos 24-14 Patriots</strong> (diferencia 10): ganaste el equipo (+1) y el rango (+1) = <strong>2 puntos</strong>. Si fuera 24-21 (diferencia 3) serían solo <strong>1 punto</strong>. Si ganara Patriots, serían <strong>0 puntos</strong>.
            </div>

            {partidosOk === null ? (
              <p className="text-center py-8 text-[12px]" style={{ color: 'var(--mut)' }}>Cargando NFL…</p>
            ) : partidos.length === 0 ? (
              <p className="text-center py-8 text-[12px]" style={{ color: 'var(--mut)' }}>
                {partidosOk ? 'La NFL todavía no está sembrada.' : 'No se pudieron cargar los partidos.'}
              </p>
            ) : (
              NFL_RONDAS.map(ronda => {
                const juegos = partidos.filter(p => p.grupo === ronda.id);
                if (juegos.length === 0) return null;
                return (
                  <div key={ronda.id} className="mb-4 last:mb-0">
                    <div className="flex items-baseline justify-between gap-2 mb-2">
                      <h3 className="font-display" style={{ fontSize: 20, color: 'var(--ink)' }}>{ronda.nombre}</h3>
                      <span className="text-[11px]" style={{ color: 'var(--mut)' }}>{ronda.fecha}</span>
                    </div>
                    <div className="space-y-2">
                      {juegos.map((p, i) => (
                        <JuegoCard
                          key={p.id}
                          partido={p}
                          titulo={ronda.id === 'SB' ? 'Super Bowl LXI' : `Juego ${i + 1}`}
                          color={COLOR_FASE[ronda.id]}
                          draft={drafts[p.id] ?? guardadoDe(p.id)}
                          prediccion={predicciones[p.id] ?? null}
                          bloqueado={cerrado(p, ahora)}
                          soloLectura={!userId || !misDatosOk}
                          logoLocal={logos.get(p.equipo_local) ?? null}
                          logoVisitante={logos.get(p.equipo_visitante) ?? null}
                          favorito={favoritos.includes(p.equipo_local)}
                          onFavorito={() => toggleFavorito(p.equipo_local)}
                          onDraft={(id, d) => { setMensaje(''); setDrafts(prev => ({ ...prev, [id]: d })); }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}

            <div aria-live="polite">
              {mensaje && (
                <p className="rounded-[10px] px-3 py-2 mt-2 text-[12px] font-semibold text-center" style={{ ...tarjeta, color: errores.length ? 'var(--ink)' : 'var(--ex)' }}>{mensaje}</p>
              )}
              {errores.length > 0 && (
                <ul className="rounded-[10px] px-3 py-2 mt-2 text-[12px] font-semibold space-y-1" style={{ ...tarjeta, border: '1px solid var(--fl)', color: 'var(--fl)' }}>
                  {errores.map(e => <li key={e}>{e}</li>)}
                </ul>
              )}
            </div>
          </section>
        </NflPlegable>

        <NflPlegable {...fila('partidos')} titulo="Partidos por jornada" detalle={'Marcadores, horarios y canales'}>
          <NflPartidos />
        </NflPlegable>

        <NflPlegable {...fila('ranking')} titulo="Ranking" detalle={'Tabla de puntos'}>
          <section aria-label="Ranking NFL" className="rounded-[16px] p-4" style={tarjeta} aria-busy={lideresEstado === 'cargando'}>
            <div className="flex items-center gap-3 mb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={anilloSuperBowl} alt="Anillo del campeón del Super Bowl" width={52} height={52} className="object-contain rounded-[8px]" loading="lazy" />
              <div>
                <h3 className="sr-only">Ranking NFL</h3>
                <p className="text-[11px]" style={{ color: 'var(--mut)' }}>El anillo de campeonato se lo lleva el #1</p>
              </div>
            </div>
            {lideresEstado === 'cargando' ? (
              <div className="space-y-2">
                <p className="sr-only" role="status">Cargando ranking…</p>
                {[0, 1, 2].map(i => (
                  <div key={i} aria-hidden="true" className="flex items-center gap-2 rounded-[12px] px-3 py-2" style={tarjeta}>
                    <span className={`w-6 font-display text-[15px] ${esqueleto}`}>0</span>
                    <span className={`text-[15px] shrink-0 w-[22px] ${esqueleto}`}>0</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold"><span className={esqueleto}>Nombre del jugador</span></p>
                      <p className="text-[11px]"><span className={esqueleto}>13 partidos · pagado</span></p>
                    </div>
                    <span className={`font-display text-[20px] ${esqueleto}`}>00</span>
                  </div>
                ))}
              </div>
            ) : lideresEstado === 'error' ? (
              <div role="alert">
                <p className="text-[12px] font-semibold" style={{ color: 'var(--fl)' }}>No se pudo cargar el ranking</p>
                <button type="button" onClick={reintentarRanking} className="min-h-[44px] text-[13px] font-bold underline" style={{ color: 'var(--br)' }}>
                  Reintentar
                </button>
              </div>
            ) : lideres.length === 0 ? (
              <p className="text-[12px]" style={{ color: 'var(--mut)' }}>Aún no hay participantes. Inscríbete para aparecer aquí.</p>
            ) : (
              <div className="space-y-2">
                {lideres.map((l, idx) => (
                  <div
                    key={l.user_id}
                    className="flex items-center gap-2 rounded-[12px] px-3 py-2"
                    style={{ background: l.user_id === userId ? 'var(--brS)' : 'var(--sf)', border: `1px solid ${idx === 0 ? '#C9A227' : 'var(--ln)'}` }}
                  >
                    <span className="w-6 text-center font-display text-[15px]" style={{ color: 'var(--mut)' }}>{idx + 1}</span>
                    {idx === 0 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={anilloSuperBowl} alt="" width={22} height={22} className="object-contain shrink-0" loading="lazy" />
                    ) : (
                      <span className="text-[15px] shrink-0" aria-hidden="true">🏈</span>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--ink)' }}>
                        {l.apodo || l.nombre}
                        {l.user_id === userId && <span style={{ color: 'var(--br)' }}> · tú</span>}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--mut)' }}>
                        {l.partidos} partidos · {l.pagado ? 'pagado' : 'por pagar'}
                        {l.campeon ? ` · 👑 ${l.campeon}` : l.campeonElegido ? ' · 👑 elegido' : ''}
                      </p>
                    </div>
                    <span className="font-display text-[20px]" style={{ color: 'var(--ex)' }}>{l.puntos}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </NflPlegable>

        <NflPlegable {...fila('siembra')} titulo="Estadísticas" detalle={'Posiciones por división y comodín'}>
          <NflEstadisticas standings={standings} />
        </NflPlegable>

        <NflPlegable {...fila('puntuacion')} titulo="Cómo se puntúa" detalle={'Reglas y puntos'}>
          <section className="rounded-[16px] p-4 space-y-2" style={tarjeta}>
            <h3 className="sr-only">Puntuación</h3>
            <ul className="space-y-1.5">
              {NFL_REGLAS.map(r => (
                <li key={r.titulo} className="flex items-start gap-2 text-[12px]" style={{ color: 'var(--mut)' }}>
                  <span className="font-bold shrink-0" style={{ color: 'var(--ex)' }}>{r.puntos}</span>
                  <span><strong style={{ color: 'var(--ink)' }}>{r.titulo}:</strong> {r.detalle}</span>
                </li>
              ))}
            </ul>
            <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
              Por partido: 2 puntos si aciertas ganador y rango, 1 si solo aciertas el ganador, 0 si fallas el ganador, aunque el rango coincida. Tiempo extra {NFL_NOTA_TIEMPO_EXTRA} Máximo {NFL_TOTAL_PARTIDOS * 2 + NFL_BONO_CAMPEON} puntos (13×2 + campeón +{NFL_BONO_CAMPEON}).
            </p>
            {isAdmin && (
              <Link href="/admin/nfl" className="inline-flex items-center min-h-[44px] text-[12px] font-bold underline" style={{ color: 'var(--br)' }}>
                Panel admin NFL
              </Link>
            )}
          </section>
        </NflPlegable>
      </div>

      {(barraVisible || avisoFlotante) && (
        <div className="nfl-guardar">
          {avisoFlotante && (
            <div className="max-w-lg mx-auto mb-2 flex items-start gap-2 rounded-[12px] pl-3 text-[12px] font-semibold" style={{ ...tarjeta, boxShadow: '0 6px 20px rgba(0,0,0,.35)' }}>
              <div role="status" className="min-w-0 flex-1 py-3 space-y-1">
                {mensajeFlotante && <p style={{ color: errores.length ? 'var(--ink)' : 'var(--ex)' }}>{mensajeFlotante}</p>}
                {erroresFlotantes.map(e => <p key={e} style={{ color: 'var(--fl)' }}>{e}</p>)}
              </div>
              <button type="button" onClick={() => { setMensaje(''); setErrores([]); }} aria-label="Cerrar aviso" className="h-11 w-11 shrink-0 text-[18px]" style={{ color: 'var(--mut)' }}>
                ×
              </button>
            </div>
          )}
          {barraVisible && (
            <>
              <button
                type="button"
                onClick={handleGuardar}
                disabled={guardando}
                className="block w-full max-w-lg mx-auto min-h-[52px] rounded-[14px] text-[15px] font-bold disabled:opacity-70"
                style={{ background: 'var(--br)', color: 'var(--brI)', boxShadow: '0 6px 20px rgba(0,0,0,.35)' }}
              >
                {guardando ? 'Guardando…' : `💾 Guardar pronósticos (${cambios.length})`}
              </button>
              {errores.length > 0 && !guardando && (
                <p role="alert" className="max-w-lg mx-auto mt-1 rounded-[8px] px-2 py-1 text-[11px] font-bold text-center" style={{ background: 'var(--flS)', color: 'var(--fl)' }}>
                  {errores[0]}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </main>
  );
}
