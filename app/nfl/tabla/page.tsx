'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { NFL_TOTAL_PARTIDOS } from '@/lib/nfl';

interface FilaNfl {
  user_id: string;
  nombre: string;
  apodo: string | null;
  pagado: boolean;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
  rangoNoParticipa: boolean;
  ganadorPts: number;
  rangoPts: number;
  total: number;
}

interface PartidoTablaNfl {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  estado: string;
  clasificado: string | null;
  marcador: string | null;
  ganador: string | null;
  rangoFinal: string | null;
  esFinal: boolean;
  filas: FilaNfl[];
}

const faseNombre: Record<string, string> = {
  WC: 'Wild Card',
  DIV: 'Divisional',
  CONF: 'Final de Conf.',
  SB: 'Super Bowl',
};
const faseColor: Record<string, string> = {
  WC: '#0098B8',
  DIV: 'var(--ex)',
  CONF: 'var(--rs)',
  SB: 'var(--br)',
};
const rangoOrden = ['1-7', '8-14', '15+'];

export default function NflTablaPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [partidos, setPartidos] = useState<PartidoTablaNfl[]>([]);
  const [loading, setLoading] = useState(true);

  const cargar = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const uid = user?.id ?? null;
    setUserId(uid);

    const res = await fetch('/api/nfl/tabla').then(r => r.json()).catch(() => ({ partidos: [] }));
    setPartidos((res.partidos ?? []) as PartidoTablaNfl[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (loading) {
    return (
      <main className="max-w-lg mx-auto px-4 pb-24 pt-6">
        <p className="text-[13px] text-center" style={{ color: 'var(--mut)' }}>Cargando tabla NFL…</p>
      </main>
    );
  }

  const abiertos = partidos.filter(p => !p.esFinal && p.estado !== 'finalizado');

  return (
    <main className="max-w-lg mx-auto px-4 pb-24 space-y-4" style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}>
      <div className="flex items-center gap-2">
        <Link href="/nfl" className="text-[12px] font-semibold" style={{ color: 'var(--mut)' }}>← NFL</Link>
        <h1 className="font-display flex-1" style={{ fontSize: 28, color: 'var(--ink)' }}>Tabla por partido</h1>
      </div>
      <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
        Qué puso cada quien por partido. Al cerrar cada partido se ven las de todos;
        antes solo ves las tuyas.
      </p>

      {partidos.length === 0 ? (
        <p className="text-center py-10 text-[13px]" style={{ color: 'var(--mut)' }}>No hay partidos NFL todavía.</p>
      ) : (
        partidos.map(p => {
          const color = faseColor[p.grupo ?? ''] ?? 'var(--ln)';
          const soloPropias = !p.esFinal || p.estado !== 'finalizado';
          const filasVisibles = soloPropias
            ? p.filas.filter(f => f.user_id === userId)
            : p.filas;
          return (
            <section key={p.id} className="rounded-[16px] overflow-hidden" style={{ background: 'var(--sf)', border: '1px solid var(--ln)', borderLeft: `4px solid ${color}` }}>
              <div className="px-3 py-2 flex items-center justify-between gap-2" style={{ background: 'color-mix(in srgb, '+color+' 12%, var(--sf))' }}>
                <span className="text-[11px] font-bold" style={{ color: 'var(--ink)' }}>
                  {faseNombre[p.grupo ?? ''] ?? p.grupo}
                </span>
                <span className="text-[10px] font-bold rounded-full px-2 py-0.5" style={{
                  background: p.esFinal ? 'var(--ex)' : 'var(--mut)',
                  color: '#fff',
                }}>
                  {p.esFinal ? 'FINAL' : 'ABIERTO'}
                </span>
              </div>

              <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--ln)' }}>
                <div className="flex items-center justify-center gap-6">
                  <div className="text-right">
                    <p className="text-[12px]" style={{ color: 'var(--ink)' }}>{p.equipo_local}</p>
                  </div>
                  <div className="font-display text-[18px]" style={{ color: 'var(--ink)' }}>
                    {p.marcador ? p.marcador : 'vs'}
                  </div>
                  <div className="text-left">
                    <p className="text-[12px]" style={{ color: 'var(--ink)' }}>{p.equipo_visitante}</p>
                  </div>
                </div>
                {p.esFinal && (
                  <p className="text-center text-[10px] mt-1" style={{ color: 'var(--mut)' }}>
                    Ganador: {p.ganador} · Rango {p.rangoFinal}
                  </p>
                )}
              </div>

              <div className="px-3 py-2 space-y-2">
                {filasVisibles.length === 0 ? (
                  <p className="text-[11px] text-center py-2" style={{ color: 'var(--mut)' }}>
                    {soloPropias && !userId
                      ? 'Inicia sesión para ver tus pronósticos.'
                      : soloPropias
                        ? 'Aún no has llenado este partido.'
                        : 'Nadie ha llenado este partido.'}
                  </p>
                ) : (
                  filasVisibles.map(f => {
                    return (
                      <div key={f.user_id} className="rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)' }}>
                        <div className="flex items-center gap-2">
                          <span className="text-[14px]" style={{ color: 'var(--ink)' }}>🏈</span>
                          <span className="flex-1 min-w-0 text-[13px] font-semibold truncate" style={{ color: 'var(--ink)' }}>
                            {f.apodo || f.nombre}
                          </span>
                          {f.user_id === userId && <span className="text-[9px] font-bold rounded-full px-2 py-0.5" style={{ background: 'var(--ex)', color: '#fff' }}>TÚ</span>}
                          <span className="font-display text-[15px]" style={{ color: 'var(--ex)' }}>{f.total} pts</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px]" style={{ color: 'var(--mut)' }}>
                          <span>Ganador: <strong style={{ color: 'var(--ink)' }}>{f.clasificado_pred || '—'}</strong></span>
                          <span>· Rango: <strong style={{ color: 'var(--ink)' }}>{f.como_termina_pred || '—'}</strong></span>
                        </div>
                        {p.esFinal ? (
                          <div className="mt-1 text-[11px]" style={{ color: 'var(--mut)' }}>
                            {f.ganadorPts === 1 && f.rangoPts === 1
                              ? <span style={{ color: 'var(--ex)' }}>ganador ✅ +1 · rango ✅ +1 = 2</span>
                              : f.ganadorPts === 1
                                ? <span style={{ color: 'var(--ex)' }}>ganador ✅ +1 · rango ❌ +0 = 1</span>
                                : <span>ganador ❌ +0 · rango no participa +0 = 0</span>}
                          </div>
                        ) : (
                          <div className="mt-1 text-[11px]" style={{ color: 'var(--mut)' }}>
                            {!f.clasificado_pred || !f.como_termina_pred
                              ? <span style={{ color: 'var(--mut)' }}>Por llenar</span>
                              : <span style={{ color: 'var(--ex)' }}>Llenado · esperando cierre</span>}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })
      )}

      {abiertos.length > 0 && userId && (
        <p className="text-[11px] text-center" style={{ color: 'var(--mut)' }}>
          Los pronósticos de los demás se muestran cuando se cierra cada partido.
        </p>
      )}
    </main>
  );
}