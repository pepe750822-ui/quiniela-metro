#!/usr/bin/env python3
"""Narración (Kokoro), música y efectos sintetizados, y tiempos para la animación.
Uso: voz.py <datos.json> <carpeta_salida>   Modelos: env METRIN_MODELOS (def. /tmp/w/m)"""
import json, os, sys, unicodedata
import numpy as np
import soundfile as sf

FPS = 30
SR = 48000
VOZ, VEL, IDIOMA = 'em_alex', 0.98, 'es-419'      # voz fija
PAUSA, ENTRADA, COLA = 0.25, 0.45, 0.5
INTRO_ACCION, CIERRE_FINAL = 1.8, 2.0
rng = np.random.default_rng(1234)                  # semilla fija: mismo audio cada vez


def plano(s):
    """minúsculas sin acentos, para buscar nombres dentro del subtítulo"""
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')


def remuestrear(x, sr):
    if sr == SR:
        return x
    n = int(round(len(x) * SR / sr))
    return np.interp(np.arange(n) * sr / SR, np.arange(len(x)), x).astype(np.float32)


# ---------------------------------------------------------------- eventos
def momento(frases, texto, respaldo):
    """instante en que se menciona `texto` (proporción por posición de caracteres)"""
    aguja = plano(texto)
    for f in frases:
        s = plano(f['sub'])
        p = s.find(aguja)
        if p >= 0:
            return f['inicio'] + (f['fin'] - f['inicio']) * p / max(1, len(s))
    return respaldo


def reparto(frase, n):
    d = frase['fin'] - frase['inicio']
    return [frase['inicio'] + d * i / max(1, n) for i in range(n)]


def eventos(datos, esc, frases):
    """instantes en que aterriza cada elemento; la animación y los 'tics' usan los mismos"""
    nom = datos['equipos']
    t, ev = esc['tipo'], {}
    f0, fz = frases[0], frases[-1]

    def nombrados(ids, fr):
        resp = reparto(fr[-1], len(ids))
        for i, k in enumerate(ids):
            ev[k] = momento(fr, nom[k], resp[i])

    if t == 'titulo':
        resp = reparto(f0, len(esc['chips']) + 1)
        for i, c in enumerate(esc['chips']):
            ev['chip%d' % i] = momento(frases, c, resp[i + 1])
    elif t == 'resultados':
        rs = datos['resultados']
        est = next((r for r in rs if r.get('estelar')), rs[0])
        ev[est['gana']] = f0['inicio'] + 0.15
        nombrados([r['gana'] for r in rs if r is not est], frases[1:] or frases)
    elif t == 'partidos':
        ps = datos['partidos']
        est = next((p for p in ps if p.get('estelar')), ps[0])
        ev[est['clave']] = f0['inicio'] + 0.15
        nombrados([p['clave'] for p in ps if p is not est], frases[1:] or frases)
    elif t == 'boletos':
        nombrados([k for g in datos['boletos'] for k in g['equipos']], frases)
    elif t == 'reglas':
        a = momento([f0], '4', f0['inicio'] + 0.35 * (f0['fin'] - f0['inicio']))
        b = momento([f0], '3', f0['inicio'] + 0.7 * (f0['fin'] - f0['inicio']))
        for i in range(4):
            ev['oro%d' % i] = a + i * 0.14
        for i in range(3):
            ev['plata%d' % i] = b + i * 0.14
        ev['descansa'] = fz['inicio'] + 0.2
    elif t == 'clasificados':
        nombrados(datos['clasificados'], frases)
    elif t == 'siembra':
        nombrados([e[0] for e in datos['siembra'][esc['conf']]], frases)
    elif t == 'eliminados':
        nombrados([e[0] for e in datos['enPelea']], [f0])
        ev['fuera'] = fz['inicio'] + 0.2
    elif t == 'cruces':
        s = datos['siembra'][esc['conf']]
        resp = reparto(f0, 4)
        for i, (a, _) in enumerate([(1, 6), (2, 5), (3, 4)]):
            ev['cruce%d' % i] = momento(frases, nom[s[a][0]], resp[i])
        ev['bye'] = momento(frases, nom[s[0][0]] + ' descansa', resp[3])
    elif t == 'cierre':
        ev['url'] = f0['inicio']
        ev['entrada'] = momento(frases, esc['entrada'].strip('$'), fz['inicio'])
        ev['bono'] = momento(frases, 'campeón', ev['entrada'] + 1)
    return {k: round(float(v), 3) for k, v in ev.items()}


# ---------------------------------------------------------------- síntesis
def t_(d):
    return np.arange(int(d * SR)) / SR


