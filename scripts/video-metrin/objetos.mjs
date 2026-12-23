// Balón, anillo genérico de campeonato y confeti 3D.
import { THREE, COL, juguete, lienzo, textura, brillo, azar } from './comun.mjs';

/** balón de fútbol americano; largo ≈ 2, eje x */
export function crearBalon() {
  const g = new THREE.Group();
  const tex = textura(lienzo(256, 512, (c, w, h) => {
    c.fillStyle = '#8a4a22'; c.fillRect(0, 0, w, h);
    const r = azar(5);
    for (let i = 0; i < 2600; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(255,210,160,.12)'; c.fillRect(r() * w, r() * h, 2, 2); }
    c.fillStyle = '#FFFDF9';
    c.fillRect(0, h * 0.17, w, h * 0.035); c.fillRect(0, h * 0.795, w, h * 0.035);
    c.strokeStyle = 'rgba(40,15,5,.55)'; c.lineWidth = 3;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(i * w / 4 + 1, 0); c.lineTo(i * w / 4 + 1, h); c.stroke(); }
  }), true);
  const pts = [];
  for (let i = 0; i <= 24; i++) { const a = -1 + i / 12; pts.push(new THREE.Vector2(0.6 * Math.pow(Math.max(0, 1 - a * a), 0.82) + 0.005, a)); }
  const cuerpo = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), juguete('#ffffff', { mapa: tex, brillo: 0.3, contorno: 0.65, colorContorno: '#ffc98a' }));
  cuerpo.rotation.z = Math.PI / 2; g.add(cuerpo);
  const blanco = juguete(COL.crema, { emisivo: 0.5 });
  const costura = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.045, 0.03), blanco); costura.position.z = 0.6; g.add(costura);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.105;
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.04), blanco);
    l.position.set(x, 0, 0.6 - x * x * 0.3); g.add(l);
  }
  return g;
}

/** anillo genérico: aro de oro, corona con diamantes y emblema de balón. Radio ≈ 1 */
export function crearAnillo() {
  const g = new THREE.Group();
  const oro = juguete('#d99a1c', { brillo: 1.0, contorno: 0.8, colorContorno: '#fff0b0' });
  const oroC = juguete(COL.oro, { brillo: 1.0, contorno: 0.6, colorContorno: '#fff6d0' });
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.2, 18, 56), oro); aro.scale.z = 1.7; g.add(aro);
  const tope = new THREE.Group(); tope.position.y = 1.02; g.add(tope);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.54, 0.34, 8), oroC); tope.add(base);
  const piedra = new THREE.MeshBasicMaterial({ color: '#eaf6ff' });
  const piedra2 = juguete('#bfe4ff', { brillo: 1.2, contorno: 1.0, colorContorno: '#ffffff', emisivo: 0.3 });
  const gema = new THREE.OctahedronGeometry(0.095);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const d = new THREE.Mesh(gema, i % 2 ? piedra : piedra2);
    d.position.set(Math.cos(a) * 0.56, 0.2, Math.sin(a) * 0.56); d.rotation.y = -a; tope.add(d);
  }
  const placa = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 32), juguete(COL.vino, { brillo: 0.8 }));
  placa.position.y = 0.22; tope.add(placa);
  const balon = crearBalon(); balon.scale.setScalar(0.34); balon.rotation.set(-Math.PI / 2, 0, 0.5); balon.position.y = 0.36; tope.add(balon);
  tope.rotation.x = 0.55; tope.position.z = 0.12;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = Math.PI / 2 + s * (0.72 + i * 0.2);
    const d = new THREE.Mesh(gema, piedra2); d.position.set(Math.cos(a) * 0.79, Math.sin(a) * 0.79, 0.36); d.scale.setScalar(0.8); g.add(d);
  }
  const destellos = [];
  for (const p of [[-0.55, 1.25, 0.8], [0.5, 1.45, 0.3], [0.75, 0.3, 0.6]]) { const b = brillo('#fff3c4', 0.9, 0.9); b.position.set(...p); g.add(b); destellos.push(b); }
  g.userData.destellar = t => destellos.forEach((b, i) => { const k = Math.pow(Math.max(0, Math.sin(t * 3.1 + i * 2.2)), 6); b.scale.setScalar(0.15 + 1.1 * k); });
  return g;
}

/** confeti instanciado; determinista en t */
export function crearConfeti(n, caja, tam, semilla) {
  const r = azar(semilla);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: '#ffffff' });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(tam, tam * 0.6), mat, n);
  m.frustumCulled = false;
  const colores = ['#F2B632', '#F2B632', '#FFD76A', '#F07A1A', '#FFFDF9', '#c98a10'];
  const P = [];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    P.push({ x: (r() - 0.5) * caja[0], y: r() * caja[1], z: (r() - 0.5) * caja[2], v: 0.6 + r() * 0.8, f: r() * 6.28, w: 2 + r() * 5, a: r(), vx: r() - 0.5, vy: r(), vz: r() - 0.5 });
    m.setColorAt(i, c.set(colores[i % colores.length]));
  }
  const o = new THREE.Object3D();
  /** t: reloj; estallido: segundos desde la explosión (<0 = sin explosión); vel: caída */
  m.userData.animar = (t, vel = caja[1] * 0.06, estallido = -1, fraccion = 1) => {
    m.count = Math.round(n * fraccion);
    for (let i = 0; i < m.count; i++) {
      const p = P[i];
      let x = p.x + Math.sin(t * 1.3 + p.f) * tam * 1.5;
      let y = (((p.y - t * vel * p.v) % caja[1]) + caja[1]) % caja[1] - caja[1] / 2;
      let z = p.z;
      let e = 1;
      if (estallido >= 0) {
        const k = 1 - Math.exp(-estallido * 2.6);
        x = p.vx * caja[0] * 1.1 * k + Math.sin(t * 2 + p.f) * tam;
        y = (p.vy - 0.3) * caja[1] * 0.9 * k - estallido * estallido * vel * 0.5 * p.v;
        z = p.vz * caja[2] * k;
        e = estallido > 0.02 ? 1 : 0;
      }
      o.position.set(x, y, z);
      o.rotation.set(t * p.w + p.f, t * p.w * 0.7, p.f);
      o.scale.setScalar(e * (0.6 + p.a * 0.8));
      o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  return m;
}
