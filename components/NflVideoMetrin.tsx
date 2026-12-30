'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Videos de Metrín, del más reciente al anterior (máximo dos).
 * Para publicar un corte nuevo: ponlo primero y deja solo el de la semana previa como segundo.
 */
type VideoNfl = {
  src: string;
  poster: string;
  fecha: string;
  semana: string;
  duracion: string;
  nota: string;
  resumen: { titulo: string; texto: string }[];
};

const VIDEOS_NFL: VideoNfl[] = [
  {
    src: '/videos/metrin-nfl-semana-17-previa-30dic.mp4',
    poster: '/videos/metrin-nfl-semana-17-previa-30dic-poster.jpg',
    fecha: '30 dic 2026',
    semana: 'Semana 17',
    duracion: '1:55',
    nota: 'Previa de la Semana 17, al corte del 30 dic. Provisional hasta la Semana 18. Fuentes: NFL.com, ESPN y Yahoo Sports.',
    resumen: [
      { titulo: 'Juego estelar', texto: 'Lions en Bears, domingo 3 ene, 15:25 (hora del centro de México). El ganador es campeón del Norte de la NFC.' },
      { titulo: 'Partidos clave', texto: 'Ravens-Bengals jue 31 dic 19:15; Chiefs-Chargers sáb 2 ene 19:00; domingo 3 ene: Bills-Dolphins y Seahawks-Panthers 12:00, Broncos-Patriots 19:20.' },
      { titulo: 'Ya clasificados', texto: 'Bills 13-2, Broncos 11-4, Jaguars 11-4, 49ers 13-2, Bears 12-3, Panthers 9-6 y Lions 12-3.' },
      { titulo: 'Si ganan, están dentro', texto: 'Bengals, Chiefs, Vikings y Seahawks.' },
      { titulo: 'Ganar y esperar ayuda', texto: 'Steelers, Patriots y Giants.' },
      { titulo: 'Cruces AFC si acabara hoy', texto: 'Broncos-Patriots, Jaguars-Steelers y Bengals-Chiefs. Bills descansa.' },
      { titulo: 'Cruces NFC si acabara hoy', texto: 'Bears-Seahawks, Panthers-Vikings y Giants-Lions. 49ers descansa.' },
      { titulo: 'En la pelea, fuera de zona', texto: 'Browns, Packers, Rams y Commanders. Otros 14 equipos están eliminados.' },
      { titulo: 'Cierre', texto: 'Inscríbete en quiniela.cyberedumx.com: entrada $100, tu campeón del Super Bowl vale +5.' },
    ],
  },
  {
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
  },
];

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

/**
 * Reproductor vertical. Sin autoplay; la barra va debajo para no tapar los subtítulos.
 * Compacto y expandido comparten el mismo <video>, así el toque que lo abre también lo reproduce (iPhone).
 * Se monta con `key={datos.src}`: al cambiar de video su reproducción empieza de cero.
 */
