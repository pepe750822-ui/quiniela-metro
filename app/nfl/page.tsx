'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import Encabezado from '@/components/ui/Encabezado';
import NflClasificados from '@/components/NflClasificados';
import NflSupuesto from '@/components/NflSupuesto';
import NflVideoMetrin from '@/components/NflVideoMetrin';
import { supabase } from '@/lib/supabase';
import { formatearFechaCDMX } from '@/lib/utils';
import {
  NFL_BONO_CAMPEON,
  NFL_CUOTA,
  NFL_EQUIPOS,
  NFL_JORNADA,
  NFL_MODO_PREVIEW,
  NFL_NOTA_POZO,
  NFL_NOTA_TIEMPO_EXTRA,
  NFL_NOTA_VISTA_PREVIA,
  NFL_RANGOS,
  NFL_REGLAS,
  NFL_RONDAS,
  NFL_TEMPORADA,
  NFL_TOTAL_PARTIDOS,
  getRangoDiferencia,
  type NflRango,
  type NflRonda,
} from '@/lib/nfl';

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
}

interface PrediccionNfl {
  id: string;
  partido_id: string;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
  puntos_ganados: number | null;
}

interface ParticipacionNfl {
  id: string;
  pagado: boolean;
  monto: number;
  publicado: boolean;
}

interface PozoNfl {
  total_mxn: number;
  participantes: number;
  estado: string;
  ganador_nombre: string | null;
}

interface LiderNfl {
  user_id: string;
  nombre: string;
  apodo: string | null;
  puntos: number;
  pagado: boolean;
  campeon: string | null;
  partidos: number;
}

interface Draft {
  ganador: string;
  rango: string;
}

const ESTILO_REGLA = [
  { background: 'var(--ex)', color: 'var(--exI)' },
  { background: 'var(--rs)', color: '#2B1D00' },
  { background: 'var(--br)', color: 'var(--brI)' },
];

const esPorDefinir = (nombre: string) => nombre.toLowerCase().startsWith('por definir');

const nombrePartido = (ronda: NflRonda, indice: number) => {
  if (ronda.id === 'CONF') return indice === 0 ? 'Final de la NFC' : 'Final de la AFC';
  if (ronda.id === 'SB') return 'Super Bowl LXI';
  return `Juego ${indice + 1}`;
};

const puntosDePrediccion = (partido: PartidoNfl, pred: PrediccionNfl | undefined) => {
  if (!pred || partido.estado !== 'finalizado'
    || partido.goles_local == null || partido.goles_visitante == null) return 0;
  const ganador =
    partido.goles_local > partido.goles_visitante ? partido.equipo_local
      : partido.goles_visitante > partido.goles_local ? partido.equipo_visitante
      : partido.clasificado;
  let puntos = 0;
  if (ganador && pred.clasificado_pred === ganador) puntos += 1;
  const rango = getRangoDiferencia(partido.goles_local, partido.goles_visitante);
  if (rango && pred.como_termina_pred === rango) puntos += 1;
  return puntos;
};

