'use client';

import { formatearFechaCDMX } from '@/lib/utils';
import { NFL_RANGOS } from '@/lib/nfl';
import { calcularPuntosNfl } from '@/lib/nflPuntos';

export interface PartidoNfl {
  id: string;
  grupo: string | null;
  equipo_local: string;
  equipo_visitante: string;
  goles_local: number | null;
  goles_visitante: number | null;
  fecha_hora: string;
  estado: 'pendiente' | 'en_curso' | 'finalizado';
  clasificado: string | null;
  logo_local?: string | null;
  logo_visitante?: string | null;
}

export interface PrediccionNfl {
  id: string;
  partido_id: string;
  clasificado_pred: string | null;
  como_termina_pred: string | null;
}

export interface DraftNfl {
  ganador: string;
  rango: string;
}

export const esPorDefinir = (nombre: string) => !nombre || nombre.toLowerCase().startsWith('por definir');

/** Nombre corto: "San Francisco 49ers" → "49ers". */
export const nombreCortoNfl = (nombre: string) => nombre.trim().split(' ').pop() ?? nombre;

/** Escudo del equipo; sin logo muestra un círculo con sus iniciales. */
export function NflEscudo({ nombre, logo, size = 32 }: { nombre: string; logo?: string | null; size?: number }) {
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt={nombre} width={size} height={size} className="object-contain shrink-0" style={{ width: size, height: size }} loading="lazy" />;
  }
  return (
    <span
      role="img"
      aria-label={nombre}
      className="inline-flex items-center justify-center rounded-full font-bold shrink-0"
      style={{ width: size, height: size, background: 'var(--sf2)', color: 'var(--ink)', fontSize: Math.max(11, size * 0.32) }}
    >
      {esPorDefinir(nombre) ? '?' : nombreCortoNfl(nombre).slice(0, 2).toUpperCase()}
    </span>
  );
}

interface Props {
  partido: PartidoNfl;
  titulo: string;
  color: string;
  draft: DraftNfl;
  prediccion: PrediccionNfl | null;
  bloqueado: boolean;
  /** Sin sesión o sin datos propios: no se puede elegir, pero el partido sigue abierto. */
  soloLectura: boolean;
  logoLocal: string | null;
  logoVisitante: string | null;
  favorito: boolean;
  /** Sin esta función no se muestra la estrella. */
  onFavorito?: () => void;
  onDraft: (partidoId: string, draft: DraftNfl) => void;
  /** El marcador es supuesto («Si acabara hoy»), no un resultado real. */
  supuesto?: boolean;
  /** Solo en el Super Bowl terminado: puntos del campeón, aparte de los del partido. */
  campeon?: { equipo: string; puntos: number };
}

