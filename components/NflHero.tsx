'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { MetrinFigura } from '@/components/ui/Metrin';
import { NFL_CUOTA, NFL_TOTAL_PARTIDOS } from '@/lib/nfl';

export interface PozoNfl {
  total_mxn: number;
  participantes: number;
  estado: string;
  ganador_nombre: string | null;
}

export type EstadoCarga = 'cargando' | 'cargado' | 'error';

interface Props {
  pozo: PozoNfl | null;
  estado: EstadoCarga;
  onReintentar: () => void;
  sinSesion: boolean;
}

/** Parallax (scroll + puntero/inclinación): solo actualiza variables CSS dentro de un rAF. */
function useParallax() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let x = 0;
    let y = 0;
    let raf = 0;
    const pintar = () => {
      raf = 0;
      el.style.setProperty('--px', x.toFixed(3));
      el.style.setProperty('--py', y.toFixed(3));
      el.style.setProperty('--sy', String(Math.min(window.scrollY, 600)));
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(pintar);
    };
    const limitar = (n: number) => Math.max(-1, Math.min(1, n));
    const puntero = (e: PointerEvent) => {
      x = limitar((e.clientX / window.innerWidth) * 2 - 1);
      y = limitar((e.clientY / window.innerHeight) * 2 - 1);
      pedir();
    };
    const inclinacion = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      x = limitar(e.gamma / 30);
      y = limitar((e.beta - 45) / 30);
      pedir();
    };
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('pointermove', puntero, { passive: true });
    window.addEventListener('deviceorientation', inclinacion);
    return () => {
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('pointermove', puntero);
      window.removeEventListener('deviceorientation', inclinacion);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

/** Confeti dorado ligero; se detiene fuera de pantalla o con la pestaña oculta. */
function Confeti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colores = ['#F2B632', '#FFE08A', '#C8901A', '#FFF4CF'];
    let ancho = 0;
    let alto = 0;
    const medir = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = canvas.clientWidth;
      alto = canvas.clientHeight;
      canvas.width = ancho * dpr;
      canvas.height = alto * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    medir();
    const piezas = Array.from({ length: 48 }, (_, i) => ({
      x: Math.random() * ancho,
      y: Math.random() * alto,
      v: 0.3 + Math.random() * 0.7,
      g: Math.random() * Math.PI,
      t: 3 + Math.random() * 4,
      c: colores[i % colores.length],
    }));
    let raf = 0;
    let visible = true;
    const cuadro = () => {
      ctx.clearRect(0, 0, ancho, alto);
      for (const p of piezas) {
        p.y += p.v;
        p.g += 0.04;
        p.x += Math.sin(p.g) * 0.4;
        if (p.y > alto + 8) {
          p.y = -8;
          p.x = Math.random() * ancho;
        }
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x, p.y, p.t, p.t * 0.55 * Math.abs(Math.cos(p.g)) + 1);
      }
      raf = requestAnimationFrame(cuadro);
    };
    const sincronizar = () => {
      cancelAnimationFrame(raf);
      if (visible && !document.hidden) raf = requestAnimationFrame(cuadro);
    };
    const observador = new IntersectionObserver(([entrada]) => {
      visible = entrada.isIntersecting;
      sincronizar();
    });
    observador.observe(canvas);
    document.addEventListener('visibilitychange', sincronizar);
    window.addEventListener('resize', medir);
    return () => {
      cancelAnimationFrame(raf);
      observador.disconnect();
      document.removeEventListener('visibilitychange', sincronizar);
      window.removeEventListener('resize', medir);
    };
  }, []);
  return <canvas ref={ref} className="nfl-confeti" aria-hidden="true" />;
}

