'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { NflEscudo } from '@/components/NflJuegoCard';
import {
  deducirActual, esRespuestaPartidos, fusionarSemanas, ganadorDe, resumenResultado,
  type EquipoVista, type NflPartidosRespuesta, type PartidoNflVista, type SemanaNfl,
} from '@/lib/nflPartidos';
import { PLATAFORMAS } from '@/lib/nflCanales';
import { formatearDiaCDMX, formatearHoraCDMX } from '@/lib/utils';

const CLAVE_LOCAL = 'nfl-partidos-v1';
const FRESCO_MS = 3 * 60_000;
const LIMITE_MS = 20_000;

const fechaCorta = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
// Sin hora confirmada ESPN manda la medianoche de Nueva York: el día se lee en esa zona.
const diaNuevaYork = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/New_York', weekday: 'long', day: 'numeric', month: 'long',
});

function diaDe(p: PartidoNflVista) {
  const texto = p.diasPosibles
    ?? (p.horaConfirmada ? formatearDiaCDMX(p.fecha) : diaNuevaYork.format(new Date(p.fecha)));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function avance(p: PartidoNflVista) {
  if (/halftime/i.test(p.detalle)) return 'Medio tiempo';
  if (p.periodo > 4) return `Tiempo extra · ${p.reloj}`;
  return p.periodo > 0 ? `${p.periodo}º cuarto · ${p.reloj}` : '';
}

const yaPaso = (p: PartidoNflVista, ahora: number) =>
  new Date(p.fecha).getTime() + (p.horaConfirmada ? 0 : 48 * 3600_000) <= ahora;

function estadoDe(p: PartidoNflVista, fresco: boolean, ahora: number) {
  if (p.aplazado) return p.aplazado.toUpperCase();
  if (p.estado === 'post') return 'FINAL';
  if (p.estado === 'in') return [fresco ? 'EN VIVO' : 'Último marcador', avance(p)].filter(Boolean).join(' · ');
  if (yaPaso(p, ahora)) return fresco ? 'Por comenzar' : 'Resultado sin actualizar';
  return p.horaConfirmada ? `${formatearHoraCDMX(p.fecha)} (centro de México)` : 'Hora por confirmar';
}

function resumenSemana(partidos: PartidoNflVista[], fresco: boolean, ahora: number) {
  const cuenta = { terminados: 0, vivo: 0, porJugar: 0, sinActualizar: 0, aplazados: 0 };
  for (const p of partidos) {
    if (p.aplazado) cuenta.aplazados++;
    else if (p.estado === 'post') cuenta.terminados++;
    else if (p.estado === 'in') cuenta.vivo++;
    else if (!fresco && yaPaso(p, ahora)) cuenta.sinActualizar++;
    else cuenta.porJugar++;
  }
  const partes: [number, string, string][] = [
    [cuenta.terminados, 'terminado', 'terminados'],
    [cuenta.vivo, fresco ? 'en vivo' : 'con último marcador', fresco ? 'en vivo' : 'con último marcador'],
    [cuenta.porJugar, 'por jugar', 'por jugar'],
    [cuenta.sinActualizar, 'sin actualizar', 'sin actualizar'],
    [cuenta.aplazados, 'aplazado o cancelado', 'aplazados o cancelados'],
  ];
  return partes.filter(([n]) => n > 0)
    .map(([n, uno, varios], i) => `${n} ${i === 0 ? (n === 1 ? 'partido ' : 'partidos ') : ''}${n === 1 ? uno : varios}`)
    .join(' · ');
}

function Renglon({ equipo, rol, conMarcador, gano, perdio }: {
  equipo: EquipoVista; rol: 'Visitante' | 'Local'; conMarcador: boolean; gano: boolean; perdio: boolean;
}) {
  const color = perdio ? 'var(--mut)' : 'var(--ink)';
  return (
    <div
      className="flex items-center gap-2 rounded-[10px] px-2 py-1.5"
      style={gano ? { background: 'color-mix(in srgb, var(--ex) 14%, var(--sf))' } : undefined}
    >
      <NflEscudo nombre={equipo.nombre} logo={equipo.logo} size={32} />
      <div className="min-w-0 flex-1">
        <p className={`text-[15px] leading-tight break-words ${gano ? 'font-extrabold' : 'font-semibold'}`} style={{ color }}>
          {equipo.nombre}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px]" style={{ color: 'var(--mut)' }}>
          {rol}
          {gano && (
            <span className="rounded-full px-2 font-bold" style={{ background: 'var(--ex)', color: 'var(--exI)' }}>Ganó</span>
          )}
        </p>
      </div>
      {conMarcador && (
        <p className="shrink-0 text-center leading-none" style={{ color }}>
          <span className="block text-[26px] font-black tabular-nums">{equipo.score}</span>
          <span className="text-[12px]">{equipo.score === 1 ? 'punto' : 'puntos'}</span>
        </p>
      )}
    </div>
  );
}

