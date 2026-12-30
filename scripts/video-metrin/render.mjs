#!/usr/bin/env node
// Uso: node render.mjs <datos.json> [--frames 10,200] [--sin-audio] [--salida carpeta] [--hojas n]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, execSync } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const require = createRequire(import.meta.url);
let playwright;
// Primero el global, que trae su Chromium; el del repo puede pedir otra versión del navegador.
try { playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
catch { playwright = require('playwright'); }
const error0 = console.error;
console.error = (...a) => { if (!String(a[0]).includes('defaultProps')) error0(...a); };
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const LOGOS = require('react-nfl-logos');

const POSTER_T = 5.6;          // segundo de la intro (fija) usado como portada
const args = process.argv.slice(2);
const opcion = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const lista = opcion('--frames');
const salidaArg = opcion('--salida');
const hojas = Number(opcion('--hojas') || 4);
const sinAudio = args.includes('--sin-audio');
const rutaDatos = args.find(a => !a.startsWith('--'));
if (!rutaDatos) { console.error('Uso: node render.mjs <datos.json> [--frames 10,200] [--sin-audio]'); process.exit(1); }
const datos = JSON.parse(fs.readFileSync(rutaDatos, 'utf8'));
const out = path.resolve(salidaArg || path.join('/tmp/w/out', datos.id));
fs.mkdirSync(out, { recursive: true });

// 1) voz y tiempos (se rehacen si el JSON o voz.py cambiaron)
const rutaT = path.join(out, 'tiempos.json'), rutaW = path.join(out, 'narracion.wav');
const mt = f => fs.statSync(f).mtimeMs;
if (!fs.existsSync(rutaT) || !fs.existsSync(rutaW) || mt(rutaT) < Math.max(mt(rutaDatos), mt(path.join(AQUI, 'voz.py')))) {
  const py = process.env.METRIN_PYTHON || (fs.existsSync('/tmp/w/v/bin/python') ? '/tmp/w/v/bin/python' : 'python3');
  const r = spawnSync(py, ['-B', path.join(AQUI, 'voz.py'), path.resolve(rutaDatos), out], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(1);
}
const tiempos = JSON.parse(fs.readFileSync(rutaT, 'utf8'));

// 2) logos SVG
const svgs = {};
for (const id of Object.keys(datos.equipos)) {
  const C = LOGOS[id.toUpperCase()];
  if (!C) throw new Error('Sin logo para ' + id);
  svgs[id] = ReactDOMServer.renderToStaticMarkup(React.createElement(C, { size: 560 }))
    .replace(/height="560"/, 'height="400"');
}

// react-nfl-logos trae el logo ANTERIOR de Washington (ya retirado): se sustituye por una "W" genérica
if (svgs.was) svgs.was = '<svg xmlns="http://www.w3.org/2000/svg" width="560" height="400" viewBox="0 0 560 400"><path d="M115 95H185L215 240L255 130H305L345 240L375 95H445L385 310H320L280 205L240 310H175Z" fill="#5A1414" stroke="#FFB612" stroke-width="14" stroke-linejoin="round"/></svg>';

// 3) servidor local
const TIPOS = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const servidor = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const manda = (tipo, cuerpo) => { res.writeHead(200, { 'content-type': tipo }); res.end(cuerpo); };
  if (u === '/datos.json') return manda('application/json', JSON.stringify(datos));
  if (u === '/tiempos.json') return manda('application/json', JSON.stringify(tiempos));
  const l = u.match(/^\/logos\/(\w+)\.svg$/);
  if (l && svgs[l[1]]) return manda('image/svg+xml', svgs[l[1]]);
  const f = path.join(AQUI, u === '/' ? 'escena.html' : u);
  if (!f.startsWith(AQUI + path.sep) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  manda(TIPOS[path.extname(f)] || 'application/octet-stream', fs.readFileSync(f));
});
await new Promise(ok => servidor.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${servidor.address().port}/`;

async function abrir() {
  const b = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', e => { console.error('página:', e.message); process.exit(1); });
  p.on('console', m => { if (m.type() === 'error') console.error('consola:', m.text()); });
  await p.goto(url);
  await p.waitForFunction(() => window.listo, null, { timeout: 120000 });
  return { b, p };
}
const jpg = async (p, n) => Buffer.from((await p.evaluate(n => window.cuadro(n), n)).split(',')[1], 'base64');
const ffmpeg = a => new Promise((ok, mal) => {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
  p.on('close', c => c ? mal(new Error('ffmpeg ' + c)) : ok());
});
const total = tiempos.cuadros;

if (lista) {
  const { b, p } = await abrir();
  let suma = 0, k = 0;
  for (const n of lista.split(',').map(Number)) {
    const t0 = Date.now();
    fs.writeFileSync(path.join(out, `f${String(n).padStart(5, '0')}.jpg`), await jpg(p, Math.min(n, total - 1)));
    suma += Date.now() - t0; k++;
  }
  console.log(`${k} cuadros en ${out}; ${(suma / k).toFixed(0)} ms/cuadro`);
  await b.close(); servidor.close();
} else {
  const inicio = Date.now();
  const tramo = Math.ceil(total / hojas);
  const partes = await Promise.all(Array.from({ length: hojas }, async (_, h) => {
    const a = h * tramo, z = Math.min(total, a + tramo);
    const parte = path.join(out, `parte${h}.mp4`);
    const { b, p } = await abrir();
    const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(tiempos.fps), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'medium', '-crf', '21',
      '-maxrate', '1700k', '-bufsize', '3000k', '-threads', '2', parte], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let n = a; n < z; n++) {
      if (!ff.stdin.write(await jpg(p, n))) await once(ff.stdin, 'drain');
      if ((n - a) % 100 === 0) console.log(`hoja ${h}: ${n - a}/${z - a}`);
    }
    ff.stdin.end();
    const [c] = await once(ff, 'close');
    if (c) throw new Error('ffmpeg falló');
    if (h === 0) fs.writeFileSync(path.join(out, `${datos.id}.jpg`), await jpg(p, Math.round(POSTER_T * tiempos.fps)));
    await b.close();
    return parte;
  }));
  servidor.close();
  const lst = path.join(out, 'partes.txt');
  fs.writeFileSync(lst, partes.map(f => `file '${f}'`).join('\n'));
  const mp4 = path.join(out, `${datos.id}.mp4`);
  const audio = sinAudio ? [] : ['-i', rutaW];
  await ffmpeg(['-f', 'concat', '-safe', '0', '-i', lst, ...audio, '-c:v', 'copy', ...(sinAudio ? [] : ['-c:a', 'aac', '-b:a', '160k', '-shortest']), '-movflags', '+faststart', mp4]);
  partes.forEach(f => fs.rmSync(f)); fs.rmSync(lst);
  console.log(`${mp4}: ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB, ${((Date.now() - inicio) / 1000 / 60).toFixed(1)} min`);
}
