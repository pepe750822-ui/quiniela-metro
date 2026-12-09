import type { CSSProperties } from 'react';
import { getEtiquetaChip, getLigaPartido, getMarcadorUrl, type PartidoLigaInfo } from '@/lib/liga';

interface Props {
  partido: PartidoLigaInfo;
  className?: string;
  style?: CSSProperties;
}

/** Chip con la liga del partido; abre el marcador en vivo de Google en otra pestaña. */
export default function LigaLink({ partido, className = '', style }: Props) {
  const liga = getLigaPartido(partido);
  return (
    <a
      href={getMarcadorUrl(partido)}
      target="_blank"
      rel="noopener noreferrer"
      title="Ver marcador en vivo"
      aria-label={`${liga}: ver marcador en vivo de ${partido.equipo_local} vs ${partido.equipo_visitante}`}
      onClick={e => e.stopPropagation()}
      className={`text-[12px] font-semibold px-1.5 py-0.5 rounded-[6px] min-w-0 max-w-full inline-flex items-center gap-1 ${className}`}
      style={{ border: '1px solid var(--ln)', color: 'var(--ink2)', ...style }}
    >
      <span className="truncate">{getEtiquetaChip(partido)}</span>
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
        <path d="M3 7l4-4M3.5 3H7v3.5" />
      </svg>
    </a>
  );
}