function Tarjeta({ partido: p, fresco, ahora }: { partido: PartidoNflVista; fresco: boolean; ahora: number }) {
  const sinEquipos = p.local.porDefinir && p.visitante.porDefinir;
  const terminado = p.estado === 'post' && !p.aplazado;
  const conMarcador = !p.aplazado && p.estado !== 'pre';
  const lado = ganadorDe(p);
  const resumen = resumenResultado(p);
  const juego = `${p.visitante.nombre} vs ${p.local.nombre}`;
  const sede = [p.estadio, p.ciudad].filter(Boolean).join(' · ');
  // Sin equipos la tarjeta es compacta; con hora confirmada (Super Bowl) sí lleva sede y canal.
  const completo = !sinEquipos || p.horaConfirmada;

  return (
    <li
      data-testid={`nfl-partido-${p.id}`}
      className="rounded-[14px] p-3"
      style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}
    >
      <p className="text-[13px] font-bold" style={{ color: p.estado === 'in' && fresco ? 'var(--fl)' : 'var(--ink2)' }}>
        {estadoDe(p, fresco, ahora)}
        {p.nota && ` · ${p.nota}`}
      </p>

      {sinEquipos ? (
        <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>Por definir vs Por definir</p>
      ) : (
        <div className="mt-2 space-y-1">
          <Renglon equipo={p.visitante} rol="Visitante" conMarcador={conMarcador} gano={lado === 'visitante'} perdio={lado === 'local'} />
          <Renglon equipo={p.local} rol="Local" conMarcador={conMarcador} gano={lado === 'local'} perdio={lado === 'visitante'} />
        </div>
      )}

      {resumen && <p className="mt-2 text-[13px] font-bold" style={{ color: 'var(--ink)' }}>{resumen}</p>}
      {completo && sede && <p className="mt-1 text-[12px]" style={{ color: 'var(--mut)' }}>{sede}</p>}

      {completo && !terminado && !p.aplazado && (
        p.canalConfirmado ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {p.canales.map(c => (
              <a
                key={c.id}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Ver en ${c.nombre}: ${juego}`}
                className="min-h-[44px] flex-1 basis-32 inline-flex items-center justify-center rounded-[12px] px-3 text-center text-[13px] font-bold"
                style={{ background: 'var(--br)', color: 'var(--brI)' }}
              >
                Ver en {c.nombre}
              </a>
            ))}
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-[12px] font-semibold" style={{ color: 'var(--mut)' }}>Canal por confirmar</p>
            <a
              href={PLATAFORMAS.gamepass.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ver en ${PLATAFORMAS.gamepass.nombre}, con suscripción: ${juego}`}
              className="min-h-[44px] inline-flex items-center text-[12px] font-bold underline"
              style={{ color: 'var(--br)' }}
            >
              {PLATAFORMAS.gamepass.nombre}, con suscripción
            </a>
          </div>
        )
      )}
    </li>
  );
}

function leerLocal(): NflPartidosRespuesta | null {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(CLAVE_LOCAL) ?? 'null');
    return esRespuestaPartidos(v) ? v : null;
  } catch {
    return null;
  }
}

const tocaRefrescar = (semanas: SemanaNfl[], ahora: number) => semanas.some(s => s.partidos.some(p =>
  !p.aplazado && (p.estado === 'in' || (p.estado === 'pre' && p.horaConfirmada && new Date(p.fecha).getTime() <= ahora))));

