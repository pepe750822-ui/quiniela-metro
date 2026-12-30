'use client';

import { useState, type ReactNode } from 'react';

interface Props {
  /** También es el ancla: /nfl#id abre y muestra esta fila. */
  id: string;
  titulo: string;
  detalle: ReactNode;
  abierto: boolean;
  onAlternar: () => void;
  children: ReactNode;
}

/**
 * Fila que se abre al tocarla. El contenido se monta la primera vez que se abre
 * y después solo se oculta, para no perder lo que el jugador haya elegido.
 */
export default function NflPlegable({ id, titulo, detalle, abierto, onAlternar, children }: Props) {
  const [montado, setMontado] = useState(abierto);
  if (abierto && !montado) setMontado(true);

  return (
    <div id={id} className="nfl-plegable">
      <h2>
        <button type="button" aria-expanded={abierto} aria-controls={`${id}-panel`} onClick={onAlternar} className="nfl-fila">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold" style={{ color: 'var(--ink)' }}>{titulo}</span>
            <span className="block text-[12px]" style={{ color: 'var(--mut)' }}>{detalle}</span>
          </span>
          <svg className="nfl-flecha" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h2>
      <div id={`${id}-panel`} hidden={!abierto}>
        {montado && <div className="pt-2">{children}</div>}
      </div>
    </div>
  );
}
