'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { obtenerUsuario } from '@/lib/sesion';
import { TEMPORADA_ACTIVA } from '@/lib/utils';
import BalonIcono from '@/components/ui/BalonIcono';

const T = '#15120F';

/* Iconos de la barra: mosaico de color con dibujo a todo color, del mismo estilo que el de Estadísticas. Dibujos originales. */
const pictos: Record<string, { color: string; lleno?: boolean; d: React.ReactNode }> = {
  // Tres barras que suben, cada una con su balón. `lleno`: el dibujo ocupa casi todo el mosaico.
  estadisticas: { color: '#123A5E', lleno: true, d: (<>
    <rect x="1.5" y="17" width="6" height="6" rx="1" fill="#3ED68B" />
    <rect x="9" y="13" width="6" height="10" rx="1" fill="#F6C24C" />
    <rect x="16.5" y="9" width="6" height="14" rx="1" fill="#4CC3E8" />
    <BalonIcono tipo="futbol" x={0.5} y={8.5} size={8} />
    <BalonIcono tipo="americano" x={7.5} y={3.5} size={9} />
    <BalonIcono tipo="basquetbol" x={15.5} y={0.5} size={8} />
  </>) },
  // Casa con un balón en la puerta.
  ranking: { color: '#8A1538', lleno: true, d: (<>
    <path d="M4.5 11h15v10a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 21Z" fill="#FFFDF9" />
    <path d="M16.2 3h3v5h-3Z" fill="#4CC3E8" />
    <path d="M12 1.6 1.7 10.4a1.1 1.1 0 0 0 .7 1.9h19.2a1.1 1.1 0 0 0 .7-1.9Z" fill="#F6C24C" />
    <BalonIcono tipo="futbol" x={7.5} y={12.6} size={9} />
  </>) },
  // Boleto de pronósticos: balón, renglones de marcador y lápiz.
  quiniela: { color: '#C2410C', lleno: true, d: (<>
    <rect x="2.5" y="1.5" width="17" height="21" rx="2.2" fill="#FFFDF9" />
    <BalonIcono tipo="futbol" x={6} y={3} size={10} />
    <path d="M5 15.2h5M12 15.2h4.5M5 18.2h5M12 18.2h2M5 21h5" stroke="#C2410C" strokeWidth="1.5" strokeLinecap="round" />
    <g transform="translate(17 16.8) rotate(45)" stroke={T} strokeWidth=".7" strokeLinejoin="round">
      <path d="M-2.1-7.6h4.2v2.2h-4.2Z" fill="#E2557A" />
      <path d="M-2.1-5.4h4.2v8h-4.2Z" fill="#F6C24C" />
      <path d="M-2.1 2.6h4.2L0 6.8Z" fill="#F2BC8D" />
      <path d="M-.9 5h1.8L0 6.8Z" fill={T} />
    </g>
  </>) },
  // Clasificación: oro, plata y bronce con su barra de puntos.
  tabla: { color: '#0E5A3C', lleno: true, d: (<>
    <rect x="1.5" y="2" width="21" height="20" rx="2.5" fill="#FFFDF9" />
    <circle cx="6" cy="6.6" r="2.3" fill="#F6B32C" />
    <circle cx="6" cy="12" r="2.3" fill="#A9B4BF" />
    <circle cx="6" cy="17.4" r="2.3" fill="#C9773A" />
    <rect x="10" y="5.2" width="10.5" height="2.8" rx="1.4" fill="#1FA968" />
    <rect x="10" y="10.6" width="8" height="2.8" rx="1.4" fill="#4CC3E8" />
    <rect x="10" y="16" width="5.5" height="2.8" rx="1.4" fill="#E2557A" />
  </>) },
  // Hoja de calendario con el balón en el día del partido.
  calendario: { color: '#0B7A96', lleno: true, d: (<>
    <rect x="2" y="3.5" width="20" height="19" rx="2.5" fill="#FFFDF9" />
    <path d="M2 9V6a2.5 2.5 0 0 1 2.5-2.5h15A2.5 2.5 0 0 1 22 6v3Z" fill="#E5484D" />
    <path d="M7.5 1.8v4M16.5 1.8v4" stroke={T} strokeWidth="1.9" strokeLinecap="round" />
    <BalonIcono tipo="futbol" x={6.5} y={10.2} size={11} />
  </>) },
  // Globo terráqueo (temporadas de selecciones).
  grupos: { color: '#123A5E', lleno: true, d: (<>
    <circle cx="12" cy="12" r="10.3" fill="#4CC3E8" />
    <path d="M4 6.5C6 4 8.5 2.3 11 2l1.5 2.5L10 7l1 2.5-3.5 2L4 10ZM14 9.5l4-2.5 3.5 1.5c.9 2.5.9 5-.3 7.5L18 19l-2.5-4L13 13ZM5 13.5l4 1 1.5 3-1.5 4C6.5 20.5 4 18 3 15Z" fill="#3ED68B" />
  </>) },
  // Jugador con su playera.
  perfil: { color: '#4B3A8C', lleno: true, d: (<>
    <path d="M2.5 23c.3-5.6 3-8.5 6.8-8.9h5.4c3.8.4 6.5 3.3 6.8 8.9Z" fill="#3ED68B" />
    <path d="M9 14.1h6L12 18Z" fill="#FFFDF9" />
    <path d="M9.8 11h4.4v3.2L12 16.6l-2.2-2.4Z" fill="#D99A6C" />
    <circle cx="12" cy="7.8" r="5" fill="#F2BC8D" />
    <path d="M6.6 8C6.3 4 8.7 1.5 12.2 1.5c3.4 0 5.6 2.4 5.2 6.5-1-.5-1.7-1.4-2-2.5-2.3 1.5-5.6 1.9-7.5 1.3-.3.5-.7 1-1.3 1.2Z" fill="#3A2416" />
  </>) },
  nfl: { color: '#5B2A12', d: (<path fillRule="evenodd" d="M12 3.5c-2.9 0-5.3 1.9-5.3 4.3v8.4c0 2.4 2.4 4.3 5.3 4.3s5.3-1.9 5.3-4.3V7.8c0-2.4-2.4-4.3-5.3-4.3Zm-3.2 4.2c0-1.4 1.3-2.5 3.2-2.5s3.2 1.1 3.2 2.5v8.6c0 1.4-1.3 2.5-3.2 2.5s-3.2-1.1-3.2-2.5V7.7Zm3.2-.8c-.4 0-.7.3-.7.7v9.2c0 .4.3.7.7.7s.7-.3.7-.7V7.6c0-.4-.3-.7-.7-.7Z" />) },
};

