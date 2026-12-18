import type { Metadata } from 'next';
import Link from 'next/link';
import Encabezado from '@/components/ui/Encabezado';
import {
  NFL_CUOTA,
  NFL_NOTA_POZO,
  NFL_NOTA_TIEMPO_EXTRA,
  NFL_NOTA_VISTA_PREVIA,
  NFL_REGLAS,
  NFL_RONDAS,
  NFL_TOTAL_PARTIDOS,
  type NflRonda,
} from '@/lib/nfl';

export const metadata: Metadata = {
  title: 'NFL Playoffs — Quiniela Metro',
  description:
    'Vista previa de la quiniela de los NFL Playoffs 2026-27: 13 partidos, ganador +1, rango +1 y campeón +3.',
};

const ESTILO_REGLA = [
  { background: 'var(--ex)', color: 'var(--exI)' },
  { background: 'var(--rs)', color: '#2B1D00' },
  { background: 'var(--br)', color: 'var(--brI)' },
];

function nombrePartido(ronda: NflRonda, indice: number) {
  if (ronda.id === 'CONF') return indice === 0 ? 'Final de la NFC' : 'Final de la AFC';
  if (ronda.id === 'SB') return 'Super Bowl LXI';
  return `Juego ${indice + 1}`;
}

export default function NflPage() {
  return (
    <main
      className="max-w-lg mx-auto px-4 pb-24"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}
    >
      <Encabezado
        titulo="NFL Playoffs"
        estacion="NFL"
        volver="/dashboard"
        subtitulo="Temporada 2026-27"
        derecha={
          <span
            className="rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider shrink-0"
            style={{ background: 'var(--brS)', color: 'var(--br)' }}
          >
            Vista previa
          </span>
        }
      />

      <section
        className="rounded-[16px] p-4 mb-5"
        style={{ background: 'var(--ink)', color: 'var(--bg)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="senal mb-1" style={{ fontSize: 11 }}>NFL Playoffs 2026-27</p>
            <p className="font-display" style={{ fontSize: 44, lineHeight: 1 }}>
              {NFL_TOTAL_PARTIDOS} partidos
            </p>
            <p className="text-[12px] mt-1 opacity-80">
              Wild Card · Divisional · Finales de Conferencia · Super Bowl LXI
            </p>
            <p className="text-[11px] mt-1 opacity-75">
              💰 Pozo: {NFL_NOTA_POZO}
            </p>
          </div>
          <span
            className="rounded-xl px-3 py-2 text-center shrink-0"
            style={{ background: 'var(--br)', color: 'var(--brI)' }}
          >
            <span className="block text-[9px] uppercase tracking-wider">Cuota</span>
            <span className="font-display" style={{ fontSize: 24, lineHeight: 1 }}>
              ${NFL_CUOTA}
            </span>
          </span>
        </div>
      </section>

      <section className="mb-5" aria-labelledby="nfl-como-se-puntua">
        <h2 id="nfl-como-se-puntua" className="senal mb-2" style={{ color: 'var(--mut)' }}>
          Cómo se puntea
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {NFL_REGLAS.map((regla, indice) => (
            <div
              key={regla.titulo}
              className="rounded-[12px] py-3 px-2 text-center"
              style={ESTILO_REGLA[indice]}
            >
              <div className="font-display" style={{ fontSize: 40, lineHeight: 1 }}>
                {regla.puntos}
              </div>
              <div className="text-[12px] font-semibold leading-tight mt-1">{regla.titulo}</div>
              <div className="text-[10px] leading-snug mt-1 opacity-80">{regla.detalle}</div>
            </div>
          ))}
        </div>
        <div
          className="rounded-[12px] p-3 mt-2 text-[12px] leading-snug"
          style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}
        >
          <p>
            ⚡ <strong style={{ color: 'var(--ink)' }}>Tiempo extra:</strong> {NFL_NOTA_TIEMPO_EXTRA}
          </p>
          <p className="mt-1.5">
            🏆 Máximo <strong style={{ color: 'var(--ink)' }}>2 puntos por partido</strong>{' '}
            (ganador + rango) y <strong style={{ color: 'var(--ink)' }}>3 puntos</strong> si aciertas al campeón.
          </p>
        </div>
      </section>

      <section className="mb-5" aria-labelledby="nfl-calendario">
        <h2 id="nfl-calendario" className="senal mb-2" style={{ color: 'var(--mut)' }}>
          Calendario
        </h2>
        {NFL_RONDAS.map((ronda) => (
          <div key={ronda.id} className="mb-4 last:mb-0">
            <div className="flex items-end justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="inline-block shrink-0 rounded-full"
                  style={{ width: 10, height: 10, background: ronda.color }}
                  aria-hidden="true"
                />
                <h3 className="font-display truncate" style={{ fontSize: 24, lineHeight: 1, color: 'var(--ink)' }}>
                  {ronda.nombre}
                </h3>
              </div>
              <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--mut)' }}>
                {ronda.partidos === 1 ? '1 partido' : `${ronda.partidos} partidos`}
              </span>
            </div>
            <p className="text-[11px] mb-2" style={{ color: 'var(--text-secondary)' }}>
              {ronda.fecha}
            </p>
            <ul className="space-y-1.5">
              {Array.from({ length: ronda.partidos }, (_, indice) => (
                <li
                  key={indice}
                  className="flex items-center gap-3 rounded-xl px-3 py-2"
                  style={{ background: 'var(--sf)', border: '1px dashed var(--ln)' }}
                >
                  <span
                    className="font-display shrink-0 text-center"
                    style={{ width: 20, fontSize: 18, color: 'var(--mut)' }}
                    aria-hidden="true"
                  >
                    {indice + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold leading-tight" style={{ color: 'var(--ink)' }}>
                      {nombrePartido(ronda, indice)}
                    </p>
                    <p className="text-[12px] leading-tight mt-0.5" style={{ color: 'var(--mut)' }}>
                      Por definir vs Por definir
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="rounded-[16px] p-4" style={{ background: 'var(--brS)' }}>
        <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>
          Vista previa
        </p>
        <p className="text-[12px] leading-snug mt-1" style={{ color: 'var(--text-secondary)' }}>
          {NFL_NOTA_VISTA_PREVIA}
        </p>
        <p className="text-[11px] leading-snug mt-2" style={{ color: 'var(--mut)' }}>
          Fechas de ronda de la temporada 2026-27; equipos y horarios por confirmar.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-[12px] font-bold mt-3"
          style={{ color: 'var(--br)' }}
        >
          ← Volver al dashboard
        </Link>
      </section>
    </main>
  );
}
