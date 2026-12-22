'use client';

import { useEffect, useState } from 'react';
import { formatearFechaCDMX } from '@/lib/utils';
import { NFL_RANGOS } from '@/lib/nfl';
import { useNflFavoritos } from '@/lib/useNflFavoritos';

type EstadoPartido = 'pendiente' | 'en_curso' | 'finalizado';

interface PartidoNfl {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  fecha_hora: string;
  estado: EstadoPartido;
  clasificado: string | null;
  logo_local: string | null;
  logo_visitante: string | null;
}

interface PrediccionNfl {
  id: string;
  partido_id: string;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
  puntos_ganados: number | null;
}

interface Draft {
  ganador: string;
  rango: string;
}

interface JuegoCardProps {
  partido: PartidoNfl;
  faseId: string;
  faseLabel: string;
  faseColor: string;
  indice: number;
  total: number;
  draft: Draft;
  prediccion: PrediccionNfl | null;
  bloqueado: boolean;
  equiposListos: boolean;
  onDraft: (partidoId: string, draft: Draft) => void;
}

const esPorDefinir = (nombre: string) => nombre.toLowerCase().startsWith('por definir');

function EquipoBtn({
  nombre,
  activo,
  bloqueado,
  onClick,
  logo,
}: {
  nombre: string;
  activo: boolean;
  bloqueado: boolean;
  onClick: () => void;
  logo?: string | null;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={bloqueado}
      className={`flex items-center gap-2 rounded-[12px] px-3 py-2 text-[13px] font-semibold transition-all shrink-0 ${
        activo ? 'shadow-[0_4px_12px_rgba(0,0,0,0.15)]' : 'hover:shadow-[0_2px_8px_rgba(0,0,0,0.1)]'
      } ${bloqueado ? 'opacity-70 cursor-not-allowed' : ''}`}
      style={{
        background: activo ? 'var(--ink)' : 'var(--bg-card)',
        color: activo ? 'var(--bg)' : 'var(--ink)',
        border: `2px solid ${activo ? 'var(--ink)' : 'var(--ln)'}`,
      }}
    >
      {logo && <img src={logo} alt="" width={20} height={20} className="object-contain" loading="lazy" />}
      <span>{nombre}</span>
    </button>
  );
}

function RangoBtn({ valor, activo, bloqueado, onClick }: { valor: string; activo: boolean; bloqueado: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={bloqueado}
      className="flex-1 rounded-[10px] px-3 py-2 text-[12px] font-bold transition-all"
      style={{
        background: activo ? 'var(--ink)' : 'var(--bg-card)',
        color: activo ? 'var(--bg)' : 'var(--ink)',
        border: `2px solid ${activo ? 'var(--ink)' : 'var(--ln)'}`,
      }}
    >
      {valor}
    </button>
  );
}

