'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useNflStandings } from '@/lib/useNflStandings';
import {
  estadoEquipo,
  formatoCorte,
  type NflCapturaEquipo,
  type NflEstadoEquipo,
  type NflOrigen,
  type NflStandingsRespuesta,
} from '@/lib/nflStandings';

const ORIGEN: Record<NflOrigen, string> = {
  espn: 'ESPN en vivo',
  respaldo: 'Respaldo guardado',
  manual: 'Captura manual',
  fija: 'Corte fijo del código',
};

const CAMPOS = [['posicion', 'Semilla'], ['ganados', 'G'], ['perdidos', 'P'], ['empatados', 'E']] as const;
type Campo = (typeof CAMPOS)[number][0];
type Fila = Record<Campo, string> & { nombre: string; conferencia: string; estado: NflEstadoEquipo };

interface Resultado { ok: boolean; texto: string }

async function enviar(body: Record<string, unknown>): Promise<Resultado> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return { ok: false, texto: 'Sin sesión' };
    const res = await fetch('/api/nfl/siembra', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { mensaje?: string; error?: string; guardado?: boolean };
    return {
      ok: res.ok && json.guardado === true,
      texto: json.mensaje ?? json.error ?? `Error ${res.status}`,
    };
  } catch {
    return { ok: false, texto: 'No hubo conexión con el servidor' };
  }
}

function Aviso({ resultado }: { resultado: Resultado | null }) {
  if (!resultado) return null;
  return (
    <p role="status" className="mt-2 rounded-lg px-3 py-2 text-[12px]"
      style={resultado.ok ? { background: 'var(--ex)', color: 'var(--exI)' } : { background: 'var(--flS)', color: 'var(--fl)' }}>
      {resultado.texto}
    </p>
  );
}

function Editor({ data }: { data: NflStandingsRespuesta }) {
  const [filas, setFilas] = useState<Fila[]>(() =>
    data.conferencias.flatMap(c => c.equipos.map(e => ({
      nombre: e.nombre,
      conferencia: c.id,
      posicion: String(e.posicion),
      ganados: String(e.ganados),
      perdidos: String(e.perdidos),
      empatados: String(e.empatados),
      estado: estadoEquipo(e),
    }))));
  const [confirmando, setConfirmando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const cambiar = (nombre: string, cambio: Partial<Fila>) => {
    setFilas(f => f.map(x => (x.nombre === nombre ? { ...x, ...cambio } : x)));
    setConfirmando(false);
    setResultado(null);
  };

  const guardar = async () => {
    setGuardando(true);
    // Un campo vacío viaja como -1 para que el servidor lo rechace (no como 0).
    const numero = (v: string) => (v.trim() === '' ? -1 : Number(v));
    const equipos: NflCapturaEquipo[] = filas.map(f => ({
      nombre: f.nombre,
      posicion: numero(f.posicion),
      ganados: numero(f.ganados),
      perdidos: numero(f.perdidos),
      empatados: numero(f.empatados),
      estado: f.estado,
    }));
    setResultado(await enviar({ accion: 'manual', equipos }));
    setConfirmando(false);
    setGuardando(false);
  };

  const estilo = { background: 'var(--bg)', border: '1px solid var(--ln)', color: 'var(--ink)' };

  return (
    <div className="space-y-3 pt-2">
      {['AFC', 'NFC'].map(conf => (
        <fieldset key={conf} disabled={guardando} className="space-y-2">
          <legend className="font-display" style={{ fontSize: 20, color: 'var(--ink)' }}>{conf}</legend>
          {filas.filter(f => f.conferencia === conf).map(f => (
            <div key={f.nombre} className="rounded-lg p-2" style={{ border: '1px solid var(--ln)' }}>
              <p className="mb-1 text-[12px] font-bold" style={{ color: 'var(--ink)' }}>{f.nombre}</p>
              <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) minmax(0, 2.4fr)' }}>
                {CAMPOS.map(([campo, etiqueta]) => (
                  <label key={campo} className="text-[11px]" style={{ color: 'var(--mut)' }}>
                    {etiqueta}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={campo === 'posicion' ? 1 : 0}
                      max={campo === 'posicion' ? 16 : 17}
                      value={f[campo]}
                      onChange={e => cambiar(f.nombre, { [campo]: e.target.value })}
                      aria-label={`${f.nombre}: ${etiqueta}`}
                      className="h-10 w-full rounded-lg px-1 text-center text-[13px] tabular-nums"
                      style={estilo}
                    />
                  </label>
                ))}
                <label className="text-[11px]" style={{ color: 'var(--mut)' }}>
                  Estado
                  <select
                    value={f.estado}
                    onChange={e => cambiar(f.nombre, { estado: e.target.value as NflEstadoEquipo })}
                    aria-label={`${f.nombre}: estado`}
                    className="h-10 w-full rounded-lg px-1 text-[12px]"
                    style={estilo}
                  >
                    <option value="clasificado">Clasificado</option>
                    <option value="pelea">En pelea</option>
                    <option value="eliminado">Eliminado</option>
                  </select>
                </label>
              </div>
            </div>
          ))}
        </fieldset>
      ))}

      {confirmando ? (
        <div className="rounded-lg p-3" style={{ border: '2px solid var(--br)' }}>
          <p className="mb-2 text-[12px]" style={{ color: 'var(--ink)' }}>
            ¿Guardar esta captura manual de los 32 equipos? Solo se mostrará cuando ESPN no responda.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={guardar} disabled={guardando}
              className="min-h-11 flex-1 rounded-lg text-[12px] font-bold disabled:opacity-50"
              style={{ background: 'var(--br)', color: 'var(--brI)' }}>
              {guardando ? 'Guardando…' : 'Sí, guardar'}
            </button>
            <button type="button" onClick={() => setConfirmando(false)} disabled={guardando}
              className="min-h-11 flex-1 rounded-lg text-[12px] font-bold disabled:opacity-50" style={estilo}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => { setConfirmando(true); setResultado(null); }}
          className="min-h-11 w-full rounded-lg text-[12px] font-bold"
          style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
          Guardar captura manual
        </button>
      )}
      <Aviso resultado={resultado} />
    </div>
  );
}

export default function NflSiembraAdmin() {
  const { data, cargando, error, refrescar } = useNflStandings();
  const [actualizando, setActualizando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const actualizar = async () => {
    setActualizando(true);
    setResultado(null);
    const r = await enviar({ accion: 'actualizar' });
    await refrescar();
    setResultado(r);
    setActualizando(false);
  };

  return (
    <section className="rounded-[16px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
      <p className="text-[15px] font-bold" style={{ color: 'var(--ink)' }}>Siembra NFL</p>
      <p className="text-[11px]" style={{ color: 'var(--mut)' }}>
        {cargando ? 'Cargando…'
          : data ? `${ORIGEN[data.origen]} · corte ${formatoCorte(data.actualizado)} (CDMX)`
          : error}
      </p>
      <button type="button" onClick={actualizar} disabled={actualizando}
        className="mt-2 min-h-11 w-full rounded-lg text-[12px] font-bold disabled:opacity-50"
        style={{ background: 'var(--br)', color: 'var(--brI)' }}>
        {actualizando ? 'Actualizando…' : 'Actualizar desde ESPN'}
      </button>
      <Aviso resultado={resultado} />
      {data && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center text-[12px] font-bold" style={{ color: 'var(--ink)' }}>
            Editar a mano (respaldo)
          </summary>
          <Editor key={`${data.origen}-${data.actualizado}`} data={data} />
        </details>
      )}
    </section>
  );
}
