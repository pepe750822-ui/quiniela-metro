'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import NflTablaCompleta, { ReglaPuntosNfl } from '@/components/NflTablaCompleta';
import { JuegoCard, NflEscudo, nombreCortoNfl } from '@/components/NflJuegoCard';
import { NFL_BONO_CAMPEON, NFL_RONDAS, NFL_TOTAL_PARTIDOS } from '@/lib/nfl';
import type { TablaSimulacroNfl } from '@/lib/nflSimulacro';
import { formatoCorte } from '@/lib/nflStandings';

type Vista = 'tabla' | 'pronosticos';

const COLOR_FASE: Record<string, string> = { WC: '#0098B8', DIV: 'var(--ex)', CONF: 'var(--rs)', SB: 'var(--br)' };
const tarjeta = { background: 'var(--sf)', border: '1px solid var(--ln)' };
const segmento = 'flex min-h-[44px] items-center justify-center rounded-[9px] px-1 text-[13px] font-bold text-center';
const estiloSegmento = (activo: boolean) =>
  activo ? { background: 'var(--ink)', color: 'var(--bg)' } : { color: 'var(--ink)' };

type Pestana = 'real' | 'hoy';

interface Props {
  vistaInicial: Pestana;
  /** Partidos de prueba dados por terminados; solo en vistas previas. */
  avanceInicial: number | null;
  preview: boolean;
}

interface Respuesta {
  tabla: TablaSimulacroNfl;
  corte: string;
  fuente: string;
}

