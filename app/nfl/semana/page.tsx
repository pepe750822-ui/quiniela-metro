'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Encabezado from '@/components/ui/Encabezado';
import { useNflFavoritos } from '@/lib/useNflFavoritos';
import { NFL_STANDINGS_PREVIEW } from '@/lib/nflStandings';
import { formatearHoraCDMX } from '@/lib/utils';
import type { NflPartidoSemana, NflSemanaRespuesta } from '@/lib/nflSchedule';

const claveDia = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));

const labelDia = (iso: string) => {
  const s = new Date(iso).toLocaleDateString('es-MX', {
    timeZone: 'America/Mexico_City',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function EstadoPartido({ partido, fresco }: { partido: NflPartidoSemana; fresco: boolean }) {
  if (partido.estado === 'in') {
    if (!fresco) {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold"
          style={{ background: 'var(--rs)', color: '#2B1D00' }}
        >
          ÚLTIMO MARCADOR
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold"
        style={{ background: 'var(--fl)', color: '#fff' }}
      >
        ● EN VIVO
      </span>
    );
  }
  if (partido.estado === 'post') {
    return (
      <span
        className="rounded-full px-2 py-0.5 text-[9px] font-bold"
        style={{ background: 'var(--mut)', color: 'var(--bg)' }}
      >
        FINAL
      </span>
    );
  }
  return (
    <span className="text-[11px] font-bold" style={{ color: 'var(--ink)' }}>
      {formatearHoraCDMX(partido.fecha)} <span style={{ color: 'var(--mut)', fontWeight: 500 }}>CDMX</span>
    </span>
  );
}

function TarjetaPartido({
  partido, favoritos, onToggleFavorito, fresco,
}: {
  partido: NflPartidoSemana;
  favoritos: string[];
  onToggleFavorito: (abreviatura: string) => void;
  fresco: boolean;
}) {
  const favorito = favoritos.includes(partido.local.abreviatura)
    || favoritos.includes(partido.visitante.abreviatura);
  const equipos = [partido.local, partido.visitante];
  const enVivo = partido.estado === 'in' && fresco;

  return (
    <div
      data-testid={`nfl-semana-${partido.id}`}
      className="rounded-[14px] p-3"
      style={{
        background: 'var(--sf)',
        border: `1px solid ${favorito ? 'var(--rs)' : 'var(--ln)'}`,
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <EstadoPartido partido={partido} fresco={fresco} />
        <span className="text-[9px] flex items-center gap-1" style={{ color: 'var(--mut)' }}>
          {enVivo && (
            <span>
              {partido.periodo > 4 ? 'OT' : `Q${partido.periodo}`} · {partido.reloj}
            </span>
          )}
          {partido.transmision && <span>· TV {partido.transmision}</span>}
        </span>
      </div>

      <div className="space-y-1.5">
        {equipos.map(equipo => (
          <div key={equipo.abreviatura || equipo.nombre} className="flex items-center gap-2">
            {equipo.logo && (
              <img src={equipo.logo} alt="" width={24} height={24} className="object-contain shrink-0" loading="lazy" />
            )}
            <div className="flex-1 min-w-0">
              <p
                className="text-[13px] truncate"
                style={{
                  color: 'var(--ink)',
                  fontWeight: equipo.ganador ? 800 : 600,
                }}
              >
                {equipo.nombre.trim().toUpperCase() === 'TBD' ? 'Por definir' : equipo.nombre}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
                {equipo.record}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorito(equipo.abreviatura)}
              aria-pressed={favoritos.includes(equipo.abreviatura)}
              aria-label={favoritos.includes(equipo.abreviatura) ? `Dejar de seguir a ${equipo.nombre}` : `Seguir a ${equipo.nombre}`}
              title={favoritos.includes(equipo.abreviatura) ? 'Dejar de seguir' : 'Seguir equipo'}
              className="w-6 shrink-0 text-center text-[15px] cursor-pointer"
              style={{ color: favoritos.includes(equipo.abreviatura) ? 'var(--rs)' : 'var(--mut)', background: 'transparent', border: 'none' }}
            >
              {favoritos.includes(equipo.abreviatura) ? '★' : '☆'}
            </button>
            {partido.estado !== 'pre' && (
              <span
                className="font-display w-8 text-right shrink-0"
                style={{ fontSize: 24, lineHeight: 1, color: equipo.ganador ? 'var(--ink)' : 'var(--text-secondary)' }}
              >
                {equipo.score}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SemanaNflPage() {
  const [data, setData] = useState<NflSemanaRespuesta | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refrescando, setRefrescando] = useState(false);
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const [semanaActual, setSemanaActual] = useState<number | null>(null);
  const [semanaSel, setSemanaSel] = useState<number | null>(null);
  const [temporadaTipo, setTemporadaTipo] = useState(2);
  const [ahora, setAhora] = useState(() => Date.now());
  const { favoritos, toggleFavorito, listo } = useNflFavoritos();

  const cargar = useCallback(async (semana?: number) => {
    setError(null);
    try {
      const url = semana != null ? `/api/nfl/scoreboard?week=${semana}` : '/api/nfl/scoreboard';
      const res = await fetch(url, { cache: 'no-store' });
      const json = (await res.json()) as NflSemanaRespuesta;
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? 'No se pudo cargar la semana');
      }
      setData(json);
      const tipo = json.temporadaTipo ?? 2;
      setTemporadaTipo(tipo);
      if (semana == null) {
        // La carga inicial nos dice cuál es la semana actual de ESPN.
        setSemanaActual(prev => prev ?? json.semana);
        // En temporada regular abrimos la próxima semana; en playoffs
        // mostramos la ronda actual (el default de ESPN ya es la de playoffs).
        if (tipo === 3) {
          setSemanaSel(null);
        } else {
          setSemanaSel(prev => prev ?? (json.semana < 18 ? json.semana + 1 : json.semana));
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la semana');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => { cargar(semanaSel ?? undefined); }, 30000);
    cargar(semanaSel ?? undefined);
    return () => window.clearInterval(id);
  }, [semanaSel, cargar]);

  // Aunque falle la red o el navegador duerma la pestaña, a los 2 minutos
  // dejamos de mostrar "EN VIVO" y pasamos a "ÚLTIMO MARCADOR".
  useEffect(() => {
    const id = window.setInterval(() => setAhora(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const refrescar = async () => {
    setRefrescando(true);
    await cargar(semanaSel ?? undefined);
    setRefrescando(false);
  };

  const partidosVisibles = useMemo(() => {
    if (!data) return [];
    return soloFavoritos
      ? data.partidos.filter(p =>
          favoritos.includes(p.local.abreviatura) || favoritos.includes(p.visitante.abreviatura))
      : data.partidos;
  }, [data, soloFavoritos, favoritos]);

  const grupos = useMemo(() => {
    const map = new Map<string, NflPartidoSemana[]>();
    for (const partido of partidosVisibles) {
      const key = claveDia(partido.fecha);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(partido);
    }
    return [...map.entries()].map(([key, partidos]) => ({
      key,
      label: labelDia(partidos[0].fecha),
      partidos,
    }));
  }, [partidosVisibles]);

  const edadMs = data ? ahora - new Date(data.actualizado).getTime() : Infinity;
  const datosFrescos = Boolean(data) && !error && edadMs < 2 * 60 * 1000;
  const semanas = temporadaTipo === 2 && semanaActual != null
    ? [semanaActual - 1, semanaActual, semanaActual + 1].filter(w => w >= 1 && w <= 18)
    : [];

  return (
    <main
      className="max-w-lg mx-auto px-4 pb-24 space-y-4"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}
    >
      <Encabezado
        titulo="Semana NFL"
        estacion="NFL"
        volver="/nfl"
        subtitulo={data
          ? (data.temporadaTipo === 3
              ? `Playoffs · ${data.semana === 1 ? 'Wild Card' : data.semana === 2 ? 'Divisional' : data.semana === 3 ? 'Finales de Conferencia' : data.semana === 4 ? 'Super Bowl' : `Semana ${data.semana}`}`
              : `Semana ${data.semana}`)
          : 'Calendario y marcadores'}
      />

      {NFL_STANDINGS_PREVIEW && (
        <div
          className="rounded-[14px] p-3 text-[12px] leading-snug"
          style={{ background: 'var(--rs)', color: '#2B1D00' }}
        >
          <strong>Vista previa.</strong> Calendario y marcadores en vivo desde ESPN. Se actualiza cada 30 segundos.
          Aún no está en producción.
        </div>
      )}

      {error && data && (
        <div
          className="rounded-[14px] p-3 text-[12px] font-semibold leading-snug"
          style={{ background: 'var(--flS)', color: 'var(--fl)' }}
        >
          No se pudo actualizar. Mostrando los últimos datos del{' '}
          {new Date(data.actualizado).toLocaleString('es-MX', {
            timeZone: 'America/Mexico_City', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
          })} — desactualizados.
        </div>
      )}

      {semanas.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Semana NFL">
          {semanas.map(w => {
            const activo = semanaSel === w;
            const etiqueta = w < (semanaActual ?? w) ? 'anterior' : w === semanaActual ? 'actual' : 'siguiente';
            return (
              <button
                key={w}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setSemanaSel(w)}
                className="h-8 px-3 rounded-full text-[11px] font-bold"
                style={{
                  background: activo ? 'var(--br)' : 'var(--bg-card)',
                  color: activo ? 'var(--brI)' : 'var(--ink)',
                  border: `1px solid ${activo ? 'transparent' : 'var(--border)'}`,
                }}
              >
                Semana {w} · {etiqueta}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSoloFavoritos(s => !s)}
          disabled={!listo || favoritos.length === 0}
          className="h-9 px-3 rounded-full text-[11px] font-bold disabled:opacity-50"
          style={{
            background: soloFavoritos ? 'var(--rs)' : 'var(--bg-card)',
            color: soloFavoritos ? '#2B1D00' : 'var(--ink)',
            border: `1px solid ${soloFavoritos ? 'transparent' : 'var(--border)'}`,
          }}
          title={favoritos.length === 0 ? 'Toca la ☆ de un equipo para seguirlo' : 'Ver solo mis equipos'}
        >
          ★ Solo mis equipos ({favoritos.length})
        </button>
        <button
          type="button"
          onClick={refrescar}
          disabled={refrescando}
          className="h-9 px-3 rounded-full text-[11px] font-bold disabled:opacity-50"
          style={{ background: 'var(--ink)', color: 'var(--bg)' }}
        >
          {refrescando ? 'Actualizando…' : '↻ Actualizar'}
        </button>
        <Link href="/nfl/posiciones" className="text-[11px] font-bold underline ml-auto" style={{ color: 'var(--br)' }}>
          Posiciones AFC/NFC →
        </Link>
      </div>

      <p className="text-[10px]" style={{ color: 'var(--mut)' }}>
        Toca la ☆ de un equipo para seguirlo. Si tienes sesión, se guarda en tu cuenta; si no, en este dispositivo.
      </p>

      {cargando && !data ? (
        <p className="text-center py-12 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
          Cargando la semana NFL…
        </p>
      ) : error && !data ? (
        <div
          className="rounded-[14px] p-4 text-center"
          style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
        >
          <p className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>
            No se pudo cargar la semana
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
          {grupos.length === 0 ? (
            <p
              className="rounded-[14px] p-4 text-[12px]"
              style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}
            >
              No hay partidos para mostrar.
              {soloFavoritos ? ' No sigues a ningún equipo con partido esta semana.' : ''}
            </p>
          ) : (
            grupos.map(grupo => (
              <section key={grupo.key} aria-label={grupo.label}>
                <h2 className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--mut)' }}>
                  {grupo.label}
                </h2>
                <div className="space-y-2">
                  {grupo.partidos.map(partido => (
                    <TarjetaPartido
                      key={partido.id}
                      partido={partido}
                      favoritos={favoritos}
                      onToggleFavorito={toggleFavorito}
                      fresco={datosFrescos}
                    />
                  ))}
                </div>
              </section>
            ))
          )}

          {error && (
            <p className="text-[11px] text-center" style={{ color: 'var(--fl)' }}>
              No se pudo refrescar: {error}
            </p>
          )}

          <div
            className="rounded-[14px] p-3 text-[11px] leading-snug"
            style={{ background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--text-secondary)' }}
          >
            <p>
              Fuente: <strong style={{ color: 'var(--ink)' }}>ESPN</strong> · Temporada {data.temporada} · Semana {data.semana}.
              Los horarios están en hora de CDMX. Los marcadores en vivo se actualizan cada 30 segundos.
            </p>
            <p className="mt-1" style={{ color: 'var(--mut)' }}>
              Actualizado: {new Date(data.actualizado).toLocaleTimeString('es-MX', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit' })} (hora CDMX)
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <Link href="/nfl/cuadro" className="text-[12px] font-bold underline" style={{ color: 'var(--br)' }}>
              🏆 Cuadro de playoffs →
            </Link>
            <Link href="/nfl" className="text-[12px] font-bold underline" style={{ color: 'var(--br)' }}>
              ← Volver a Quiniela NFL
            </Link>
          </div>
        </>
      ) : null}
    </main>
  );
}
