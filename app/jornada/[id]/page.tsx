'use client';
import Encabezado from '@/components/ui/Encabezado';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { obtenerUsuario } from '@/lib/sesion';
import LigaLink from '@/components/LigaLink';
import { Partido, Prediccion } from '@/types';
import { marcadorVisible } from '@/lib/envivo';
import { useMarcadorEnVivo } from '@/lib/useMarcadorEnVivo';
import { TEMPORADA_ACTIVA, labelJornada, tienePase, getNumeroJornada, getEtiquetaPick } from '@/lib/utils';
import { esDeQuinielaNueva } from '@/lib/archivo';

interface ParticipanteVista {
  key: string;
  user_id: string;
  quiniela_extra_id: string | null;
  jugador: { nombre: string; email: string; apodo: string | null; badge_ultimo?: string | null; badge_campeon?: string | null } | null;
  quiniela: { nombre: string } | null;
  publicado: boolean;
  pagado: boolean;
  predicciones: Record<string, Prediccion>;
}

const mostrarNombre = (j: { nombre: string; apodo: string | null } | null) =>
  j?.apodo ?? j?.nombre?.split(' ')[0] ?? 'Jugador';

const iniciales = (j: { nombre: string; apodo: string | null } | null) =>
  (j?.apodo ?? j?.nombre ?? 'J').slice(0, 2).toUpperCase();

function Inicial({ p }: { p: ParticipanteVista }) {
  return (
    <div
      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
      style={{ background: 'color-mix(in srgb, var(--br) 20%, transparent)', color: 'var(--accent-gold)' }}
    >
      {p.quiniela?.nombre ? p.quiniela.nombre.slice(0, 2).toUpperCase() : iniciales(p.jugador)}
    </div>
  );
}