function Segmentos<T extends string>({ nombre, opciones, valor, onCambio }: {
  nombre: string; opciones: [T, string][]; valor: T; onCambio: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={nombre} className="grid grid-cols-2 gap-1 rounded-[12px] p-1" style={{ background: 'var(--sf2)' }}>
      {opciones.map(([id, texto]) => (
        <button
          key={id}
          type="button"
          aria-pressed={valor === id}
          onClick={() => onCambio(id)}
          className={segmento}
          style={estiloSegmento(valor === id)}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

function cambiarUrl(clave: string, valor: string | null) {
  const url = new URL(window.location.href);
  if (valor === null) url.searchParams.delete(clave);
  else url.searchParams.set(clave, valor);
  window.history.replaceState(null, '', url);
}

/** Pestañas «Real» y «Si acabara hoy» de la Tabla completa NFL. */
export default function NflSimulacro({ vistaInicial, avanceInicial, preview }: Props) {
  const [pestana, setPestana] = useState<Pestana>(vistaInicial);
  const [avance, setAvance] = useState(avanceInicial);
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [error, setError] = useState('');
  const [vista, setVista] = useState<Vista>('tabla');
  const [jugadorId, setJugadorId] = useState('sim-A');
  const pedido = useRef(0);

  const cargar = useCallback(async () => {
    const turno = ++pedido.current;
    try {
      const res = await fetch(`/api/nfl/simulacro${avance === null ? '' : `?avance=${avance}`}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error();
      if (turno !== pedido.current) return;
      setDatos(json as Respuesta);
      setError('');
    } catch {
      if (turno === pedido.current) setError('No se pudo actualizar el simulacro.');
    }
  }, [avance]);

  useEffect(() => {
    const refrescar = () => {
      if (document.visibilityState === 'visible') void cargar();
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado se actualiza después de consultar el servidor
    void cargar();
    const id = window.setInterval(refrescar, 60000);
    document.addEventListener('visibilitychange', refrescar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', refrescar);
    };
  }, [cargar]);

  // Con todo jugado ya solo queda la tabla real.
  if (datos?.tabla.terminado && avance === null) return <NflTablaCompleta />;

  const control = (
    <Segmentos
      nombre="Tipo de tabla"
      opciones={[['real', 'Real'], ['hoy', 'Si acabara hoy']]}
      valor={pestana}
      onCambio={v => {
        setPestana(v);
        cambiarUrl('vista', v === 'hoy' ? 'hoy' : null);
      }}
    />
  );

  if (pestana === 'real') return <NflTablaCompleta aviso={control} />;

  const aviso = error && (
    <p role="alert" className="text-[12px] font-semibold" style={{ color: 'var(--fl)' }}>
      {error}{' '}
      <button type="button" onClick={() => void cargar()} className="min-h-[44px] underline">Reintentar</button>
    </p>
  );

  const encabezado = (titulo: string) => (
    <div className="flex items-center gap-3 px-1">
      <Link href="/nfl" className="inline-flex items-center min-h-[44px] text-[13px] font-bold" style={{ color: 'var(--br)' }}>← NFL</Link>
      <h1 className="font-display flex-1" style={{ fontSize: 26, color: 'var(--ink)' }}>{titulo}</h1>
    </div>
  );

  if (!datos) {
    return (
      <main className="max-w-lg mx-auto px-3 pb-24 space-y-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
        {encabezado('Tabla completa')}
        {control}
        {aviso || <p className="text-center py-10 text-[13px]" style={{ color: 'var(--mut)' }}>Cargando simulacro…</p>}
      </main>
    );
  }

  const { tabla, corte, fuente } = datos;
  const n = avance ?? tabla.finalizados;
  const mover = (paso: number) => {
    const nuevo = Math.min(NFL_TOTAL_PARTIDOS, Math.max(0, n + paso));
    setAvance(nuevo);
    cambiarUrl('avance', String(nuevo));
  };

  const cabecera = (
    <div className="space-y-3">
      {control}
      <section className="rounded-[14px] p-3 space-y-2" style={tarjeta}>
        <h2 className="font-display" style={{ fontSize: 24, lineHeight: 1.05, color: 'var(--ink)' }}>Así quedaría si acabara hoy</h2>
        <p className="text-[12px]" style={{ color: 'var(--mut)' }}>
          Ejemplo con jugadores inventados. Lo marcado como supuesto cambia por el resultado real cuando termina cada partido. Cruces: {fuente}, corte {formatoCorte(corte).replace(/\.$/, '')}.
        </p>
        <Segmentos
          nombre="Vista"
          opciones={[['tabla', 'Tabla'], ['pronosticos', 'Pronósticos']]}
          valor={vista}
          onCambio={setVista}
        />
        {preview && (
          <div role="group" aria-label="Avance de prueba" className="grid grid-cols-3 items-center gap-1 text-center text-[13px] font-bold" style={{ color: 'var(--ink)' }}>
            <button type="button" onClick={() => mover(-1)} disabled={n <= 0} className="min-h-[44px] rounded-[10px] disabled:opacity-40" style={tarjeta}>−1</button>
            <span>{n} de {NFL_TOTAL_PARTIDOS}</span>
            <button type="button" onClick={() => mover(1)} disabled={n >= NFL_TOTAL_PARTIDOS} className="min-h-[44px] rounded-[10px] disabled:opacity-40" style={tarjeta}>+1</button>
          </div>
        )}
        {aviso}
      </section>
    </div>
  );

  if (vista === 'tabla') return <NflTablaCompleta simulacro={tabla} aviso={cabecera} />;

  const jugadores = [...tabla.participantes].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const jugador = jugadores.find(j => j.user_id === jugadorId) ?? jugadores[0];
  const logoCampeon = tabla.partidos.flatMap(p => [
    [p.equipo_local, p.logo_local], [p.equipo_visitante, p.logo_visitante],
  ]).find(([nombre]) => nombre === jugador.campeon)?.[1];

  return (
    <main className="max-w-lg mx-auto px-3 pb-24 space-y-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
      {encabezado('Pronósticos')}
      {cabecera}
      <p className="text-[12px] px-1" style={{ color: 'var(--mut)' }}><ReglaPuntosNfl /></p>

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
          ['PTS reales', <span key="v" className="font-display text-[22px]">{jugador.puntosPartidos}</span>],
          ['Supuestos', <span key="v" className="font-display text-[22px]">{jugador.puntosSupuestos}</span>],
          [`Campeón +${NFL_BONO_CAMPEON}`, jugador.campeon && (
            <span key="v" className="flex flex-col items-center gap-0.5">
              <NflEscudo nombre={jugador.campeon} logo={logoCampeon} size={26} />
              <span className="text-[11px] font-bold">{nombreCortoNfl(jugador.campeon)}</span>
              {tabla.campeonReal && (
                <span className="text-[11px] font-bold">
                  {jugador.campeonPts > 0 ? `+${jugador.campeonPts}` : '0'}{jugador.campeonSupuesto && ' supuesto'}
                </span>
              )}
            </span>
          )],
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
              const conMarcador = p.goles_local != null && p.goles_visitante != null;
              return (
                <div key={p.id}>
                  {p.enVivo && <p className="mb-1 text-[11px] font-bold" style={{ color: 'var(--fl)' }}>EN VIVO</p>}
                  <JuegoCard
                    partido={{ ...p, estado: conMarcador ? 'finalizado' : 'pendiente' }}
                    titulo={ronda.id === 'SB' ? 'Super Bowl LXI' : `Juego ${i + 1}`}
                    color={COLOR_FASE[ronda.id]}
                    draft={{ ganador: pick.ganador ?? '', rango: pick.rango ?? '' }}
                    prediccion={{ id: p.id, partido_id: p.id, clasificado_pred: pick.ganador, como_termina_pred: pick.rango }}
                    bloqueado={p.cerrado}
                    soloLectura
                    logoLocal={p.logo_local}
                    logoVisitante={p.logo_visitante}
                    favorito={false}
                    supuesto={p.supuesto}
                    campeon={ronda.id === 'SB' && tabla.campeonReal && jugador.campeon
                      ? { equipo: jugador.campeon, puntos: jugador.campeonPts }
                      : undefined}
                    onDraft={() => {}}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </main>
  );
}