export default function NflHero({ pozo, estado, onReintentar, sinSesion }: Props) {
  const ref = useParallax();
  const cargando = estado === 'cargando';
  // El texto transparente conserva el tamaño del contenido final.
  const esqueleto = cargando
    ? 'inline-block rounded-[6px] bg-white/15 !text-transparent select-none animate-pulse motion-reduce:animate-none'
    : undefined;

  return (
    <header ref={ref} className="nfl-hero">
      <div className="nfl-capa nfl-cielo" aria-hidden="true" />
      <div className="nfl-capa nfl-torres" aria-hidden="true">
        {['nfl-torre-i', 'nfl-torre-d'].map(lado => (
          <div key={lado} className={`nfl-torre ${lado}`}>
            <div className="nfl-haz" />
            <div className="nfl-focos" />
            <div className="nfl-poste" />
          </div>
        ))}
      </div>
      <div className="nfl-capa nfl-gradas" aria-hidden="true" />
      <div className="nfl-capa nfl-campo" aria-hidden="true">
        <div className="nfl-cesped" />
      </div>
      <div className="nfl-velo" aria-hidden="true" />
      <Confeti />

      <div className="px-4 pt-5 text-center">
        <h1 className="font-display" style={{ fontSize: 'clamp(34px, 11vw, 46px)', lineHeight: 0.95, textShadow: '0 3px 14px #000' }}>
          <span className="block">NFL Playoffs</span>
          <span className="block" style={{ color: '#F2B632' }}>2026-27</span>
        </h1>
        <p className="text-[12px] mt-1.5 font-semibold" style={{ color: '#D9DCE5' }}>
          {NFL_TOTAL_PARTIDOS} partidos · ${NFL_CUOTA} entrada · Campeón +5
        </p>
      </div>

      <div className="nfl-escena" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="nfl-anillo" src="/assets/anillo-super-bowl-v2.webp" alt="" width={124} height={124} />
        <div className="nfl-balon" />
        <div className="nfl-trofeo" />
        <div className="nfl-metrin">
          <MetrinFigura accion="ovoide" size={74} />
        </div>
      </div>

      <div className="px-3 pb-3 space-y-2">
        <div className="rounded-[14px] px-4 py-3" style={{ background: 'rgba(7,9,13,.78)', border: '1px solid rgba(242,182,50,.55)' }} aria-busy={cargando}>
          {cargando && <p className="sr-only" role="status">Cargando pozo…</p>}
          {estado === 'error' ? (
            <div role="alert" className="min-h-[92px] flex flex-col items-center justify-center gap-1">
              <p className="text-[13px] font-semibold">No se pudo cargar el pozo</p>
              <button type="button" onClick={onReintentar} className="nfl-cta px-5">Reintentar</button>
            </div>
          ) : (
          <div aria-hidden={cargando || undefined}>
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider" style={{ color: '#C9CDD8' }}>Pozo acumulado</p>
              <p className="font-display" style={{ fontSize: 46, lineHeight: 1, color: '#F2B632' }}>
                <span className={esqueleto}>{cargando ? '$000' : pozo ? `$${pozo.total_mxn.toLocaleString('es-MX')}` : '$—'}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider" style={{ color: '#C9CDD8' }}>Participantes</p>
              <p className="font-display" style={{ fontSize: 24 }}>
                <span className={esqueleto}>{cargando ? '0' : pozo ? pozo.participantes : '—'} pagados</span>
              </p>
            </div>
          </div>
          <p className="text-[11px] mt-1" style={{ color: '#C9CDD8' }}>
            <span className={esqueleto}>{pozo?.estado === 'cerrado' ? 'Pozo cerrado' : 'Inscripciones abiertas · confirma tu pago con Jose'}</span>
          </p>
          {pozo?.ganador_nombre && (
            <p className="text-[12px] mt-1 font-bold" style={{ color: '#F2B632' }}>🏆 Ganador del pozo: {pozo.ganador_nombre}</p>
          )}
          </div>
          )}
        </div>

        {sinSesion && (
          <Link href="/login" className="nfl-ancla">Inicia sesión para pronosticar</Link>
        )}
        <Link href="/nfl/tabla" className="nfl-cta">📊 Ver tabla completa por partido</Link>
        <nav aria-label="Secciones" className="grid grid-cols-2 gap-2">
          <a href="#partidos" className="nfl-ancla">Partidos</a>
          <a href="#pronosticos" className="nfl-ancla">Pronósticos</a>
          <a href="#ranking" className="nfl-ancla">Ranking</a>
          <a href="#siembra" className="nfl-ancla">Siembra</a>
        </nav>
      </div>
    </header>
  );
}
