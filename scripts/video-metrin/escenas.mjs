// Contenido de cada tipo de escena. Cada constructor devuelve { g, upd(t) } con t = segundos absolutos.
import { THREE, COL, texto, rectR, prog, salida, rebote, suave, partirLineas, fuente, brillo, mezcla } from './comun.mjs';
import { pon, rotulo, letrero, tarjeta, logo, pildora } from './tarjetas.mjs';

const CONF = { AFC: 'Americana', NFC: 'Nacional' };
const vacio = { fondo: ['rgba(20,28,56,.62)', 'rgba(10,15,34,.62)'] };

function base() {
  const g = new THREE.Group(), anims = [];
  return {
    g,
    add(o, x, y, z = 0) { pon(o, x, y, z); g.add(o); return o; },
    anim(f) { anims.push(f); },
    upd: t => anims.forEach(f => f(t)),
  };
}
/** entrada tipo "aterrizaje": llega girando desde el frente justo en t0 */
function aterriza(s, o, t0, { dur = 0.42, giro = 1.3, z = 500, dy = 0, dx = 0 } = {}) {
  const x0 = o.position.x, y0 = o.position.y, z0 = o.position.z;
  s.anim(t => {
    const k = prog(t, t0 - dur * 0.45, dur), e = salida(k);
    o.visible = k > 0;
    o.position.set(x0 + dx * (1 - e), y0 + dy * (1 - e), z0 + z * (1 - e));
    o.rotation.x = -giro * (1 - e);
    const golpe = prog(t, t0 + dur * 0.55, 0.22);
    o.scale.setScalar(1 + 0.045 * Math.sin(golpe * Math.PI));
  });
}
function titulo(s, t0, principal, secundario, { y = 195, tam = 100 } = {}) {
  const a = s.add(letrero(principal, tam), 540, y, 10);
  aterriza(s, a, t0 + 0.2, { z: 250, giro: 0.9 });
  if (secundario) {
    const b = s.add(letrero(secundario, 50, { color: COL.oro, peso: 800, borde: 8 }), 540, y + tam * 0.72, 10);
    aterriza(s, b, t0 + 0.34, { z: 150 });
  }
}

// ------------------------------------------------------------ intro
function intro(esc, ctx) {
  const s = base(), t0 = esc.inicio;
  const relieve = (str, tam, color, canto, y, t1) => {
    const grupo = new THREE.Group();
    for (let i = 9; i >= 0; i--) {
      const m = letrero(str, tam, { color: i ? canto : color, borde: i === 9 ? 22 : 0, ancho: 960 });
      m.material.depthWrite = true; m.material.alphaTest = 0.5;
      m.position.z = -i * 5; grupo.add(m);
    }
    s.add(grupo, 540, y, 60);
    s.anim(t => {
      const k = prog(t, t1, 0.7), e = rebote(k);
      grupo.visible = k > 0;
      grupo.scale.setScalar(mezcla(0.2, 1, e));
      grupo.rotation.y = -1.5 * (1 - salida(k)) + 0.16 * Math.sin((t - t1) * 0.9);
      grupo.rotation.x = 0.12 * Math.sin((t - t1) * 0.7 + 1);
    });
  };
  relieve('QUINIELA', 270, COL.crema, '#7d8199', 285, t0 + 2.0);
  relieve('METRO NFL', 215, COL.naranja, COL.vino, 505, t0 + 2.25);
  const p = tarjeta(860, 112, (g, w, h) => texto(g, 'Playoffs explicados fácil', w / 2, h / 2 + 3, 72, { color: COL.noche, peso: 900, ancho: w - 60 }),
    { fondo: ['#ffd76a', COL.oro], canto: '#9a6a0c', radio: 56 });
  s.add(p, 540, 668, 30);
  aterriza(s, p, t0 + 2.95);
  return s;
}

