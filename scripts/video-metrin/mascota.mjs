// Metrín: extrusión 3D fiel a components/ui/TrenMetro.tsx (viewBox 64).
// Coordenadas: x = vx-32, y = 62.5-vy (la base del riel queda en y=0). Nunca se deforma.
import { THREE, COL, juguete, plano, formaRect, brillo, lim } from './comun.mjs';

const X = v => v - 32, Y = v => 62.5 - v;
const D = 26.4;            // fondo = 60 % del ancho (44)
const F = D / 2;           // cara frontal

/** extrusión con bisel cuyo contorno final es exactamente `forma` */
function extruir(forma, fondo, bisel, mat, zCentro = 0, seg = 5) {
  const g = new THREE.ExtrudeGeometry(forma, {
    depth: fondo - 2 * bisel, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel,
    bevelOffset: -bisel, bevelSegments: seg, curveSegments: 20,
  });
  g.translate(0, 0, -(fondo - 2 * bisel) / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.z = zCentro;
  return m;
}
const caja = (vx, vy, w, h, r) => formaRect(X(vx), Y(vy + h), w, h, r);
const disco = (vx, vy, r, z, prof, mat) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, prof, 28), mat);
  m.rotation.x = Math.PI / 2; m.position.set(X(vx), Y(vy), z);
  return m;
};