export function JuegoCard({
  partido,
  faseId,
  faseLabel,
  faseColor,
  indice,
  total,
  draft,
  prediccion,
  bloqueado,
  equiposListos,
  onDraft,
}: JuegoCardProps) {
  const { favoritos, toggleFavorito } = useNflFavoritos();
  const [draftLocal, setDraftLocal] = useState<Draft>(draft);
  const [puntosDesglose, setPuntosDesglose] = useState<{ ganador: number; rango: number; total: number } | null>(null);

  const esFav =
    favoritos.includes(partido.equipo_local) || favoritos.includes(partido.equipo_visitante);
  const esFinal = partido.estado === 'finalizado';
  const esEnCurso = partido.estado === 'en_curso';

  useEffect(() => {
    setDraftLocal(draft);
  }, [draft]);

  useEffect(() => {
    if (prediccion?.puntos_ganados != null) {
      // Desglose de puntos: 1 por ganador (solo si tu equipo ganó) + 1 por rango
      // (solo si además tu equipo ganó y acertaste el rango). El servidor ya
      // asentó el total; aquí solo lo distribuimos para la vista.
      const ganadorAcierto = prediccion.clasificado_pred === partido.clasificado;
      const rangoAcierto =
        ganadorAcierto &&
        prediccion.como_termina_pred != null &&
        getRangoDeDiferencia(partido.goles_local, partido.goles_visitante) === prediccion.como_termina_pred;
      const ganadorPts = ganadorAcierto && partido.goles_local != null ? 1 : 0;
      const rangoPts = rangoAcierto ? 1 : 0;
      setPuntosDesglose({
        ganador: ganadorPts,
        rango: rangoPts,
        total: ganadorPts + rangoPts,
      });
    }
  }, [prediccion, partido]);

  const handleGanador = (equipo: string) => {
    if (bloqueado) return;
    const nuevo: Draft = { ...draftLocal, ganador: equipo };
    setDraftLocal(nuevo);
    onDraft(partido.id, nuevo);
  };

  const handleRango = (rango: string) => {
    if (bloqueado) return;
    const nuevo: Draft = { ...draftLocal, rango };
    setDraftLocal(nuevo);
    onDraft(partido.id, nuevo);
  };

  const estadoTexto = esFinal
    ? 'FINAL'
    : esEnCurso
      ? 'EN VIVO'
      : bloqueado
        ? 'CERRADO'
        : 'ABIERTO';
  const estadoColor = esFinal
    ? 'var(--ex)'
    : esEnCurso
      ? 'var(--fl)'
      : bloqueado
        ? 'var(--mut)'
        : 'var(--ex)';

  const sinEquipos =
    !partido.equipo_local ||
    esPorDefinir(partido.equipo_local) ||
    !partido.equipo_visitante ||
    esPorDefinir(partido.equipo_visitante);

  return (
    <div
      className="rounded-[16px] p-3"
      style={{
        background: 'var(--sf)',
        border: `2px solid ${esFav ? 'var(--rs)' : 'var(--ln)'}`,
        borderLeft: `4px solid ${faseColor}`,
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold shrink-0"
            style={{ background: faseColor, color: '#fff' }}
          >
            {faseLabel} #{indice + 1}/{total}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--mut)' }}>
            {formatearFechaCDMX(partido.fecha_hora)}
          </span>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold shrink-0"
          style={{ background: estadoColor, color: '#fff' }}
        >
          {estadoTexto}
        </span>
      </div>

      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1 min-w-0 flex flex-col items-end">
          {partido.logo_local && !esPorDefinir(partido.equipo_local) && (
            <EquipoBtn
              nombre={partido.equipo_local}
              activo={draftLocal.ganador === partido.equipo_local}
              bloqueado={bloqueado}
              onClick={() => handleGanador(partido.equipo_local)}
              logo={partido.logo_local}
            />
          )}
          {(!partido.logo_local || esPorDefinir(partido.equipo_local)) && (
            <div className="w-full text-right text-[12px]" style={{ color: 'var(--mut)' }}>
              Por definir
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px]" style={{ color: 'var(--mut)' }}>vs</span>
        </div>

        <div className="flex-1 min-w-0 flex flex-col items-start">
          {partido.logo_visitante && !esPorDefinir(partido.equipo_visitante) && (
            <EquipoBtn
              nombre={partido.equipo_visitante}
              activo={draftLocal.ganador === partido.equipo_visitante}
              bloqueado={bloqueado}
              onClick={() => handleGanador(partido.equipo_visitante)}
              logo={partido.logo_visitante}
            />
          )}
          {(!partido.logo_visitante || esPorDefinir(partido.equipo_visitante)) && (
            <div className="w-full text-left text-[12px]" style={{ color: 'var(--mut)' }}>
              Por definir
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-2">
        {NFL_RANGOS.map(r => (
          <RangoBtn
            key={r}
            valor={r}
            activo={draftLocal.rango === r}
            bloqueado={bloqueado}
            onClick={() => handleRango(r)}
          />
        ))}
      </div>

      {esEnCurso && (
        <div className="rounded-[10px] px-3 py-2 text-[11px] font-semibold text-center mb-2" style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)', color: 'var(--ex)' }}>
          🏈 En vivo: {partido.goles_local ?? 0} - {partido.goles_visitante ?? 0}
        </div>
      )}

      {(esFinal || prediccion?.puntos_ganados != null) && (
        <div className="rounded-[10px] px-3 py-2 text-[11px] font-semibold" style={{ background: 'var(--bg-card)', border: '1px solid var(--ln)' }}>
          <div className="flex items-center justify-between">
            <span style={{ color: 'var(--ink)' }}>
              Resultado: {partido.goles_local ?? 0} - {partido.goles_visitante ?? 0} · FINAL
            </span>
            <span className="font-bold" style={{ color: 'var(--ex)' }}>
              {puntosDesglose
                ? `+${puntosDesglose.total} (ganador ${puntosDesglose.ganador} · rango ${puntosDesglose.rango})`
                : prediccion?.puntos_ganados != null
                  ? `+${prediccion.puntos_ganados}`
                  : ''}
            </span>
          </div>
        </div>
      )}

      {sinEquipos ? (
        <p className="text-[11px] text-center" style={{ color: 'var(--mut)' }}>
          ⚠️ Equipos por definir — el admin los publica antes de pronosticar
        </p>
      ) : !bloqueado ? (
        <button
          type="button"
          onClick={() => toggleFavorito(partido.equipo_local)}
          aria-pressed={favoritos.includes(partido.equipo_local)}
          className="w-6 h-6 rounded-full text-center text-[15px]"
          style={{ background: 'transparent', border: 'none', color: favoritos.includes(partido.equipo_local) ? 'var(--rs)' : 'var(--mut)' }}
          title="Seguir equipo"
        >
          {favoritos.includes(partido.equipo_local) ? '★' : '☆'}
        </button>
      ) : null}
    </div>
  );
}

/** Diferencia de puntos para saber en qué rango cayó el marcador final. */
function getRangoDeDiferencia(local: number | null, visitante: number | null): string | null {
  if (local == null || visitante == null) return null;
  const dif = Math.abs(local - visitante);
  if (dif >= 1 && dif <= 7) return '1-7';
  if (dif >= 8 && dif <= 14) return '8-14';
  if (dif >= 15) return '15+';
  return null;
}