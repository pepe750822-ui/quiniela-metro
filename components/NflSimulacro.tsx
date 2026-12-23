'use client';

import { useState } from 'react';
import Link from 'next/link';
import NflTablaCompleta from '@/components/NflTablaCompleta';
import { JuegoCard, NflEscudo, nombreCortoNfl } from '@/components/NflJuegoCard';
import { NFL_BONO_CAMPEON, NFL_RONDAS } from '@/lib/nfl';
import type { ModoSimulacro } from '@/lib/nflSimulacro';
import { formatoCorte } from '@/lib/nflStandings';
import type { TablaNfl } from '@/lib/nflTabla';

type Vista = 'tabla' | 'pronosticos';

const COLOR_FASE: Record<string, string> = { WC: '#0098B8', DIV: 'var(--ex)', CONF: 'var(--rs)', SB: 'var(--br)' };
const tarjeta = { background: 'var(--sf)', border: '1px solid var(--ln)' };
const segmento = 'flex min-h-[44px] items-center justify-center rounded-[9px] px-1 text-[13px] font-bold text-center';
const estiloSegmento = (activo: boolean) =>
  activo ? { background: 'var(--ink)', color: 'var(--bg)' } : { color: 'var(--ink)' };

interface Props {
  tabla: TablaNfl;
  modo: ModoSimulacro;
  corte: string;
  fuente: string;
  vistaInicial: Vista;
}

