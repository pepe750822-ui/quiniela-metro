import { NflEscudo, nombreCortoNfl } from '@/components/NflJuegoCard';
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

/** Tarjeta de un partido NFL en /calendario, con el mismo diseño que la de fútbol. */
export default function NflCalendarioCard({ partido }: { partido: PartidoCalendarioNfl }) {
  const enVivo = partido.estado === 'in';
  const final = partido.estado === 'post';
  const juego = `${partido.local.nombre} vs ${partido.visitante.nombre}`;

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
      {enVivo && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-red-500/20 text-red-500 text-xs font-bold px-2 py-1 rounded-md animate-pulse">
          <div className="w-1.5 h-1.5 bg-red-500 rounded-full" />
          EN VIVO
        </div>
      )}
      {final && (
        <div className="absolute top-3 left-3 bg-green-600/20 text-green-700 dark:text-green-400 text-xs font-bold px-2 py-1 rounded-md">
          FINAL
        </div>
      )}

      <div className="flex justify-end mb-1">
        <span className="text-[12px] font-semibold px-1.5 py-0.5 rounded-[6px]" style={{ border: '1px solid var(--ln)', color: 'var(--ink2)' }}>
          NFL · {partido.ronda}
        </span>
      </div>

      <div className="flex items-center justify-between mt-4">
        <Equipo equipo={partido.local} />
        <div className="flex flex-col items-center justify-center w-1/3">
          {enVivo || final ? (
            <>
              <div className="text-3xl font-black text-slate-900 dark:text-white flex gap-3">
                <span className={enVivo ? 'text-orange-400' : ''}>{partido.local.score}</span>
                <span className="text-gray-600">-</span>
                <span className={enVivo ? 'text-orange-400' : ''}>{partido.visitante.score}</span>
              </div>
              {enVivo && <span className="mt-1 text-xs font-semibold tabular-nums text-orange-400">{avance(partido)}</span>}
            </>
          ) : (
            <div className="text-sm font-semibold text-gray-500 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5">
              {formatearHoraCDMX(partido.fecha)}
            </div>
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
    </div>
  );
}
