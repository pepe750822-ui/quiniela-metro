'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Encabezado from '@/components/ui/Encabezado';
import { useNflFavoritos } from '@/lib/useNflFavoritos';
import {
  NFL_STANDINGS_PREVIEW,
  type NflStandingEquipo,
  type NflStandingsRespuesta,
} from '@/lib/nflStandings';

type Vista = 'divisional' | 'comodin' | 'conferencia';
type Modo = Vista;

const formatoActualizado = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

function ClasificadoCard({ equipo }: { equipo: NflStandingEquipo }) {
  return (
    <div className="rounded-[12px] p-2.5" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
      <div className="flex items-center gap-2">
        {equipo.logo && (
          <img src={equipo.logo} alt="" width={28} height={28} className="object-contain shrink-0" loading="lazy" />
        )}
        <div className="min-w-0">
          <p className="text-[12px] font-bold truncate" style={{ color: 'var(--ink)' }}>
            {equipo.nombreCorto}
            {equipo.clasificado && <span style={{ color: 'var(--ex)' }}> *</span>}
          </p>
          <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
            {equipo.conferencia} #{equipo.posicion} · {equipo.record}
          </p>
        </div>
      </div>
      {equipo.nota && (
        <p className="text-[10px] mt-1 font-semibold" style={{ color: 'var(--ex)' }}>
          ✓ {equipo.nota}
        </p>
      )}
    </div>
  );
}

function FilaEquipo({
  equipo, posicion, modo, favorito, onToggleFavorito, resaltado,
}: {
  equipo: NflStandingEquipo;
  posicion: number;
  modo: Modo;
  favorito: boolean;
  onToggleFavorito: (abreviatura: string) => void;
  resaltado: boolean;
}) {
  const base = `DIF ${equipo.diferencia} · ${equipo.racha}${equipo.nota ? ` · ${equipo.nota === 'Campeón de división' ? 'Campeón div.' : equipo.nota}` : ''}`;
  const segunda = modo === 'comodin'
    ? `Seed ${equipo.posicion} · WC${equipo.comodinPosicion ?? '—'} · ${base}`
    : `Div ${equipo.divisionRecord} · ${base}`;

  return (
    <div
      className="flex items-center px-3 py-2"
      style={{
        borderTop: '1px solid var(--ln)',
        background: resaltado ? 'color-mix(in srgb, var(--ex) 6%, transparent)' : 'transparent',
      }}
    >
      <span
        className="w-7 shrink-0 font-display"
        style={{ fontSize: 17, lineHeight: 1, color: resaltado ? 'var(--ex)' : 'var(--mut)' }}
      >
        {posicion}
      </span>

      <div className="flex-1 min-w-0 flex items-center gap-2">
        {equipo.logo && (
          <img src={equipo.logo} alt="" width={22} height={22} className="object-contain shrink-0" loading="lazy" />
        )}
        <div className="min-w-0">
          <p className="text-[12px] font-bold truncate" style={{ color: 'var(--ink)' }}>
            {equipo.nombre}
            {equipo.clasificado && <span style={{ color: 'var(--ex)' }}> *</span>}
          </p>
          <p className="text-[9px] truncate" style={{ color: 'var(--mut)' }}>
            {segunda}
          </p>
        </div>
        {equipo.clasificado && (
          <span
            className="shrink-0 rounded-full text-[9px] font-bold px-1.5 py-0.5"
            style={{ background: 'var(--ex)', color: 'var(--exI)' }}
            title="Clasificado a playoffs"
          >
            ✓
          </span>
        )}
      </div>

      <span className="w-14 text-right shrink-0 text-[12px] font-bold" style={{ color: 'var(--ink)' }}>
        {equipo.record}
      </span>
      <span className="w-11 text-right shrink-0 text-[10px]" style={{ color: 'var(--mut)' }}>
        {equipo.porcentaje}
      </span>
      <button
        type="button"
        onClick={() => onToggleFavorito(equipo.abreviatura)}
        aria-pressed={favorito}
        aria-label={favorito ? `Dejar de seguir a ${equipo.nombre}` : `Seguir a ${equipo.nombre}`}
        title={favorito ? 'Dejar de seguir' : 'Seguir equipo'}
        className="w-6 shrink-0 text-center text-[15px] cursor-pointer"
        style={{ color: favorito ? 'var(--rs)' : 'var(--mut)', background: 'transparent', border: 'none' }}
      >
        {favorito ? '★' : '☆'}
      </button>
    </div>
  );
}

