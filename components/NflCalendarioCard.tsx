import Link from 'next/link';
import { NflEscudo, nombreCortoNfl } from '@/components/NflJuegoCard';
import { ChipPuntos } from '@/components/ui/Puntos';
import { getMarcadorUrl } from '@/lib/liga';
import { PLATAFORMAS } from '@/lib/nflCanales';
import type { EquipoCalendario, PartidoCalendarioNfl } from '@/lib/nflCalendario';
import { formatearHoraCDMX } from '@/lib/utils';

const BOTON = 'min-h-[44px] w-full flex flex-col items-center justify-center rounded-[12px] px-3 py-1.5 text-[14px] font-bold text-center';

function avance(p: PartidoCalendarioNfl) {
  if (/halftime/i.test(p.detalle)) return 'Medio tiempo';
  if (p.periodo > 4) return `Tiempo extra · ${p.reloj}`;
  return p.periodo > 0 ? `${p.periodo}º cuarto · ${p.reloj}` : '';
}

function Equipo({ equipo }: { equipo: EquipoCalendario }) {
  return (
    <div className="flex flex-col items-center gap-2 w-1/3">
      <NflEscudo nombre={equipo.nombre} logo={equipo.logo} size={44} />
      <span className="text-sm font-bold text-center text-slate-900 dark:text-white">{nombreCortoNfl(equipo.nombre)}</span>
    </div>
  );
}

export interface PronosticoCalendarioNfl {
  clasificado_pred: string | null;
  como_termina_pred: string | null;
  puntos_ganados: number | null;
}

interface Props {
  partido: PartidoCalendarioNfl;
  ahora: number;
  /** La última carga buena es reciente. */
  fresco: boolean;
  /** undefined: no se muestra nada (sin sesión, fuera de la quiniela o sin cargar); null: sin pronóstico. */
  pronostico?: PronosticoCalendarioNfl | null;
}