function JuegoCard({
  partido, ronda, indice, draft, prediccion, bloqueado, equiposListos, onDraft,
}: {
  partido: PartidoNfl;
  ronda: NflRonda;
  indice: number;
  draft: Draft;
  prediccion: PrediccionNfl | undefined;
  bloqueado: boolean;
  equiposListos: boolean;
  onDraft: (partidoId: string, draft: Draft) => void;
}) {
  const puntos = puntosDePrediccion(partido, prediccion);
  const finalizado = partido.estado === 'finalizado' && partido.goles_local != null && partido.goles_visitante != null;
  const deshabilitado = bloqueado || !equiposListos;

  return (
    <div
      data-testid={`nfl-game-${partido.id}`}
      className="rounded-[14px] p-3"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-bold leading-tight" style={{ color: 'var(--ink)' }}>
            {nombrePartido(ronda, indice)}
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: 'var(--mut)' }}>
            {formatearFechaCDMX(partido.fecha_hora)}
          </p>
        </div>
        {finalizado ? (
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0" style={{ background: 'var(--ex)', color: 'var(--exI)' }}>
            FINAL
          </span>
        ) : bloqueado ? (
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0" style={{ background: 'var(--mut)', color: 'var(--bg)' }}>
            CERRADO
          </span>
        ) : !equiposListos ? (
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0" style={{ background: 'var(--rs)', color: '#2B1D00' }}>
            POR DEFINIR
          </span>
        ) : (
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0" style={{ background: 'var(--brS)', color: 'var(--br)' }}>
            ABIERTO
          </span>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--ink)' }}>
          {esPorDefinir(partido.equipo_local) ? 'Por definir' : partido.equipo_local}
        </span>
        <span className="text-[10px] font-bold" style={{ color: 'var(--mut)' }}>VS</span>
        <span className="text-[13px] font-semibold truncate text-right" style={{ color: 'var(--ink)' }}>
          {esPorDefinir(partido.equipo_visitante) ? 'Por definir' : partido.equipo_visitante}
        </span>
      </div>

      {finalizado && (
        <p className="text-center mt-1 text-[12px] font-bold" style={{ color: 'var(--ink)' }}>
          {partido.goles_local} - {partido.goles_visitante}
          {partido.clasificado && (
            <span className="font-normal" style={{ color: 'var(--mut)' }}>
              {' '}· pasa {partido.clasificado}
            </span>
          )}
        </p>
      )}

      {finalizado ? (
        <p className="mt-2 text-[11px] text-center" style={{ color: prediccion ? 'var(--ex)' : 'var(--mut)' }}>
          {prediccion
            ? `Tu pick: ${prediccion.clasificado_pred ?? '—'} · ${prediccion.como_termina_pred ?? '—'} · ${puntos} pt${puntos === 1 ? '' : 's'}`
            : 'Sin pronóstico para este partido'}
        </p>
      ) : (
        <>
          <div className="mt-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--mut)' }}>
              Ganador
            </label>
            <select
              value={draft.ganador}
              disabled={deshabilitado}
              onChange={e => onDraft(partido.id, { ...draft, ganador: e.target.value })}
              className="w-full h-10 rounded-lg px-2 text-[12px] font-semibold outline-none disabled:opacity-50"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            >
              <option value="">Elige ganador…</option>
              <option value={partido.equipo_local}>{partido.equipo_local}</option>
              <option value={partido.equipo_visitante}>{partido.equipo_visitante}</option>
            </select>
          </div>
          <div className="mt-2">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--mut)' }}>
              Rango de diferencia
            </p>
            <div className="flex gap-1.5">
              {NFL_RANGOS.map((rango: NflRango) => {
                const activo = draft.rango === rango;
                return (
                  <button
                    key={rango}
                    type="button"
                    disabled={deshabilitado}
                    onClick={() => onDraft(partido.id, { ...draft, rango })}
                    className="flex-1 h-9 rounded-lg text-[11px] font-bold disabled:opacity-50"
                    style={{
                      background: activo ? 'var(--br)' : 'var(--bg-card)',
                      color: activo ? 'var(--brI)' : 'var(--ink)',
                      border: `1px solid ${activo ? 'transparent' : 'var(--border)'}`,
                    }}
                  >
                    {rango}
                  </button>
                );
              })}
            </div>
          </div>
          {!equiposListos && (
            <p className="mt-2 text-[10px]" style={{ color: 'var(--mut)' }}>
              El admin debe publicar los equipos antes de pronosticar.
            </p>
          )}
          {equiposListos && bloqueado && (
            <p className="mt-2 text-[10px]" style={{ color: 'var(--mut)' }}>
              Este partido ya cerró.
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default function NflPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [partidos, setPartidos] = useState<PartidoNfl[]>([]);
  const [pozo, setPozo] = useState<PozoNfl | null>(null);
  const [participacion, setParticipacion] = useState<ParticipacionNfl | null>(null);
  const [predicciones, setPredicciones] = useState<Record<string, PrediccionNfl>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [campeonPick, setCampeonPick] = useState('');
  const [campeonGuardado, setCampeonGuardado] = useState('');
  const [campeonActual, setCampeonActual] = useState<string | null>(null);
  const [lideres, setLideres] = useState<LiderNfl[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [inscribiendo, setInscribiendo] = useState(false);
  const [guardandoCampeon, setGuardandoCampeon] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
      if (!data.user) {
        setIsAdmin(false);
        return;
      }
      supabase
        .from('quiniela_jugadores')
        .select('rol')
        .eq('id', data.user.id)
        .maybeSingle()
        .then(({ data: jugador }) => setIsAdmin(jugador?.rol === 'admin'));
    });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setAhora(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const cargar = useCallback(async () => {
    setLoading(true);

    const { data: partidosData } = await supabase
      .from('quiniela_partidos')
      .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, fecha_hora, estado, clasificado')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .order('fecha_hora');

    const lista = (partidosData as PartidoNfl[]) ?? [];
    setPartidos(lista);

    const [{ data: pozoData }, lideresRes] = await Promise.all([
      supabase
        .from('quiniela_pozo')
        .select('total_mxn, participantes, estado, ganador_nombre')
        .eq('jornada', NFL_JORNADA)
        .eq('temporada', NFL_TEMPORADA)
        .maybeSingle(),
      fetch('/api/nfl/leaderboard')
        .then(r => r.json())
        .catch(() => ({ lideres: [], campeon: null })),
    ]);

    setPozo((pozoData as PozoNfl) ?? null);
    setLideres((lideresRes?.lideres as LiderNfl[]) ?? []);
    setCampeonActual((lideresRes?.campeon as string | null) ?? null);

    if (userId) {
      const [{ data: participacionData }, { data: predsData }, { data: pickData }] = await Promise.all([
        supabase
          .from('quiniela_participaciones')
          .select('id, pagado, monto, publicado')
          .eq('user_id', userId)
          .eq('jornada', NFL_JORNADA)
          .eq('temporada', NFL_TEMPORADA)
          .is('quiniela_extra_id', null)
          .maybeSingle(),
        lista.length
          ? supabase
              .from('quiniela_predicciones')
              .select('id, partido_id, clasificado_pred, como_termina_pred, puntos_ganados')
              .eq('user_id', userId)
              .in('partido_id', lista.map(p => p.id))
          : Promise.resolve({ data: [] }),
        supabase
          .from('quiniela_prediccion_campeon_lc')
          .select('equipo')
          .eq('user_id', userId)
          .eq('temporada', NFL_TEMPORADA)
          .maybeSingle(),
      ]);

      setParticipacion((participacionData as ParticipacionNfl) ?? null);

      const mapaPred: Record<string, PrediccionNfl> = {};
      for (const pred of (predsData ?? []) as PrediccionNfl[]) mapaPred[pred.partido_id] = pred;
      setPredicciones(mapaPred);

      const iniciales: Record<string, Draft> = {};
      for (const partido of lista) {
        iniciales[partido.id] = {
          ganador: mapaPred[partido.id]?.clasificado_pred ?? '',
          rango: mapaPred[partido.id]?.como_termina_pred ?? '',
        };
      }
      setDrafts(iniciales);
      setCampeonPick((pickData as { equipo?: string } | null)?.equipo ?? '');
      setCampeonGuardado((pickData as { equipo?: string } | null)?.equipo ?? '');
    } else {
      setParticipacion(null);
      setPredicciones({});
      setDrafts({});
      setCampeonPick('');
      setCampeonGuardado('');
    }

    setLoading(false);
  }, [userId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const asegurarParticipacion = async () => {
    if (!userId) {
      toast.error('Inicia sesión para inscribirte');
      return false;
    }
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
      toast.error('No se pudo crear la inscripción: ' + error.message);
      return false;
    }
    return true;
  };

  const handleInscribir = async () => {
    setInscribiendo(true);
    const ok = await asegurarParticipacion();
    if (ok) {
      await cargar();
      toast.success('Inscripción creada. Envía tu pago de $100 para entrar al pozo.');
    }
    setInscribiendo(false);
  };

  const onDraft = (partidoId: string, draft: Draft) => {
    setDrafts(prev => ({ ...prev, [partidoId]: draft }));
  };

  const handleGuardar = async () => {
    if (!userId) {
      toast.error('Inicia sesión para guardar tus pronósticos');
      return;
    }
    if (!(await asegurarParticipacion())) return;

    setGuardando(true);
    try {
      const ahoraMs = Date.now();
      let guardados = 0;

      for (const partido of partidos) {
        const draft = drafts[partido.id];
        if (!draft?.ganador || !draft?.rango) continue;
        if (partido.estado !== 'pendiente' || new Date(partido.fecha_hora).getTime() <= ahoraMs) continue;
        if (esPorDefinir(partido.equipo_local) || esPorDefinir(partido.equipo_visitante)) continue;

        const existente = predicciones[partido.id];
        const payload = {
          clasificado_pred: draft.ganador,
          como_termina_pred: draft.rango,
          publicado: true,
          goles_local_pred: 0,
          goles_visitante_pred: 0,
          puntos_ganados: 0,
          updated_at: new Date().toISOString(),
        };

        const { error } = existente
          ? await supabase.from('quiniela_predicciones').update(payload).eq('id', existente.id)
          : await supabase.from('quiniela_predicciones').insert({
              ...payload,
              user_id: userId,
              partido_id: partido.id,
              quiniela_extra_id: null,
            });

        if (error) {
          toast.error(`No se pudo guardar ${partido.equipo_local} vs ${partido.equipo_visitante}: ${error.message}`);
          continue;
        }
        guardados += 1;
      }

      const totalEquiposListos = partidos.filter(
        p => !esPorDefinir(p.equipo_local) && !esPorDefinir(p.equipo_visitante)
      ).length;

      await supabase
        .from('quiniela_participaciones')
        .update({
          publicado: true,
          predicciones_completas: totalEquiposListos > 0 && guardados >= totalEquiposListos,
        })
        .eq('user_id', userId)
        .eq('jornada', NFL_JORNADA)
        .eq('temporada', NFL_TEMPORADA)
        .is('quiniela_extra_id', null);

      await cargar();
      toast.success(
        guardados > 0
          ? `Pronósticos guardados (${guardados})`
          : 'No hay pronósticos nuevos para guardar'
      );
    } finally {
      setGuardando(false);
    }
  };

  const handleGuardarCampeon = async () => {
    if (!userId) {
      toast.error('Inicia sesión para elegir tu campeón');
      return;
    }
    if (!campeonPick) {
      toast.error('Elige un campeón');
      return;
    }
    if (!(await asegurarParticipacion())) return;

    setGuardandoCampeon(true);
    try {
      const { error } = await supabase
        .from('quiniela_prediccion_campeon_lc')
        .upsert(
          { user_id: userId, temporada: NFL_TEMPORADA, equipo: campeonPick },
          { onConflict: 'user_id,temporada' }
        );
      if (error) {
        toast.error('No se pudo guardar el campeón: ' + error.message);
        return;
      }
      await cargar();
      toast.success(`Campeón guardado: ${campeonPick} (+${NFL_BONO_CAMPEON} si acierta)`);
    } finally {
      setGuardandoCampeon(false);
    }
  };

  const primerPartido = partidos.length ? Math.min(...partidos.map(p => new Date(p.fecha_hora).getTime())) : null;
  const campeonBloqueado = primerPartido != null && ahora >= primerPartido;
  const prediccionesGuardadas = Object.values(predicciones).filter(
    p => p.clasificado_pred && p.como_termina_pred
  ).length;
  const equiposListosCount = partidos.filter(
    p => !esPorDefinir(p.equipo_local) && !esPorDefinir(p.equipo_visitante)
  ).length;

  return (
    <main
      className="max-w-lg mx-auto px-4 pb-24 space-y-4"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}
    >
      <Encabezado
        titulo="NFL Playoffs"
        estacion="NFL"
        volver="/dashboard"
        subtitulo="Temporada 2026-27"
        derecha={NFL_MODO_PREVIEW ? (
          <span
            className="rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider shrink-0"
            style={{ background: 'var(--brS)', color: 'var(--br)' }}
          >
            Vista previa
          </span>
        ) : undefined}
      />

      {NFL_MODO_PREVIEW && (
        <div
          className="rounded-[14px] p-3 text-[12px] leading-snug"
          style={{ background: 'var(--rs)', color: '#2B1D00', border: '1px solid color-mix(in srgb, var(--rs) 60%, #000)' }}
        >
          <strong>Vista previa del flujo completo.</strong> {NFL_NOTA_VISTA_PREVIA}
        </div>
      )}

      <section className="rounded-[16px] p-4" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="senal mb-1" style={{ fontSize: 11 }}>NFL Playoffs 2026-27</p>
            <p className="font-display" style={{ fontSize: 40, lineHeight: 1 }}>
              {NFL_TOTAL_PARTIDOS} partidos
            </p>
            <p className="text-[12px] mt-1 opacity-80">
              Wild Card · Divisional · Finales de Conferencia · Super Bowl LXI
            </p>
            <p className="text-[11px] mt-1 opacity-75">
              💰 Pozo: {pozo ? `$${pozo.total_mxn} · ${pozo.participantes} pagados` : `$${0}`} · {NFL_NOTA_POZO}
            </p>
          </div>
          <span className="rounded-xl px-3 py-2 text-center shrink-0" style={{ background: 'var(--br)', color: 'var(--brI)' }}>
            <span className="block text-[9px] uppercase tracking-wider">Entrada</span>
            <span className="font-display" style={{ fontSize: 24, lineHeight: 1 }}>${NFL_CUOTA}</span>
          </span>
        </div>
        {pozo?.ganador_nombre && (
          <p className="text-[12px] mt-2 font-bold" style={{ color: 'var(--rs)' }}>
            🏆 Ganador del pozo: {pozo.ganador_nombre}
          </p>
        )}
      </section>

      {/* Inscripción / pago */}
      <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-bold text-[15px]" style={{ color: 'var(--ink)' }}>Inscripción al pozo</p>
            <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Entrada de ${NFL_CUOTA} por jugador. El pozo es lo que se junte.
            </p>
          </div>
          {participacion ? (
            <span
              className="rounded-full px-2 py-1 text-[10px] font-bold shrink-0"
              style={{
                background: participacion.pagado ? 'var(--ex)' : 'var(--rs)',
                color: participacion.pagado ? 'var(--exI)' : '#2B1D00',
              }}
            >
              {participacion.pagado ? 'PAGADO' : 'PAGO PENDIENTE'}
            </span>
          ) : (
            <span className="rounded-full px-2 py-1 text-[10px] font-bold shrink-0" style={{ background: 'var(--brS)', color: 'var(--br)' }}>
              NO INSCRITO
            </span>
          )}
        </div>

        {!userId ? (
          <Link href="/login" className="inline-flex mt-3 text-[12px] font-bold underline" style={{ color: 'var(--br)' }}>
            Inicia sesión para inscribirte y pronosticar
          </Link>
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
          <div className="mt-3 rounded-[12px] p-3 text-[12px] leading-snug" style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}>
            <p className="font-bold" style={{ color: 'var(--ink)' }}>Pago pendiente de confirmación</p>
            <p className="mt-1">
              Transfiere <strong style={{ color: 'var(--ink)' }}>${NFL_CUOTA} MXN</strong> a:
            </p>
            <p className="mt-1" style={{ color: 'var(--ink)' }}>
              Banco Santander · Jose Luis Gonzalez Perez<br />
              CLABE: <strong>014180565546539842</strong>
            </p>
            <p className="mt-1">
              Envía tu comprobante por WhatsApp al <strong style={{ color: 'var(--ink)' }}>55 2326 9241</strong> con tu correo de Google y tu nombre o apodo.
            </p>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--mut)' }}>
              Tu lugar entra al pozo cuando el admin confirme tu pago.
            </p>
          </div>
        ) : (
          <p className="mt-3 text-[12px] font-semibold" style={{ color: 'var(--ex)' }}>
            ✅ Pago confirmado. Estás dentro del pozo NFL.
          </p>
        )}
      </section>

      <NflClasificados />

      <NflSupuesto />

      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/nfl/semana"
          className="rounded-[14px] p-3"
          style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
        >
          <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>📺 Semana NFL</p>
          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Marcadores en vivo y calendario</p>
        </Link>
        <Link
          href="/nfl/cuadro"
          className="rounded-[14px] p-3"
          style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
        >
          <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>🏆 Cuadro playoffs</p>
          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>13 partidos · llaves</p>
        </Link>
      </div>

      <NflVideoMetrin />

      {/* Reglas */}
      <section aria-labelledby="nfl-como-se-puntua">
        <h2 id="nfl-como-se-puntua" className="senal mb-2" style={{ color: 'var(--mut)' }}>Cómo se puntea</h2>
        <div className="grid grid-cols-3 gap-2">
          {NFL_REGLAS.map((regla, indice) => (
            <div key={regla.titulo} className="rounded-[12px] py-3 px-2 text-center" style={ESTILO_REGLA[indice]}>
              <div className="font-display" style={{ fontSize: 38, lineHeight: 1 }}>{regla.puntos}</div>
              <div className="text-[12px] font-semibold leading-tight mt-1">{regla.titulo}</div>
              <div className="text-[10px] leading-snug mt-1 opacity-80">{regla.detalle}</div>
            </div>
          ))}
        </div>
        <div className="rounded-[12px] p-3 mt-2 text-[12px] leading-snug" style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}>
          <p>⚡ <strong style={{ color: 'var(--ink)' }}>Tiempo extra:</strong> {NFL_NOTA_TIEMPO_EXTRA}</p>
          <p className="mt-1.5">
            🏆 Ganador y rango son <strong style={{ color: 'var(--ink)' }}>dos aciertos independientes</strong>: máximo 2 puntos por partido, más {NFL_BONO_CAMPEON} si aciertas al campeón. Máximo total: {NFL_TOTAL_PARTIDOS * 2 + NFL_BONO_CAMPEON} puntos.
          </p>
        </div>
      </section>

      {/* Campeón */}
      <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-[15px]" style={{ color: 'var(--ink)' }}>Campeón del Super Bowl</h2>
            <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              ⚠️ Elígelo antes de que empiecen los playoffs (sáb 16 de enero). Después ya no se puede cambiar. Vale +{NFL_BONO_CAMPEON}.
            </p>
          </div>
          <span className="rounded-full px-2 py-1 text-[10px] font-bold shrink-0" style={{ background: 'var(--brS)', color: 'var(--br)' }}>
            +{NFL_BONO_CAMPEON}
          </span>
        </div>

        {campeonActual && (
          <p className="mt-2 text-[12px] font-semibold" style={{ color: 'var(--ex)' }}>
            🏆 Campeón real: {campeonActual}
          </p>
        )}
        {campeonGuardado && (
          <p className="mt-1 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
            Tu campeón: <strong style={{ color: 'var(--ink)' }}>{campeonGuardado}</strong>
          </p>
        )}

        <div className="mt-3 flex gap-2">
          <select
            value={campeonPick}
            onChange={e => setCampeonPick(e.target.value)}
            disabled={campeonBloqueado || guardandoCampeon}
            className="flex-1 h-10 rounded-lg px-2 text-[12px] font-semibold outline-none disabled:opacity-50"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            <option value="">Elige al campeón…</option>
            {NFL_EQUIPOS.map(equipo => (
              <option key={equipo} value={equipo}>{equipo}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleGuardarCampeon}
            disabled={campeonBloqueado || guardandoCampeon || !campeonPick}
            className="h-10 px-3 rounded-lg text-[12px] font-bold disabled:opacity-50"
            style={{ background: 'var(--br)', color: 'var(--brI)' }}
          >
            {guardandoCampeon ? '…' : 'Guardar'}
          </button>
        </div>
        {campeonBloqueado && (
          <p className="mt-2 text-[11px]" style={{ color: 'var(--mut)' }}>
            El pick de campeón cerró al iniciar el primer partido del playoff.
          </p>
        )}
      </section>

      {/* Pronósticos */}
      <section aria-labelledby="nfl-pronosticos">
        <div className="flex items-end justify-between gap-2 mb-2">
          <div>
            <h2 id="nfl-pronosticos" className="senal" style={{ color: 'var(--mut)' }}>Pronósticos</h2>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {equiposListosCount < partidos.length
                ? `Equipos publicados: ${equiposListosCount}/${partidos.length}. El admin debe completar los que faltan.`
                : `${prediccionesGuardadas}/${partidos.length} partidos guardados`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleGuardar}
            disabled={guardando || !userId}
            className="h-9 px-3 rounded-lg text-[12px] font-bold shrink-0 disabled:opacity-50"
            style={{ background: 'var(--br)', color: 'var(--brI)' }}
          >
            {guardando ? 'Guardando…' : 'Guardar pronósticos'}
          </button>
        </div>

        {loading ? (
          <p className="text-center py-10 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
            Cargando NFL…
          </p>
        ) : partidos.length === 0 ? (
          <p className="text-center py-10 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
            La NFL todavía no está sembrada.
          </p>
        ) : (
          NFL_RONDAS.map(ronda => {
            const juegos = partidos.filter(p => p.grupo === ronda.id);
            if (juegos.length === 0) return null;
            return (
              <div key={ronda.id} className="mb-4 last:mb-0">
                <div className="flex items-end justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block shrink-0 rounded-full" style={{ width: 10, height: 10, background: ronda.color }} aria-hidden="true" />
                    <h3 className="font-display truncate" style={{ fontSize: 24, lineHeight: 1, color: 'var(--ink)' }}>{ronda.nombre}</h3>
                  </div>
                  <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--mut)' }}>
                    {juegos.length === 1 ? '1 partido' : `${juegos.length} partidos`}
                  </span>
                </div>
                <p className="text-[11px] mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Ventana: {ronda.fecha}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {juegos.map((partido, indice) => {
                    const bloqueado = partido.estado !== 'pendiente' || new Date(partido.fecha_hora).getTime() <= ahora;
                    const equiposListos = !esPorDefinir(partido.equipo_local) && !esPorDefinir(partido.equipo_visitante);
                    return (
                      <JuegoCard
                        key={partido.id}
                        partido={partido}
                        ronda={ronda}
                        indice={indice}
                        draft={drafts[partido.id] ?? { ganador: '', rango: '' }}
                        prediccion={predicciones[partido.id]}
                        bloqueado={bloqueado}
                        equiposListos={equiposListos}
                        onDraft={onDraft}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Líderes */}
      <section aria-labelledby="nfl-lideres">
        <h2 id="nfl-lideres" className="senal mb-2" style={{ color: 'var(--mut)' }}>Tabla NFL</h2>
        {lideres.length === 0 ? (
          <p className="rounded-[14px] p-4 text-[12px]" style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}>
            Aún no hay inscritos en el pozo NFL.
          </p>
        ) : (
          <div className="rounded-[14px] overflow-hidden" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
            {lideres.map((lider, indice) => (
              <div
                key={lider.user_id}
                className="flex items-center gap-2 px-3 py-2"
                style={{
                  background: lider.user_id === userId ? 'color-mix(in srgb, var(--br) 8%, transparent)' : 'transparent',
                  borderTop: indice === 0 ? 'none' : '1px solid var(--ln)',
                }}
              >
                <span className="font-display w-6 text-center shrink-0" style={{ fontSize: 18, color: 'var(--mut)' }}>
                  {indice + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-bold truncate" style={{ color: 'var(--ink)' }}>
                    {lider.apodo || lider.nombre}
                    {lider.user_id === userId && <span style={{ color: 'var(--br)' }}> · tú</span>}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
                    {lider.partidos} partido{lider.partidos === 1 ? '' : 's'} · {lider.pagado ? 'Pagado' : 'Pago pendiente'}
                    {lider.campeon ? ` · Campeón: ${lider.campeon}` : ''}
                  </p>
                </div>
                <span className="font-display shrink-0" style={{ fontSize: 22, color: 'var(--accent-gold)' }}>
                  {lider.puntos}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 text-[12px]">
        <Link href="/dashboard" className="font-bold underline" style={{ color: 'var(--br)' }}>
          ← Volver al dashboard
        </Link>
        {isAdmin && (
          <Link href="/admin/nfl" className="font-bold underline" style={{ color: 'var(--br)' }}>
            Panel admin NFL
          </Link>
        )}
      </div>
    </main>
  );
}