export default function Navbar() {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    obtenerUsuario().then(({ data }) => setLoggedIn(!!data.user));
  }, [pathname]);

  const links = [
    { href: loggedIn ? '/dashboard' : '/', label: 'Inicio', icon: 'ranking', match: ['/', '/dashboard'] },
    { href: '/predicciones', label: 'Predicciones', icon: 'quiniela', match: ['/predicciones'] },
    { href: '/nfl', label: 'NFL', icon: 'nfl', match: ['/nfl', '/admin/nfl'] },
    // En temporada de Liga MX su tabla va dentro de Estadísticas; /posiciones sigue abriendo por dirección.
    ...(TEMPORADA_ACTIVA === 'ligamx2026' ? [] : [{ href: '/grupos', label: 'Grupos', icon: 'grupos', match: ['/grupos', '/bracket'] }]),
    { href: '/estadisticas', label: 'Estadísticas', icon: 'estadisticas', match: ['/estadisticas', '/posiciones', '/posiciones-lmx'] },
    { href: '/tabla', label: 'Tabla', icon: 'tabla', match: ['/tabla'] },
    { href: '/calendario', label: 'Calendario', icon: 'calendario', match: ['/calendario'] },
    { href: '/perfil', label: 'Perfil', icon: 'perfil', match: ['/perfil', '/login', '/reset-password', '/admin', '/instrucciones'] },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 border-t"
      style={{ background: 'var(--nav-bg)', borderColor: 'var(--ln)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' }}
    >
      <div className="flex max-w-xl mx-auto" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {links.map(({ href, label, icon, match }) => {
          const active = match.includes(pathname);
          return (
            <Link key={label} href={href}
              aria-current={active ? 'page' : undefined}
              className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1 pt-2 pb-2 min-h-[60px]"
            >
              <span
                className="flex items-center justify-center rounded-[9px] transition-transform duration-200"
                style={{
                  width: 32, height: 32, background: icon === 'nfl' ? 'transparent' : pictos[icon].color, color: '#fff',
                  boxShadow: active ? '0 0 0 2px var(--sf), 0 0 0 4px var(--ink)' : 'none',
                  transform: active ? 'scale(1.06)' : 'none',
                }}
              >
                {icon === 'nfl' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/icons/nfl-escudo-v1.png" alt="" width={22} height={22} style={{ width: 22, height: 22, objectFit: 'contain', display: 'block' }} />
                ) : (
                  <svg width={pictos[icon].lleno ? 30 : 22} height={pictos[icon].lleno ? 30 : 22} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    {pictos[icon].d}
                  </svg>
                )}
              </span>
              {/* Condensada y sin mayúsculas: con 7 pestañas, «Predicciones» y «Estadísticas» caben en 360 px. */}
              <span className="font-display leading-none whitespace-nowrap"
                style={{ fontSize: 'clamp(9.5px, 2.95vw, 12.5px)', textTransform: 'none', letterSpacing: '-0.01em', color: active ? 'var(--ink)' : 'var(--mut)', fontWeight: active ? 700 : 600 }}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