// ------------------------------------------------------------ título
function escTitulo(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio;
  const m = document.createElement('canvas').getContext('2d');
  m.font = fuente(140, 900);
  const L = partirLineas(m, esc.def.texto, 940);
  const y0 = 560 - (L.length - 1) * 75;
  L.forEach((l, i) => {
    const o = s.add(letrero(l, 140, { color: i === L.length - 1 ? COL.naranja : COL.crema }), 540, y0 + i * 150, 30);
    aterriza(s, o, t0 + 0.35 + i * 0.16, { z: 700, dy: -60 });
  });
  const colores = [['#1FAF5A', '#12753b'], ['#d5deee', '#8f9bb3'], [COL.naranja, '#a9500b']];
  esc.def.chips.forEach((c, i) => {
    const o = tarjeta(720, 118, (g, w, h) => texto(g, c, w / 2, h / 2 + 4, 82, { color: COL.noche, peso: 900 }),
      { fondo: [colores[i % 3][0], colores[i % 3][0]], canto: colores[i % 3][1], radio: 59 });
    s.add(o, 540, 880 + i * 138, 20);
    aterriza(s, o, ev['chip' + i], { dx: i % 2 ? 700 : -700, z: 200 });
  });
  return s;
}

// ------------------------------------------------------------ resultados
function resultados(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, { datos, logos } = ctx, nom = datos.equipos;
  titulo(s, t0, 'Marcadores', 'Semana ' + datos.semana);
  const est = datos.resultados.find(r => r.estelar) || datos.resultados[0];
  const otros = datos.resultados.filter(r => r !== est);
  const big = tarjeta(1000, 440, (g, w) => {
    pildora(g, 'Juego estelar', w / 2, 48, 42, COL.vino, COL.crema);
    for (const [id, x, pts, gana] of [[est.gana, 180, est.pg, true], [est.pierde, 820, est.pp, false]]) {
      g.globalAlpha = gana ? 1 : 0.72;
      logo(g, logos[id], x, 220, 130, { aro: gana ? COL.oro : '#8b93a7' });
      texto(g, nom[id], x, 392, 70, { color: gana ? COL.oro : '#c3c9d8', peso: 900, ancho: 320 });
      g.globalAlpha = 1;
      texto(g, String(pts), x < 540 ? 401 : 599, 232, 190, { color: gana ? COL.crema : '#8d95a9', peso: 900, ancho: 155 });
    }
    g.fillStyle = COL.naranja; g.fillRect(491, 228, 18, 9);
  }, { canto: COL.naranja, borde: COL.oro });
  s.add(big, 540, 535, 0);
  aterriza(s, big, ev[est.gana], { z: 900, giro: 0.8 });

  const dos = otros.length > 5;
  const filas = dos ? Math.ceil(otros.length / 2) : otros.length;
  const paso = Math.min(95, 450 / Math.max(1, filas)), alto = paso - 10, w = dos ? 495 : 1000;
  otros.forEach((r, i) => {
    const col = dos ? i % 2 : 0, fila = dos ? Math.floor(i / 2) : i;
    const x = dos ? 285 + col * 510 : 540, y = 780 + fila * paso + alto / 2;
    s.add(tarjeta(w, alto, null, { ...vacio, grosor: 8, radio: 18, canto: '#1a2244' }), x, y, -40);
    const o = tarjeta(w, alto, (g, W, h) => {
      const m = h / 2, rl = h * 0.43;
      g.fillStyle = COL.naranja; g.fillRect(0, 16, 8, h - 32);
      logo(g, logos[r.gana], 24 + rl, m, rl);
      logo(g, logos[r.pierde], W - 24 - rl, m, rl, { aro: '#8b93a7' });
      if (!dos) {
        texto(g, nom[r.gana], 130, m + 3, 60, { alinear: 'left', peso: 900, ancho: 240 });
        texto(g, nom[r.pierde], W - 130, m + 3, 60, { alinear: 'right', color: '#9aa2b8', ancho: 240 });
      }
      texto(g, String(r.pg), W / 2 - (dos ? 48 : 70), m + 3, Math.min(74, h * 0.82), { color: COL.oro, peso: 900 });
      texto(g, '-', W / 2, m, 50, { color: '#8d95a9' });
      texto(g, String(r.pp), W / 2 + (dos ? 48 : 70), m + 3, Math.min(74, h * 0.82), { color: '#9aa2b8', peso: 900 });
    }, { grosor: 16, radio: 18 });
    s.add(o, x, y, 0);
    aterriza(s, o, ev[r.gana], { dx: 500, z: 200 });
  });
  return s;
}

