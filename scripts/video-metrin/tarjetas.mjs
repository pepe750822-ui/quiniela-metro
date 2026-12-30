// Piezas del "HUD" 3D: a z=0, 1 unidad = 1 píxel del video (texto nítido y posiciones exactas).
import { THREE, COL, lienzo, textura, texto, rectR, plano, juguete, formaRect, fuente } from './comun.mjs';

/** coloca por centro en píxeles de pantalla */
export function pon(o, x, y, z = 0) { o.position.set(x - 540, 960 - y, z); return o; }

/** rótulo plano transparente */
export function rotulo(w, h, pintar) {
  const t = textura(lienzo(w, h, pintar));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), plano('#ffffff', { map: t, transparent: true, depthWrite: false }));
}
export function letrero(s, tam, { color = COL.crema, peso = 900, ancho = 1000, borde = 12 } = {}) {
  const h = Math.ceil(tam * 1.3);
  return rotulo(ancho + 40, h, g => texto(g, s, (ancho + 40) / 2, h / 2 + tam * 0.03, tam, { color, peso, ancho, borde }));
}

/** tarjeta 3D: canto extruido + cara con textura */
export function tarjeta(w, h, pintar, { radio = 28, grosor = 26, fondo = ['#1b2447', '#0e1430'], borde = 'rgba(255,253,249,.28)', canto = '#8A1538', anchoBorde = 4 } = {}) {
  const grupo = new THREE.Group();
  const cara = lienzo(w, h, g => {
    const gr = g.createLinearGradient(0, 0, w * 0.3, h); gr.addColorStop(0, fondo[0]); gr.addColorStop(1, fondo[1]);
    g.fillStyle = gr; rectR(g, 0, 0, w, h, radio); g.fill();
    g.strokeStyle = borde; g.lineWidth = anchoBorde; rectR(g, anchoBorde / 2, anchoBorde / 2, w - anchoBorde, h - anchoBorde, radio - anchoBorde / 2); g.stroke();
    if (pintar) pintar(g, w, h);
  });
  const geo = new THREE.ExtrudeGeometry(formaRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, radio), { depth: grosor, bevelEnabled: false, curveSegments: 6 });
  const lado = new THREE.Mesh(geo, juguete(canto, { brillo: 0.3, contorno: 0.2 }));
  lado.position.z = -grosor - 1; grupo.add(lado);
  const frente = new THREE.Mesh(new THREE.PlaneGeometry(w, h), plano('#ffffff', { map: textura(cara), transparent: true }));
  grupo.add(frente);
  grupo.userData.frente = frente;
  return grupo;
}

/** logo sobre placa clara circular (legible sobre fondo oscuro) */
export function logo(g, img, cx, cy, r, { gris = false, aro = COL.oro } = {}) {
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, 7);
  const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r);
  if (gris) { gr.addColorStop(0, '#d5d8df'); gr.addColorStop(1, '#b4b9c4'); } else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#dde3ee'); }
  g.fillStyle = gr; g.fill();
  g.lineWidth = Math.max(3, r * 0.06); g.strokeStyle = gris ? '#565e70' : aro; g.stroke();
  g.clip();
  const w = r * 2.4, h = w * img.height / img.width;
  if (gris) { g.filter = 'grayscale(1) contrast(1.25)'; g.globalAlpha = 0.92; }
  g.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  g.restore();
}

/** etiqueta tipo píldora */
export function pildora(g, s, cx, cy, tam, fondo, color) {
  g.font = fuente(tam, 800);
  const w = g.measureText(s).width + tam * 0.9, h = tam * 1.25;
  g.fillStyle = fondo; rectR(g, cx - w / 2, cy - h / 2, w, h, h / 2); g.fill();
  texto(g, s, cx, cy + tam * 0.04, tam, { color });
  return w;
}