function TablaEquipos({
  equipos, modo, favoritos, onToggleFavorito,
}: {
  equipos: NflStandingEquipo[];
  modo: Modo;
  favoritos: string[];
  onToggleFavorito: (abreviatura: string) => void;
}) {
  if (equipos.length === 0) {
    return (
      <p
        className="rounded-[14px] p-4 text-[12px] mt-2"
        style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}
      >
        No sigues a ningún equipo de esta tabla. Toca la ☆ para seguir uno.
      </p>
    );
  }

  return (
    <div
      className="rounded-[14px] overflow-hidden mt-2"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div
        className="flex items-center px-3 py-1.5 text-[9px] uppercase tracking-wider font-bold"
        style={{ color: 'var(--mut)', background: 'var(--bg-card)' }}
      >
        <span className="w-7 shrink-0">#</span>
        <span className="flex-1">Equipo</span>
        <span className="w-14 text-right shrink-0">Récord</span>
        <span className="w-11 text-right shrink-0">%</span>
        <span className="w-6 shrink-0" />
      </div>

      {equipos.map(equipo => {
        const posicion = modo === 'divisional' ? equipo.divisionPosicion : equipo.posicion;
        const resaltado = modo === 'divisional'
          ? equipo.divisionPosicion === 1
          : modo === 'comodin'
            ? (equipo.comodinPosicion ?? 99) <= 3
            : equipo.posicion <= 7;
        return (
          <FilaEquipo
            key={equipo.abreviatura || equipo.nombre}
            equipo={equipo}
            posicion={posicion}
            modo={modo}
            favorito={favoritos.includes(equipo.abreviatura)}
            onToggleFavorito={onToggleFavorito}
            resaltado={resaltado}
          />
        );
      })}
    </div>
  );
}

