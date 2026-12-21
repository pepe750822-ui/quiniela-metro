'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Encabezado from '@/components/ui/Encabezado';
import { supabase } from '@/lib/supabase';
import { formatearFechaCDMX } from '@/lib/utils';
import {
  NFL_JORNADA,
  NFL_RONDAS,
  NFL_TEMPORADA,
  NFL_TOTAL_PARTIDOS,
  type NflRonda,
} from '@/lib/nfl';
import { NFL_STANDINGS_PREVIEW, type NflConferencia, type NflStandingsRespuesta } from '@/lib/nflStandings';

interface PartidoCuadro {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  fecha_hora: string;
  estado: string;
  clasificado: string | null;
}

const esPorDefinir = (nombre: string) => nombre.toLowerCase().startsWith('por definir');

const nombrePartido = (ronda: NflRonda, indice: number) => {
  if (ronda.id === 'CONF') return indice === 0 ? 'Final de la NFC' : 'Final de la AFC';
  if (ronda.id === 'SB') return 'Super Bowl LXI';
  return `Juego ${indice + 1}`;
};

function BracketProvisional({
  conferencias, actualizado,
}: {
  conferencias: NflConferencia[];
  actualizado: string | null;
}) {
  return (
    <section
      className="rounded-[16px] p-4"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display" style={{ fontSize: 24, lineHeight: 1, color: 'var(--ink)' }}>
            Cuadro provisional
          </h2>
          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Si hoy terminara la temporada
          </p>
        </div>
        <span
          className="rounded-full px-2 py-1 text-[9px] font-bold shrink-0"
          style={{ background: 'var(--rs)', color: '#2B1D00' }}
        >
          PROVISIONAL
        </span>
      </div>

      {conferencias.map(conf => {
        const seeds = conf.equipos.slice(0, 7);
        const porSeed = (n: number) => seeds.find(e => e.posicion === n);
        const bye = porSeed(1);
        const cruces: [number, number][] = [[2, 7], [3, 6], [4, 5]];
        return (
          <div key={conf.id} className="mt-3">
            <h3 className="font-display" style={{ fontSize: 20, lineHeight: 1, color: 'var(--ink)' }}>
              {conf.id}
            </h3>
            <div
              className="mt-1 rounded-[12px] p-2.5"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)' }}
            >
              <p className="text-[10px] font-semibold" style={{ color: 'var(--ex)' }}>
                Descansa 1: {bye ? `${bye.nombreCorto} (${bye.record})` : 'por definir'}
              </p>
              {cruces.map(([a, b]) => {
                const ea = porSeed(a);
                const eb = porSeed(b);
                return (
                  <div key={`${a}-${b}`} className="flex items-center gap-1.5 mt-1.5 text-[11px]">
                    <span className="font-bold" style={{ color: 'var(--ink)' }}>
                      ({a}) {ea?.nombreCorto ?? '—'}
                    </span>
                    <span style={{ color: 'var(--mut)' }}>vs</span>
                    <span className="font-bold" style={{ color: 'var(--ink)' }}>
                      ({b}) {eb?.nombreCorto ?? '—'}
                    </span>
                    <span className="ml-auto text-[9px] shrink-0" style={{ color: 'var(--mut)' }}>
                      {ea?.record} / {eb?.record}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <p className="text-[10px] mt-2 leading-snug" style={{ color: 'var(--text-secondary)' }}>
        1 descansa (bye); 2 vs 7, 3 vs 6 y 4 vs 5. Después de cada ronda el cuadro se re-siembra.
      </p>
      <p className="text-[9px] mt-1" style={{ color: 'var(--mut)' }}>
        {actualizado
          ? `Datos de posiciones al ${new Date(actualizado).toLocaleString('es-MX', {
              timeZone: 'America/Mexico_City', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
            })} (CDMX).`
          : 'Cargando datos de posiciones…'}
      </p>
    </section>
  );
}

export default function CuadroNflPage() {
  const [partidos, setPartidos] = useState<PartidoCuadro[]>([]);
  const [logos, setLogos] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [conferencias, setConferencias] = useState<NflConferencia[]>([]);
  const [standingsError, setStandingsError] = useState<string | null>(null);
  const [standingsActualizado, setStandingsActualizado] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error: errorPartidos } = await supabase
        .from('quiniela_partidos')
        .select('id, grupo, equipo_local, equipo_visitante, goles_local, goles_visitante, fecha_hora, estado, clasificado')
        .eq('temporada', NFL_TEMPORADA)
        .eq('jornada', NFL_JORNADA)
        .order('fecha_hora');
      if (errorPartidos) setError(errorPartidos.message);
      setPartidos((data as PartidoCuadro[]) ?? []);
      setCargando(false);
    })();

    fetch('/api/nfl/standings')
      .then(r => r.json() as Promise<NflStandingsRespuesta>)
      .then(j => {
        if (!j.ok) {
          setStandingsError(j.error ?? 'ESPN no devolvió posiciones');
          return;
        }
        const map: Record<string, string> = {};
        for (const conf of j.conferencias ?? []) {
          for (const equipo of conf.equipos ?? []) {
            if (equipo.logo) map[equipo.nombre] = equipo.logo;
          }
        }
        setLogos(map);
        setConferencias(j.conferencias ?? []);
        setStandingsActualizado(j.actualizado ?? null);
        setStandingsError(null);
      })
      .catch((e: unknown) => {
        setStandingsError(e instanceof Error ? e.message : 'No se pudo cargar ESPN');
      });
  }, []);

  const total = partidos.length;

  return (
    <main
      className="max-w-lg mx-auto px-4 pb-24 space-y-4"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}
    >
      <Encabezado
        titulo="Cuadro NFL"
        estacion="NFL"
        volver="/nfl"
        subtitulo="Playoffs 2026-27"
      />

      {NFL_STANDINGS_PREVIEW && (
        <div
          className="rounded-[14px] p-3 text-[12px] leading-snug"
          style={{ background: 'var(--rs)', color: '#2B1D00' }}
        >
          <strong>Vista previa.</strong> Cuadro de los {NFL_TOTAL_PARTIDOS} partidos de playoffs.
          Los equipos se llenan desde el panel admin cuando se definan. Aún no está en producción.
        </div>
      )}

      {conferencias.length > 0 ? (
        <BracketProvisional conferencias={conferencias} actualizado={standingsActualizado} />
      ) : (
        <section
          className="rounded-[16px] p-4"
          style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display" style={{ fontSize: 24, lineHeight: 1, color: 'var(--ink)' }}>
                Cuadro provisional
              </h2>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Si hoy terminara la temporada
              </p>
            </div>
            <span
              className="rounded-full px-2 py-1 text-[9px] font-bold shrink-0"
              style={{ background: 'var(--rs)', color: '#2B1D00' }}
            >
              PROVISIONAL
            </span>
          </div>
          <p
            className="text-[12px] mt-2"
            style={{ color: standingsError ? 'var(--fl)' : 'var(--text-secondary)' }}
          >
            {standingsError
              ? `No se pudo cargar el cuadro provisional: ${standingsError}`
              : 'Cargando cuadro provisional…'}
          </p>
        </section>
      )}

      <Link href="/nfl/posiciones" className="block rounded-[14px] p-3" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
        <p className="text-[12px] font-bold" style={{ color: 'var(--ink)' }}>
          🏆 Posiciones AFC/NFC y clasificados →
        </p>
        <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Tabla divisional, comodín y conferencia con récord y % actualizados desde ESPN.
        </p>
      </Link>

      <div className="mt-6">
        <h2 className="font-display" style={{ fontSize: 24, lineHeight: 1, color: 'var(--ink)' }}>
          Cuadro oficial de playoffs
        </h2>
        <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Los {NFL_TOTAL_PARTIDOS} partidos del pozo. Los equipos se llenan desde el panel admin cuando se definan.
        </p>
      </div>

      {cargando ? (
        <p className="text-center py-12 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
          Cargando cuadro NFL…
        </p>
      ) : error ? (
        <p className="text-center py-12 text-[12px]" style={{ color: 'var(--fl)' }}>
          No se pudo cargar el cuadro: {error}
        </p>
      ) : total === 0 ? (
        <p className="text-center py-12 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
          El cuadro NFL todavía no está sembrado.
        </p>
      ) : (
        NFL_RONDAS.map((ronda, indiceRonda) => {
          const juegos = partidos.filter(p => p.grupo === ronda.id);
          if (juegos.length === 0) return null;
          return (
            <div key={ronda.id}>
              <div className="flex items-end justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-block shrink-0 rounded-full" style={{ width: 10, height: 10, background: ronda.color }} aria-hidden="true" />
                  <h2 className="font-display truncate" style={{ fontSize: 26, lineHeight: 1, color: 'var(--ink)' }}>
                    {ronda.nombre}
                  </h2>
                </div>
                <span className="text-[10px] font-semibold shrink-0" style={{ color: 'var(--mut)' }}>
                  {juegos.length === 1 ? '1 partido' : `${juegos.length} partidos`}
                </span>
              </div>
              <p className="text-[10px] mb-2" style={{ color: 'var(--text-secondary)' }}>
                {ronda.fecha}
              </p>

              <div className="grid grid-cols-1 gap-2">
                {juegos.map((partido, indice) => {
                  const finalizado = partido.estado === 'finalizado'
                    && partido.goles_local != null && partido.goles_visitante != null;
                  const ganador = finalizado
                    ? (partido.clasificado
                        ?? (Number(partido.goles_local) > Number(partido.goles_visitante)
                          ? partido.equipo_local : partido.equipo_visitante))
                    : null;
                  const equipos = [
                    { nombre: partido.equipo_local, goles: partido.goles_local, local: true },
                    { nombre: partido.equipo_visitante, goles: partido.goles_visitante, local: false },
                  ];

                  return (
                    <div
                      key={partido.id}
                      data-testid={`nfl-cuadro-${partido.id}`}
                      className="rounded-[14px] p-3"
                      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="text-[11px] font-bold" style={{ color: 'var(--ink)' }}>
                          {nombrePartido(ronda, indice)}
                        </p>
                        <span className="text-[10px]" style={{ color: 'var(--mut)' }}>
                          {formatearFechaCDMX(partido.fecha_hora)}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {equipos.map(equipo => {
                          const esGanador = finalizado && ganador === equipo.nombre;
                          const porDefinir = esPorDefinir(equipo.nombre);
                          return (
                            <div key={equipo.local ? 'local' : 'visita'} className="flex items-center gap-2">
                              {!porDefinir && logos[equipo.nombre] && (
                                <img
                                  src={logos[equipo.nombre]}
                                  alt=""
                                  width={24}
                                  height={24}
                                  className="object-contain shrink-0"
                                  loading="lazy"
                                />
                              )}
                              <span
                                className="flex-1 min-w-0 text-[13px] truncate"
                                style={{
                                  color: porDefinir ? 'var(--mut)' : esGanador ? 'var(--ex)' : 'var(--ink)',
                                  fontWeight: esGanador ? 800 : 600,
                                }}
                              >
                                {porDefinir ? 'Por definir' : equipo.nombre}
                              </span>
                              {finalizado && (
                                <span
                                  className="font-display shrink-0"
                                  style={{ fontSize: 22, lineHeight: 1, color: esGanador ? 'var(--ink)' : 'var(--text-secondary)' }}
                                >
                                  {equipo.goles}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {finalizado && (
                        <p className="text-[10px] mt-2 font-semibold" style={{ color: 'var(--ex)' }}>
                          ✓ Avanza {ganador ? (esPorDefinir(String(ganador)) ? 'por definir' : ganador) : 'por definir'}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {indiceRonda < NFL_RONDAS.length - 1 && (
                <div className="flex flex-col items-center my-2" aria-hidden="true">
                  <div style={{ width: 2, height: 16, background: 'var(--ln)' }} />
                  <span className="text-[10px]" style={{ color: 'var(--mut)' }}>↓</span>
                </div>
              )}
            </div>
          );
        })
      )}

      <div className="flex items-center justify-between gap-2">
        <Link href="/nfl/semana" className="text-[12px] font-bold underline" style={{ color: 'var(--br)' }}>
          📺 Semana NFL y marcadores →
        </Link>
        <Link href="/nfl" className="text-[12px] font-bold underline" style={{ color: 'var(--br)' }}>
          ← Volver a Quiniela NFL
        </Link>
      </div>
    </main>
  );
}