export default function JornadaPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const jornada = Number(id);
  const [partidosBase, setPartidos]       = useState<Partido[]>([]);
  const partidos = useMarcadorEnVivo(partidosBase);
  const [participantes, setParticipantes] = useState<ParticipanteVista[]>([]);
  const [userId, setUserId]               = useState<string | null>(null);
  const [loading, setLoading]             = useState(true);
  const [archivada, setArchivada]         = useState(false);
  const [expandido, setExpandido]         = useState<string | null>(null);

  useEffect(() => {
    obtenerUsuario().then(({ data }) => {
      if (!data.user) { router.push('/login'); return; }
      setUserId(data.user.id);
    });
  }, [router]);

  useEffect(() => {
    if (!userId) return;

    const cargar = async () => {
      const { data: pData } = await supabase
        .from('quiniela_partidos')
        .select('*')
        .eq('jornada', jornada)
        .eq('temporada', TEMPORADA_ACTIVA)
        .order('fecha_hora');
      const todos = (pData as Partido[]) ?? [];
      const listaPartidos = todos.filter(esDeQuinielaNueva);
      setPartidos(listaPartidos);
      if (todos.length > 0 && listaPartidos.length === 0) { setArchivada(true); setLoading(false); return; }

      const { data: partcData, error: errorPart } = await supabase
        .from('quiniela_participaciones')
        .select('id, user_id, pagado, publicado, quiniela_extra_id')
        .eq('jornada', jornada)
        .eq('temporada', TEMPORADA_ACTIVA);
      console.log('Participaciones jornada:', partcData, errorPart);

      if (!partcData?.length) { setLoading(false); return; }

      const userIds = [...new Set(partcData.map((p: { user_id: string }) => p.user_id))];
      const { data: jugData } = await supabase
        .from('quiniela_jugadores')
        .select('id, nombre, email, apodo, badge_ultimo, badge_campeon')
        .in('id', userIds);

      const quinielaIds = [...new Set(
        partcData
          .map((p: { quiniela_extra_id: string | null }) => p.quiniela_extra_id)
          .filter(Boolean) as string[]
      )];
      const { data: quinielasData } = quinielaIds.length
        ? await supabase.from('quiniela_extra').select('id, nombre').in('id', quinielaIds)
        : { data: [] };

      const partidoIds = listaPartidos.map(p => p.id);
      const predsByKey: Record<string, Record<string, Prediccion>> = {};
      if (partidoIds.length) {
        const [{ data: predsData1 }, { data: predsData2 }] = await Promise.all([
          supabase.from('quiniela_predicciones').select('*').in('partido_id', partidoIds).range(0, 999),
          supabase.from('quiniela_predicciones').select('*').in('partido_id', partidoIds).range(1000, 1999),
        ]);
        const predsData = [...(predsData1 || []), ...(predsData2 || [])];
        (predsData as Prediccion[] ?? []).forEach(pred => {
          const key = `${pred.user_id}__${pred.quiniela_extra_id ?? ''}`;
          if (!predsByKey[key]) predsByKey[key] = {};
          predsByKey[key][pred.partido_id] = pred;
        });
      }

      const lista: ParticipanteVista[] = partcData.map((p: {
        user_id: string; publicado: boolean; pagado: boolean; quiniela_extra_id: string | null;
      }) => {
        const key = `${p.user_id}__${p.quiniela_extra_id ?? ''}`;
        return {
          key,
          user_id:           p.user_id,
          quiniela_extra_id: p.quiniela_extra_id ?? null,
          jugador:           (jugData ?? []).find((j: { id: string }) => j.id === p.user_id) ?? null,
          quiniela:          p.quiniela_extra_id
            ? ((quinielasData ?? []) as { id: string; nombre: string }[]).find(q => q.id === p.quiniela_extra_id) ?? null
            : null,
          publicado:         p.publicado ?? false,
          pagado:            p.pagado ?? false,
          predicciones:      predsByKey[key] ?? {},
        };
      });

      lista.sort((a, b) => {
        if (a.user_id === userId && !a.quiniela_extra_id) return -1;
        if (b.user_id === userId && !b.quiniela_extra_id) return 1;
        if (a.user_id === userId) return -1;
        if (b.user_id === userId) return 1;
        const score = (x: ParticipanteVista) => (x.publicado && x.pagado ? 2 : x.publicado ? 1 : 0);
        return score(b) - score(a);
      });

      setParticipantes(lista);
      setExpandido(`${userId}__`);
      setLoading(false);
    };

    cargar();
  }, [userId, jornada]);

  return (
    <main
      className="max-w-lg mx-auto px-4 pb-24 space-y-4"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}
    >
      <div style={{ animation: 'fadeInUp 0.4s ease-out' }}>
        <Encabezado titulo={labelJornada(jornada) === `J${jornada}` ? `Jornada ${jornada}` : labelJornada(jornada)} estacion={getNumeroJornada(jornada)} volver="/dashboard" subtitulo="Predicciones de los participantes" />
        <p className="text-[10px] mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          ✅ <strong style={{ color: 'var(--ex)' }}>Válido</strong> = publicado y pago confirmado · ⏳ <strong style={{ color: 'var(--rs)' }}>Pago pendiente</strong> = publicado, esperando confirmación
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 border-2 border-t-transparent rounded-full animate-spin"
            style={{ borderColor: 'var(--accent-gold)', borderTopColor: 'transparent' }} />
        </div>
      ) : participantes.length === 0 ? (
        <p className="text-center py-12 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {archivada ? 'Esta jornada ya está archivada.' : 'Aún no hay participantes en esta jornada.'}
        </p>
      ) : (
        <div className="space-y-3" style={{ animation: 'fadeInUp 0.4s ease-out 0.1s both' }}>
          {participantes.map((p, i) => {
            const esYo    = p.user_id === userId;
            const abierto = expandido === p.key;
            const toggle  = () => setExpandido(abierto ? null : p.key);
            return (
              <div
                key={p.key}
                className="rounded-2xl overflow-hidden"
                style={{
                  background: 'var(--bg-card)',
                  border: `1px solid ${esYo ? 'color-mix(in srgb, var(--br) 40%, transparent)' : 'var(--border)'}`,
                  animation: `fadeInUp 0.4s ease-out ${i * 60}ms both`,
                }}
              >
                {/* Header — siempre visible, clickeable */}
                <div
                  className="px-4 py-3 flex items-center justify-between cursor-pointer select-none active:opacity-70 transition-opacity"
                  style={{ borderBottom: abierto ? '1px solid var(--border)' : undefined }}
                  onClick={toggle}
                >
                  <div className="flex items-center gap-2">
                    <Inicial p={p} />
                    <div>
                      <p className="font-semibold text-sm flex items-center gap-1.5 flex-wrap"
                        style={{ color: esYo ? 'var(--accent-gold)' : 'var(--text-primary)' }}>
                        {p.quiniela?.nombre || mostrarNombre(p.jugador)}
                        {esYo && (
                          <span className="text-[9px] bg-orange-600 text-black px-1.5 py-0.5 rounded-full font-black">TÚ</span>
                        )}
                        {p.jugador?.badge_ultimo && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full"
                            style={{ background: 'color-mix(in srgb, var(--rs) 15%, transparent)', border: '1px solid color-mix(in srgb, var(--rs) 30%, transparent)', color: 'var(--rs)' }}>
                            🤡 Último J{p.jugador.badge_ultimo.replace('J', '')}
                          </span>
                        )}
                        {p.jugador?.badge_campeon && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full"
                            style={{ background: 'color-mix(in srgb, var(--rs) 15%, transparent)', border: '1px solid color-mix(in srgb, var(--rs) 40%, transparent)', color: 'var(--rs)' }}>
                            🏆 {p.jugador.badge_campeon}
                          </span>
                        )}
                      </p>
                      {p.quiniela?.nombre && (
                        <span className="text-xs block" style={{ color: 'var(--br)' }}>
                          🎫 boleto de {mostrarNombre(p.jugador)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!p.publicado ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: 'color-mix(in srgb, var(--mut) 15%, transparent)', color: 'var(--mut)' }}>
                        🔒 Sin publicar
                      </span>
                    ) : p.pagado ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: 'color-mix(in srgb, var(--ex) 15%, transparent)', color: 'var(--ex)' }}>
                        ✅ Válido
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: 'rgba(234,170,12,0.15)', color: 'var(--rs)' }}>
                        ⏳ Pago pendiente
                      </span>
                    )}
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {abierto ? '▲' : '▼'}
                    </span>
                  </div>
                </div>

                {/* Contenido — solo visible si expandido */}
                {abierto && (
                  !p.publicado ? (
                    <div className="px-4 py-3 text-sm" style={{ color: 'var(--mut)' }}>
                      🔒 Aún no ha publicado sus predicciones
                    </div>
                  ) : (
                    <div>
                      {partidos.map((partido, pi) => {
                        const pred = p.predicciones[partido.id];
                        const mv = marcadorVisible(partido);
                        return (
                          <div
                            key={partido.id}
                            className="px-4 py-2 flex items-center justify-between"
                            style={{ borderTop: pi > 0 ? '1px solid var(--border)' : undefined }}
                          >
                            <div className="flex-1 min-w-0 pr-3 flex flex-col items-start gap-1">
                              <span className="text-xs max-w-full truncate" style={{ color: 'var(--text-secondary)' }}>
                                {partido.equipo_local} vs {partido.equipo_visitante}
                              </span>
                              <LigaLink partido={partido} className="!text-[10px]" />
                              {(mv.enVivo || mv.porConfirmar) && (
                                <span
                                  className="text-[11px] font-semibold tabular-nums"
                                  style={{ color: mv.enVivo ? 'var(--lv)' : 'var(--mut)' }}
                                  data-testid="marcador-vivo"
                                >
                                  {mv.gl}-{mv.gv}{mv.minutoTxt ? ` · ${mv.minutoTxt}` : ''}
                                </span>
                              )}
                            </div>
                            {pred ? (
                              <div className="shrink-0 flex items-center gap-2">
                                <span className="font-bold"
                                  style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--text-primary)' }}>
                                  {pred.goles_local_pred} – {pred.goles_visitante_pred}
                                </span>
                                {tienePase(partido) && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full max-w-[110px] truncate"
                                    title={pred.clasificado_pred ?? undefined}
                                    style={{ background: 'color-mix(in srgb, var(--br) 12%, transparent)', color: 'var(--br)' }}>
                                    {getEtiquetaPick(partido)}: {pred.clasificado_pred ?? '—'}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs shrink-0" style={{ color: 'var(--text-secondary)' }}>–</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
