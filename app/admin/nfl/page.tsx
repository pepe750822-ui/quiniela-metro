'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import Encabezado from '@/components/ui/Encabezado';
import NflAutoAdmin from '@/components/NflAutoAdmin';
import NflSiembraAdmin from '@/components/NflSiembraAdmin';
import { nombrePartidoNfl } from '@/lib/nflStandings';
import { supabase } from '@/lib/supabase';
import { obtenerUsuario } from '@/lib/sesion';
import {
  NFL_CUOTA,
  NFL_EQUIPOS,
  NFL_JORNADA,
  NFL_MODO_PREVIEW,
  NFL_RONDAS,
  NFL_TEMPORADA,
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
  auto_resultado: string | null;
  auto_nota: string | null;
}

interface ParticipacionNfl {
  id: string;
  user_id: string;
  pagado: boolean;
  monto: number;
  publicado: boolean;
  predicciones_completas: boolean;
  created_at: string;
  jugadorNombre: string;
  jugadorApodo: string | null;
}

interface PozoNfl {
  id: string;
  total_mxn: number;
  participantes: number;
  estado: string;
  ganador_id: string | null;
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

const toDatetimeLocal = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

async function postNflScore(body: Record<string, unknown>) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { error: 'Sin sesión' };
  const res = await fetch('/api/nfl/score', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { error: (json as { error?: string }).error ?? 'Error al recalcular' };
  return { ok: true, ...json };
}

function JuegoAdmin({
  partido, titulo, onReload,
}: {
  partido: PartidoNfl;
  titulo: string;
  onReload: () => Promise<void>;
}) {
  const [local, setLocal] = useState(partido.equipo_local);
  const [visitante, setVisitante] = useState(partido.equipo_visitante);
  const [fecha, setFecha] = useState(toDatetimeLocal(partido.fecha_hora));
  const [golesLocal, setGolesLocal] = useState(partido.goles_local == null ? '' : String(partido.goles_local));
  const [golesVisitante, setGolesVisitante] = useState(partido.goles_visitante == null ? '' : String(partido.goles_visitante));
  const [guardando, setGuardando] = useState<string | null>(null);

  const equipos = ['Por definir A', 'Por definir B', ...NFL_EQUIPOS];
  if (!equipos.includes(local)) equipos.push(local);
  if (!equipos.includes(visitante)) equipos.push(visitante);

  const guardarEquipos = async () => {
    setGuardando('equipos');
    const { error } = await supabase
      .from('quiniela_partidos')
      .update({ equipo_local: local, equipo_visitante: visitante })
      .eq('id', partido.id);
    if (error) {
      toast.error('Error al guardar equipos: ' + error.message);
      setGuardando(null);
      return;
    }
    // Borra picks que apuntaban a los placeholders viejos.
    const sync = await postNflScore({ action: 'sync-teams', partidoId: partido.id, local, visitante });
    if ('error' in sync) {
      toast.error('Equipos guardados, pero no se pudieron limpiar picks: ' + sync.error);
    } else {
      toast.success('Equipos guardados');
    }
    await onReload();
    setGuardando(null);
  };

  const guardarFecha = async () => {
    setGuardando('fecha');
    const { error } = await supabase
      .from('quiniela_partidos')
      .update({ fecha_hora: new Date(fecha).toISOString() })
      .eq('id', partido.id);
    if (error) {
      toast.error('Error al guardar fecha: ' + error.message);
    } else {
      toast.success('Fecha guardada');
      await onReload();
    }
    setGuardando(null);
  };

  const guardarResultado = async () => {
    const gl = Number(golesLocal);
    const gv = Number(golesVisitante);
    if (!Number.isInteger(gl) || !Number.isInteger(gv) || gl < 0 || gv < 0) {
      toast.error('Ingresa marcadores válidos (números enteros no negativos)');
      return;
    }
    if (local.includes('Por definir') || visitante.includes('Por definir')) {
      toast.error('Primero publica los equipos reales');
      return;
    }
    if (gl === gv) {
      toast.error('La NFL no permite empates en playoff: el marcador final debe incluir el tiempo extra');
      return;
    }
    setGuardando('resultado');
    const { error } = await supabase
      .from('quiniela_partidos')
      .update({
        goles_local: gl,
        goles_visitante: gv,
        estado: 'finalizado',
        clasificado: gl > gv ? local : visitante,
        como_termino: null,
        auto_resultado: 'manual',
        auto_nota: null,
      })
      .eq('id', partido.id);
    if (error) {
      toast.error('Error al guardar resultado: ' + error.message);
      setGuardando(null);
      return;
    }
    const recalc = await postNflScore({});
    if ('error' in recalc) {
      toast.error('Resultado guardado, pero falló la puntuación: ' + recalc.error);
    } else {
      toast.success('Resultado guardado y puntuación NFL recalculada');
    }
    await onReload();
    setGuardando(null);
  };

  const limpiarResultado = async () => {
    if (!confirm('¿Limpiar el resultado y volver el partido a pendiente? Ya no se registrará solo: tendrás que capturarlo a mano.')) return;
    setGuardando('limpiar');
    const { error } = await supabase
      .from('quiniela_partidos')
      .update({ goles_local: null, goles_visitante: null, estado: 'pendiente', clasificado: null, auto_resultado: 'manual', auto_nota: null })
      .eq('id', partido.id);
    if (error) {
      toast.error('Error al limpiar: ' + error.message);
    } else {
      await postNflScore({});
      toast.success('Resultado limpiado y puntos recalculados');
      await onReload();
    }
    setGuardando(null);
  };

  const bloqueado = guardando !== null;

  return (
    <div
      data-testid={`nfl-admin-game-${partido.id}`}
      className="rounded-[14px] p-3"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[12px] font-bold" style={{ color: 'var(--ink)' }}>
            {titulo} · {partido.grupo}
          </p>
          <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
            {partido.estado === 'finalizado'
              ? `Final: ${partido.goles_local} - ${partido.goles_visitante} · pasa ${partido.clasificado ?? '—'}`
              : 'Pendiente'}
          </p>
          {partido.auto_nota && (
            <p className="text-[10px]" style={{ color: partido.auto_resultado === 'revisar' ? 'var(--fl)' : 'var(--mut)' }}>
              🤖 {partido.auto_nota.replace(/ · \d{4}-\d{2}-\d{2}T\S+$/, '')}
            </p>
          )}
        </div>
        {partido.estado === 'finalizado' && (
          <button
            type="button"
            onClick={limpiarResultado}
            disabled={bloqueado}
            className="text-[10px] font-bold underline disabled:opacity-50"
            style={{ color: 'var(--br)' }}
          >
            Limpiar resultado
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 mt-2">
        <div className="flex gap-2">
          <select
            value={local}
            disabled={bloqueado}
            onChange={e => setLocal(e.target.value)}
            className="flex-1 h-9 rounded-lg px-2 text-[12px] outline-none disabled:opacity-50"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            {equipos.map(e => <option key={`l-${e}`} value={e}>{e}</option>)}
          </select>
          <select
            value={visitante}
            disabled={bloqueado}
            onChange={e => setVisitante(e.target.value)}
            className="flex-1 h-9 rounded-lg px-2 text-[12px] outline-none disabled:opacity-50"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            {equipos.map(e => <option key={`v-${e}`} value={e}>{e}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={guardarEquipos}
            disabled={bloqueado || (local === partido.equipo_local && visitante === partido.equipo_visitante)}
            className="h-9 px-3 rounded-lg text-[11px] font-bold disabled:opacity-50"
            style={{ background: 'var(--ink)', color: 'var(--bg)' }}
          >
            {guardando === 'equipos' ? 'Guardando…' : 'Guardar equipos'}
          </button>
          <input
            type="datetime-local"
            value={fecha}
            disabled={bloqueado}
            onChange={e => setFecha(e.target.value)}
            className="flex-1 h-9 rounded-lg px-2 text-[11px] outline-none disabled:opacity-50"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <button
            type="button"
            onClick={guardarFecha}
            disabled={bloqueado || fecha === toDatetimeLocal(partido.fecha_hora)}
            className="h-9 px-3 rounded-lg text-[11px] font-bold disabled:opacity-50"
            style={{ background: 'var(--ink)', color: 'var(--bg)' }}
          >
            {guardando === 'fecha' ? '…' : 'Fecha'}
          </button>
        </div>
      </div>

      <div className="flex items-end gap-2 mt-2">
        <div className="flex-1">
          <label className="block text-[9px] uppercase tracking-wider mb-1" style={{ color: 'var(--mut)' }}>Local</label>
          <input
            type="number"
            min={0}
            value={golesLocal}
            disabled={bloqueado}
            onChange={e => setGolesLocal(e.target.value)}
            className="w-full h-9 rounded-lg px-2 text-[13px] font-bold outline-none disabled:opacity-50"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
        </div>
        <div className="flex-1">
          <label className="block text-[9px] uppercase tracking-wider mb-1" style={{ color: 'var(--mut)' }}>Visita</label>
          <input
            type="number"
            min={0}
            value={golesVisitante}
            disabled={bloqueado}
            onChange={e => setGolesVisitante(e.target.value)}
            className="w-full h-9 rounded-lg px-2 text-[13px] font-bold outline-none disabled:opacity-50"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
        </div>
        <button
          type="button"
          onClick={guardarResultado}
          disabled={bloqueado}
          className="h-9 px-3 rounded-lg text-[11px] font-bold disabled:opacity-50"
          style={{ background: 'var(--br)', color: 'var(--brI)' }}
        >
          {guardando === 'resultado' ? '…' : partido.estado === 'finalizado' ? 'Corregir' : 'Guardar resultado'}
        </button>
      </div>
      <p className="mt-2 text-[10px]" style={{ color: 'var(--mut)' }}>
        El marcador final debe incluir el tiempo extra (si lo hubo). Sin empates.
      </p>
    </div>
  );
}

export default function AdminNflPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [partidos, setPartidos] = useState<PartidoNfl[]>([]);
  const [pozo, setPozo] = useState<PozoNfl | null>(null);
  const [participaciones, setParticipaciones] = useState<ParticipacionNfl[]>([]);
  const [lideres, setLideres] = useState<LiderNfl[]>([]);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [recalculando, setRecalculando] = useState(false);

  useEffect(() => {
    const verificar = async () => {
      const { data: { user } } = await obtenerUsuario();
      if (!user) {
        router.push('/login');
        return;
      }
      const { data: jugador } = await supabase
        .from('quiniela_jugadores')
        .select('rol')
        .eq('id', user.id)
        .maybeSingle();
      if (jugador?.rol !== 'admin') {
        router.push('/dashboard');
        return;
      }
      setAdmin(true);
    };
    verificar();
  }, [router]);

  const cargar = useCallback(async () => {
    setCargando(true);

    const [{ data: partidosData }, { data: pozoData }, { data: partData }] = await Promise.all([
      supabase
        .from('quiniela_partidos')
        .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, fecha_hora, estado, clasificado, auto_resultado, auto_nota')
        .eq('temporada', NFL_TEMPORADA)
        .eq('jornada', NFL_JORNADA)
        .order('fecha_hora'),
      supabase
        .from('quiniela_pozo')
        .select('id, total_mxn, participantes, estado, ganador_id, ganador_nombre')
        .eq('jornada', NFL_JORNADA)
        .eq('temporada', NFL_TEMPORADA)
        .maybeSingle(),
      supabase
        .from('quiniela_participaciones')
        .select('id, user_id, pagado, monto, publicado, predicciones_completas, created_at')
        .eq('temporada', NFL_TEMPORADA)
        .eq('jornada', NFL_JORNADA)
        .is('quiniela_extra_id', null)
        .order('created_at'),
    ]);

    setPartidos((partidosData as PartidoNfl[]) ?? []);
    setPozo((pozoData as PozoNfl) ?? null);

    const listaPart = (partData ?? []) as {
      id: string; user_id: string; pagado: boolean; monto: number;
      publicado: boolean; predicciones_completas: boolean; created_at: string;
    }[];

    const userIds = [...new Set(listaPart.map(p => p.user_id))];
    const { data: jugadores } = userIds.length
      ? await supabase.from('quiniela_jugadores').select('id, nombre, apodo').in('id', userIds)
      : { data: [] };
    const jugMap = new Map(
      ((jugadores ?? []) as { id: string; nombre: string; apodo: string | null }[])
        .map(j => [j.id, j])
    );

    setParticipaciones(listaPart.map(p => ({
      ...p,
      jugadorNombre: jugMap.get(p.user_id)?.nombre ?? p.user_id.slice(0, 8),
      jugadorApodo: jugMap.get(p.user_id)?.apodo ?? null,
    })));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/nfl/leaderboard', {
        cache: 'no-store',
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
      });
      const json = await res.json();
      setLideres((json.lideres as LiderNfl[]) ?? []);
    } catch {
      setLideres([]);
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    if (!admin) return;
    (async () => {
      const recalc = await postNflScore({});
      if ('error' in recalc) {
        toast.error('No se pudo recalcular la NFL: ' + recalc.error);
      }
      await cargar();
    })();
  }, [admin, cargar]);

  const siguientePago = async (p: ParticipacionNfl) => {
    setConfirmando(p.id);
    const { data: actualizadas, error } = await supabase
      .from('quiniela_participaciones')
      .update({ pagado: true, pagado_at: new Date().toISOString() })
      .eq('id', p.id)
      .eq('pagado', false)
      .select('id');

    if (error) {
      toast.error('Error al confirmar pago: ' + error.message);
      setConfirmando(null);
      return;
    }
    if (!actualizadas || actualizadas.length === 0) {
      toast.info('Ese pago ya estaba confirmado');
      setConfirmando(null);
      await cargar();
      return;
    }

    // Leer el pozo fresco para no pisar confirmaciones consecutivas.
    const { data: pozoActual } = await supabase
      .from('quiniela_pozo')
      .select('total_mxn, participantes')
      .eq('jornada', NFL_JORNADA)
      .eq('temporada', NFL_TEMPORADA)
      .maybeSingle();

    const { error: pozoError } = await supabase
      .from('quiniela_pozo')
      .update({
        total_mxn: (pozoActual?.total_mxn ?? 0) + NFL_CUOTA,
        participantes: (pozoActual?.participantes ?? 0) + 1,
      })
      .eq('jornada', NFL_JORNADA)
      .eq('temporada', NFL_TEMPORADA);

    if (pozoError) {
      toast.error('Participación confirmada, pero falló el pozo: ' + pozoError.message);
    } else {
      toast.success(`Pago confirmado (+$${NFL_CUOTA} al pozo NFL)`);
    }
    setConfirmando(null);
    await cargar();
  };

  const recalcular = async () => {
    setRecalculando(true);
    const res = await postNflScore({});
    if ('error' in res) {
      toast.error('Error al recalcular: ' + res.error);
    } else {
      toast.success('Puntuación NFL recalculada');
      await cargar();
    }
    setRecalculando(false);
  };

  const cerrarPozo = async () => {
    if (!pozo) {
      toast.error('No hay pozo NFL');
      return;
    }
    const pagados = lideres.filter(l => l.pagado);
    if (pagados.length === 0) {
      toast.error('No hay participantes con pago confirmado');
      return;
    }
    const top = pagados[0];
    const empate = pagados.filter(l => l.puntos === top.puntos).length > 1;
    if (empate) {
      toast.error('Hay empate en el primer lugar; définelo manualmente antes de cerrar');
      return;
    }
    if (!confirm(`¿Cerrar el pozo y declarar a ${top.apodo || top.nombre} con ${top.puntos} puntos?`)) return;
    const { error } = await supabase
      .from('quiniela_pozo')
      .update({
        estado: 'cerrado',
        ganador_id: top.user_id,
        ganador_nombre: top.apodo || top.nombre,
      })
      .eq('jornada', NFL_JORNADA)
      .eq('temporada', NFL_TEMPORADA);
    if (error) {
      toast.error('No se pudo cerrar el pozo: ' + error.message);
      return;
    }
    toast.success('Pozo cerrado y ganador declarado');
    await cargar();
  };

  const reabrirPozo = async () => {
    if (!confirm('¿Reabrir el pozo NFL?')) return;
    const { error } = await supabase
      .from('quiniela_pozo')
      .update({ estado: 'abierto', ganador_id: null, ganador_nombre: null })
      .eq('jornada', NFL_JORNADA)
      .eq('temporada', NFL_TEMPORADA);
    if (error) {
      toast.error('No se pudo reabrir: ' + error.message);
    } else {
      toast.success('Pozo reabierto');
      await cargar();
    }
  };

  if (!admin) {
    return (
      <main className="max-w-lg mx-auto px-4 pb-24" style={{ paddingTop: 24 }}>
        <p className="text-center text-[13px]" style={{ color: 'var(--text-secondary)' }}>
          Verificando permisos de admin…
        </p>
      </main>
    );
  }

  return (
    <main
      className="max-w-lg mx-auto px-4 pb-24 space-y-4"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}
    >
      <Encabezado
        titulo="NFL Admin"
        estacion="NFL"
        volver="/admin"
        subtitulo="Equipos, fechas, resultados y pozo"
        derecha={
          <Link href="/nfl" className="text-[11px] font-bold underline shrink-0" style={{ color: 'var(--br)' }}>
            Ver NFL
          </Link>
        }
      />

      {NFL_MODO_PREVIEW && (
        <div className="rounded-[14px] p-3 text-[12px]" style={{ background: 'var(--rs)', color: '#2B1D00' }}>
          <strong>Vista previa.</strong> No se abrirá al grupo hasta la aprobación del administrador.
        </div>
      )}

      <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-bold text-[15px]" style={{ color: 'var(--ink)' }}>Pozo NFL</p>
            <p className="font-display" style={{ fontSize: 34, lineHeight: 1, color: 'var(--accent-gold)' }}>
              ${pozo?.total_mxn ?? 0}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {pozo?.participantes ?? 0} pagados · Entrada ${NFL_CUOTA} · Estado: {pozo?.estado ?? 'sin pozo'}
            </p>
            {pozo?.ganador_nombre && (
              <p className="text-[12px] mt-1 font-bold" style={{ color: 'var(--ex)' }}>
                🏆 {pozo.ganador_nombre}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <button
              type="button"
              onClick={recalcular}
              disabled={recalculando}
              className="h-9 px-3 rounded-lg text-[11px] font-bold disabled:opacity-50"
              style={{ background: 'var(--ink)', color: 'var(--bg)' }}
            >
              {recalculando ? 'Calculando…' : 'Recalcular puntos'}
            </button>
            {pozo?.estado === 'abierto' && (
              <button
                type="button"
                onClick={cerrarPozo}
                className="h-9 px-3 rounded-lg text-[11px] font-bold"
                style={{ background: 'var(--br)', color: 'var(--brI)' }}
              >
                Cerrar pozo
              </button>
            )}
            {pozo && pozo.estado !== 'abierto' && (
              <button
                type="button"
                onClick={reabrirPozo}
                className="h-9 px-3 rounded-lg text-[11px] font-bold"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                Reabrir
              </button>
            )}
          </div>
        </div>
      </section>

      <NflAutoAdmin onCambios={cargar} />

      <NflSiembraAdmin />

      <section>
        <h2 className="senal mb-2" style={{ color: 'var(--mut)' }}>Pagos / inscripciones</h2>
        {participaciones.length === 0 ? (
          <p className="rounded-[14px] p-4 text-[12px]" style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}>
            Aún no hay inscripciones NFL.
          </p>
        ) : (
          <div className="rounded-[14px] overflow-hidden" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
            {participaciones.map((p, indice) => (
              <div
                key={p.id}
                className="flex items-center gap-2 px-3 py-2"
                style={{ borderTop: indice === 0 ? 'none' : '1px solid var(--ln)' }}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-bold truncate" style={{ color: 'var(--ink)' }}>
                    {p.jugadorApodo || p.jugadorNombre}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
                    ${p.monto} · {p.pagado ? 'Pagado' : 'Pendiente'}
                    {p.predicciones_completas ? ' · Pronósticos completos' : ''}
                  </p>
                </div>
                {p.pagado ? (
                  <span className="text-[10px] font-bold" style={{ color: 'var(--ex)' }}>✅</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => siguientePago(p)}
                    disabled={confirmando === p.id}
                    className="h-8 px-3 rounded-lg text-[11px] font-bold disabled:opacity-50"
                    style={{ background: 'var(--br)', color: 'var(--brI)' }}
                  >
                    {confirmando === p.id ? '…' : 'Confirmar pago'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="senal mb-2" style={{ color: 'var(--mut)' }}>Tabla NFL</h2>
        {lideres.length === 0 ? (
          <p className="rounded-[14px] p-4 text-[12px]" style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}>
            Sin participantes todavía.
          </p>
        ) : (
          <div className="rounded-[14px] overflow-hidden" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
            {lideres.map((l, indice) => (
              <div
                key={l.user_id}
                className="flex items-center gap-2 px-3 py-2"
                style={{ borderTop: indice === 0 ? 'none' : '1px solid var(--ln)' }}
              >
                <span className="font-display w-6 text-center" style={{ fontSize: 18, color: 'var(--mut)' }}>{indice + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-bold truncate" style={{ color: 'var(--ink)' }}>
                    {l.apodo || l.nombre}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
                    {l.partidos} partidos · {l.pagado ? 'Pagado' : 'Pendiente'}
                    {l.campeon ? ` · Campeón: ${l.campeon}` : ''}
                  </p>
                </div>
                <span className="font-display" style={{ fontSize: 22, color: 'var(--accent-gold)' }}>{l.puntos}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="senal mb-2" style={{ color: 'var(--mut)' }}>Partidos NFL</h2>
        {cargando ? (
          <p className="text-center py-8 text-[12px]" style={{ color: 'var(--text-secondary)' }}>Cargando…</p>
        ) : partidos.length === 0 ? (
          <p className="text-center py-8 text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay partidos NFL sembrados.</p>
        ) : (
          NFL_RONDAS.map(ronda => {
            const juegos = partidos.filter(p => p.grupo === ronda.id);
            if (juegos.length === 0) return null;
            return (
              <div key={ronda.id} className="mb-4 last:mb-0">
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-block rounded-full" style={{ width: 10, height: 10, background: ronda.color }} aria-hidden="true" />
                  <h3 className="font-display" style={{ fontSize: 22, lineHeight: 1, color: 'var(--ink)' }}>{ronda.nombre}</h3>
                  <span className="text-[11px]" style={{ color: 'var(--mut)' }}>{juegos.length} partidos</span>
                </div>
                <div className="space-y-2">
                  {juegos.map((partido, indice) => (
                    <JuegoAdmin
                      key={`${partido.id}-${partido.equipo_local}-${partido.equipo_visitante}-${partido.fecha_hora}-${partido.estado}-${partido.goles_local}-${partido.goles_visitante}`}
                      partido={partido}
                      titulo={nombrePartidoNfl(ronda.id, indice, juegos)}
                      onReload={cargar}
                    />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>
    </main>
  );
}
