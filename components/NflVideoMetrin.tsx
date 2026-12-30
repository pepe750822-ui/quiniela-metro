'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Datos del video vigente: para publicar un corte nuevo basta cambiar esta constante. */
const VIDEO_NFL = {
  src: '/videos/metrin-nfl-semana-16-30dic.mp4',
  poster: '/videos/metrin-nfl-semana-16-30dic-poster.jpg',
  fecha: '30 dic 2026',
  semana: 'Semana 16',
  duracion: '1:35',
  nota: 'Semana 16 completa, al corte del 30 dic. Provisional hasta la Semana 18. Fuentes: NFL.com y CBS Sports.',
  resumen: [
    { titulo: 'Resultado de la semana', texto: 'Bills 24-20 Broncos; Bills sigue como número 1 de la AFC.' },
    { titulo: 'Ya clasificados', texto: 'Bills 13-2, Broncos 11-4, Jaguars 11-4, 49ers 13-2, Bears 12-3, Panthers 9-6 y Lions 12-3.' },
    { titulo: 'Cruces AFC', texto: 'Broncos-Patriots, Jaguars-Steelers y Bengals-Chiefs. Bills descansa.' },
    { titulo: 'Cruces NFC', texto: 'Bears-Seahawks, Panthers-Vikings y Giants-Lions. 49ers descansa.' },
    { titulo: 'En la pelea, fuera de zona', texto: 'Browns, Packers, Rams y Commanders. Otros 14 equipos están eliminados.' },
    { titulo: 'Cierre', texto: 'Entrada $100, tu campeón del Super Bowl vale +5, quiniela.cyberedumx.com.' },
  ],
};