def suavizar(x, seg):
    n = max(1, int(seg * SR))
    c = np.cumsum(np.concatenate([[0.0], x]))
    y = (c[n:] - c[:-n]) / n
    return np.concatenate([np.full(n // 2, y[0]), y, np.full(len(x) - len(y) - n // 2, y[-1])])[:len(x)]


def banda(ruido, lo, hi):
    f = np.fft.rfft(ruido)
    hz = np.fft.rfftfreq(len(ruido), 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(hz, 1)) ** 4) / (1 + (hz / hi) ** 4)
    return np.fft.irfft(f, len(ruido))


def poner(pista, x, t, g=1.0):
    i = int(t * SR)
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), len(pista) - i)
    if n > 0:
        pista[i:i + n] += x[:n] * g


def musica(dur):
    """cama original estilo banda de estadio: bombo, tarola, aro y un colchón de acordes"""
    bpm = 104
    neg = 60 / bpm
    m = np.zeros(int(dur * SR) + SR)
    t = t_(0.4)
    bombo = np.sin(2 * np.pi * (48 * t + 30 * (1 - np.exp(-t * 30)) / 30)) * np.exp(-t * 11)
    t = t_(0.18)
    tarola = banda(rng.standard_normal(len(t)), 900, 7000) * np.exp(-t * 26) + 0.3 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
    t = t_(0.06)
    aro = np.sin(2 * np.pi * 1150 * t) * np.exp(-t * 90)
    acordes = [(110.0, 220.0, 261.63, 329.63), (87.31, 174.61, 220.0, 261.63),
               (130.81, 261.63, 329.63, 392.0), (98.0, 196.0, 246.94, 293.66)]
    compas = neg * 4
    for c in range(int(dur / compas) + 1):
        t0 = c * compas
        for b, v in ((0, 1.0), (1.5, 0.6), (2, 0.9)):
            poner(m, bombo, t0 + b * neg, 0.8 * v)
        for b, v in ((1, 1), (1.75, .35), (3, 1), (3.25, .3), (3.5, .45), (3.75, .6)):
            poner(m, tarola, t0 + b * neg, 0.45 * v)
        for i in range(8):
            poner(m, aro, t0 + i * neg / 2, 0.12 if i % 2 else 0.07)
        notas = acordes[c % 4]
        t = t_(compas + 0.2)
        env = np.minimum(1, t / 0.25) * np.minimum(1, (compas + 0.2 - t) / 0.3)
        col = sum(np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t + 1) for f in notas[1:])
        poner(m, col * env, t0, 0.07)
        for i in range(8):
            tb = t_(neg / 2)
            poner(m, np.sin(2 * np.pi * notas[0] * tb) * np.exp(-tb * 6) * np.minimum(1, tb / .01), t0 + i * neg / 2, 0.35)
    return m[:int(dur * SR)]


def silbido():
    d = 0.6
    t = t_(d)
    r = rng.standard_normal(len(t))
    bajo, alto = banda(r, 200, 900), banda(r, 1500, 6000)
    k = t / d
    return (bajo * (1 - k) + alto * k) * np.sin(np.pi * k) ** 2


def corneta():
    d = 1.15
    t = t_(d)
    y = 0
    for f in (311.1, 369.99, 466.16):
        for h in range(1, 7):
            y = y + np.sin(2 * np.pi * f * h * (t + 0.0006 * np.sin(2 * np.pi * 5 * t))) / h ** 1.3
    env = np.minimum(1, t / 0.07) * np.minimum(1, (d - t) / 0.3)
    env *= 1 - 0.85 * np.exp(-((t - 0.45) / 0.035) ** 2)        # dos toques
    return y / 6 * env


def gentio(d):
    t = t_(d)
    r = banda(rng.standard_normal(len(t)), 300, 2500)
    mod = 1 + 0.35 * suavizar(rng.standard_normal(len(t)), 0.08) * 40
    env = np.clip(t / (d * 0.45), 0, 1) ** 2 * np.clip((d - t) / (d * 0.45), 0, 1)
    return r * env * np.clip(mod, 0.4, 1.8)


def tic():
    t = t_(0.09)
    return (np.sin(2 * np.pi * 1760 * t) + 0.5 * np.sin(2 * np.pi * 2637 * t)) * np.exp(-t * 55)


def lufs(x):
    """sonoridad integrada aproximada (BS.1770, mono duplicado en estéreo no aplica)"""
    from numpy.fft import rfft, irfft, rfftfreq
    X = rfft(x)
    hz = rfftfreq(len(x), 1 / SR)
    z = np.exp(-2j * np.pi * hz / SR)

    def bq(b, a):
        return (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)
    X *= bq([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585])
    X *= bq([1, -2, 1], [1, -1.99004745483398, 0.99007225036621])
    y = irfft(X, len(x))
    n, paso = int(0.4 * SR), int(0.1 * SR)
    p = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, len(y) - n, paso)])
    l = -0.691 + 10 * np.log10(p + 1e-12)
    p = p[l > -70]
    l = -0.691 + 10 * np.log10(p + 1e-12)
    p2 = p[l > -0.691 + 10 * np.log10(p.mean()) - 10]
    return -0.691 + 10 * np.log10(p2.mean())