// ------------------------------------------------------------ reglas
function reglas(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio;
  titulo(s, t0, 'Así se clasifica', '7 equipos por conferencia');
  const leyenda = (str, y, fondo, canto, t1) => {
    const o = tarjeta(780, 84, (g, w, h) => texto(g, str, w / 2, h / 2 + 3, 58, { color: COL.noche, peso: 900, ancho: w - 50 }), { fondo, canto, radio: 42, grosor: 16 });
    s.add(o, 540, y); aterriza(s, o, t1, { dx: -800 });
  };
  leyenda('4 Campeones de división', 370, ['#ffd76a', COL.oro], '#9a6a0c', ev.oro0 - 0.1);
  leyenda('3 Comodines', 470, ['#eef2fa', '#b9c4d8'], '#6f7b94', ev.plata0 - 0.1);
  ['AFC', 'NFC'].forEach((c, col) => {
    const cx = 285 + col * 510;
    const l = s.add(letrero(CONF[c], 66, { ancho: 440 }), cx, 585, 0); aterriza(s, l, t0 + 0.5 + col * 0.1);
    for (let i = 0; i < 7; i++) {
      const oro = i < 4;
      const w = oro ? 236 : 154, h = oro ? 180 : 170;
      const x = oro ? cx + (i % 2 ? 123 : -123) : cx + (i - 5) * 164;
      const y = oro ? 735 + Math.floor(i / 2) * 196 : 1140;
      s.add(tarjeta(w, h, null, { ...vacio, grosor: 8, radio: 22, canto: '#1a2244' }), x, y, -46);
      const o = tarjeta(w, h, (g, W, H) => texto(g, String(i + 1), W / 2, H / 2 + 6, 130, { color: COL.noche, peso: 900 }),
        { fondo: oro ? ['#ffe28a', '#e6a51f'] : ['#f4f7fd', '#a9b5cc'], canto: oro ? '#8f6008' : '#5f6b85', radio: 22, grosor: 34 });
      s.add(o, x, y, 0);
      const t1 = ev[(oro ? 'oro' + i : 'plata' + (i - 4))] + col * 0.05;
      aterriza(s, o, t1, { z: 700 });
      if (i === 0) {
        const tag = tarjeta(228, 66, (g, W, H) => texto(g, 'Descansa', W / 2, H / 2 + 2, 52, { peso: 900 }), { fondo: ['#1FAF5A', '#137a3d'], canto: '#0b4a25', radio: 33, grosor: 12 });
        s.add(tag, x, y + 74, 130); aterriza(s, tag, ev.descansa + 0.15, { z: 400 });
        const halo = brillo('#ffd76a', 520, 0); s.add(halo, x, y, -20);
        const bx = o.position.x, by = o.position.y;
        s.anim(t => {
          const k = salida(prog(t, ev.descansa, 0.5));
          o.position.y = by + 8 * k; o.position.z += 60 * k;
          if (k > 0) o.rotation.y = 0.14 * Math.sin(t * 2.4) * k; else o.rotation.y = 0;
          halo.material.opacity = 0.75 * k;
        });
      }
    }
  });
  return s;
}

