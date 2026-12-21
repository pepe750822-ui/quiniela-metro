/**
 * Video vertical de Metrín con la actualización NFL de la Semana 15.
 * Se inserta en /nfl como contenido normal (no modal, no sticky): no tapa
 * inscripción, tabla ni campeón. Sin autoplay; controles nativos.
 */
export default function NflVideoMetrin() {
  return (
    <section
      aria-labelledby="nfl-video-metrin"
      className="rounded-[16px] p-4"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="senal mb-1" style={{ color: 'var(--orange)' }}>
            Video · Semana 15
          </p>
          <h2
            id="nfl-video-metrin"
            className="font-display"
            style={{ fontSize: 27, lineHeight: 1, color: 'var(--ink)' }}
          >
            Metrín te cuenta la NFL
          </h2>
        </div>
        <span
          className="rounded-full px-2 py-1 text-[10px] font-bold shrink-0"
          style={{ background: 'var(--wine-soft)', color: 'var(--wine)' }}
        >
          21 dic 2026
        </span>
      </div>

      <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-secondary)' }}>
        Clasificados, siembra provisional y el cierre para elegir tu campeón. Video vertical de 41 s, con voz de Metrín.
        Se reproduce solo si tocas play.
      </p>

      <video
        className="mt-3 mx-auto w-full max-w-[340px] h-auto rounded-[14px] bg-black block"
        style={{ border: '1px solid var(--ln)' }}
        controls
        playsInline
        preload="metadata"
        poster="/videos/metrin-nfl-semana-15-poster.jpg"
        aria-label="Video de Metrín con la actualización de la NFL de la Semana 15: clasificados, siembra provisional AFC y NFC y el recordatorio para elegir tu campeón, al corte del 21 de diciembre de 2026."
      >
        <source src="/videos/metrin-nfl-semana-15-21dic.mp4" type="video/mp4" />
        Tu navegador no puede reproducir este video.{' '}
        <a href="/videos/metrin-nfl-semana-15-21dic.mp4">Descárgalo aquí</a>.
      </video>

      <p className="text-[10px] mt-2 text-center" style={{ color: 'var(--mut)' }}>
        Al corte del 21 dic 2026. Datos de ESPN.
      </p>

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] font-bold" style={{ color: 'var(--ink)' }}>
          Resumen de lo que muestra el video
        </summary>
        <div className="text-[10px] leading-snug mt-1 space-y-1" style={{ color: 'var(--text-secondary)' }}>
          <p><strong>Clasificados a playoffs:</strong> Bills 12-2, Jaguars 10-4, 49ers 13-1 y Panthers 8-6.</p>
          <p><strong>Siembra provisional AFC 1-7:</strong> Bills*, Broncos, Jaguars*, Bengals, Chiefs, Steelers y Browns.</p>
          <p><strong>Siembra provisional NFC 1-7:</strong> 49ers*, Bears, Giants, Panthers*, Lions, Vikings y Seahawks.</p>
          <p><strong>Cierre:</strong> “Elige tu campeón”, Super Bowl vale +5, entrada $100 por todos los playoffs y quiniela-metro.vercel.app/nfl.</p>
        </div>
      </details>
    </section>
  );
}
