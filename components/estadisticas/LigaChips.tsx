'use client';

import { useEffect, useRef } from 'react';
import BalonIcono from '@/components/ui/BalonIcono';
import { LIGAS, type LigaId } from '@/lib/estadisticas';

export default function LigaChips({ activa, onElegir }: { activa: LigaId; onElegir: (id: LigaId) => void }) {
  const carril = useRef<HTMLDivElement>(null);
  const chips = useRef<Partial<Record<LigaId, HTMLButtonElement | null>>>({});

  // Centra el chip activo moviendo solo el carril (no la página).
  useEffect(() => {
    const caja = carril.current;
    const chip = chips.current[activa];
    if (!caja || !chip) return;
    const c = caja.getBoundingClientRect();
    const b = chip.getBoundingClientRect();
    caja.scrollTo({ left: caja.scrollLeft + (b.left - c.left) - (c.width - b.width) / 2 });
  }, [activa]);

  const teclas = (ev: React.KeyboardEvent) => {
    const i = LIGAS.findIndex(l => l.id === activa);
    const n = LIGAS.length;
    const destino = ({ ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 } as Record<string, number>)[ev.key];
    if (destino === undefined) return;
    ev.preventDefault();
    const id = LIGAS[destino].id;
    onElegir(id);
    chips.current[id]?.focus({ preventScroll: true });
  };

  return (
    <div ref={carril} role="tablist" aria-label="Liga" onKeyDown={teclas}
      className="flex gap-2 overflow-x-auto -mx-3 px-3 py-1.5">
      {LIGAS.map(l => {
        const activo = l.id === activa;
        return (
          <button
            key={l.id}
            ref={el => { chips.current[l.id] = el; }}
            type="button"
            role="tab"
            id={`tab-${l.id}`}
            aria-selected={activo}
            aria-controls="panel-estadisticas"
            tabIndex={activo ? 0 : -1}
            onClick={() => onElegir(l.id)}
            className="flex items-center gap-1.5 shrink-0 h-10 pl-2 pr-3 rounded-full text-[13px] font-bold whitespace-nowrap"
            style={{
              background: activo ? 'var(--br)' : 'var(--sf)',
              color: activo ? 'var(--brI)' : 'var(--ink)',
              border: `1.5px solid ${activo ? 'var(--br)' : 'var(--ln)'}`,
            }}
          >
            <BalonIcono tipo={l.icono} size={20} />
            {l.nombre}
          </button>
        );
      })}
    </div>
  );
}