export default function NflSimulacro({ tabla, modo, corte, fuente, vistaInicial }: Props) {
  const [vista, setVista] = useState<Vista>(vistaInicial);
  const [jugadorId, setJugadorId] = useState('sim-A');

  const cabecera = (
    <section className="rounded-[14px] p-3 space-y-2" style={tarjeta}>
      <h2 className="font-display" style={{ fontSize: 24, lineHeight: 1.05, color: 'var(--ink)' }}>Así quedaría si acabara hoy</h2>
      <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
        Simulacro. Cruces con la siembra de {fuente}, corte {formatoCorte(corte).replace(/\.$/, '')}. Jugadores, pronósticos y marcadores inventados.
      </p>
      {modo === 'medio' && (
        <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
          En la quiniela real, los pronósticos de los demás siguen ocultos hasta que cierra cada partido.
        </p>
      )}
      <nav aria-label="Momento del simulacro" className="grid grid-cols-2 gap-1 rounded-[12px] p-1" style={{ background: 'var(--sf2)' }}>
        {([['medio', 'A la mitad'], ['final', `Con campeón +${NFL_BONO_CAMPEON}`]] as const).map(([id, texto]) => (
          <Link
            key={id}
            href={`?simulacro=${id}${vista === 'pronosticos' ? '&vista=pronosticos' : ''}`}
            scroll={false}
            aria-current={modo === id ? 'true' : undefined}
            className={segmento}
            style={estiloSegmento(modo === id)}
          >
            {texto}
          </Link>
        ))}
      </nav>
      <div role="group" aria-label="Vista" className="grid grid-cols-2 gap-1 rounded-[12px] p-1" style={{ background: 'var(--sf2)' }}>
        {([['tabla', 'Tabla'], ['pronosticos', 'Pronósticos']] as const).map(([id, texto]) => (
          <button
            key={id}
            type="button"
            aria-pressed={vista === id}
            onClick={() => setVista(id)}
            className={segmento}
            style={estiloSegmento(vista === id)}
          >
            {texto}
          </button>
        ))}
      </div>
    </section>
  );

  if (vista === 'tabla') return <NflTablaCompleta simulacro={tabla} aviso={cabecera} />;

  const jugadores = [...tabla.participantes].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const jugador = jugadores.find(j => j.user_id === jugadorId) ?? jugadores[0];
  const logoCampeon = tabla.partidos.flatMap(p => [
    [p.equipo_local, p.logo_local], [p.equipo_visitante, p.logo_visitante],
  ]).find(([nombre]) => nombre === jugador.campeon)?.[1];

  return (
    <main className="max-w-lg mx-auto px-3 pb-24 space-y-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
      <div className="flex items-center gap-3">
        <Link href="/nfl" className="inline-flex items-center min-h-[44px] text-[13px] font-bold" style={{ color: 'var(--br)' }}>← NFL</Link>
        <h1 className="font-display flex-1" style={{ fontSize: 26, color: 'var(--ink)' }}>Pronósticos</h1>
      </div>
      {cabecera}

      <div role="group" aria-label="Jugador" className="grid grid-cols-5 gap-1.5">
        {jugadores.map(j => {
          const activo = j.user_id === jugador.user_id;
          return (
            <button
              key={j.user_id}
              type="button"
              aria-pressed={activo}
              onClick={() => setJugadorId(j.user_id)}
              className="min-h-[44px] min-w-0 rounded-[10px] px-0.5 py-1 text-[11px] font-bold leading-tight"
              style={activo ? { background: 'var(--ink)', color: 'var(--bg)', border: '2px solid var(--ink)' } : { ...tarjeta, borderWidth: 2, color: 'var(--ink)' }}
            >
              <span className="block">{j.nombre}</span>
              <span className="block">{j.puntos} pts</span>
            </button>
          );
        })}
      </div>

      <section aria-label={`Resumen de ${jugador.nombre}`} className="rounded-[14px] p-3 grid grid-cols-4 gap-2 text-center" style={tarjeta}>
        {[
          ['Partidos', <span key="v" className="font-display text-[22px]">{jugador.puntosPartidos}</span>],
          ['Campeón', jugador.campeon && (
            <span key="v" className="flex flex-col items-center gap-0.5">
              <NflEscudo nombre={jugador.campeon} logo={logoCampeon} size={26} />
              <span className="text-[11px] font-bold">{nombreCortoNfl(jugador.campeon)}</span>
            </span>
          )],
          [`Bono +${NFL_BONO_CAMPEON}`, tabla.campeonReal
            ? <span key="v" className="font-display text-[22px]">{jugador.campeonPts > 0 ? `+${jugador.campeonPts}` : '0'}</span>
            : <span key="v" className="text-[11px] font-bold">Al final</span>],
          ['Total', <span key="v" className="font-display text-[22px]" style={{ color: 'var(--br)' }}>{jugador.puntos}</span>],
        ].map(([titulo, valor]) => (
          <div key={titulo as string} className="min-w-0" style={{ color: 'var(--ink)' }}>
            <p className="text-[11px]" style={{ color: 'var(--mut)' }}>{titulo}</p>
            {valor}
          </div>
        ))}
        {!jugador.pagado && <p className="col-span-4 text-[11px]" style={{ color: 'var(--fl)' }}>Por pagar: no compite.</p>}
      </section>

      {NFL_RONDAS.map(ronda => (
        <div key={ronda.id}>
          <h3 className="font-display mb-2" style={{ fontSize: 20, color: 'var(--ink)' }}>{ronda.nombre}</h3>
          <div className="space-y-2">
            {tabla.partidos.filter(p => p.grupo === ronda.id).map((p, i) => {
              const pick = p.picks[jugador.user_id];
              return (
                <JuegoCard
                  key={p.id}
                  partido={{ ...p, estado: p.esFinal ? 'finalizado' : 'pendiente' }}
                  titulo={ronda.id === 'SB' ? 'Super Bowl LXI' : `Juego ${i + 1}`}
                  color={COLOR_FASE[ronda.id]}
                  draft={{ ganador: pick.ganador ?? '', rango: pick.rango ?? '' }}
                  prediccion={{ id: p.id, partido_id: p.id, clasificado_pred: pick.ganador, como_termina_pred: pick.rango }}
                  bloqueado={p.cerrado}
                  soloLectura
                  logoLocal={p.logo_local}
                  logoVisitante={p.logo_visitante}
                  favorito={false}
                  onDraft={() => {}}
                />
              );
            })}
          </div>
        </div>
      ))}
    </main>
  );
}