export function JuegoCard({
  partido, titulo, color, draft, prediccion, bloqueado, soloLectura, logoLocal, logoVisitante, favorito, onFavorito, onDraft, supuesto = false, campeon,
}: Props) {
  const finalizado = partido.estado === 'finalizado';
  const enCurso = partido.estado === 'en_curso';
  const sinEquipos = esPorDefinir(partido.equipo_local) || esPorDefinir(partido.equipo_visitante);
  const deshabilitado = bloqueado || soloLectura || sinEquipos;
  const puntos = finalizado && prediccion ? calcularPuntosNfl(partido, prediccion) : null;
  const estado = finalizado ? (supuesto ? 'SUPUESTO' : 'FINAL') : enCurso ? 'EN VIVO' : bloqueado ? 'CERRADO' : sinEquipos ? 'POR DEFINIR' : 'ABIERTO';

  const equipos = [
    { nombre: partido.equipo_local, logo: partido.logo_local || logoLocal },
    { nombre: partido.equipo_visitante, logo: partido.logo_visitante || logoVisitante },
  ];

  return (
    <div
      data-testid={`nfl-game-${partido.id}`}
      className="rounded-[14px] p-3"
      style={{ background: 'var(--sf)', border: `1px solid ${favorito ? 'var(--rs)' : 'var(--ln)'}`, borderLeft: `4px solid ${color}` }}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-[11px] min-w-0" style={{ color: 'var(--mut)' }}>
          <strong style={{ color: 'var(--ink)' }}>{titulo}</strong> · {formatearFechaCDMX(partido.fecha_hora)}
        </p>
        <div className="flex items-center gap-1 shrink-0">
          {!sinEquipos && onFavorito && (
            <button
              type="button"
              onClick={onFavorito}
              aria-pressed={favorito}
              aria-label={`Seguir a ${partido.equipo_local}`}
              className="w-8 h-8 text-[16px]"
              style={{ color: favorito ? 'var(--rs)' : 'var(--mut)' }}
            >
              {favorito ? '★' : '☆'}
            </button>
          )}
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-bold"
            style={{ background: enCurso ? 'var(--fl)' : 'var(--sf2)', color: enCurso ? 'var(--bg)' : 'var(--ink)' }}
          >
            {estado}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {equipos.map((e, i) => {
          const activo = !sinEquipos && draft.ganador === e.nombre;
          return (
            <button
              key={i}
              type="button"
              disabled={deshabilitado}
              aria-pressed={activo}
              onClick={() => onDraft(partido.id, { ...draft, ganador: e.nombre })}
              className="min-h-[64px] min-w-0 flex flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-2 disabled:cursor-not-allowed"
              style={{
                background: activo ? 'var(--ink)' : 'var(--sf)',
                color: activo ? 'var(--bg)' : 'var(--ink)',
                border: `2px solid ${activo ? 'var(--ink)' : 'var(--ln)'}`,
                opacity: deshabilitado && !activo ? 0.65 : 1,
              }}
            >
              <NflEscudo nombre={e.nombre} logo={esPorDefinir(e.nombre) ? null : e.logo} size={34} />
              <span className="text-[12px] font-bold truncate max-w-full">
                {esPorDefinir(e.nombre) ? 'Por definir' : nombreCortoNfl(e.nombre)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2 mt-2">
        {NFL_RANGOS.map(r => {
          const activo = draft.rango === r;
          return (
            <button
              key={r}
              type="button"
              disabled={deshabilitado}
              aria-pressed={activo}
              onClick={() => onDraft(partido.id, { ...draft, rango: r })}
              className="min-h-[44px] rounded-[10px] text-[13px] font-bold"
              style={{
                background: activo ? 'var(--ink)' : 'var(--sf)',
                color: activo ? 'var(--bg)' : 'var(--ink)',
                border: `2px solid ${activo ? 'var(--ink)' : 'var(--ln)'}`,
                opacity: deshabilitado && !activo ? 0.65 : 1,
              }}
            >
              {r}
            </button>
          );
        })}
      </div>

      {(finalizado || enCurso) && (
        <div className="mt-2 rounded-[10px] px-3 py-2 text-[12px] font-semibold flex flex-wrap justify-between gap-1" style={{ background: 'var(--sf2)', color: 'var(--ink)' }}>
          <span>
            {finalizado ? (supuesto ? 'Supuesto' : 'Final') : 'En vivo'}: {partido.goles_local ?? 0} - {partido.goles_visitante ?? 0}
          </span>
          {finalizado && (
            <span style={{ color: 'var(--ex)' }}>
              {campeon && 'Partido '}{puntos ? `+${puntos.total} (ganador ${puntos.ganadorPts} · rango ${puntos.rangoPts})` : 'Sin pronóstico'}
            </span>
          )}
          {finalizado && campeon && (
            <span className="flex w-full justify-between gap-1 pt-1" style={{ borderTop: '1px solid var(--ln)' }}>
              <span>Campeón: {nombreCortoNfl(campeon.equipo)}</span>
              <span style={{ color: campeon.puntos > 0 ? 'var(--ex)' : 'var(--mut)' }}>
                {campeon.puntos > 0 ? `+${campeon.puntos}` : '0'}
              </span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