function Reproductor({ datos, expandido, onExpandir, onCerrar, otroTexto, onCambiar, enfocarCambio }: {
  datos: VideoNfl;
  expandido: boolean;
  onExpandir: () => void;
  onCerrar: () => void;
  otroTexto: string;
  onCambiar: () => void;
  /** Se acaba de cambiar de video: el foco vuelve al botón de cambio. */
  enfocarCambio: boolean;
}) {
  const ref = useRef<VideoIphone>(null);
  const [iniciado, setIniciado] = useState(false);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [duracion, setDuracion] = useState<number | null>(null);
  const [silenciado, setSilenciado] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [error, setError] = useState('');
  const botonPlay = useRef<HTMLButtonElement>(null);
  const botonAbrir = useRef<HTMLButtonElement>(null);
  const botonCambio = useRef<HTMLButtonElement>(null);
  const estabaExpandido = useRef(expandido);

  useEffect(() => {
    if (enfocarCambio) botonCambio.current?.focus({ preventScroll: true });
  }, [enfocarCambio]);

  // Al abrir o cerrar, el foco sigue al botón equivalente y el video abierto queda a la vista.
  useEffect(() => {
    if (estabaExpandido.current === expandido) return;
    estabaExpandido.current = expandido;
    (expandido ? botonPlay : botonAbrir).current?.focus({ preventScroll: true });
    if (expandido) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      ref.current?.closest('section')?.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' });
    }
  }, [expandido]);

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
      // Al cambiar de video: detenerlo antes de sacarlo del DOM.
      video.pause();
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

  // play() sale en el mismo toque, sin esperar a que cambie el tamaño.
  const abrir = () => {
    onExpandir();
    void alternar();
  };

  const cerrar = () => {
    ref.current?.pause();
    onCerrar();
  };

  const pantallaCompleta = () => {
    const video = ref.current;
    if (!video) return;
    const sinSoporte = () => setError('Este navegador no permite la pantalla completa.');
    if (video.requestFullscreen) video.requestFullscreen().catch(sinSoporte);
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else sinSoporte();
  };

  const total = duracion ? reloj(duracion) : datos.duracion;
  const titulo = (
    <h2 id="nfl-video-metrin" className="font-display" style={{ fontSize: 21, lineHeight: 1, color: 'var(--ink)' }}>
      Metrín te cuenta la NFL
    </h2>
  );
  return (
    <>
      {expandido && (
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="senal mb-1" style={{ color: 'var(--br)' }}>Video · {datos.semana}</p>
            {titulo}
          </div>
          <button type="button" onClick={cerrar} className="min-h-[44px] shrink-0 rounded-[10px] px-3 text-[13px] font-bold" style={estiloBoton}>
            Cerrar video
          </button>
        </div>
      )}
      <div className={expandido ? '' : 'flex items-start gap-3'}>
      <div className={expandido ? 'relative mt-2 mx-auto w-full max-w-[min(340px,calc((100svh-260px)*9/16))]' : 'relative w-[100px] shrink-0'}>
        <video
          ref={ref}
          className="w-full h-auto rounded-[14px] bg-black block cursor-pointer"
          style={{ border: '1px solid var(--ln)', aspectRatio: '9 / 16' }}
          playsInline
          preload="none"
          poster={datos.poster}
          aria-label={`Video de Metrín con la actualización de la NFL (${datos.semana}), al corte del ${datos.fecha}.`}
          onClick={e => {
            if (!expandido) abrir();
            else if (!e.currentTarget.controls) void alternar();
          }}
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
          <source src={datos.src} type="video/mp4" onError={fallo} />
          Tu navegador no puede reproducir este video. <a href={datos.src}>Descárgalo aquí</a>.
        </video>
        {!expandido ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-11 w-11 inline-flex items-center justify-center rounded-full"
            style={{ background: 'var(--br)', color: 'var(--brI)', boxShadow: '0 4px 14px rgba(0,0,0,.45)' }}
          >
            <Icono size={24}><path d="M8 5v14l11-7z" /></Icono>
          </span>
        ) : !iniciado && (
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

      {!expandido ? (
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--br)' }}>Video · {datos.semana}</p>
          {titulo}
          <p className="text-[12px] mt-1" style={{ color: 'var(--mut)' }}>{datos.duracion} · {datos.fecha}</p>
          <button
            ref={botonAbrir}
            type="button"
            onClick={abrir}
            className="mt-2 flex w-full min-h-[44px] items-center justify-center gap-1 rounded-[10px] text-[14px] font-bold"
            style={{ background: 'var(--br)', color: 'var(--brI)' }}
          >
            <Icono size={18}><path d="M8 5v14l11-7z" /></Icono>
            Ver video
          </button>
          <button ref={botonCambio} type="button" onClick={onCambiar} className="mt-2 flex w-full min-h-[44px] items-center justify-center rounded-[10px] px-2 py-1 text-[12px] font-bold leading-tight" style={estiloBoton}>
            {otroTexto}
          </button>
        </div>
      ) : (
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
            ref={botonPlay}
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
              <a href={datos.src} download className="inline-flex items-center min-h-[44px] font-bold underline" style={{ color: 'var(--br)' }}>
                Descargar video
              </a>
            </p>
          )}
        </div>
      </div>
      )}
      </div>

      {expandido && (
        <>
          <button
            ref={botonCambio}
            type="button"
            onClick={onCambiar}
            className="mt-2 mx-auto flex w-full max-w-[340px] min-h-[44px] items-center justify-center rounded-[10px] px-3 py-2 text-[14px] font-bold"
            style={estiloBoton}
          >
            {otroTexto}
          </button>

          <p className="text-[12px] mt-2" style={{ color: 'var(--ink2)' }}>
            {datos.fecha}. Metrín explica resultados, clasificados, eliminados y cruces. Dura {datos.duracion}, con voz y subtítulos.
          </p>
          <p className="text-[12px] mt-2 text-center" style={{ color: 'var(--mut)' }}>{datos.nota}</p>

          <details className="mt-2">
            <summary className="cursor-pointer text-[12px] font-bold min-h-[44px] flex items-center" style={{ color: 'var(--ink)' }}>
              Resumen de lo que muestra el video
            </summary>
            <div className="text-[12px] leading-snug space-y-1" style={{ color: 'var(--ink2)' }}>
              {datos.resumen.map(r => (
                <p key={r.titulo}><strong>{r.titulo}:</strong> {r.texto}</p>
              ))}
            </div>
          </details>
        </>
      )}
    </>
  );
}

/** Muestra el video de Metrín más reciente en tarjeta compacta y permite alternar con el anterior. */
export default function NflVideoMetrin() {
  const [indice, setIndice] = useState(0);
  const [expandido, setExpandido] = useState(false);
  const [cambiado, setCambiado] = useState(false);
  const datos = VIDEOS_NFL[indice];
  const otro = VIDEOS_NFL[indice === 0 ? 1 : 0];

  return (
    <section
      aria-labelledby="nfl-video-metrin"
      className="rounded-[16px] p-3"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)', scrollMarginTop: 12 }}
    >
      <Reproductor
        key={datos.src}
        datos={datos}
        expandido={expandido}
        onExpandir={() => setExpandido(true)}
        onCerrar={() => setExpandido(false)}
        otroTexto={indice === 0 ? `◀ Ver el video anterior: ${otro.semana}` : `Volver al más reciente: ${otro.semana} ▶`}
        onCambiar={() => { setCambiado(true); setIndice(indice === 0 ? 1 : 0); }}
        enfocarCambio={cambiado}
      />
    </section>
  );
}