def limitar(x, techo=0.84):
    """limitador con anticipación; techo ~ -1.5 dBFS"""
    n = int(0.005 * SR)
    pico = np.abs(x)
    from numpy.lib.stride_tricks import sliding_window_view as sw
    m = sw(np.pad(pico, (n, n), mode='edge'), 2 * n + 1).max(axis=1)
    g = np.minimum(1.0, techo / np.maximum(m, 1e-9))
    g = np.minimum(g, suavizar(g, 0.004))
    return np.clip(x * g, -techo, techo)


def main(ruta, salida):
    os.makedirs(salida, exist_ok=True)
    datos = json.load(open(ruta, encoding='utf-8'))
    modelos = os.environ.get('METRIN_MODELOS', '/tmp/w/m')
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(modelos, 'kokoro-v1.0.onnx'), os.path.join(modelos, 'voices-v1.0.bin'))

    escenas, clips, t = [], [], 0.0
    for esc in datos['escenas']:
        ini = t
        cur = ini + ENTRADA + (INTRO_ACCION if esc['tipo'] == 'intro' else 0)
        frases = []
        for i, fr in enumerate(esc['frases']):
            a, sr = k.create(fr['voz'], voice=VOZ, speed=VEL, lang=IDIOMA)
            a = remuestrear(np.asarray(a, np.float32), sr)
            if i:
                cur += PAUSA
            frases.append({'sub': fr['sub'], 'inicio': round(cur, 3), 'fin': round(cur + len(a) / SR, 3)})
            clips.append((cur, a))
            cur += len(a) / SR
        cur += CIERRE_FINAL if esc['tipo'] == 'cierre' else COLA
        fin = round(cur * FPS) / FPS
        e = {'tipo': esc['tipo'], 'inicio': round(ini, 4), 'fin': round(fin, 4), 'frases': frases}
        e['eventos'] = eventos(datos, esc, frases)
        escenas.append(e)
        t = fin
    dur = t
    n = int(round(dur * SR))

    voz = np.zeros(n)
    for t0, a in clips:
        poner(voz, a, t0)
    voz *= 0.75 / max(1e-6, np.abs(voz).max())

    # envolvente de boca por cuadro
    frames = int(round(dur * FPS))
    paso = SR / FPS
    rms = np.array([np.sqrt(np.mean(voz[int(i * paso):int((i + 1) * paso)] ** 2) + 1e-12) for i in range(frames)])
    boca = np.clip(rms / (np.percentile(rms[rms > 0.01], 90) + 1e-9), 0, 1)
    boca = np.convolve(boca, [0.2, 0.6, 0.2], mode='same')

    # música con "ducking" bajo la voz
    presencia = np.clip(suavizar(np.abs(voz), 0.25) / 0.03, 0, 1)
    mus = musica(dur)
    mus /= np.abs(mus).max()
    gan = 0.20 - 0.135 * presencia
    gan *= np.minimum(1, t_(dur)[:n] / 0.8) * np.clip((dur - np.arange(n) / SR) / 1.5, 0, 1)
    mix = voz + mus * gan

    fx = np.zeros(n)
    w = silbido(); w /= np.abs(w).max()
    for e in escenas[1:]:
        poner(fx, w, e['inicio'] - 0.3, 0.16)
    c = corneta(); c /= np.abs(c).max()
    poner(fx, c, 0.25, 0.22)
    g = gentio(3.6); g /= np.abs(g).max()
    poner(fx, g, 0.2, 0.2)
    tk = tic(); tk /= np.abs(tk).max()
    for e in escenas:
        if e['tipo'] != 'intro':
            for tv in e['eventos'].values():
                poner(fx, tk, tv + 0.18, 0.07)
    poner(fx, g, escenas[-1]['fin'] - 3.6, 0.12)
    mix += fx

    for _ in range(3):
        mix = limitar(mix * 10 ** ((-16 - lufs(mix)) / 20))
    sf.write(os.path.join(salida, 'narracion.wav'), mix.astype(np.float32), SR, subtype='PCM_16')
    json.dump({'fps': FPS, 'duracion': dur, 'cuadros': frames, 'escenas': escenas,
               'boca': [round(float(v), 3) for v in boca]},
              open(os.path.join(salida, 'tiempos.json'), 'w'), ensure_ascii=False)
    print('voz: %.2f s, %d cuadros, %.1f LUFS, pico %.2f' % (dur, frames, lufs(mix), np.abs(mix).max()))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