// ------------------------------------------------------------ clasificados
function clasificados(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, { datos, logos } = ctx, nom = datos.equipos;
  titulo(s, t0, 'Ya tienen boleto', 'Clasificados');
  const rec = Object.fromEntries([...datos.siembra.AFC, ...datos.siembra.NFC, ...datos.enPelea]);
  const ids = datos.clasificados, n = ids.length;
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4, filas = Math.max(1, Math.ceil(n / cols));
  const cw = (1020 - 20 * (cols - 1)) / cols, ch = Math.min(480, (920 - 20 * (filas - 1)) / filas);
  ids.forEach((id, i) => {
    const fila = Math.floor(i / cols), enFila = Math.min(cols, n - fila * cols);
    const x = 540 + (i % cols - (enFila - 1) / 2) * (cw + 20), y = 312 + fila * (ch + 20) + ch / 2;
    const k = Math.min(cw / 500, ch / 480);
    // chica: 5 a 9 equipos; mini: 10 o más (sin sello, borde verde)
    const mini = ch < 260, chica = !mini && k < 0.9, borde = mini ? '#1FAF5A' : COL.oro;
    const [yLogo, rLogo, yNom, tNom, yRec, tRec] = mini ? [0.29, 52, 0.68, 46, 0.885, 40]
      : chica ? [0.285, 120 * k, 0.725, 92 * k, 0.9, 42] : [0.33, 132 * k, 0.765, 102 * k, 0.925, 72 * k];
    s.add(tarjeta(cw, ch, null, { ...vacio, grosor: 8, canto: '#1a2244' }), x, y, -60);
    const o = tarjeta(cw, ch, (g, w, h) => {
      logo(g, logos[id], w / 2, h * yLogo, rLogo, { aro: borde });
      texto(g, nom[id], w / 2, h * yNom, Math.max(42, tNom), { peso: 900, ancho: w - 30 });
      texto(g, rec[id] || '', w / 2, h * yRec, Math.max(40, tRec), { color: COL.oro });
    }, { canto: borde, borde, grosor: 36 });
    s.add(o, x, y);
    aterriza(s, o, ev[id], { z: 800, giro: 1.5 });
    if (mini) return;
    const sello = rotulo(Math.round(430 * k), Math.round(88 * k), (g, w, h) => {
      g.fillStyle = '#1FAF5A'; rectR(g, 4, 4, w - 8, h - 8, 14 * k); g.fill();
      g.strokeStyle = COL.crema; g.lineWidth = 6 * k; rectR(g, 12 * k, 12 * k, w - 24 * k, h - 24 * k, 8 * k); g.stroke();
      texto(g, 'CLASIFICADO', w / 2, h / 2 + 3, 68 * k, { peso: 900, ancho: w - 40 * k });
    });
    s.add(sello, x, y + ch * (chica ? 0.045 : 0.07), 30);
    s.anim(t => {
      const p = prog(t, ev[id] + 0.3, 0.22);
      sello.visible = p > 0;
      sello.scale.setScalar(mezcla(2.4, 1, salida(p)));
      sello.rotation.z = 0.08;
    });
  });
  return s;
}

