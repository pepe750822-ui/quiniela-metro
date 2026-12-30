// Montaje: mundo (estadio) + HUD 3D + capa 2D (cintillo y subtítulos). window.cuadro(n) es determinista.
import { THREE, COL, W, H, prog, salida, suave, lim, mezcla, texto, rectR, fuente, partirLineas, lienzo, brillo, plano, textura, rebote } from './comun.mjs';
import { crearEstadio } from './estadio.mjs';
import { crearMetrin, sombra } from './mascota.mjs';
import { crearBalon, crearAnillo, crearConfeti } from './objetos.mjs';
import { CONSTRUCTORES, PROVISIONAL } from './escenas.mjs';
import { pon } from './tarjetas.mjs';

const json = u => fetch(u).then(r => r.json());
const [datos, tiempos] = await Promise.all([json('/datos.json'), json('/tiempos.json')]);
await Promise.all([600, 700, 800, 900].map(p => document.fonts.load(`${p} 40px BC`)));
const logos = {};
await Promise.all(Object.keys(datos.equipos).map(async id => {
  const img = new Image(); img.src = `/logos/${id}.svg`; await img.decode(); logos[id] = img;
}));
const fps = tiempos.fps;
const escenas = tiempos.escenas.map((e, i) => ({ ...e, def: datos.escenas[i] }));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setSize(W, H, false);
renderer.autoClear = false;