export function crearMetrin() {
  const raiz = new THREE.Group();
  const cuerpoG = new THREE.Group(); raiz.add(cuerpoG);
  const naranja = juguete(COL.naranja, { brillo: 0.6, contorno: 0.6, colorContorno: '#ffd9a0' });
  const negro = juguete(COL.negro, { brillo: 0.5, contorno: 0.45 });
  const vino = juguete(COL.vino, { brillo: 0.45, contorno: 0.35 });
  const crema = juguete(COL.crema, { brillo: 0.25, contorno: 0.1, emisivo: 0.72 });

  cuerpoG.add(extruir(caja(10, 6, 44, 48, 14), D, 4.5, naranja));
  // contorno negro grueso: casco exterior visto por detrás
  const tinta = plano(COL.negro, { side: THREE.BackSide });
  cuerpoG.add(extruir(caja(8.4, 4.4, 47.2, 51.2, 15.6), D + 3.2, 5.6, tinta));

  // franja vino: rodea el cuerpo entre y=40 y 46
  const inset = vy => { const d = vy - 40; return d <= 0 ? 0 : 14 - Math.sqrt(196 - d * d); };
  const s = new THREE.Shape();
  const n = 8;
  for (let i = 0; i <= n; i++) { const vy = 46 - 6 * i / n; const x = X(10.4 + inset(vy)); i ? s.lineTo(x, Y(vy)) : s.moveTo(x, Y(vy)); }
  for (let i = 0; i <= n; i++) { const vy = 40 + 6 * i / n; s.lineTo(X(53.6 - inset(vy)), Y(vy)); }
  cuerpoG.add(extruir(s, D + 0.5, 0.25, vino, 0, 2));

  // parabrisas
  cuerpoG.add(extruir(caja(14.75, 10.75, 34.5, 22.5, 8.2), 2.4, 0.5, negro, F - 0.1, 2));
  cuerpoG.add(extruir(caja(17.25, 13.25, 29.5, 17.5, 5.8), 2.4, 0.6, crema, F + 0.45, 2));
  const zc = F + 1.65;       // superficie del parabrisas

  // ojos con brillos
  const ojos = [];
  for (const vx of [26, 38]) {
    const o = new THREE.Group(); o.position.set(X(vx), Y(22), zc);
    const bola = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), juguete(COL.negro, { brillo: 0.3, contorno: 0.1 }));
    bola.scale.z = 0.55; o.add(bola);
    const b1 = new THREE.Mesh(new THREE.CircleGeometry(1.05, 16), plano('#ffffff')); b1.position.set(1.1, 1.1, 1.9); o.add(b1);
    const b2 = new THREE.Mesh(new THREE.CircleGeometry(0.45, 10), plano('#ffffff')); b2.position.set(-0.9, -1.0, 1.85); o.add(b2);
    cuerpoG.add(o); ojos.push(o);
  }
  // cachetes rosas
  for (const vx of [21, 43]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 12), plano('#F9C9DF'));
    c.scale.z = 0.28; c.position.set(X(vx), Y(27), zc - 0.1); cuerpoG.add(c);
  }
  // sonrisa (curva del SVG) y boca que se abre
  const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-4, 0, 0), new THREE.Vector3(0, -3.5, 0), new THREE.Vector3(4, 0, 0));
  const labio = new THREE.Group(); labio.position.set(0, Y(27.5), zc + 0.35); cuerpoG.add(labio);
  const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 24, 1, 10), plano(COL.negro));
  labio.add(tubo);
  for (const x of [-4, 4]) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), plano(COL.negro)); p.position.x = x; labio.add(p); }
  const fb = new THREE.Shape();
  fb.moveTo(-4, 0); fb.quadraticCurveTo(0, -3.5, 4, 0); fb.quadraticCurveTo(0, -0.6, -4, 0);
  const boca = new THREE.Mesh(new THREE.ShapeGeometry(fb, 20), plano('#4a0d1c')); boca.position.z = 0.1; labio.add(boca);
  const borde = new THREE.Mesh(new THREE.TubeGeometry(curva, 24, 0.6, 8), plano(COL.negro)); labio.add(borde);

  // faros
  const faros = [];
  for (const vx of [19, 45]) {
    cuerpoG.add(disco(vx, 36, 3.35, F + 0.2, 1.8, negro));
    const l = new THREE.Mesh(new THREE.SphereGeometry(2.45, 20, 12), plano('#FFE27A'));
    l.scale.z = 0.6; l.position.set(X(vx), Y(36), F + 1.0); cuerpoG.add(l);
    const p = new THREE.Mesh(new THREE.CircleGeometry(0.8, 12), plano('#fffbe6')); p.position.set(X(vx) - 0.6, Y(36) + 0.6, F + 2.55); cuerpoG.add(p);
    const b = brillo('#ffd869', 15, 0.55); b.position.set(X(vx), Y(36), F + 3.5); cuerpoG.add(b); faros.push(b);
  }
  // techo: rejilla discreta que da volumen sin alterar la silueta frontal
  const techo = extruir(caja(22, 5.2, 20, 2.2, 1), D * 0.5, 0.6, juguete('#c95f0c'), -2, 2);
  cuerpoG.add(techo);

  // ruedas (delante y detrás) y riel corto
  const ruedas = [];
  const llanta = juguete(COL.negro, { brillo: 0.6, contorno: 0.8 });
  for (const z of [F - 4, -F + 4]) for (const vx of [21, 43]) {
    const r = new THREE.Group(); r.position.set(X(vx), Y(55), z);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 4.4, 28), llanta); c.rotation.x = Math.PI / 2; r.add(c);
    const cubo = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), juguete('#8d93a3')); cubo.position.z = 2.2; cubo.scale.z = 0.5; r.add(cubo);
    raiz.add(r); ruedas.push(r);
  }
  const rielMat = juguete('#2a2622', { brillo: 0.8, contorno: 0.9 });
  const riel = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 36, 4, 12), rielMat);
  riel.rotation.z = Math.PI / 2; riel.position.set(0, Y(61), F - 4); raiz.add(riel);

  /** t: segundos; amp: boca 0..1; aplasta: -1..1 (máx. 4 %) */
  raiz.userData.animar = (t, amp = 0, aplasta = 0) => {
    const c = (t + 0.7) % 3.1;
    const parpadeo = c < 0.16 ? 1 - Math.sin(c / 0.16 * Math.PI) * 0.9 : 1;
    for (const o of ojos) o.scale.y = parpadeo;
    boca.scale.y = 0.15 + amp * 2.1;
    borde.scale.y = 1 + amp * 1.1;
    borde.visible = amp > 0.08;
    const q = lim(aplasta, -1, 1) * 0.04;
    cuerpoG.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    cuerpoG.position.y = 6 * q;
  };
  raiz.userData.faros = faros;
  raiz.userData.animar(0);
  return raiz;
}

/** sombra de contacto falsa */
export function sombra(ancho, fondo, opacidad = 0.6) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, fondo), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: opacidad, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
