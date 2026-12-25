'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Encabezado from '@/components/ui/Encabezado';
import Metrin from '@/components/ui/Metrin';
import LigaChips from '@/components/estadisticas/LigaChips';
import { LeyendaZonas, TablaAmericana, TablaF1, TablaFutbol } from '@/components/estadisticas/Tablas';
import { cargarLiga } from '@/components/estadisticas/cargar';
import {
  CORTES, buscarLiga, formatearFecha, sinJuegos, vistaConferencia,
  type Liga, type LigaId, type RespuestaEstadisticas,
} from '@/lib/estadisticas';

const CONSEJOS = [
  'Desliza los balones y toca la liga que quieras ver.',
  'Las tablas vienen de ESPN. Con «Actualizar» las vuelvo a pedir.',
  'Si ESPN no responde, te enseño lo último que se guardó en este teléfono.',
];

const CINCO_MIN = 5 * 60 * 1000;
const EVENTO_LIGA = 'qm:liga';

/* La liga elegida vive en ?liga= (sin useSearchParams, que exige Suspense al compilar). */
function suscribirUrl(avisar: () => void) {
  window.addEventListener(EVENTO_LIGA, avisar);
  window.addEventListener('popstate', avisar);
  return () => {
    window.removeEventListener(EVENTO_LIGA, avisar);
    window.removeEventListener('popstate', avisar);
  };
}
const ligaEnUrl = (): LigaId => buscarLiga(new URLSearchParams(window.location.search).get('liga'))?.id ?? 'ligamx';
const ligaEnServidor = () => null;

function elegirLiga(id: LigaId) {
  const url = new URL(window.location.href);
  url.searchParams.set('liga', id);
  window.history.replaceState(null, '', url);
  window.dispatchEvent(new Event(EVENTO_LIGA));
}

interface Resultado {
  pedido: string;
  liga: LigaId;
  data: RespuestaEstadisticas | null;
  fallo: boolean;
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-[14px] p-3 text-[13px] font-semibold leading-snug"
      style={{ background: 'var(--sf2)', color: 'var(--ink)', borderLeft: '4px solid var(--rs)' }}>
      {children}
    </p>
  );
}

function Esqueleto() {
  return (
    <div role="status" className="space-y-1.5">
      <span className="sr-only">Cargando tabla…</span>
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="h-9 rounded-[10px] animate-pulse" style={{ background: 'var(--sf2)' }} />
      ))}
    </div>
  );
}

