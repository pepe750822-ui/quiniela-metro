/**
 * Video vertical de Metrín con la actualización NFL de la Semana 15.
 * Se genera con scripts/video-metrin (ver su README) y cambia cada martes.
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
            style={{ fontSize: 25, lineHeight: 1, color: 'var(--ink)' }}
          >
            Así quedan los playoffs si acabara hoy
          </h2>
        </div>
        <span
          className="rounded-full px-2 py-1 text-[10px] font-bold shrink-0"
          style={{ background: 'var(--wine-soft)', color: 'var(--wine)' }}
        >
          23 dic 2026
        </span>
      </div>

      <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-secondary)' }}>
        Metrín explica resultados, clasificados, comodines, eliminados y cruces. Dura 1:30, con voz y subtítulos.
        Se reproduce solo si tocas play.
      </p>

      <video
        className="mt-3 mx-auto w-full max-w-[340px] h-auto rounded-[14px] bg-black block"
        style={{ border: '1px solid var(--ln)' }}
        controls
        playsInline
        preload="metadata"
        poster="/videos/metrin-nfl-semana-15-23dic-poster.jpg"
        aria-label="Video de Metrín con la actualización de la NFL de la Semana 15: resultados, clasificados, siembra provisional, eliminados y cruces de playoffs, al corte del 23 de diciembre de 2026."
      >
        <source src="/videos/metrin-nfl-semana-15-23dic.mp4" type="video/mp4" />
        Tu navegador no puede reproducir este video.{' '}
        <a href="/videos/metrin-nfl-semana-15-23dic.mp4">Descárgalo aquí</a>.
      </video>

      <p className="text-[10px] mt-2 text-center" style={{ color: 'var(--mut)' }}>
        Semana 15 completa, al corte del 23 dic 2026. Provisional hasta la Semana 18. Fuentes: NFL.com y CBS Sports.
      </p>

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] font-bold" style={{ color: 'var(--ink)' }}>
          Resumen de lo que muestra el video
        </summary>
        <div className="text-[10px] leading-snug mt-1 space-y-1" style={{ color: 'var(--text-secondary)' }}>
          <p><strong>Resultado de la semana:</strong> Patriots 23-20 Chiefs; Patriots entra a zona de playoffs.</p>
          <p><strong>Ya clasificados:</strong> Bills 12-2, Jaguars 10-4, 49ers 13-1 y Panthers 8-6.</p>
          <p><strong>Cruces AFC:</strong> Broncos-Patriots, Jaguars-Steelers y Bengals-Chiefs. Bills descansa.</p>
          <p><strong>Cruces NFC:</strong> Bears-Seahawks, Giants-Vikings y Panthers-Lions. 49ers descansa.</p>
          <p><strong>En la pelea:</strong> Browns, Packers, Rams y Commanders. Los otros 14 equipos están eliminados.</p>
          <p><strong>Cierre:</strong> entrada $100, tu campeón del Super Bowl vale +5, quiniela.cyberedumx.com.</p>
        </div>
      </details>
    </section>
  );
}