// ------------------------------------------------------------ siembra
function siembra(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, { datos, logos } = ctx, nom = datos.equipos;
  const conf = esc.def.conf;
  titulo(s, t0, 'Conferencia ' + CONF[conf], 'Siembra si acabara hoy');
  const filaY = i => 352 + i * 122 + (i >= 4 ? 74 : 0);
  datos.siembra[conf].forEach(([id, rec], i) => {
    const y = filaY(i), com = i >= 4;
    const numero = (g, h) => {
      g.fillStyle = com ? '#c9d3e3' : COL.oro; rectR(g, 10, 10, 92, h - 20, 16); g.fill();
      texto(g, String(i + 1), 56, h / 2 + 4, 88, { color: COL.noche, peso: 900 });
    };
    s.add(tarjeta(1010, 112, (g, w, h) => numero(g, h), { ...vacio, grosor: 8, radio: 22, canto: '#1a2244' }), 540, y, -40);
    const o = tarjeta(1010, 112, (g, w, h) => {
      numero(g, h);
      logo(g, logos[id], 173, h / 2, 52, { aro: com ? '#8b93a7' : COL.oro });
      texto(g, nom[id], 246, h / 2 + 4, 80, { alinear: 'left', peso: 900, ancho: 300 });
      const tags = [];
      if (datos.clasificados.includes(id)) tags.push(['Clasificado', '#1FAF5A', COL.crema]);
      if (i === 0) tags.push(['Descansa', COL.oro, COL.noche]);
      // dos etiquetas: lado a lado entre el nombre y el récord si caben a 40 px; si no, apiladas
      let lado = null;
      if (tags.length > 1) {
        g.font = fuente(80, 900); const desde = 246 + Math.min(300, g.measureText(nom[id]).width) + 14;
        g.font = fuente(74, 900); const hasta = w - 28 - Math.min(170, g.measureText(rec).width) - 14;
        g.font = fuente(40, 800); const anchos = tags.map(([str]) => g.measureText(str).width + 36);
        const libre = hasta - desde - anchos[0] - anchos[1] - 10;
        if (libre >= 0) lado = [desde + libre / 2 + anchos[0] / 2, desde + libre / 2 + anchos[0] + 10 + anchos[1] / 2];
      }
      tags.forEach(([str, f, c], j) => {
        if (lado) pildora(g, str, lado[j], h / 2, 40, f, c);
        else pildora(g, str, 690, h / 2 + (tags.length > 1 ? (j ? 26 : -26) : 0), tags.length > 1 ? 40 : 46, f, c);
      });
      texto(g, rec, w - 28, h / 2 + 4, 74, { alinear: 'right', color: COL.oro, peso: 900, ancho: 170 });
    }, { grosor: 22, radio: 22, canto: com ? '#4a5573' : COL.vino, fondo: i === 0 ? ['#3a2f55', '#1a1838'] : ['#212c55', '#111834'] });
    s.add(o, 540, y);
    aterriza(s, o, ev[id], { z: 350, giro: 1.6 });
  });
  const sep = rotulo(1010, 66, (g, w, h) => {
    g.strokeStyle = COL.naranja; g.lineWidth = 7; g.setLineDash([22, 14]);
    g.beginPath(); g.moveTo(10, h / 2); g.lineTo(w - 10, h / 2); g.stroke();
    g.setLineDash([]);
    pildora(g, 'Comodines', w / 2, h / 2, 48, COL.naranja, COL.noche);
  });
  s.add(sep, 540, (filaY(3) + filaY(4)) / 2, 5);
  const primero = datos.siembra[conf][4];
  aterriza(s, sep, ev[primero[0]] - 0.6, { dx: -900, giro: 0 });
  return s;
}

