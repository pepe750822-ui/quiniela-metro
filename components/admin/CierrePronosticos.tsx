'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { TEMPORADA_ACTIVA, getNumeroJornada } from '@/lib/utils';
import { esDeQuinielaNueva } from '@/lib/archivo';
import { Partido } from '@/types';
import { ModoCierre, TABLA_CIERRE, cargarModosCierre, partidoBloqueado } from '@/lib/cierre';

type PartidoMin = Pick<Partido, 'id' | 'jornada' | 'fecha_hora' | 'estado'>;

const OPCIONES: { modo: ModoCierre; label: string; ayuda: string }[] = [
  { modo: 'auto',    label: '⏱️ Automático', ayuda: 'Cada partido cierra a su hora de inicio' },
  { modo: 'abierto', label: '🔓 Reabrir',    ayuda: 'Todos editables (menos los finalizados)' },
  { modo: 'cerrado', label: '🔒 Cerrar',     ayuda: 'Ningún partido de la jornada se puede cambiar' },
];

/**
 * Control del admin para reabrir/cerrar pronósticos por jornada.
 * Solo escribe en quiniela_cierre_jornada: no toca pronósticos, pagos, pozos ni resultados.
 */
export default function CierrePronosticos() {
  const [abierto, setAbierto] = useState(false);
  const [partidos, setPartidos] = useState<PartidoMin[]>([]);
  const [modos, setModos] = useState<Record<number, ModoCierre>>({});
  const [jornada, setJornada] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const [{ data }, m] = await Promise.all([
      supabase.from('quiniela_partidos')
        .select('id, jornada, grupo, fecha_hora, estado')
        .eq('temporada', TEMPORADA_ACTIVA)
        .order('fecha_hora'),
      cargarModosCierre(TEMPORADA_ACTIVA),
    ]);
    const ps = ((data ?? []) as (PartidoMin & { grupo: string | null })[]).filter(esDeQuinielaNueva);
    setPartidos(ps);
    setModos(m);
    setJornada(prev => {
      if (prev !== null) return prev;
      const conPendientes = ps.filter(p => p.estado !== 'finalizado').map(p => p.jornada);
      const todas = ps.map(p => p.jornada);
      return conPendientes.length ? Math.min(...conPendientes) : (todas.length ? Math.max(...todas) : null);
    });
  }, []);

  const jornadas = Array.from(new Set(partidos.map(p => p.jornada))).sort((a, b) => b - a);
  const modoActual: ModoCierre = jornada !== null ? (modos[jornada] ?? 'auto') : 'auto';
  const deJornada = partidos.filter(p => p.jornada === jornada);
  const cerrados = deJornada.filter(p => partidoBloqueado(p, modoActual)).length;

  const cambiarModo = async (modo: ModoCierre) => {
    if (jornada === null || modo === modoActual) return;
    setGuardando(true);
    const { error } = await supabase.from(TABLA_CIERRE).upsert(
      { temporada: TEMPORADA_ACTIVA, jornada, modo, updated_at: new Date().toISOString() },
      { onConflict: 'temporada,jornada' },
    );
    setGuardando(false);
    if (error) {
      toast.error(
        /does not exist|schema cache|relation/i.test(error.message)
          ? 'Falta crear la tabla quiniela_cierre_jornada (ejecuta el SQL en Supabase).'
          : 'No se pudo guardar: ' + error.message,
      );
      return;
    }
    setModos(prev => ({ ...prev, [jornada]: modo }));
    toast.success(`Jornada ${jornada}: ${OPCIONES.find(o => o.modo === modo)?.label}`);
  };

  return (
    <section className="space-y-1">
      <button
        onClick={() => { if (!abierto) cargar(); setAbierto(a => !a); }}
        className="w-full flex items-center justify-between px-4 py-4 rounded-xl hover:border-orange-500/30 transition-all"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', color: 'var(--accent-gold)' }}>
          🔐 CIERRE DE PRONÓSTICOS
        </span>
        <span style={{ color: 'var(--mut)' }}>{abierto ? '▲' : '▼'}</span>
      </button>
      {abierto && (
        <div className="space-y-3 rounded-2xl p-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Normalmente cada partido se cierra solo a su hora de inicio. Usa esto solo para corregir algo.
            No cambia resultados, pagos ni pozos.
          </p>
          <div>
            <label className="text-xs uppercase tracking-widest font-semibold block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Jornada
            </label>
            <select
              value={jornada ?? ''}
              onChange={e => setJornada(Number(e.target.value))}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={{ background: 'var(--bg-card-hover)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
            >
              {jornadas.length === 0 && <option value="">Sin quiniela abierta</option>}
              {jornadas.map(j => (
                <option key={j} value={j}>
                  Jornada {getNumeroJornada(j)}{modos[j] && modos[j] !== 'auto' ? ` · ${modos[j]}` : ''}
                </option>
              ))}
            </select>
          </div>
          {jornada !== null && (
            <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
              {deJornada.length - cerrados} abiertos · {cerrados} cerrados
            </p>
          )}
          <div className="grid grid-cols-3 gap-2">
            {OPCIONES.map(o => (
              <button
                key={o.modo}
                disabled={guardando || jornada === null}
                onClick={() => cambiarModo(o.modo)}
                title={o.ayuda}
                className="rounded-xl px-2 py-2.5 text-xs font-bold transition-all disabled:opacity-50"
                style={modoActual === o.modo
                  ? { background: 'var(--accent-gold)', color: 'var(--bg)', border: '1px solid var(--accent-gold)' }
                  : { background: 'var(--bg-card-hover)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--mut)' }}>
            {OPCIONES.find(o => o.modo === modoActual)?.ayuda}
          </p>
        </div>
      )}
    </section>
  );
}
