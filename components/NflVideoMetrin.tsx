/** Datos del video vigente: para publicar un corte nuevo basta cambiar esta constante. */
const VIDEO_NFL = {
  src: '/videos/metrin-nfl-semana-15-23dic.mp4',
  poster: '/videos/metrin-nfl-semana-15-23dic-poster.jpg',
  fecha: '23 dic 2026',
  semana: 'Semana 15',
  duracion: '1:30',
  nota: 'Semana 15 completa, al corte del 23 dic. Provisional hasta la Semana 18. Fuentes: NFL.com y CBS Sports.',
  resumen: [
    { titulo: 'Resultado de la semana', texto: 'Patriots 23-20 Chiefs; Patriots entra a zona de playoffs.' },
    { titulo: 'Ya clasificados', texto: 'Bills 12-2, Jaguars 10-4, 49ers 13-1 y Panthers 8-6.' },
    { titulo: 'Cruces AFC', texto: 'Broncos-Patriots, Jaguars-Steelers y Bengals-Chiefs. Bills descansa.' },
    { titulo: 'Cruces NFC', texto: 'Bears-Seahawks, Giants-Vikings y Panthers-Lions. 49ers descansa.' },
    { titulo: 'En la pelea, fuera de zona', texto: 'Browns, Packers, Rams y Commanders. Otros 14 equipos están eliminados.' },
    { titulo: 'Cierre', texto: 'Entrada $100, tu campeón del Super Bowl vale +5, quiniela.cyberedumx.com.' },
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
        Metrín explica resultados, clasificados, eliminados y cruces. Dura {VIDEO_NFL.duracion}, con voz y subtítulos. Se reproduce solo si tocas play.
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