// ------------------------------------------------------------ eliminados
function eliminados(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, { datos, logos } = ctx, nom = datos.equipos;
  titulo(s, t0, 'En la pelea', null, { y: 175 });
  const pe = datos.enPelea, filas = Math.max(1, Math.ceil(pe.length / 2));
  const ch = Math.min(150, (314 - 14 * (filas - 1)) / filas);
  pe.forEach(([id, rec], i) => {
    const x = pe.length === 1 ? 540 : 285 + (i % 2) * 510, y = 245 + Math.floor(i / 2) * (ch + 14) + ch / 2;
    s.add(tarjeta(495, ch, null, { ...vacio, grosor: 8, canto: '#1a2244' }), x, y, -40);
    const o = tarjeta(495, ch, (g, w, h) => {
      logo(g, logos[id], 88, h / 2, Math.min(66, h * 0.43));
      texto(g, nom[id], 172, h * 0.36, Math.min(68, h * 0.45), { alinear: 'left', peso: 900, ancho: 305 });
      texto(g, rec, 172, h * 0.75, Math.max(42, Math.min(54, h * 0.34)), { alinear: 'left', color: COL.oro });
    }, { canto: COL.naranja, borde: COL.naranja });
    s.add(o, x, y);
    aterriza(s, o, ev[id], { z: 600 });
  });
  const t1 = ev.fuera;
  const cab = s.add(letrero('Eliminados', 80, { color: '#c3c9d8' }), 540, 625); aterriza(s, cab, t1 - 0.1);
  let cont = 0;
  const grupo = (conf, y0, alto) => {
    const ids = datos.eliminados[conf];
    const l = s.add(letrero(CONF[conf], 48, { color: COL.oro, ancho: 500, borde: 8 }), 540, y0); aterriza(s, l, t1);
    if (!ids.length) return;
    const c = ids.length <= 4 ? ids.length : ids.length === 8 || ids.length === 7 ? 4 : 6, f = Math.ceil(ids.length / c);
    const tw = Math.min(230, 1030 / c), th = Math.min(150, alto / f);
    ids.forEach((id, i) => {
      const fila = Math.floor(i / c), enFila = Math.min(c, ids.length - fila * c);
      const x = 540 + (i % c - (enFila - 1) / 2) * tw, y = y0 + 32 + fila * th + th / 2;
      const o = rotulo(Math.floor(tw) - 2, Math.floor(th), (g, w, h) => {
        const r = Math.min(w / 2 - 8, (h - 46) / 2);
        logo(g, logos[id], w / 2, r + 3, r, { gris: true });
        texto(g, nom[id], w / 2, h - 21, 40, { color: '#c3c9d8', ancho: w - 4, borde: 7 });
      });
      s.add(o, x, y);
      aterriza(s, o, t1 + 0.15 + cont++ * 0.07, { z: 300, dur: 0.35 });
    });
  };
  grupo('AFC', 694, 284);
  grupo('NFC', 1044, 160);
  return s;
}

// ------------------------------------------------------------ cruces
function cruces(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, { datos, logos } = ctx, nom = datos.equipos;
  const conf = esc.def.conf, sm = datos.siembra[conf];
  titulo(s, t0, 'Cruces · ' + CONF[conf], 'Si acabara hoy', { tam: 96 });
  [[1, 6], [2, 5], [3, 4]].forEach(([a, b], i) => {
    const y = 448 + i * 300;
    s.add(tarjeta(1010, 280, null, { ...vacio, grosor: 8, canto: '#1a2244' }), 540, y, -60);
    const fondo = tarjeta(1010, 280, (g, w) => {
      texto(g, 'VS', w / 2, 140, 130, { color: COL.oro, peso: 900, borde: 14 });
    }, { canto: COL.vino });
    s.add(fondo, 540, y);
    const t1 = ev['cruce' + i];
    aterriza(s, fondo, t1, { z: 300, giro: 1.2 });
    [[a, 250, -1, 'Local'], [b, 830, 1, 'Visita']].forEach(([k, x, lado, rol]) => {
      const [id, rec] = sm[k];
      const o = rotulo(400, 270, (g, w) => {
        logo(g, logos[id], w / 2, 84, 80);
        texto(g, nom[id], w / 2, 188, 68, { peso: 900, ancho: 380 });
        texto(g, `${rol} · ${rec}`, w / 2, 236, 40, { color: '#c3c9d8', peso: 700 });
        const bx = lado < 0 ? 52 : w - 52;
        g.fillStyle = k >= 4 ? '#c9d3e3' : COL.oro; g.beginPath(); g.arc(bx, 46, 40, 0, 7); g.fill();
        texto(g, String(k + 1), bx, 49, 58, { color: COL.noche, peso: 900 });
      });
      s.add(o, x, y, 40);
      const x0 = o.position.x;
      s.anim(t => {
        const e = salida(prog(t, t1 - 0.1, 0.45));
        o.visible = e > 0;
        o.position.x = x0 + lado * 700 * (1 - e) - lado * 22 * Math.sin(Math.PI * prog(t, t1 + 0.35, 0.3));
      });
    });
  });
  const [id, rec] = sm[0];
  const bye = tarjeta(710, 216, (g, w, h) => {
    logo(g, logos[id], 108, h / 2, 82);
    texto(g, 'Descansa', 215, 66, 96, { alinear: 'left', color: COL.oro, peso: 900, ancho: 460 });
    texto(g, `1 · ${nom[id]}`, 215, 142, 62, { alinear: 'left', peso: 900, ancho: 470 });
    texto(g, rec, 215, 190, 42, { alinear: 'left', color: '#c3c9d8', peso: 700 });
  }, { canto: COL.oro, borde: COL.oro });
  s.add(bye, 690, 1404);
  aterriza(s, bye, ev.bye, { dx: 700, z: 200 });
  return s;
}

