'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { NFL_JORNADA, NFL_TEMPORADA } from '@/lib/nfl';

interface Fila { id: string; equipo_local: string; equipo_visitante: string; fecha_hora: string; auto_resultado: string | null; auto_nota: string | null }

const AVISO_CRUCE_MS = 48 * 3600_000;

/** Partidos NFL que el registro automático no pudo resolver solo. */
export default function NflAvisoAuto() {
  const [lineas, setLineas] = useState<{ id: string; texto: string }[]>([]);

  useEffect(() => {
    supabase
      .from('quiniela_partidos')
      .select('id, equipo_local, equipo_visitante, fecha_hora, auto_resultado, auto_nota')
      .eq('temporada', NFL_TEMPORADA)
      .eq('jornada', NFL_JORNADA)
      .neq('estado', 'finalizado')
      .order('fecha_hora')
      .then(({ data }) => {
        const limite = Date.now() + AVISO_CRUCE_MS;
        setLineas(((data ?? []) as Fila[]).flatMap(f => {
          if (f.auto_resultado === 'revisar') {
            return [{ id: f.id, texto: `${f.equipo_visitante} en ${f.equipo_local}: ${f.auto_nota ?? 'revisar'}` }];
          }
          const faltan = [f.equipo_local, f.equipo_visitante].some(n => n.toLowerCase().startsWith('por definir'));
          return faltan && new Date(f.fecha_hora).getTime() < limite
            ? [{ id: f.id, texto: 'Un partido empieza en menos de 48 horas y sigue sin equipos.' }]
            : [];
        }));
      });
  }, []);

  if (lineas.length === 0) return null;
  return (
    <div className="rounded-2xl p-4 space-y-2"
      style={{ background: 'color-mix(in srgb, var(--br) 12%, transparent)', border: '1px solid var(--br)' }}>
      <p className="text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>🏈 NFL por revisar</p>
      {lineas.map(l => <p key={l.id} className="text-xs" style={{ color: 'var(--text-primary)' }}>{l.texto}</p>)}
      <Link href="/admin/nfl" className="inline-flex min-h-11 items-center text-xs font-bold underline" style={{ color: 'var(--br)' }}>
        Abrir NFL Admin
      </Link>
    </div>
  );
}