export default function NflPartidos() {
  const [semanas, setSemanas] = useState<SemanaNfl[]>([]);
  const [actual, setActual] = useState('');
  const [elegida, setElegida] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  // Resultado de la última consulta: sin respuesta útil, o semanas que ESPN no entregó.
  const [fallo, setFallo] = useState<{ total: boolean; claves: string[] }>({ total: false, claves: [] });
  const [ahora, setAhora] = useState(() => Date.now());
  const previas = useRef<SemanaNfl[]>([]);
  const enVuelo = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    if (enVuelo.current) return;
    const control = new AbortController();
    enVuelo.current = control;
    const limite = window.setTimeout(() => control.abort(), LIMITE_MS);
    setCargando(true);
    try {
      const res = await fetch('/api/nfl/partidos', { cache: 'no-store', signal: control.signal });
      const json: unknown = await res.json();
      if (!res.ok || !esRespuestaPartidos(json)) throw new Error('Respuesta inválida');
      if (enVuelo.current !== control) return;
      const juntas = fusionarSemanas(previas.current, json.semanas);
      previas.current = juntas;
      setSemanas(juntas);
      setActual(json.ok ? json.actual : deducirActual(juntas, Date.now()));
      setFallo({ total: !json.ok, claves: json.semanas.filter(s => s.origen === 'guardado').map(s => s.clave) });
      if (json.ok) {
        try {
          window.localStorage.setItem(CLAVE_LOCAL, JSON.stringify({ ...json, semanas: juntas }));
        } catch { /* sin espacio o bloqueado: se sigue sin guardar */ }
      }
    } catch {
      if (enVuelo.current === control) setFallo({ total: true, claves: [] });
    } finally {
      window.clearTimeout(limite);
      if (enVuelo.current === control) {
        enVuelo.current = null;
        setAhora(Date.now());
        setCargando(false);
      }
    }
  }, []);

  useEffect(() => {
    const guardado = leerLocal();
    if (guardado) {
      previas.current = guardado.semanas;
      /* eslint-disable react-hooks/set-state-in-effect -- localStorage solo existe en el navegador */
      setSemanas(guardado.semanas);
      setActual(guardado.actual);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    void cargar();
    return () => {
      enVuelo.current?.abort();
      enVuelo.current = null;
    };
  }, [cargar]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setAhora(t);
      if (document.visibilityState === 'visible' && tocaRefrescar(previas.current, t)) void cargar();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [cargar]);

  const semana = semanas.find(s => s.clave === (elegida ?? actual)) ?? semanas.find(s => s.clave === actual) ?? semanas[0];
  const fallida = !!semana && (fallo.total || fallo.claves.includes(semana.clave));
  const fresco = !!semana && semana.origen === 'espn' && ahora - Date.parse(semana.corte) < FRESCO_MS;
  const corte = semana ? fechaCorta.format(new Date(semana.corte)) : '';

  const dias = new Map<string, PartidoNflVista[]>();
  for (const p of semana?.partidos ?? []) dias.set(diaDe(p), [...(dias.get(diaDe(p)) ?? []), p]);

  return (
    <section id="partidos" aria-labelledby="nfl-partidos-titulo" aria-busy={cargando}>
      <h2 id="nfl-partidos-titulo" className="font-display" style={{ fontSize: 24, color: 'var(--ink)' }}>Partidos y resultados</h2>
      <p className="text-[12px]" style={{ color: 'var(--mut)' }}>Fuente: ESPN · Horario del centro de México</p>
      <button
        type="button"
        onClick={() => void cargar()}
        disabled={cargando}
        className="mt-2 w-full min-h-[44px] rounded-[12px] text-[14px] font-bold disabled:opacity-60"
        style={{ background: 'var(--sf)', border: '2px solid var(--ln)', color: 'var(--ink)' }}
      >
        {cargando ? 'Actualizando…' : 'Actualizar marcadores'}
      </button>
      <p aria-live="polite" className="mt-1 text-[12px] text-center" style={{ color: 'var(--mut)' }}>
        {semana && !fallida && semana.origen === 'espn' ? `Marcadores actualizados: ${corte}` : ''}
      </p>

      {fallida && (
        <p role="status" className="mt-2 rounded-[10px] px-3 py-2 text-[13px] font-semibold" style={{ background: 'var(--sf)', border: '2px solid var(--rs)', color: 'var(--ink)' }}>
          No se pudo consultar ESPN. Te mostramos el último dato guardado: {corte}.
        </p>
      )}

      {!semana ? (
        <p role="status" className="py-6 text-center text-[13px]" style={{ color: 'var(--mut)' }}>
          {cargando ? 'Cargando partidos…' : 'No se pudieron cargar los partidos. Toca «Actualizar marcadores» para intentar de nuevo.'}
        </p>
      ) : (
        <>
          <div role="group" aria-label="Elegir semana" className="mt-2 flex flex-wrap gap-2">
            {semanas.map(s => {
              const activa = s.clave === semana.clave;
              return (
                <button
                  key={s.clave}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => setElegida(s.clave)}
                  className="min-h-[44px] rounded-full px-3 text-[13px] font-bold"
                  style={{
                    background: activa ? 'var(--ink)' : 'var(--sf)',
                    color: activa ? 'var(--bg)' : 'var(--ink)',
                    border: `2px solid ${activa ? 'var(--ink)' : 'var(--ln)'}`,
                  }}
                >
                  {s.titulo}{s.clave === actual && ' · Actual'}
                </button>
              );
            })}
          </div>

          <h3 className="mt-3 font-display" style={{ fontSize: 20, color: 'var(--ink)' }}>{semana.titulo}</h3>
          <p className="text-[12px] font-semibold" style={{ color: 'var(--ink2)' }}>{resumenSemana(semana.partidos, fresco, ahora)}</p>

          {[...dias].map(([dia, juegos]) => (
            <div key={dia} className="mt-3">
              <h4 className="mb-1.5 text-[13px] font-bold" style={{ color: 'var(--mut)' }}>{dia}</h4>
              <ul className="space-y-2">
                {juegos.map(p => <Tarjeta key={p.id} partido={p} fresco={fresco} ahora={ahora} />)}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