// ------------------------------------------------------------ partidos
function partidos(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, { datos, logos } = ctx, nom = datos.equipos;
  titulo(s, t0, 'Partidos clave', `Semana ${datos.semana} · hora del centro de México`);
  const est = datos.partidos.find(p => p.estelar) || datos.partidos[0];
  const otros = datos.partidos.filter(p => p !== est);
  const big = tarjeta(1000, 440, (g, w) => {
    pildora(g, 'Juego estelar', w / 2, 44, 42, COL.vino, COL.crema);
    for (const [id, x] of [[est.visita, 180], [est.local, 820]]) {
      logo(g, logos[id], x, 180, 100);
      texto(g, nom[id], x, 326, 70, { peso: 900, ancho: 320 });
    }
    texto(g, 'VS', w / 2, 150, 150, { color: COL.oro, peso: 900, borde: 14 });
    texto(g, est.dia, w / 2, 254, 50, { ancho: 260 });
    texto(g, est.hora, w / 2, 320, 76, { color: COL.oro, peso: 900, ancho: 260 });
    if (est.nota) {
      g.fillStyle = COL.naranja; rectR(g, 30, 372, w - 60, 54, 27); g.fill();
      texto(g, est.nota, w / 2, 401, 46, { color: COL.noche, peso: 900, ancho: w - 100 });
    }
  }, { canto: COL.naranja, borde: COL.oro });
  s.add(big, 540, 535, 0);
  aterriza(s, big, ev[est.clave], { z: 900, giro: 0.8 });

  const paso = Math.min(95, 470 / Math.max(1, otros.length)), alto = paso - 8;
  otros.forEach((p, i) => {
    const y = 770 + i * paso + alto / 2;
    s.add(tarjeta(1000, alto, null, { ...vacio, grosor: 8, radio: 18, canto: '#1a2244' }), 540, y, -40);
    const o = tarjeta(1000, alto, (g, W, h) => {
      const m = h / 2, rl = h * 0.43;
      g.fillStyle = COL.naranja; g.fillRect(0, 16, 8, h - 32);
      logo(g, logos[p.visita], 24 + rl, m, rl);
      logo(g, logos[p.local], W - 24 - rl, m, rl);
      texto(g, nom[p.visita], 120, m + 3, 60, { alinear: 'left', peso: 900, ancho: 265 });
      texto(g, nom[p.local], W - 120, m + 3, 60, { alinear: 'right', peso: 900, ancho: 265 });
      texto(g, p.dia, W / 2, h * 0.28, 40, { color: '#c3c9d8', ancho: 220 });
      texto(g, p.hora, W / 2, h * 0.73, 46, { color: COL.oro, peso: 900, ancho: 220 });
    }, { grosor: 16, radio: 18 });
    s.add(o, 540, y, 0);
    aterriza(s, o, ev[p.clave], { dx: 500, z: 200 });
  });
  return s;
}

