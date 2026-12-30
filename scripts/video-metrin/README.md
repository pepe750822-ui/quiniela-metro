# Video semanal de Metrín (playoffs NFL)

Genera un MP4 vertical (1080x1920, 30 fps, ~90 s) con narración en español a partir de un JSON.

## Preparación (una sola vez)

1. `npm install` dentro de esta carpeta.
2. Tener `ffmpeg`, Node 20+, Playwright con Chromium (instalado globalmente) y Python con `kokoro-onnx`, `soundfile` y `numpy`.
   Si ese Python no es `/tmp/w/v/bin/python` ni `python3`, indícalo con `METRIN_PYTHON`.
3. Descargar los modelos de voz y apuntar `METRIN_MODELOS` a su carpeta (por defecto `/tmp/w/m`):
   - https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
   - https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin

## Actualización semanal (cada martes)

1. Copiar `datos/semana-15.json` a `datos/semana-NN.json` y cambiar: `id`, `semana`, `corte`, `fuentes`,
   `resultados` (uno con `"estelar": true`), `siembra` (7 por conferencia, en orden), `clasificados`,
   `enPelea`, `eliminados` y los textos de `escenas` (`sub` = subtítulo, `voz` = cómo se pronuncia).
   Las escenas `intro` y `cierre` son fijas.
   Los nombres de equipos en `sub` deben escribirse igual que en `equipos`: con eso se sincroniza la animación.
2. Revisar cuadros sueltos antes del video completo:

       node render.mjs datos/semana-NN.json --frames 100,600,1200,2000

3. Video completo:

       node render.mjs datos/semana-NN.json

Salida en `/tmp/w/out/<id>/` (o `--salida carpeta`): `<id>.mp4`, portada `<id>.jpg`, `narracion.wav`, `tiempos.json`.
`--sin-audio` omite la pista de audio.

## Escenas opcionales

- `partidos`: partidos de la semana desde `datos.partidos` (`visita`, `local`, `dia`, `hora`, `clave` = equipo cuyo nombre
  en `sub` dispara la tarjeta; uno con `"estelar": true` y, si quieres, `nota`). La primera frase presenta el estelar.
- `boletos`: boletos en juego desde `datos.boletos` (grupos con `titulo`, `tono` `verde`|`naranja` y `equipos`).
  El récord sale de `siembra` o `enPelea`; cada equipo se nombra una vez en los `sub`.

La escena `cierre` acepta `titulo` opcional (si falta: "Entra a la quiniela").

## Archivos

| Archivo | Qué hace |
|---|---|
| `voz.py` | Voz (Kokoro `em_alex`), música y efectos sintetizados, tiempos |
| `render.mjs` | Servidor local, 4 navegadores en paralelo, ffmpeg |
| `escena.html`, `escena.mjs` | Montaje, cámara, Metrín, subtítulos |
| `escenas.mjs`, `tarjetas.mjs` | Contenido de cada tipo de escena |
| `mascota.mjs` | Metrín 3D, fiel a `components/ui/TrenMetro.tsx` |
| `estadio.mjs`, `objetos.mjs`, `comun.mjs` | Estadio, balón, anillo, confeti, utilidades |

El escudo de Washington de `react-nfl-logos` es el anterior (retirado); `render.mjs` lo sustituye por una "W" genérica.

## Reglas del contenido

- Cada resultado, clasificado, eliminado y cruce se confirma en al menos 2 fuentes; si no coinciden, manda NFL.com. Van en `fuentes`.
- Los 32 equipos deben aparecer una sola vez entre `siembra`, `enPelea` y `eliminados`.
- La voz (`em_alex`, velocidad 0.98), la intro y el cierre no cambian de una semana a otra.

## Publicar en la app

1. Versión ligera (720p) a `public/videos/` con nombre nuevo cada semana, para no chocar con la caché:

       ffmpeg -i <id>.mp4 -vf scale=720:-2:flags=lanczos -c:v libx264 -preset medium -crf 25 -maxrate 900k -bufsize 1800k -c:a aac -b:a 96k -movflags +faststart public/videos/metrin-nfl-<id>.mp4

2. Cada semana, poner el objeto nuevo al inicio de `VIDEOS_NFL` en `components/NflVideoMetrin.tsx` y dejar solo el de la
   semana previa como segundo (se ve con el botón «Ver el video anterior»).
3. PR y vista previa. A producción solo con el «súbelo» de José.