/** Tarjeta de un partido NFL en /calendario, con el mismo diseño que la de fútbol. */
export default function NflCalendarioCard({ partido, ahora, fresco, pronostico }: Props) {
  const enVivo = partido.estado === 'in';
  const final = partido.estado === 'post';
  const juego = `${partido.local.nombre} vs ${partido.visitante.nombre}`;
  const empezo = new Date(partido.fecha).getTime() <= ahora;
  const cerrado = partido.estado !== 'pre' || empezo;
  const { local, visitante } = partido;
  const colorPerdedor = (propio: number, rival: number) => (final && propio < rival ? { color: 'var(--mut)' } : undefined);

  const enlace = (url: string, nombre: string) => ({
    href: url,
    target: '_blank',
    rel: 'noopener noreferrer',
    'aria-label': `Ver en ${nombre}: ${juego}`,
  });

  return (
    <div
      id={`nfl-${partido.id}`}
      data-testid={`nfl-cal-${partido.id}`}
      className="relative bg-white/5 backdrop-blur-md rounded-2xl p-5 border border-white/10 hover:border-orange-500/50 transition-all duration-300"
    >
      {enVivo && (fresco ? (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-red-500/20 text-red-500 text-xs font-bold px-2 py-1 rounded-md animate-pulse">
          <div className="w-1.5 h-1.5 bg-red-500 rounded-full" />
          EN VIVO
        </div>
      ) : (
        <div className="absolute top-3 left-3 text-xs font-bold px-2 py-1 rounded-md" style={{ background: 'var(--rs)', color: '#2B1D00' }}>
          ÚLTIMO MARCADOR
        </div>
      ))}
      {final && (
        <div className="absolute top-3 left-3 bg-green-600/20 text-green-700 dark:text-green-400 text-xs font-bold px-2 py-1 rounded-md">
          FINAL
        </div>
      )}

      <div className="flex justify-end mb-1">
        <a
          href={getMarcadorUrl({ jornada: 0, equipo_local: local.nombre, equipo_visitante: visitante.nombre })}
          target="_blank"
          rel="noopener noreferrer"
          title="Ver marcador en vivo"
          aria-label={`NFL ${partido.ronda}: ver marcador en vivo de ${juego}`}
          className="text-[12px] font-semibold px-1.5 py-0.5 rounded-[6px] min-w-0 max-w-full inline-flex items-center gap-1"
          style={{ border: '1px solid var(--ln)', color: 'var(--ink2)' }}
        >
          <span className="truncate">NFL · {partido.ronda} · Ver en vivo</span>
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <path d="M3 7l4-4M3.5 3H7v3.5" />
          </svg>
        </a>
      </div>

      <div className="flex items-center justify-between mt-4">
        <Equipo equipo={partido.local} />
        <div className="flex flex-col items-center justify-center w-1/3">
          {enVivo || final ? (
            <>
              <div className="text-3xl font-black text-slate-900 dark:text-white flex gap-3">
                <span className={enVivo ? 'text-orange-400' : ''} style={colorPerdedor(local.score, visitante.score)}>{local.score}</span>
                <span className="text-gray-600">-</span>
                <span className={enVivo ? 'text-orange-400' : ''} style={colorPerdedor(visitante.score, local.score)}>{visitante.score}</span>
              </div>
              {enVivo && <span className="mt-1 text-xs font-semibold tabular-nums text-orange-400">{avance(partido)}</span>}
            </>
          ) : (
            <>
              <div className="text-sm font-semibold text-gray-500 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5">
                {formatearHoraCDMX(partido.fecha)}
              </div>
              {empezo && <span className="mt-1 text-xs font-semibold text-gray-500">Por comenzar</span>}
            </>
          )}
        </div>
        <Equipo equipo={partido.visitante} />
      </div>

      {!final && (
        <div className="mt-3 pt-3 flex flex-col gap-2" style={{ borderTop: '2px dashed var(--ln)' }}>
          {partido.confirmado ? (
            partido.canales.map(c => (
              <a key={c.id} {...enlace(c.url, c.nombre)} className={BOTON} style={{ background: 'var(--br)', color: 'var(--brI)' }}>
                Ver en {c.nombre}
              </a>
            ))
          ) : (
            <>
              <p className="text-[13px] font-semibold text-center" style={{ color: 'var(--mut)' }}>Canal por confirmar</p>
              <a
                {...enlace(PLATAFORMAS.gamepass.url, PLATAFORMAS.gamepass.nombre)}
                className={BOTON}
                style={{ border: '2px solid var(--ln)', color: 'var(--ink)' }}
              >
                Ver en {PLATAFORMAS.gamepass.nombre}
                <span className="text-[11px] font-medium" style={{ color: 'var(--mut)' }}>Transmite todos los partidos, con suscripción</span>
              </a>
            </>
          )}
        </div>
      )}

      {pronostico !== undefined && (
        <div className="mt-3 pt-3" style={{ borderTop: '2px dashed var(--ln)' }}>
          {pronostico === null ? (
            <p className="text-center text-[11px]" style={{ color: 'var(--mut)' }}>
              {cerrado ? 'Sin pronóstico' : (
                <Link href="/nfl" className="underline underline-offset-2">Sin pronóstico · Pronosticar</Link>
              )}
            </p>
          ) : (() => {
            const contenido = (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[13px] font-medium" style={{ color: 'var(--ink)' }}>
                    <span style={{ color: 'var(--mut)' }}>Mi pronóstico: </span>
                    {pronostico.clasificado_pred ? nombreCortoNfl(pronostico.clasificado_pred) : '—'}
                    {pronostico.como_termina_pred && ` · ${pronostico.como_termina_pred}`}
                  </span>
                  {cerrado && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-label="Bloqueada" className="shrink-0" style={{ color: 'var(--mut)' }}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                  )}
                </div>
                {/* Mientras el admin no capture el resultado, los puntos siguen pendientes */}
                {final && <ChipPuntos pts={partido.quinielaFinal ? pronostico.puntos_ganados ?? 0 : null} className="shrink-0" />}
              </div>
            );
            return final ? contenido : <Link href="/nfl" className="block">{contenido}</Link>;
          })()}
        </div>
      )}

      {partido.estadio && (
        <p className="mt-2 text-xs text-slate-500 text-center">
          🏟️ {partido.estadio}{partido.ciudad && ` · ${partido.ciudad}`}
        </p>
      )}
    </div>
  );
}
