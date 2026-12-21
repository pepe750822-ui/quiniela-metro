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
        Clasificados y siembra provisional. Video vertical de 1:08 min, con voz de Metrín.
        Se reproduce solo si tocas play.
      </p>

      <video
        className="mt-3 mx-auto w-full max-w-[340px] h-auto rounded-[14px] bg-black block"
        style={{ border: '1px solid var(--ln)' }}
        controls
        playsInline
        preload="metadata"
        poster="/videos/metrin-nfl-semana-15-poster.jpg"
        aria-label="Video de Metrín con la actualización de la NFL de la Semana 15: clasificados y siembra provisional al corte del 21 de diciembre de 2026, antes del Monday Night."
      >
        <source src="/videos/metrin-nfl-semana-15-21dic.mp4" type="video/mp4" />
        Tu navegador no puede reproducir este video.{' '}
        <a href="/videos/metrin-nfl-semana-15-21dic.mp4">Descárgalo aquí</a>.
      </video>

      <p className="text-[10px] mt-2 text-center" style={{ color: 'var(--mut)' }}>
        Al corte del 21 dic 2026, antes del Monday Night. Datos de ESPN.
      </p>

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] font-bold" style={{ color: 'var(--ink)' }}>
          Transcripción del video
        </summary>
        <div className="text-[10px] leading-snug mt-1 space-y-1" style={{ color: 'var(--text-secondary)' }}>
          <p>¡Hola! Soy Metrín. Esta es la actualización de la NFL de la Semana 15, al corte del veintiuno de diciembre.</p>
          <p>Estos cuatro equipos ya tienen su boleto a playoffs: Buffalo Bills, Jacksonville Jaguars, San Francisco 49ers y Carolina Panthers.</p>
          <p>Esta es la siembra provisional de la AFC. Bills es el uno y Jaguars el tres; los dos ya están clasificados. El resto sigue en la pelea.</p>
          <p>Y en la NFC, 49ers es el uno y Panthers el cuatro, también clasificados. Esta es la siembra provisional.</p>
          <p>Si hoy terminara la temporada, Bills y 49ers descansan en la primera ronda. Los cruces serían: Broncos contra Browns, Jaguars contra Steelers, Bengals contra Chiefs; y en la NFC, Bears contra Seahawks, Giants contra Vikings y Panthers contra Lions. Recuerda: esto todavía es provisional.</p>
          <p>Sigue la tabla completa, el calendario y los marcadores en vivo en quiniela-metro punto vercel punto app, diagonal nfl. ¡Nos vemos en el andén!</p>
        </div>
      </details>
    </section>
  );
}