function Segmentos<T extends string>({ etiqueta, opciones, valor, onElegir }: {
  etiqueta: string;
  opciones: readonly (readonly [T, string])[];
  valor: T;
  onElegir: (id: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1 p-1 rounded-[12px]" style={{ background: 'var(--sf2)' }} role="group" aria-label={etiqueta}>
      {opciones.map(([id, texto]) => (
        <button key={id} type="button" aria-pressed={valor === id} onClick={() => onElegir(id)}
          className="h-9 rounded-[9px] text-[13px] font-bold"
          style={{ background: valor === id ? 'var(--sf)' : 'transparent', color: valor === id ? 'var(--ink)' : 'var(--mut)' }}>
          {texto}
        </button>
      ))}
    </div>
  );
}

function Contenido({ liga, data }: { liga: Liga; data: RespuestaEstadisticas }) {
  const [vista, setVista] = useState<'division' | 'conferencia'>('division');
  const [tablaElegida, setTablaElegida] = useState('Pilotos');
  const titulo = 'font-display';

  if (liga.deporte === 'soccer') {
    return (
      <>
        {data.grupos.map(g => (
          <section key={g.nombre} className="space-y-2">
            {(data.grupos.length > 1 || liga.id === 'ligamx') && <h2 className={titulo} style={{ fontSize: 22, color: 'var(--ink)' }}>{g.nombre}</h2>}
            <TablaFutbol titulo={g.nombre} equipos={g.equipos} />
          </section>
        ))}
        <LeyendaZonas equipos={data.grupos.flatMap(g => g.equipos)} />
      </>
    );
  }

  if (liga.deporte === 'racing') {
    const grupo = data.grupos.find(g => g.nombre === tablaElegida) ?? data.grupos[0];
    return (
      <>
        <Segmentos etiqueta="Ver tabla de" valor={grupo.nombre} onElegir={setTablaElegida}
          opciones={data.grupos.map(g => [g.nombre, g.nombre] as const)} />
        <TablaF1 titulo={grupo.nombre} equipos={grupo.equipos} columna={grupo.nombre === 'Escuderías' ? 'Escudería' : 'Piloto'} />
      </>
    );
  }

  const esNfl = liga.id === 'nfl';
  const opciones = [
    ['division', 'Por división'],
    ['conferencia', liga.id === 'mlb' ? 'Por liga' : 'Por conferencia'],
  ] as const;

  return (
    <>
      <Segmentos etiqueta="Agrupar tabla" opciones={opciones} valor={vista} onElegir={setVista} />

      {esNfl && !data.temporadaAnterior && (
        <p className="flex flex-wrap items-center justify-between gap-2 text-[12px]" style={{ color: 'var(--mut)' }}>
          Provisional hasta que termine la Semana 18
          <Link href="/nfl/posiciones" className="font-bold underline" style={{ color: 'var(--br)' }}>Ver comodines</Link>
        </p>
      )}

      {vista === 'division'
        ? data.grupos.map(g => (
          <section key={`${g.padre}-${g.nombre}`} className="space-y-2">
            <h2 className={titulo} style={{ fontSize: 22, lineHeight: 1.1, color: 'var(--ink)' }}>{g.nombre}</h2>
            <TablaAmericana titulo={g.nombre} equipos={g.equipos} esNfl={esNfl} />
          </section>
        ))
        : vistaConferencia(data.grupos).map(c => (
          <section key={c.nombre} className="space-y-2">
            <h2 className={titulo} style={{ fontSize: 26, lineHeight: 1.1, color: 'var(--ink)' }}>{c.nombre}</h2>
            <TablaAmericana titulo={c.nombre} equipos={c.equipos} esNfl={esNfl}
              usarSiembra={c.porSiembra} cortes={c.porSiembra ? CORTES[liga.id] : undefined} />
          </section>
        ))}
    </>
  );
}

export default function EstadisticasPage() {
  const activa = useSyncExternalStore(suscribirUrl, ligaEnUrl, ligaEnServidor);
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const pedido = `${activa}:${intento}`;
  const cargando = resultado?.pedido !== pedido;
  const actual = resultado && resultado.liga === activa ? resultado : null;
  const data = actual?.data ?? null;
  const liga = buscarLiga(activa);

  // Cada cambio de liga aborta la consulta anterior: una respuesta tardía nunca pisa la actual.
  useEffect(() => {
    if (!activa) return;
    const ctrl = new AbortController();
    cargarLiga(activa, ctrl.signal).then(r => {
      if (ctrl.signal.aborted) return;
      setResultado(previo => ({
        pedido: `${activa}:${intento}`,
        liga: activa,
        data: r.data ?? (previo?.liga === activa ? previo.data : null),
        fallo: r.fallo,
      }));
    });
    return () => ctrl.abort();
  }, [activa, intento]);

  // Al volver a la pestaña, pedir de nuevo si los datos ya tienen más de 5 minutos.
  const leido = data?.actualizado;
  useEffect(() => {
    const revisar = () => {
      if (document.visibilityState !== 'visible' || cargando) return;
      if (!leido || Date.now() - Date.parse(leido) > CINCO_MIN) setIntento(n => n + 1);
    };
    document.addEventListener('visibilitychange', revisar);
    return () => document.removeEventListener('visibilitychange', revisar);
  }, [leido, cargando]);

  return (
    <main className="max-w-lg mx-auto px-3 pb-24 space-y-3"
      style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}>
      <Encabezado titulo="Estadísticas" subtitulo="Tablas de posiciones" />
      <Metrin accion="barras" consejos={CONSEJOS} />

      {!activa || !liga ? <Esqueleto /> : (
        <>
          <LigaChips activa={activa} onElegir={elegirLiga} />

          <div id="panel-estadisticas" role="tabpanel" aria-labelledby={`tab-${activa}`} aria-busy={cargando} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 text-[12px] leading-snug" style={{ color: 'var(--mut)' }}>
                {data
                  ? <>{data.temporada && <>Temporada {data.temporada}<br /></>}Actualizado: {formatearFecha(data.actualizado)} · Fuente: ESPN</>
                  : 'Fuente: ESPN'}
              </p>
              <button type="button" onClick={() => setIntento(n => n + 1)} disabled={cargando}
                className="shrink-0 h-10 px-3 rounded-[10px] text-[13px] font-bold disabled:opacity-50"
                style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                {cargando ? 'Actualizando…' : '🔄 Actualizar'}
              </button>
            </div>

            {data && actual?.fallo && !cargando && (
              <Aviso>ESPN no respondió. Ves los datos guardados del {formatearFecha(data.actualizado)}</Aviso>
            )}
            {data?.temporadaAnterior && (
              <Aviso>
                La temporada nueva aún no empieza. Esta es la tabla final de {data.temporada ?? 'la temporada anterior'}.
              </Aviso>
            )}

            {data && !data.temporadaAnterior && sinJuegos(data) && (
              <Aviso>Este torneo todavía no tiene {liga.deporte === 'racing' ? 'carreras corridas' : 'partidos jugados'}.</Aviso>
            )}

            {data ? (
              <div key={activa} className="est-entra space-y-3">
                <Contenido liga={liga} data={data} />
              </div>
            ) : cargando ? <Esqueleto /> : (
              <div className="rounded-[14px] p-4 text-center" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
                <p className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>No se pudo cargar la tabla</p>
                <p className="text-[12px] mt-1" style={{ color: 'var(--mut)' }}>ESPN no respondió. Intenta de nuevo en un momento.</p>
                <button type="button" onClick={() => setIntento(n => n + 1)}
                  className="mt-3 h-10 px-4 rounded-[10px] text-[13px] font-bold"
                  style={{ background: 'var(--br)', color: 'var(--brI)' }}>
                  Reintentar
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}