type VideoIphone = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const reloj = (segundos: number) => `${Math.floor(segundos / 60)}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;

const botonBarra = 'h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-[10px] disabled:opacity-40';
const estiloBoton = { background: 'var(--sf)', border: '1px solid var(--ln)', color: 'var(--ink)' };

function Icono({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Video vertical de Metrín. Sin autoplay; la barra va debajo para no tapar los subtítulos. */
export default function NflVideoMetrin() {
  const ref = useRef<VideoIphone>(null);
  const [iniciado, setIniciado] = useState(false);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [duracion, setDuracion] = useState<number | null>(null);
  const [silenciado, setSilenciado] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [error, setError] = useState('');

  // Controles nativos solo en pantalla completa.
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const cambio = () => { video.controls = document.fullscreenElement === video; };
    const entra = () => { video.controls = true; };
    const sale = () => { video.controls = false; };
    document.addEventListener('fullscreenchange', cambio);
    video.addEventListener('webkitbeginfullscreen', entra);
    video.addEventListener('webkitendfullscreen', sale);
    return () => {
      document.removeEventListener('fullscreenchange', cambio);
      video.removeEventListener('webkitbeginfullscreen', entra);
      video.removeEventListener('webkitendfullscreen', sale);
    };
  }, []);

  const fallo = () => {
    setEsperando(false);
    setError('No se pudo cargar el video.');
  };

  const alternar = async () => {
    const video = ref.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    setError('');
    if (video.error || video.networkState === video.NETWORK_NO_SOURCE) video.load();
    try {
      await video.play();
    } catch (e) {
      // AbortError: se pausó antes de arrancar; no es una falla.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      if (video.currentTime === 0) setIniciado(false);
      setEsperando(false);
      setError('No se pudo reproducir el video. Intenta de nuevo.');
    }
  };

  const pantallaCompleta = () => {
    const video = ref.current;
    if (!video) return;
    const sinSoporte = () => setError('Este navegador no permite la pantalla completa.');
    if (video.requestFullscreen) video.requestFullscreen().catch(sinSoporte);
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else sinSoporte();
  };

  const total = duracion ? reloj(duracion) : VIDEO_NFL.duracion;
  return (
    <section
      aria-labelledby="nfl-video-metrin"
      className="nfl-reveal rounded-[16px] p-4"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="senal mb-1" style={{ color: 'var(--br)' }}>Video · {VIDEO_NFL.semana}</p>
          <h2 id="nfl-video-metrin" className="font-display" style={{ fontSize: 27, lineHeight: 1, color: 'var(--ink)' }}>
            Metrín te cuenta la NFL
          </h2>
        </div>
        <span className="rounded-full px-2 py-1 text-[11px] font-bold shrink-0" style={{ background: 'var(--brS)', color: 'var(--br)' }}>
          {VIDEO_NFL.fecha}
        </span>
      </div>

      <p className="text-[12px] mt-1.5" style={{ color: 'var(--ink2)' }}>
        Metrín explica resultados, clasificados, eliminados y cruces. Dura {VIDEO_NFL.duracion}, con voz y subtítulos. Se reproduce solo si tocas play.
      </p>

      <div className="relative mt-3 mx-auto w-full max-w-[340px]">
        <video
          ref={ref}
          className="w-full h-auto rounded-[14px] bg-black block cursor-pointer"
          style={{ border: '1px solid var(--ln)', aspectRatio: '9 / 16' }}
          playsInline
          preload="none"
          poster={VIDEO_NFL.poster}
          aria-label={`Video de Metrín con la actualización de la NFL (${VIDEO_NFL.semana}), al corte del ${VIDEO_NFL.fecha}.`}
          onClick={e => { if (!e.currentTarget.controls) void alternar(); }}
          onPlay={() => { setIniciado(true); setReproduciendo(true); }}
          onPause={() => { setReproduciendo(false); setEsperando(false); }}
          onWaiting={() => setEsperando(true)}
          onPlaying={() => { setEsperando(false); setError(''); }}
          onCanPlay={() => setEsperando(false)}
          onTimeUpdate={e => setTiempo(e.currentTarget.currentTime)}
          onDurationChange={e => {
            const d = e.currentTarget.duration;
            setDuracion(Number.isFinite(d) && d > 0 ? d : null);
          }}
          onVolumeChange={e => setSilenciado(e.currentTarget.muted)}
          onError={fallo}
        >
          <source src={VIDEO_NFL.src} type="video/mp4" onError={fallo} />
          Tu navegador no puede reproducir este video. <a href={VIDEO_NFL.src}>Descárgalo aquí</a>.
        </video>
        {!iniciado && (
          <button
            type="button"
            onClick={() => void alternar()}
            aria-label="Reproducir video"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[72px] w-[72px] inline-flex items-center justify-center rounded-full"
            style={{ background: 'var(--br)', color: 'var(--brI)', boxShadow: '0 6px 20px rgba(0,0,0,.45)' }}
          >
            <Icono size={36}><path d="M8 5v14l11-7z" /></Icono>
          </button>
        )}
      </div>

      <div className="mt-1 mx-auto w-full max-w-[340px]">
        <input
          type="range"
          min={0}
          max={duracion ?? 1}
          step={1}
          value={duracion ? tiempo : 0}
          disabled={!duracion}
          onChange={e => {
            const t = Number(e.target.value);
            if (ref.current) ref.current.currentTime = t;
            setTiempo(t);
          }}
          aria-label="Avance del video"
          aria-valuetext={`${reloj(tiempo)} de ${total}`}
          className="block w-full min-w-0 h-11 cursor-pointer disabled:cursor-default disabled:opacity-40"
          style={{ accentColor: 'var(--br)' }}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void alternar()}
            aria-label={reproduciendo ? 'Pausar video' : 'Reproducir video'}
            className={botonBarra}
            style={{ background: 'var(--br)', color: 'var(--brI)' }}
          >
            <Icono><path d={reproduciendo ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z'} /></Icono>
          </button>
          <span className="flex-1 min-w-0 text-[12px] font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--mut)' }}>
            {reloj(tiempo)} / {total}
          </span>
          <button
            type="button"
            onClick={() => { if (ref.current) ref.current.muted = !ref.current.muted; }}
            aria-label={silenciado ? 'Activar sonido' : 'Silenciar video'}
            className={botonBarra}
            style={estiloBoton}
          >
            <Icono>
              <path d="M4 9v6h4l5 5V4L8 9z" />
              <path
                d={silenciado ? 'M16 9l6 6M22 9l-6 6' : 'M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12'}
                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              />
            </Icono>
          </button>
          <button
            type="button"
            onClick={pantallaCompleta}
            disabled={!duracion}
            aria-label="Ver en pantalla completa"
            className={botonBarra}
            style={estiloBoton}
          >
            <Icono><path d="M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z" /></Icono>
          </button>
        </div>
        <div aria-live="polite">
          {(error || esperando) && (
            <p className="text-[12px] mt-1.5" style={{ color: 'var(--mut)' }}>
              {error || 'Cargando video…'}{' '}
              <a href={VIDEO_NFL.src} download className="inline-flex items-center min-h-[44px] font-bold underline" style={{ color: 'var(--br)' }}>
                Descargar video
              </a>
            </p>
          )}
        </div>
      </div>

      <p className="text-[11px] mt-2 text-center" style={{ color: 'var(--mut)' }}>{VIDEO_NFL.nota}</p>

      <details className="mt-2">
        <summary className="cursor-pointer text-[12px] font-bold min-h-[44px] flex items-center" style={{ color: 'var(--ink)' }}>
          Resumen de lo que muestra el video
        </summary>
        <div className="text-[11px] leading-snug space-y-1" style={{ color: 'var(--ink2)' }}>
          {VIDEO_NFL.resumen.map(r => (
            <p key={r.titulo}><strong>{r.titulo}:</strong> {r.texto}</p>
          ))}
        </div>
      </details>
    </section>
  );
}
