import type { TipoBalon } from '@/lib/estadisticas';

const T = '#15120F';

const DIBUJOS: Record<TipoBalon, React.ReactNode> = {
  futbol: (
    <>
      <circle cx="12" cy="12" r="10.5" fill="#FFFDF9" stroke={T} strokeWidth="1.5" />
      <path d="M12 7.6l4.2 3-1.6 4.9H9.4l-1.6-4.9Z" fill={T} />
      <path d="M9.6 1.8 12 3.8l2.4-2ZM22 9.3l-2.8 1 .9 3.4 2.3-.7ZM18.9 19.6l-1.7-2.5-2.9 2 1 2.8ZM5.1 19.6l1.7-2.5 2.9 2-1 2.8ZM2 9.3l2.8 1-.9 3.4-2.3-.7Z" fill={T} />
      <path d="M12 7.6V3.8M16.2 10.6l3-.3M14.6 15.5l2.6 1.6M9.4 15.5l-2.6 1.6M7.8 10.6l-3-.3" stroke={T} strokeWidth="1.1" />
    </>
  ),
  americano: (
    <g transform="rotate(-35 12 12)">
      <path d="M1 12C4.5 5.8 8 4.5 12 4.5s7.5 1.3 11 7.5c-3.5 6.2-7 7.5-11 7.5S4.5 18.2 1 12Z" fill="#8B4A22" stroke={T} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M4.6 8.2q1.6 3.8 0 7.6M19.4 8.2q-1.6 3.8 0 7.6" fill="none" stroke="#FFFDF9" strokeWidth="1.2" />
      <path d="M8 12h8M9.5 10.2v3.6M12 10.2v3.6M14.5 10.2v3.6" stroke="#FFFDF9" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  ),
  basquetbol: (
    <>
      <circle cx="12" cy="12" r="10.5" fill="#F07A1A" stroke={T} strokeWidth="1.5" />
      <path d="M12 1.5v21M1.5 12h21M4.6 4.6c3.6 3.2 3.6 11.6 0 14.8M19.4 4.6c-3.6 3.2-3.6 11.6 0 14.8" fill="none" stroke={T} strokeWidth="1.3" />
    </>
  ),
  beisbol: (
    <>
      <circle cx="12" cy="12" r="10.5" fill="#FFFDF9" stroke={T} strokeWidth="1.5" />
      <path d="M5.5 3.8c4.2 4.4 4.2 12 0 16.4M18.5 3.8c-4.2 4.4-4.2 12 0 16.4" fill="none" stroke="#C4302B" strokeWidth="1.2" />
      <path d="M6.6 6.2l2.4-1M8.2 9.4l2.4-.5M8.6 12h2.4M8.2 14.6l2.4.5M6.6 17.8l2.4 1M17.4 6.2l-2.4-1M15.8 9.4l-2.4-.5M15.4 12H13M15.8 14.6l-2.4.5M17.4 17.8l-2.4 1" stroke="#C4302B" strokeWidth="1.1" strokeLinecap="round" />
    </>
  ),
  llanta: (
    <>
      <circle cx="12" cy="12" r="11" fill={T} />
      <circle cx="12" cy="12" r="8.4" fill="none" stroke="#E10600" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="6.2" fill="#D9D6D0" />
      <path d="M12 12V6.6M12 12l5.1-1.7M12 12l3.2 4.4M12 12l-3.2 4.4M12 12 6.9 10.3" stroke={T} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2" fill={T} />
      <circle cx="12" cy="12" r=".8" fill="#D9D6D0" />
    </>
  ),
};

/** Balón decorativo. `x`/`y` permiten anidarlo dentro de otro SVG. */
export default function BalonIcono({
  tipo, size = 20, x, y, className,
}: {
  tipo: TipoBalon;
  size?: number;
  x?: number;
  y?: number;
  className?: string;
}) {
  return (
    <svg width={size} height={size} x={x} y={y} viewBox="0 0 24 24" className={className} aria-hidden="true">
      {DIBUJOS[tipo]}
    </svg>
  );
}