// ---------------- mundo
const mundo = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(45, W / H, 0.5, 900);
const estadio = crearEstadio(); mundo.add(estadio);
const tren = new THREE.Group(); mundo.add(tren);
const metrinM = crearMetrin(); metrinM.scale.setScalar(0.1); metrinM.position.y = 0.22; tren.add(metrinM);
const sombraM = sombra(8, 5, 0.75); sombraM.position.y = 0.3; tren.add(sombraM);
// luz de los faros: charcos suaves sobre el césped, sin bordes duros
const texLuz = textura(lienzo(128, 256, (g, w, h) => {
  g.translate(w / 2, h / 2); g.scale(w / 2, h / 2);
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.6)');
  r.addColorStop(0.7, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(-1, -1, 2, 2);
}), true);
const charcos = [-1.5, 1.5].map(x => {
  const c = new THREE.Mesh(new THREE.PlaneGeometry(5, 13), plano('#ffe9a8', { map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  c.rotation.set(-Math.PI / 2, 0, x < 0 ? -0.1 : 0.1); c.position.set(x, 0.34, 7); tren.add(c); return c;
});
const balonM = crearBalon(); balonM.scale.setScalar(1.15); mundo.add(balonM);
const sombraB = sombra(3.2, 2, 0.6); sombraB.position.y = 0.32; mundo.add(sombraB);
const estallido = crearConfeti(260, [15, 12, 9], 0.3, 21); estallido.position.set(0, 6.5, 0); mundo.add(estallido);
const cercano = crearConfeti(46, [13, 18, 5], 0.2, 33); cercano.position.set(0, 7, 8); mundo.add(cercano);

// ---------------- HUD
const hud = new THREE.Scene();
const DIST = (H / 2) / Math.tan(THREE.MathUtils.degToRad(15));
const camHud = new THREE.PerspectiveCamera(30, W / H, 100, 9000);
const velo = new THREE.Mesh(new THREE.PlaneGeometry(1800, 3000), plano('#ffffff', {
  transparent: true, depthWrite: false,
  map: textura(lienzo(64, 256, (g, w, h) => {
    const r = g.createLinearGradient(0, 0, 0, h);
    r.addColorStop(0, 'rgba(8,12,28,.6)'); r.addColorStop(0.25, 'rgba(9,13,30,.78)'); r.addColorStop(0.62, 'rgba(9,13,30,.7)'); r.addColorStop(0.82, 'rgba(8,12,26,.36)'); r.addColorStop(1, 'rgba(6,9,20,.75)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  })),
}));
velo.position.z = -700; velo.renderOrder = -5; hud.add(velo);

const ctx = { datos, logos };
const paginas = escenas.map(e => { const p = CONSTRUCTORES[e.tipo](e, ctx); hud.add(p.g); return p; });

// Metrín de la esquina (escenas de datos) y del cierre
const metrinH = crearMetrin(); hud.add(metrinH);
const brilloH = brillo('#f07a1a', 520, 0.3); hud.add(brilloH);
const balonH = crearBalon(); hud.add(balonH);
const anillo = crearAnillo(); hud.add(anillo);
const haloAnillo = brillo('#ffd76a', 1, 0.5); hud.add(haloAnillo);
const confetiH = crearConfeti(90, [1150, 1900, 500], 24, 55); confetiH.position.z = -420; hud.add(confetiH);
const confetiF = crearConfeti(16, [1100, 1900, 200], 22, 77); confetiF.position.z = 420; hud.add(confetiF);

const cierreE = escenas.find(e => e.tipo === 'cierre');
const introE = escenas.find(e => e.tipo === 'intro');

// ---------------- cámara del mundo
const v = (x, y, z) => new THREE.Vector3(x, y, z);
function pose(i, t) {
  const e = escenas[i], u = t - e.inicio;
  if (e.tipo === 'intro') {
    const k = suave(prog(u, 0, 3.4));
    const a = mezcla(-0.55, 0, k) + 0.07 * Math.sin((u - 3.4) * 0.55) * k;
    const d = mezcla(27, 20.5, k) - 0.18 * u;
    return { p: v(Math.sin(a) * d, mezcla(3.2, 7.2, k), Math.cos(a) * d), o: v(0, mezcla(3.4, 4.7, k), 0) };
  }
  const lado = i % 2 ? 1 : -1;
  const a = lado * (0.45 - u * 0.055) + (i % 3 - 1) * 0.15;
  const d = 36 - u * 0.5, y = 10 + (i % 3) * 3.5 - u * 0.12;
  return { p: v(Math.sin(a) * d, y, Math.cos(a) * d - 4), o: v(0, 6, -16) };
}

function escenaEn(t) {
  let i = 0;
  while (i < escenas.length - 1 && t >= escenas[i].fin) i++;
  return i;
}

// ---------------- capa 2D
const salidaC = document.getElementById('salida');
const g2 = salidaC.getContext('2d', { alpha: false });
const cache = new Map();
function capa(clave, w, h, pintar) {
  if (!cache.has(clave)) cache.set(clave, lienzo(w, h, pintar));
  return cache.get(clave);
}
function cintillo(prov) {
  return capa('cin' + prov, W, 110, g => {
    const s = `Semana ${datos.semana} · corte ${datos.corte}`;
    g.font = fuente(44, 800);
    const w = g.measureText(s).width + 56;
    g.fillStyle = 'rgba(11,16,32,.88)'; rectR(g, 30, 22, w, 68, 34); g.fill();
    g.fillStyle = COL.naranja; rectR(g, 30, 22, 14, 68, [34, 0, 0, 34]); g.fill();
    texto(g, s, 30 + w / 2 + 4, 58, 44);
    if (prov) {
      g.fillStyle = COL.oro; rectR(g, W - 30 - 250, 22, 250, 68, 34); g.fill();
      texto(g, 'Provisional', W - 155, 58, 46, { color: COL.noche, peso: 900 });
    }
  });
}
function subtitulo(s) {
  return capa('sub' + s, W, 300, (g, w, h) => {
    let tam = 58, L;
    for (;;) { g.font = fuente(tam, 700); L = partirLineas(g, s, 930); if (L.length <= 3 || tam <= 46) break; tam -= 2; }
    // líneas parejas: el ancho más angosto que conserva el número de líneas
    let min = 0, max = 930;
    while (max - min > 4) { const m = (min + max) / 2; if (partirLineas(g, s, m).length > L.length) min = m; else max = m; }
    L = partirLineas(g, s, max);
    const alto = L.length * tam * 1.12 + 34;
    const ancho = Math.max(...L.map(l => g.measureText(l).width)) + 64;
    g.fillStyle = 'rgba(6,9,20,.86)'; rectR(g, (w - ancho) / 2, h - alto, ancho, alto, 26); g.fill();
    L.forEach((l, i) => texto(g, l, w / 2, h - alto + 17 + tam * 1.12 * (i + 0.5) + 2, tam, { peso: 700 }));
  });
}

// ---------------- zonas despejadas: ningún confeti pasa por delante del sujeto
const BALON = { x: 3.4, z: 0.2 };
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _caja = new THREE.Box3();
/** rectángulo en pantalla y profundidad máxima de un objeto visto por `cam` */
function zonaDe(obj, cam, margen = 16) {
  _caja.setFromObject(obj);
  const z = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, d: 0 };
  for (let i = 0; i < 8; i++) {
    _p.set(i & 1 ? _caja.max.x : _caja.min.x, i & 2 ? _caja.max.y : _caja.min.y, i & 4 ? _caja.max.z : _caja.min.z);
    z.d = Math.max(z.d, -_p.clone().applyMatrix4(cam.matrixWorldInverse).z);
    _p.project(cam);
    const x = (_p.x + 1) * W / 2, y = (1 - _p.y) * H / 2;
    z.x0 = Math.min(z.x0, x - margen); z.x1 = Math.max(z.x1, x + margen);
    z.y0 = Math.min(z.y0, y - margen); z.y1 = Math.max(z.y1, y + margen);
  }
  return z;
}
/** oculta las piezas que caerían sobre una zona estando más cerca de la cámara que su contenido */
function despeja(conf, cam, zonas) {
  const radio = Math.hypot(conf.geometry.parameters.width, conf.geometry.parameters.height) / 2;
  const f = cam.projectionMatrix.elements[5] * H / 2;
  for (let i = 0; i < conf.count; i++) {
    conf.getMatrixAt(i, _m);
    _p.setFromMatrixPosition(_m).applyMatrix4(conf.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
    const d = -_p.z;
    if (d <= cam.near) continue;
    const r = radio * _m.getMaxScaleOnAxis() * f / d;
    _p.applyMatrix4(cam.projectionMatrix);
    const x = (_p.x + 1) * W / 2, y = (1 - _p.y) * H / 2;
    if (zonas.some(z => d < z.d && x + r > z.x0 && x - r < z.x1 && y + r > z.y0 && y - r < z.y1)) conf.setMatrixAt(i, _m.makeScale(0, 0, 0));
  }
}

// ---------------- un cuadro
function seek(n) {
  const t = n / fps;
  const i = escenaEn(t), e = escenas[i];
  const boca = tiempos.boca[Math.min(n, tiempos.boca.length - 1)] || 0;
  const esIntro = e.tipo === 'intro', esCierre = e.tipo === 'cierre';

  // cámara: latigazo entre escenas
  let P = pose(i, t);
  const w0 = -0.22, w1 = 0.4;
  let j = null;
  if (i > 0 && t < e.inicio + w1) j = [i - 1, i, e.inicio];
  else if (i < escenas.length - 1 && t > e.fin + w0) j = [i, i + 1, e.fin];
  let latigo = 0;
  if (j) {
    const k = suave(prog(t, j[2] + w0, w1 - w0));
    const A = pose(j[0], t), B = pose(j[1], t);
    P = { p: A.p.lerp(B.p, k), o: A.o.lerp(B.o, k) };
    latigo = Math.sin(k * Math.PI);
    P.o.x += latigo * 14 * (j[1] % 2 ? 1 : -1);
  }
  camara.position.copy(P.p); camara.lookAt(P.o);
  estadio.userData.animar(t);

  // tren en el mundo (intro)
  const ui = t - introE.inicio;
  const enMundo = esIntro || (i === 1 && t < e.inicio + 0.15);
  tren.visible = balonM.visible = sombraB.visible = estallido.visible = enMundo;
  estadio.userData.vias.visible = i <= 1;
  cercano.visible = enMundo;
  if (enMundo) {
    const llega = prog(ui, 0, 2.0);
    const z = -46 * Math.pow(1 - llega, 2.4);
    const freno = prog(ui, 1.75, 0.9);
    tren.position.z = z;
    tren.position.y = llega < 1 ? 0.03 * Math.abs(Math.sin(ui * 16)) * (1 - llega) : 0;
    tren.rotation.x = freno > 0 && freno < 1 ? Math.sin(freno * Math.PI * 2.5) * 0.045 * (1 - freno) : 0;
    tren.rotation.y = 0.28 * suave(prog(ui, 2.1, 1.0)) + 0.07 * Math.sin(ui * 1.1) * prog(ui, 3, 1);
    const salto = prog(ui, 4.2, 0.5);
    metrinM.userData.animar(t, boca, freno > 0 && freno < 1 ? Math.sin(freno * Math.PI * 3) * (1 - freno) : Math.sin(salto * Math.PI * 2) * 0.6 + boca * 0.25);
    metrinM.position.y = 0.22 + Math.sin(salto * Math.PI) * 0.5;
    charcos.forEach(c => { c.material.opacity = mezcla(0.5, 0, prog(ui, 1.6, 1.0)); });
    // balón que cae y rebota
    const tb = ui - 2.35;
    let y = 0.9;
    if (tb < 0.55) y = 0.9 + 13 * (1 - Math.pow(Math.max(0, tb) / 0.55, 2));
    else if (tb < 1.05) y = 0.9 + 2.0 * Math.sin((tb - 0.55) / 0.5 * Math.PI);
    else if (tb < 1.35) y = 0.9 + 0.5 * Math.sin((tb - 1.05) / 0.3 * Math.PI);
    balonM.visible = sombraB.visible = tb > 0;
    balonM.position.set(BALON.x, y, BALON.z);
    balonM.rotation.set(0, -0.35, 0.35 + 7 * (1 - salida(prog(tb, 0, 1.35))));
    sombraB.position.set(BALON.x, 0.33, BALON.z); sombraB.material.opacity = lim(0.7 - (y - 0.9) * 0.08);
    const ex = ui - 2.9;
    estallido.visible = ex > 0;
    if (ex > 0) estallido.userData.animar(t, 3.2, ex);
    cercano.userData.animar(t, 1.4);
  }

  // HUD: páginas con transición
  paginas.forEach((p, k) => {
    const s = escenas[k];
    const vis = k === i;
    p.g.visible = vis;
    if (!vis) return;
    p.upd(t);
    const ent = k ? salida(prog(t, s.inicio, 0.38)) : 1;
    const sal = k < escenas.length - 1 ? Math.pow(prog(t, s.fin - 0.22, 0.22), 2) : 0;
    p.g.position.set((1 - ent) * 1150 - sal * 1150, 0, -(1 - ent + sal) * 500);
    p.g.rotation.y = -(1 - ent) * 0.7 + sal * 0.7;
  });
  velo.visible = !esIntro;
  velo.material.opacity = esCierre ? 0.62 : mezcla(0, 1, suave(prog(t, e.inicio - 0.1, 0.45)) * 0.6 + (i > 1 ? 0.4 : suave(prog(t, e.inicio, 0.45)) * 0.4));

  // cámara del HUD: balanceo suave (paralaje entre capas)
  camHud.position.set(Math.sin(t * 0.5) * 55, Math.sin(t * 0.37 + 1) * 38, DIST);
  camHud.lookAt(0, 0, 0);

  // Metrín en la esquina / cierre
  const datosEsc = !esIntro && !esCierre;
  metrinH.visible = brilloH.visible = !esIntro;
  const tiemposEv = Object.values(e.eventos);
  let brinco = 0;
  for (const tv of tiemposEv) { const k = prog(t, tv, 0.36); if (k > 0 && k < 1) brinco = Math.max(brinco, Math.sin(k * Math.PI)); }
  const aplasta = brinco * -0.6 + boca * 0.3;
  if (datosEsc) {
    const entra = i === 1 ? salida(prog(t, e.inicio, 0.6)) : 1;
    const x = mezcla(-200, 172, entra), yb = 1538;
    metrinH.scale.setScalar(4.55);
    pon(metrinH, x, yb - brinco * 8, 40);
    metrinH.rotation.set(0.1, 0.38 + 0.12 * Math.sin(t * 1.3) - 0.1 * brinco, 0.025 * Math.sin(t * 2.1));
    pon(brilloH, x, yb - 120, -60); brilloH.scale.setScalar(520);
  } else if (esCierre) {
    const u = t - e.inicio;
    const k = salida(prog(u, 0.15, 0.9));
    metrinH.scale.setScalar(8.6);
    pon(metrinH, mezcla(-350, 500, k), 1490 - brinco * 40 - 8 * Math.sin(t * 2.4), 60);
    metrinH.rotation.set(0.1, mezcla(0.6, 0.18 * Math.sin(u * 1.2), k), 0.02 * Math.sin(t * 1.9));
    pon(brilloH, 500, 1200, -80); brilloH.scale.setScalar(1100);
  }
  metrinH.userData.animar(t, boca, aplasta);

  balonH.visible = esCierre;
  if (esCierre) {
    const k = rebote(prog(t, e.inicio + 0.7, 0.7));
    balonH.scale.setScalar(115 * k);
    pon(balonH, 880, 1330 + 14 * Math.sin(t * 2), 120);
    balonH.rotation.set(0.25 * Math.sin(t), -0.3, 0.55 + 0.15 * Math.sin(t * 1.7));
  }
  // anillo: intro y cierre
  anillo.visible = haloAnillo.visible = false;
  if (esIntro || esCierre) {
    const ap = esIntro ? prog(t, e.inicio + 3.6, 0.8) : prog(t, e.inicio + 1.0, 0.8);
    if (ap > 0) {
      anillo.visible = haloAnillo.visible = true;
      const [x, y, r] = esIntro ? [152, 915, 80] : [150, 975, 90];
      const sal = esIntro ? prog(t, e.fin - 0.42, 0.22) : 0;
      anillo.scale.setScalar(r * rebote(ap) * (1 - sal));
      pon(anillo, x, y + 10 * Math.sin(t * 1.8), 80);
      anillo.rotation.set(0.15, -3.5 * (1 - salida(ap)) + 0.55 * Math.sin(t * 1.4), -0.12);
      anillo.userData.destellar(t);
      pon(haloAnillo, x, y, 0); haloAnillo.scale.setScalar(r * 4.2 * ap * (1 - sal));
    }
  }
  confetiH.visible = confetiF.visible = !esIntro;
  confetiH.userData.animar(t, 130, -1, esCierre ? 1 : 0.35);
  confetiF.userData.animar(t, 260, -1, esCierre ? 1 : 0.3);
  confetiF.visible = esCierre;

  camara.updateMatrixWorld(); camHud.updateMatrixWorld();
  mundo.updateMatrixWorld(); hud.updateMatrixWorld();
  if (enMundo) {
    const zonas = [zonaDe(metrinM, camara)];
    if (balonM.visible) zonas.push(zonaDe(balonM, camara));
    for (const c of [estadio.userData.confeti, cercano, estallido]) despeja(c, camara, zonas);
  }
  if (esCierre) {
    // título, dirección y cajas; anillo; Metrín; balón
    const todo = { d: Infinity };
    despeja(confetiF, camHud, [{ ...todo, x0: 0, y0: 0, x1: W, y1: 820 }, { ...todo, x0: 30, y0: 850, x1: 275, y1: 1100 },
      { ...zonaDe(metrinH, camHud), d: Infinity }, { ...todo, x0: 730, y0: 1190, x1: 1030, y1: 1470 }]);
  }

  // supermuestreo en la intro: sin escalones en los rieles
  const escala = enMundo ? 2 : 1;
  if (renderer.domElement.width !== W * escala) renderer.setSize(W * escala, H * escala, false);
  renderer.clear();
  renderer.render(mundo, camara);
  renderer.clearDepth();
  renderer.render(hud, camHud);

  // composición 2D
  g2.imageSmoothingQuality = 'high';
  g2.drawImage(renderer.domElement, 0, 0, W, H);
  if (latigo > 0.05) {
    g2.globalAlpha = latigo * 0.35;
    g2.fillStyle = COL.crema;
    for (let k = 0; k < 14; k++) g2.fillRect(((k * 397) % 1080) - 200, 150 + ((k * 631) % 1350), 260 + (k % 4) * 140, 4);
    g2.globalAlpha = 1;
  }
  g2.drawImage(cintillo(PROVISIONAL.has(e.tipo)), 0, 14);
  let frase = null;
  for (const f of e.frases) if (t >= f.inicio - 0.1) frase = f;
  if (frase && t < e.fin - 0.1) g2.drawImage(subtitulo(frase.sub), 0, 1770 - 300);
  const negro = Math.max(1 - prog(t, 0, 0.35), prog(t, tiempos.duracion - 0.45, 0.45));
  if (negro > 0) { g2.fillStyle = `rgba(0,0,0,${negro})`; g2.fillRect(0, 0, W, H); }
}

window.seek = seek;
window.cuadro = n => { seek(n); return salidaC.toDataURL('image/jpeg', 0.92); };
window.listo = true;
