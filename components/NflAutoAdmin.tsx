'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { ResumenNflAuto } from '@/lib/nflAutoServer';

const PRUEBA = 2025;

async function pedir(query: string): Promise<ResumenNflAuto | string> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return 'Sin sesión';
    const res = await fetch(`/api/cron/nfl${query}`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.fuentes) return json?.error ?? `Error ${res.status}`;
    return json as ResumenNflAuto;
  } catch {
    return 'No hubo conexión con el servidor';
  }
}

function Lista({ titulo, lineas, color = 'var(--ink)' }: { titulo: string; lineas: string[]; color?: string }) {
  if (lineas.length === 0) return null;
  return (
    <div className="mt-3">
      <p className="text-[12px] font-bold" style={{ color }}>{titulo}</p>
      <ul className="mt-1 space-y-1">
        {lineas.map(l => <li key={l} className="text-[12px]" style={{ color }}>{l}</li>)}
      </ul>
    </div>
  );
}

function Resumen({ r }: { r: ResumenNflAuto }) {
  const nada = r.cruces.length + r.resultados.length + r.esperas.length + r.avisos.length === 0;
  return (
    <div role="status">
      <p className="mt-3 text-[11px]" style={{ color: 'var(--mut)' }}>
        {r.simulacion
          ? `Prueba con los playoffs de la temporada ${r.simulacion}. No se guardó nada.`
          : r.dry ? 'Esto es lo que haría ahora. No se guardó nada.' : 'Revisión hecha.'}
      </p>
      <Lista titulo="⚠️ Por revisar" lineas={r.avisos} color="var(--fl)" />
      <Lista titulo="Equipos y horarios (CDMX)" lineas={r.cruces} />
      <Lista titulo="Resultados" lineas={r.resultados.map(x => `${x.partido}: ${x.nota}`)} />
      <Lista titulo="En espera" lineas={r.esperas} />
      {nada && (
        <p className="mt-2 text-[12px]" style={{ color: 'var(--ink)' }}>
          Nada por hacer: todavía no hay cruces nuevos ni partidos por registrar.
        </p>
      )}
    </div>
  );
}

export default function NflAutoAdmin({ onCambios }: { onCambios: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState<'revisar' | 'probar' | null>(null);
  const [resultado, setResultado] = useState<ResumenNflAuto | string | null>(null);

  useEffect(() => {
    let vigente = true;
    pedir('?dry=1').then(r => { if (vigente) setResultado(previo => previo ?? r); });
    return () => { vigente = false; };
  }, []);

  const correr = useCallback(async (modo: 'revisar' | 'probar') => {
    setOcupado(modo);
    const r = await pedir(modo === 'probar' ? `?simular=${PRUEBA}` : '');
    setResultado(r);
    if (typeof r !== 'string' && !r.dry) await onCambios();
    setOcupado(null);
  }, [onCambios]);

  return (
    <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
      <p className="text-[15px] font-bold" style={{ color: 'var(--ink)' }}>🤖 Registro automático</p>
      <p className="text-[11px]" style={{ color: 'var(--mut)' }}>
        Llena equipos, horarios y resultados solo cuando ESPN y nflverse coinciden. Lo que captures a mano no se cambia.
      </p>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => correr('revisar')} disabled={ocupado !== null}
          className="min-h-11 flex-1 rounded-lg px-2 text-[12px] font-bold disabled:opacity-50"
          style={{ background: 'var(--br)', color: 'var(--brI)' }}>
          {ocupado === 'revisar' ? 'Revisando…' : 'Revisar ahora'}
        </button>
        <button type="button" onClick={() => correr('probar')} disabled={ocupado !== null}
          className="min-h-11 flex-1 rounded-lg px-2 text-[12px] font-bold disabled:opacity-50"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--ink)' }}>
          {ocupado === 'probar' ? 'Probando…' : 'Probar con los playoffs pasados'}
        </button>
      </div>
      {resultado === null ? (
        <p className="mt-3 text-[12px]" style={{ color: 'var(--mut)' }}>Consultando las fuentes…</p>
      ) : typeof resultado === 'string' ? (
        <p role="alert" className="mt-3 text-[12px]" style={{ color: 'var(--fl)' }}>{resultado}</p>
      ) : <Resumen r={resultado} />}
    </section>
  );
}