export default function PosicionesNflPage() {
  const [data, setData] = useState<NflStandingsRespuesta | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refrescando, setRefrescando] = useState(false);
  const [vista, setVista] = useState<Vista>('divisional');
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const { favoritos, toggleFavorito, listo } = useNflFavoritos();

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/nfl/standings', { cache: 'no-store' });
      const json = (await res.json()) as NflStandingsRespuesta;
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? 'No se pudo cargar la tabla');
      }
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la tabla');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const refrescar = async () => {
    setRefrescando(true);
    await cargar();
    setRefrescando(false);
  };

  const filtrar = (equipos: NflStandingEquipo[]) =>
    soloFavoritos ? equipos.filter(e => favoritos.includes(e.abreviatura)) : equipos;

  return (
    <main
      className="max-w-lg mx-auto px-4 pb-24 space-y-4"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}
    >
      <Encabezado
        titulo="Posiciones NFL"
        estacion="NFL"
        volver="/nfl"
        subtitulo="Temporada 2026 · AFC y NFC"
      />

      {NFL_STANDINGS_PREVIEW && (
        <div
          className="rounded-[14px] p-3 text-[12px] leading-snug"
          style={{ background: 'var(--rs)', color: '#2B1D00' }}
        >
          <strong>Vista previa.</strong> Tabla en vivo desde ESPN: se actualiza al abrir esta página.
          Aún no está en producción.
        </div>
      )}

      {error && data && (
        <div
          className="rounded-[14px] p-3 text-[12px] font-semibold leading-snug"
          style={{ background: 'var(--flS)', color: 'var(--fl)' }}
        >
          No se pudo actualizar la tabla. Mostrando la última actualización del{' '}
          {formatoActualizado(data.actualizado)} — datos desactualizados.
        </div>
      )}

      {cargando && !data ? (
        <p className="text-center py-12 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
          Cargando posiciones NFL…
        </p>
      ) : error && !data ? (
        <div
          className="rounded-[14px] p-4 text-center"
          style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
        >
          <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>
            No se pudo cargar la tabla
          </p>
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </p>
          <button
            type="button"
            onClick={() => { setCargando(true); cargar(); }}
            className="mt-3 h-9 px-4 rounded-lg text-[12px] font-bold"
            style={{ background: 'var(--br)', color: 'var(--brI)' }}
          >
            Reintentar
          </button>
        </div>
      ) : data ? (
        <>
          <section aria-labelledby="nfl-clasificados">
            <div className="flex items-end justify-between gap-2 mb-2">
              <div>
                <h2 id="nfl-clasificados" className="font-bold text-[15px]" style={{ color: 'var(--ink)' }}>
                  🏆 Clasificados a playoffs
                </h2>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {data.clasificados.length} equipo{data.clasificados.length === 1 ? '' : 's'} con lugar asegurado
                </p>
              </div>
            </div>

            {data.clasificados.length === 0 ? (
              <p className="rounded-[14px] p-4 text-[12px]" style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}>
                Todavía no hay equipos clasificados.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {data.clasificados.map(equipo => (
                  <ClasificadoCard key={`${equipo.conferencia}-${equipo.abreviatura}`} equipo={equipo} />
                ))}
              </div>
            )}
          </section>

          <details
            className="rounded-[14px] p-3"
            style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
          >
            <summary className="cursor-pointer text-[12px] font-bold" style={{ color: 'var(--ink)' }}>
              ¿Qué significa clasificado, comodín, sembrado y descanso?
            </summary>
            <ul className="mt-2 space-y-1 text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
              <li><strong style={{ color: 'var(--ink)' }}>Clasificado (*):</strong> ya tiene su lugar asegurado en los playoffs.</li>
              <li><strong style={{ color: 'var(--ink)' }}>En la pelea:</strong> sigue vivo, pero todavía no tiene lugar asegurado.</li>
              <li><strong style={{ color: 'var(--ink)' }}>Eliminado:</strong> ya no puede clasificar esta temporada.</li>
              <li><strong style={{ color: 'var(--ink)' }}>Comodín:</strong> entra a playoffs sin ganar su división; hay 3 por conferencia (posiciones 5, 6 y 7).</li>
              <li><strong style={{ color: 'var(--ink)' }}>Sembrado:</strong> número de posición dentro de la conferencia; 1 es el mejor.</li>
              <li><strong style={{ color: 'var(--ink)' }}>Descanso (bye):</strong> el sembrado 1 no juega la primera ronda y pasa directo a la Divisional.</li>
            </ul>
          </details>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Vista de posiciones NFL">
            {([
              ['divisional', 'Divisional'],
              ['comodin', 'Comodín'],
              ['conferencia', 'Conferencia'],
            ] as [Vista, string][]).map(([id, label]) => {
              const activo = vista === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  onClick={() => setVista(id)}
                  className="h-8 px-3 rounded-full text-[11px] font-bold"
                  style={{
                    background: activo ? 'var(--br)' : 'var(--bg-card)',
                    color: activo ? 'var(--brI)' : 'var(--ink)',
                    border: `1px solid ${activo ? 'transparent' : 'var(--border)'}`,
                  }}
                >
                  {label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSoloFavoritos(s => !s)}
              disabled={!listo || favoritos.length === 0}
              className="h-8 px-3 rounded-full text-[11px] font-bold disabled:opacity-50"
              style={{
                background: soloFavoritos ? 'var(--rs)' : 'var(--bg-card)',
                color: soloFavoritos ? '#2B1D00' : 'var(--ink)',
                border: `1px solid ${soloFavoritos ? 'transparent' : 'var(--border)'}`,
              }}
              title={favoritos.length === 0 ? 'Toca la ☆ de un equipo para seguirlo' : 'Ver solo mis equipos'}
            >
              ★ Mis equipos ({favoritos.length})
            </button>
          </div>

          <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
            Toca la ☆ de un equipo para seguirlo. Si tienes sesión, se guarda en tu cuenta; si no, en este dispositivo.
          </p>

          {vista === 'divisional' && data.divisiones.map(division => (
            <section key={division.id} className="mt-3" aria-label={`División ${division.id}`}>
              <div className="flex items-end justify-between gap-2">
                <h2 className="font-display" style={{ fontSize: 24, lineHeight: 1, color: 'var(--ink)' }}>
                  {division.id}
                </h2>
                <span className="text-[10px]" style={{ color: 'var(--mut)' }}>
                  Líder de división en verde
                </span>
              </div>
              <TablaEquipos
                equipos={filtrar(division.equipos)}
                modo="divisional"
                favoritos={favoritos}
                onToggleFavorito={toggleFavorito}
              />
            </section>
          ))}

          {vista === 'comodin' && data.comodines.map(conf => (
            <section key={conf.id} className="mt-3" aria-label={`Comodín ${conf.id}`}>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <h2 className="font-display" style={{ fontSize: 28, lineHeight: 1, color: 'var(--ink)' }}>
                    {conf.id}
                  </h2>
                  <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
                    Comodín · seeds 5-16
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-right" style={{ color: 'var(--text-secondary)' }}>
                  3 mejores entran
                </span>
              </div>
              <TablaEquipos
                equipos={filtrar(conf.equipos)}
                modo="comodin"
                favoritos={favoritos}
                onToggleFavorito={toggleFavorito}
              />
            </section>
          ))}

          {vista === 'conferencia' && data.conferencias.map(conf => (
            <section key={conf.id} className="mt-3" aria-label={`Conferencia ${conf.id}`}>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <h2 className="font-display" style={{ fontSize: 28, lineHeight: 1, color: 'var(--ink)' }}>
                    {conf.id}
                  </h2>
                  <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
                    {conf.nombre}
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-right" style={{ color: 'var(--text-secondary)' }}>
                  1-7 avanzan a playoffs
                </span>
              </div>
              <TablaEquipos
                equipos={filtrar(conf.equipos)}
                modo="conferencia"
                favoritos={favoritos}
                onToggleFavorito={toggleFavorito}
              />
            </section>
          ))}

          <div
            className="rounded-[14px] p-3 text-[11px] leading-snug"
            style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}
          >
            <p>
              Fuente: <strong style={{ color: 'var(--ink)' }}>ESPN</strong> · Temporada {data.temporada}.
              La tabla se actualiza al abrir la página; no requiere captura manual.
            </p>
            <p className="mt-1">
              En Divisional, # es la posición dentro de la división. En Comodín y Conferencia, # es el seed de conferencia.
              Los 7 primeros de cada conferencia avanzan a playoffs.
            </p>
            <p className="mt-1" style={{ color: 'var(--mut)' }}>
              Actualizado: {formatoActualizado(data.actualizado)} (hora CDMX)
            </p>
          </div>

          {error && (
            <p className="text-[11px] text-center" style={{ color: 'var(--fl)' }}>
              No se pudo refrescar: {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={refrescar}
              disabled={refrescando}
              className="h-9 px-4 rounded-lg text-[12px] font-bold disabled:opacity-50"
              style={{ background: 'var(--ink)', color: 'var(--bg)' }}
            >
              {refrescando ? 'Actualizando…' : '↻ Actualizar'}
            </button>
            <Link href="/nfl" className="text-[12px] font-bold underline" style={{ color: 'var(--br)' }}>
              ← Volver a Quiniela NFL
            </Link>
          </div>
        </>
      ) : null}
    </main>
  );
}
