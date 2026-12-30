// Utilidades compartidas: colores, curvas, azar con semilla, materiales y texto en lienzo.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false; // los colores se usan tal cual (sRGB de la marca)

export const COL = {
  noche: '#0B1020', naranja: '#F07A1A', vino: '#8A1538', oro: '#F2B632', crema: '#FFFDF9',
  negro: '#15120F', verde: '#1FAF5A', plata: '#C9D3E3', gris: '#5A6274',
};
export const W = 1080, H = 1920;

export const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mezcla = (a, b, k) => a + (b - a) * k;
export const suave = k => { k = lim(k); return k * k * (3 - 2 * k); };
export const salida = k => 1 - Math.pow(1 - lim(k), 3);
export const rebote = k => { k = lim(k); const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
/** progreso 0..1 desde t0 durante d segundos */
export const prog = (t, t0, d) => lim((t - t0) / d);

export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lienzo(w, h, pintar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  if (pintar) pintar(c.getContext('2d'), w, h);
  return c;
}
export function textura(c, mip = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = 2;
  return t;
}
export const fuente = (tam, peso = 800) => `${peso} ${tam}px BC`;

/** texto centrado que se encoge para caber en `ancho` */
export function texto(g, s, x, y, tam, { color = COL.crema, peso = 800, ancho = 0, alinear = 'center', borde = 0, colorBorde = COL.negro, base = 'middle' } = {}) {
  g.font = fuente(tam, peso);
  if (ancho) {
    const m = g.measureText(s).width;
    if (m > ancho) { tam = tam * ancho / m; g.font = fuente(tam, peso); }
  }
  g.textAlign = alinear; g.textBaseline = base;
  if (borde) { g.lineJoin = 'round'; g.lineWidth = borde; g.strokeStyle = colorBorde; g.strokeText(s, x, y); }
  g.fillStyle = color;
  g.fillText(s, x, y);
  return tam;
}
export function rectR(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

export function partirLineas(g, s, ancho) {
  const p = s.split(' '), L = [''];
  for (const w of p) {
    const prueba = L[L.length - 1] ? L[L.length - 1] + ' ' + w : w;
    if (g.measureText(prueba).width > ancho && L[L.length - 1]) L.push(w);
    else L[L.length - 1] = prueba;
  }
  return L;
}

/** resplandor precalculado (sustituye al post-proceso) */
let _brillo;
export function texBrillo() {
  if (!_brillo) _brillo = textura(lienzo(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.55)');
    r.addColorStop(0.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }), true);
  return _brillo;
}
export function brillo(color, tam, opacidad = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color, opacity: opacidad, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(tam);
  return s;
}

/** material "juguete brillante": luz fija en cámara, reflejo y luz de contorno. De frente ≈ color exacto. */
export function juguete(color, { brillo: gl = 0.55, contorno = 0.55, colorContorno = '#9fc4ff', mapa = null, emisivo = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uGloss: { value: gl }, uRim: { value: contorno },
      uRimColor: { value: new THREE.Color(colorContorno) }, uMap: { value: mapa }, uEmi: { value: emisivo },
    },
    defines: mapa ? { CON_MAPA: 1 } : {},
    vertexShader: `
      varying vec3 vN; varying vec3 vP; varying vec2 vUv;
      void main(){
        vUv = uv;
        vec4 p = modelViewMatrix * vec4(position,1.0);
        vP = p.xyz; vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uRimColor; uniform float uGloss, uRim, uEmi; uniform sampler2D uMap;
      varying vec3 vN; varying vec3 vP; varying vec2 vUv;
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 v = normalize(-vP);
        vec3 L = normalize(vec3(-0.45,0.6,0.66));
        float d = max(dot(n,L),0.0);
        vec3 base = uColor;
        #ifdef CON_MAPA
          base *= texture2D(uMap, vUv).rgb;
        #endif
        vec3 c = base * (0.56 + 0.66*d);
        c = mix(c, base, uEmi);
        vec3 h = normalize(L+v);
        c += vec3(1.0,0.96,0.9) * pow(max(dot(n,h),0.0), 48.0) * uGloss;
        vec3 r = reflect(-v,n);
        c += uGloss*0.22*smoothstep(0.45,0.62,r.y)*(1.0-smoothstep(0.62,0.95,r.y));
        float f = pow(1.0-clamp(dot(n,v),0.0,1.0), 2.6);
        c += uRimColor * f * uRim;
        gl_FragColor = vec4(c,1.0);
      }`,
  });
}
export const plano = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

export function formaRect(x, y, w, h, r) {
  const s = new THREE.Shape();
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
export { THREE };
