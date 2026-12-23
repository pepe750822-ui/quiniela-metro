/** Datos del video vigente: para publicar un corte nuevo basta cambiar esta constante. */
const VIDEO_NFL = {
  src: '/videos/metrin-nfl-semana-15-21dic.mp4',
  poster: '/videos/metrin-nfl-semana-15-poster.jpg',
  fecha: '21 dic 2026',
  semana: 'Semana 15',
  duracion: '41 s',
  nota: 'Este video es el corte del 21 dic. Después cambió: en la AFC, Patriots ocupa el lugar 7 en vez de Browns. La siembra vigente está en «Cruces» y «Estadísticas».',
  resumen: [
    { titulo: 'Clasificados a playoffs', texto: 'Bills 12-2, Jaguars 10-4, 49ers 13-1 y Panthers 8-6.' },
    { titulo: 'Siembra provisional AFC 1-7', texto: 'Bills*, Broncos, Jaguars*, Bengals, Chiefs, Steelers y Browns.' },
    { titulo: 'Siembra provisional NFC 1-7', texto: '49ers*, Bears, Giants, Panthers*, Lions, Vikings y Seahawks.' },
    { titulo: 'Cierre', texto: '“Elige tu campeón”, Super Bowl vale +5, entrada $100 por todos los playoffs y quiniela.cyberedumx.com/nfl.' },
  ],
};

/** Video vertical de Metrín. Sin autoplay; controles nativos. */
export default function NflVideoMetrin() {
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
        Clasificados, siembra provisional y el cierre para elegir tu campeón. Video vertical de {VIDEO_NFL.duracion}, con voz de Metrín. Se reproduce solo si tocas play.
      </p>

      <video
        className="mt-3 mx-auto w-full max-w-[340px] h-auto rounded-[14px] bg-black block"
        style={{ border: '1px solid var(--ln)', aspectRatio: '9 / 16' }}
        controls
        playsInline
        preload="none"
        poster={VIDEO_NFL.poster}
        aria-label={`Video de Metrín con la actualización de la NFL (${VIDEO_NFL.semana}), al corte del ${VIDEO_NFL.fecha}.`}
      >
        <source src={VIDEO_NFL.src} type="video/mp4" />
        Tu navegador no puede reproducir este video. <a href={VIDEO_NFL.src}>Descárgalo aquí</a>.
      </video>

      <p className="text-[11px] mt-2 text-center" style={{ color: 'var(--mut)' }}>{VIDEO_NFL.nota} Datos de ESPN.</p>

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