// ------------------------------------------------------------ boletos
function boletos(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, { datos, logos } = ctx, nom = datos.equipos;
  titulo(s, t0, 'Boletos en juego', 'Pueden amarrarlo en la semana ' + datos.semana);
  const rec = Object.fromEntries([...datos.siembra.AFC, ...datos.siembra.NFC, ...datos.enPelea]);
  const cw = 240, ch = 330;
  datos.boletos.forEach((grupo, j) => {
    const verde = grupo.tono === 'verde', tono = verde ? COL.verde : COL.naranja;
    const yCab = 365 + j * 470, y = yCab + 63 + ch / 2;
    const cab = tarjeta(1020, 90, (g, w, h) => {
      texto(g, grupo.titulo, w / 2, h / 2 + 3, 62, { color: verde ? COL.crema : COL.noche, peso: 900, ancho: w - 50 });
    }, { fondo: [tono, tono], canto: verde ? '#12753b' : '#a9500b', radio: 45, grosor: 16 });
    s.add(cab, 540, yCab);
    aterriza(s, cab, ev[grupo.equipos[0]] - 0.25, { dx: -900, giro: 0 });
    const n = grupo.equipos.length;
    grupo.equipos.forEach((id, i) => {
      const x = 540 + (i - (n - 1) / 2) * (cw + 20);
      s.add(tarjeta(cw, ch, null, { ...vacio, grosor: 8, canto: '#1a2244' }), x, y, -60);
      const o = tarjeta(cw, ch, (g, w) => {
        logo(g, logos[id], w / 2, 110, 90, { aro: tono });
        texto(g, nom[id], w / 2, 240, 58, { peso: 900, ancho: w - 24 });
        texto(g, rec[id] || '', w / 2, 298, 52, { color: COL.oro, ancho: w - 30 });
      }, { canto: tono, borde: tono, anchoBorde: 8, grosor: 36 });
      s.add(o, x, y);
      aterriza(s, o, ev[id], { z: 800, giro: 1.5 });
    });
  });
  return s;
}

// ------------------------------------------------------------ cierre
function cierre(esc, ctx) {
  const s = base(), ev = esc.eventos, t0 = esc.inicio, d = esc.def;
  const t = s.add(letrero(d.titulo || 'Entra a la quiniela', 96), 540, 190); aterriza(s, t, t0 + 0.25);
  const url = tarjeta(1040, 190, (g, w, h) => {
    texto(g, d.url, w / 2, h / 2 + 6, 132, { color: COL.noche, peso: 900, ancho: w - 50 });
  }, { fondo: ['#FFFDF9', '#ffe9b8'], canto: COL.naranja, borde: COL.naranja, anchoBorde: 10, grosor: 40 });
  s.add(url, 540, 362, 10); aterriza(s, url, t0 + 0.55, { z: 800 });
  const by = url.position.y;
  s.anim(tt => { url.position.y = by + 5 * Math.sin(tt * 2.2); });
  const caja = (x, arriba, grande, fondo, canto, col, t1) => {
    const o = tarjeta(495, 300, (g, w) => {
      texto(g, arriba, w / 2, 66, 62, { color: col, peso: 800, ancho: w - 40 });
      texto(g, grande, w / 2, 200, 190, { color: col, peso: 900, ancho: w - 50 });
    }, { fondo, canto, grosor: 34 });
    s.add(o, x, 650); aterriza(s, o, t1, { z: 700, giro: 1.5 });
  };
  caja(285, 'Entrada', d.entrada, ['#ff9433', '#e06a0c'], '#8c4207', COL.noche, ev.entrada);
  caja(795, 'Tu campeón', d.bono, ['#a81d48', '#6d0f2c'], '#43081b', COL.crema, ev.bono);
  return s;
}

export const CONSTRUCTORES = { intro, titulo: escTitulo, resultados, reglas, clasificados, siembra, eliminados, cruces, partidos, boletos, cierre };
export const PROVISIONAL = new Set(['clasificados', 'siembra', 'eliminados', 'cruces']);
