// Estadio nocturno: campo, gradas con público, torres de luz, cielo y vías. Todo sin iluminación (barato).
import { THREE, COL, lienzo, textura, brillo, azar, plano, texBrillo } from './comun.mjs';
import { crearConfeti } from './objetos.mjs';

export function crearEstadio() {
  const g = new THREE.Group();
  const r = azar(99);

  // cielo con bruma
  const cielo = textura(lienzo(512, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#04060f'); gr.addColorStop(0.3, '#0B1020'); gr.addColorStop(0.44, '#1d2752');
    gr.addColorStop(0.5, '#3a3f74'); gr.addColorStop(0.56, '#141a33'); gr.addColorStop(1, '#070a14');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,253,240,${0.2 + r() * 0.6})`; c.fillRect(r() * w, r() * h * 0.36, 1.4, 1.4); }
  }));
  const domo = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 24), plano('#ffffff', { map: cielo, side: THREE.BackSide, depthWrite: false }));
  domo.renderOrder = -10; g.add(domo);

  // campo: 1 px = 0.1 unidad; 64 x 130
  const campo = textura(lienzo(1024, 2048, (c, w, h) => {
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#14532f' : '#186238'; c.fillRect(0, i * h / 20, w, h / 20); }
    for (let i = 0; i < 9000; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(190,255,190,.07)'; c.fillRect(r() * w, r() * h, 3, 6); }
    c.fillStyle = COL.vino; c.fillRect(70, 40, w - 140, h * 0.085); c.fillRect(70, h - 40 - h * 0.085, w - 140, h * 0.085);
    c.strokeStyle = 'rgba(255,253,249,.85)'; c.lineWidth = 9; c.strokeRect(70, 40, w - 140, h - 80);
    const y0 = 40 + h * 0.085, y1 = h - y0;
    c.fillStyle = 'rgba(255,253,249,.8)';
    for (let i = 0; i <= 20; i++) {
      const y = y0 + (y1 - y0) * i / 20; c.fillRect(70, y - 3, w - 140, 6);
      if (i < 20) for (let j = 1; j < 5; j++) for (const x of [90, 390, 620, w - 120]) c.fillRect(x, y + (y1 - y0) / 100 * j, 30, 3);
    }
    c.font = '900 84px BC'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 2; i <= 18; i += 2) {
      const y = y0 + (y1 - y0) * i / 20, n = String(50 - Math.abs(10 - i) * 5);
      for (const [x, a] of [[220, Math.PI / 2], [w - 220, -Math.PI / 2]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillText(n, 0, 0); c.restore(); }
    }
    c.fillStyle = 'rgba(242,182,50,.9)'; c.font = '900 110px BC';
    c.fillText('METRO', w / 2, 40 + h * 0.043); c.fillText('METRO', w / 2, h - 40 - h * 0.043);
  }), true);
  campo.anisotropy = 4;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(64, 130), plano('#c4cfc8', { map: campo }));
  piso.rotation.x = -Math.PI / 2; piso.position.z = -20; g.add(piso);
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(190, 40), plano('#0a0f1d'));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.08; g.add(suelo);

  // gradas: anillos ovalados con público
  const publico = textura(lienzo(1024, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#111830'); gr.addColorStop(1, '#1b2342');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const tonos = ['#F07A1A', '#8A1538', '#FFFDF9', '#3d5a9e', '#F2B632', '#46507a', '#2b3560', '#59628c'];
    for (let fila = 0; fila < 24; fila++) {
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, fila * h / 24 + 8, w, 2);
      for (let x = 0; x < w; x += 6) {
        if (r() < 0.12) continue;
        c.globalAlpha = 0.35 + r() * 0.5; c.fillStyle = tonos[Math.floor(r() * tonos.length)];
        c.beginPath(); c.arc(x + r() * 3, fila * h / 24 + 4 + r() * 2, 2.4, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1;
    for (let i = 1; i < 8; i++) { c.fillStyle = '#0a0e1c'; c.fillRect(i * w / 8, 0, 5, h); }
  }), true);
  publico.wrapS = THREE.RepeatWrapping; publico.repeat.set(6, 1);
  const anillo = (r0, r1, y0, y1, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 72, 1, true), mat);
    m.position.set(0, (y0 + y1) / 2, -20); m.scale.z = 1.45; g.add(m); return m;
  };
  const matG = plano('#ffffff', { map: publico, side: THREE.BackSide });
  anillo(50, 62, 2, 13, matG);
  anillo(65, 80, 17, 31, plano('#aab0cc', { map: publico, side: THREE.BackSide }));
  anillo(49.8, 50, 0, 2.1, plano(COL.vino, { side: THREE.BackSide }));
  anillo(62, 62.3, 13, 14.2, plano(COL.naranja, { side: THREE.BackSide }));
  anillo(62.3, 65, 14.2, 17, plano('#0d1328', { side: THREE.BackSide }));
  anillo(80, 80.2, 31, 32.2, plano(COL.oro, { side: THREE.BackSide }));

  // celulares y destellos del público
  const np = 900, pos = new Float32Array(np * 3), col = new Float32Array(np * 3), base = [];
  for (let i = 0; i < np; i++) {
    const alto = r() < 0.55, k = r(), a = r() * Math.PI * 2;
    const rad = (alto ? 65 + 15 * k : 50 + 12 * k) - 0.8, y = alto ? 17 + 14 * k : 2 + 11 * k;
    pos.set([Math.sin(a) * rad, y, Math.cos(a) * rad * 1.45 - 20], i * 3);
    base.push({ f: r() * 6.28, w: 1 + r() * 4, c: new THREE.Color(r() < 0.6 ? '#dfeaff' : r() < 0.6 ? '#ffd77a' : '#ff9a4a') });
  }
  const gp = new THREE.BufferGeometry();
  gp.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gp.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const luces = new THREE.Points(gp, new THREE.PointsMaterial({ size: 1.1, map: texBrillo(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  luces.frustumCulled = false; g.add(luces);

  // torres de luz con haces
  const haz = textura(lienzo(64, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  }));
  const lampara = textura(lienzo(256, 128, (c, w, h) => {
    c.fillStyle = '#141a2c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { c.fillStyle = '#fffdf2'; c.beginPath(); c.arc(22 + i * 42, 22 + j * 42, 15, 0, 7); c.fill(); }
  }), true);
  const haces = [];
  for (const [x, z] of [[-44, -72], [44, -72], [-58, -18], [58, -18], [-22, -98], [22, -98]]) {
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 44, 6), plano('#222b45')); poste.position.set(x, 22, z); g.add(poste);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.5), plano('#ffffff', { map: lampara })); p.position.set(x, 45, z); p.lookAt(0, 8, 0); g.add(p);
    const b = brillo('#cfe0ff', 24, 0.75); b.position.set(x * 0.985, 45, z * 0.985 + 0.5); g.add(b);
    const obj = new THREE.Vector3(x * 0.25, 0, z * 0.35), orig = new THREE.Vector3(x, 45, z);
    const dir = obj.clone().sub(orig), L = dir.length();
    const cono = new THREE.ConeGeometry(8, L, 20, 1, true); cono.translate(0, -L / 2, 0);
    const c = new THREE.Mesh(cono, plano('#9fb8ff', { map: haz, transparent: true, opacity: 0.085, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide }));
    c.position.copy(orig); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    g.add(c); haces.push(c);
  }

  // vías por donde llega Metrín
  const vias = new THREE.Group(); g.add(vias);
  const acero = plano('#aeb9d0'), madera = plano('#2b2220');
  for (const x of [-1.1, 1.1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 100), acero); v.position.set(x, 0.23, -42); vias.add(v); }
  const dur = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 0.12, 0.6), madera, 66);
  const o = new THREE.Object3D();
  for (let i = 0; i < 66; i++) { o.position.set(0, 0.06, 7.5 - i * 1.5); o.updateMatrix(); dur.setMatrixAt(i, o.matrix); }
  vias.add(dur);

  const confeti = crearConfeti(420, [60, 36, 70], 0.42, 7);
  confeti.position.set(0, 17, -12); g.add(confeti);

  g.userData.vias = vias;
  g.userData.confeti = confeti;
  g.userData.animar = t => {
    for (let i = 0; i < np; i++) {
      const b = base[i], k = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * b.w + b.f)), 3);
      col[i * 3] = b.c.r * k; col[i * 3 + 1] = b.c.g * k; col[i * 3 + 2] = b.c.b * k;
    }
    gp.attributes.color.needsUpdate = true;
    haces.forEach((h, i) => { h.material.opacity = 0.075 + 0.025 * Math.sin(t * 0.9 + i * 1.7); });
    confeti.userData.animar(t, 2.2);
  };
  return g;
}
