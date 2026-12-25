'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Bandera } from '@/components/Bandera';
import { esVigente } from '@/lib/archivo';
import { LOGOS_LIGAMX, TEMPORADA_ACTIVA } from '@/lib/utils';
import Metrin, { MetrinCargando } from '@/components/ui/Metrin';

const EQUIPOS_LIGAMX = new Set([
  'América', 'Atlante', 'Atlas', 'Cruz Azul', 'Guadalajara', 'Juárez',
  'León', 'Monterrey', 'Necaxa', 'Pachuca', 'Puebla', 'Pumas',
  'Querétaro', 'San Luis', 'Santos', 'Tigres', 'Tijuana', 'Toluca',
]);

interface Row {
  equipo: string;
  pj: number;
  g: number;
  e: number;   // empates (Liga MX) / derrotas por penales-TE (LC)
  gpe: number; // victorias por penales/TE (LC)
  lpe: number; // derrotas por penales/TE (LC)
  p: number;
  gf: number;
  gc: number;
  pts: number;
}

type TablaOficial = 'ligamx_posiciones' | 'ucl_posiciones';

interface PosicionOficial {
  equipo: string;
  pos?: number | null;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
  updated_at?: string | null;
}

function zonaFila(tabla: TablaOficial, i: number, total: number): { color: string | null; bg: string } {
  if (tabla === 'ucl_posiciones') {
    if (i < 8)  return { color: '34,197,94',  bg: '0.05' };
    if (i < 24) return { color: '251,191,36', bg: '0.05' };
    return { color: '239,68,68', bg: '0.05' };
  }
  if (i < 8) return { color: '34,197,94', bg: '0.05' };
  if (total >= 18 && i >= total - 3) return { color: '239,68,68', bg: '0.05' };
  return { color: null, bg: '0' };
}

function PosicionesOficiales({ tabla }: { tabla: TablaOficial }) {
  const [rows, setRows]           = useState<PosicionOficial[]>([]);
  const [loading, setLoading]     = useState(true);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const esUcl = tabla === 'ucl_posiciones';

  const cargar = async () => {
    const base = supabase
      .from(tabla)
      .select(esUcl ? 'equipo, pos, pj, g, e, p, gf, gc, dg, pts, updated_at' : 'equipo, pj, g, e, p, gf, gc, dg, pts, updated_at')
      .eq('temporada', TEMPORADA_ACTIVA);
    const { data, error } = await (esUcl
      ? base.order('pos', { ascending: true })
      : base.order('pts', { ascending: false }).order('dg', { ascending: false }));

    if (!error && data) {
      const lista = data as unknown as PosicionOficial[];
      setRows(lista);
      const latest = lista.reduce((acc, r) => (r.updated_at && r.updated_at > acc ? r.updated_at : acc), '');
      setUpdatedAt(latest || null);
    }
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    cargar();
    const onVisible = () => {
      if (document.visibilityState === 'visible') cargar();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabla]);

  const total = rows.length;

  return (
    <div className="mb-8">
      <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border-color)' }}>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
              <th className="text-left px-3 py-2 w-5 text-xs" style={{ color: 'var(--mut)' }}>#</th>
              <th className="text-left px-2 py-2 text-xs font-bold"
                style={{ color: 'var(--mut)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>
                Equipo
              </th>
              {['PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'PTS'].map(h => (
                <th key={h} className="text-center px-1.5 py-2 text-xs font-bold"
                  style={{ color: h === 'PTS' ? 'var(--br)' : 'var(--mut)', minWidth: 22 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={10} className="text-center py-10 text-sm" style={{ color: 'var(--mut)' }}>Cargando…</td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={10} className="text-center py-10 text-sm" style={{ color: 'var(--mut)' }}>Sin datos disponibles</td>
              </tr>
            )}
            {!loading && rows.map((r, i) => {
              const zona = zonaFila(tabla, i, total);
              const logo = esUcl ? undefined : LOGOS_LIGAMX[r.equipo];
              return (
                <tr key={r.equipo}
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    background: zona.color ? `rgba(${zona.color},${zona.bg})` : 'transparent',
                    borderLeft: zona.color ? `3px solid rgba(${zona.color},0.55)` : '3px solid transparent',
                  }}>
                  <td className="px-3 py-2 text-xs tabular-nums" style={{ color: 'var(--mut)' }}>{r.pos ?? i + 1}</td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center gap-1.5">
                      {logo && (
                        <img src={logo} alt={r.equipo} width={20} height={20}
                          style={{ objectFit: 'contain', flexShrink: 0 }} />
                      )}
                      <span className="text-xs font-semibold whitespace-nowrap"
                        style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-primary)' }}>
                        {r.equipo}
                      </span>
                    </div>
                  </td>
                  {[r.pj, r.g, r.e, r.p, r.gf, r.gc, r.dg].map((v, j) => (
                    <td key={j} className="text-center px-1.5 py-2 text-xs tabular-nums"
                      style={{ color: j === 6 && v > 0 ? 'var(--ex)' : j === 6 && v < 0 ? 'var(--fl)' : 'var(--mut)' }}>
                      {j === 6 && v > 0 ? `+${v}` : v}
                    </td>
                  ))}
                  <td className="text-center px-1.5 py-2 font-bold tabular-nums"
                    style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>
                    {r.pts}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-4 mt-3 text-xs" style={{ color: 'var(--mut)' }}>
        {esUcl ? (
          <>
            <span><span style={{ color: 'var(--ex)' }}>■</span> 1–8 Octavos directo</span>
            <span><span style={{ color: 'var(--rs)' }}>■</span> 9–24 Playoff</span>
            <span><span style={{ color: 'var(--fl)' }}>■</span> 25–36 Eliminados</span>
          </>
        ) : (
          <>
            <span><span style={{ color: 'var(--ex)' }}>■</span> Top 8 — Liguilla</span>
            <span><span style={{ color: 'var(--fl)' }}>■</span> Bottom 3 — Descenso</span>
          </>
        )}
        {updatedAt && (
          <span style={{ marginLeft: 'auto', color: 'var(--mut)' }}>
            Act. {new Date(updatedAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })}
          </span>
        )}
      </div>
    </div>
  );
}

function TablaLC({ rows, titulo, cutoff }: { rows: Row[]; titulo: string; cutoff: number }) {
  return (
    <div className="mb-8">
      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', color: 'var(--br)', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
        {titulo}
      </h2>
      <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border-color)' }}>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
              <th className="text-left px-3 py-2 w-6 text-xs" style={{ color: 'var(--mut)' }}>#</th>
              <th className="text-left px-2 py-2" style={{ color: 'var(--mut)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>Equipo</th>
              {['PJ','G','GPE','LPE','P','GF','GC','DG','PTS'].map(h => (
                <th key={h} className="text-center px-2 py-2 text-xs font-bold"
                  style={{ color: h === 'PTS' ? 'var(--br)' : 'var(--mut)', minWidth: 24 }}
                  title={
                    h === 'G' ? 'Victorias reglamentario (3pts)' :
                    h === 'GPE' ? 'Victorias penales/TE (2pts)' :
                    h === 'LPE' ? 'Derrotas penales/TE (1pt)' :
                    h === 'P' ? 'Derrotas reglamentario (0pts)' : undefined
                  }>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const clasifica = i < cutoff;
              return (
                <tr key={r.equipo}
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    background: clasifica ? 'color-mix(in srgb, var(--ex) 5%, transparent)' : 'transparent',
                    borderLeft: clasifica ? '3px solid color-mix(in srgb, var(--ex) 60%, transparent)' : '3px solid transparent',
                  }}>
                  <td className="px-3 py-2 text-xs tabular-nums" style={{ color: 'var(--mut)' }}>{i + 1}</td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-1.5">
                      <Bandera emoji="" nombre={r.equipo} size="sm" />
                      <span className="text-xs font-semibold whitespace-nowrap"
                        style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-primary)' }}>
                        {r.equipo}
                      </span>
                      {clasifica && <span style={{ fontSize: '0.5rem', color: 'var(--ex)', fontWeight: 700 }}>✓Q</span>}
                    </div>
                  </td>
                  {[r.pj, r.g, r.gpe, r.lpe, r.p, r.gf, r.gc, r.gf - r.gc].map((v, j) => (
                    <td key={j} className="text-center px-2 py-2 text-xs tabular-nums" style={{ color: 'var(--mut)' }}>{v}</td>
                  ))}
                  <td className="text-center px-2 py-2 font-bold tabular-nums"
                    style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>
                    {r.pts}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={11} className="text-center py-8 text-sm" style={{ color: 'var(--mut)' }}>
                  Sin resultados finalizados aún
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-3 mt-2 text-xs" style={{ color: 'var(--mut)' }}>
        <span><span style={{ color: 'var(--ex)' }}>■</span> Top {cutoff} clasifican a Cuartos</span>
        <span>G=+3pts · GPE=+2pts · LPE=+1pt · P=0pts</span>
      </div>
    </div>
  );
}

export default function PosicionesPage() {
  const [rowsLigamx, setRowsLigamx] = useState<Row[]>([]);
  const [rowsMls, setRowsMls]       = useState<Row[]>([]);
  const [loading, setLoading]       = useState(true);
  const [tab, setTab]               = useState<'lmx' | 'ucl'>('ucl');
  // La tabla de Liga MX regresa sola cuando se carguen partidos del nuevo torneo.
  const [hayLigaMX, setHayLigaMX]   = useState(false);

  const esLigaMX = TEMPORADA_ACTIVA === 'ligamx2026';

  const cargar = async () => {
    const query = supabase
      .from('quiniela_partidos')
      .select('equipo_local, equipo_visitante, goles_local, goles_visitante, clasificado, como_termino, jornada, grupo')
      .eq('temporada', TEMPORADA_ACTIVA)
      .eq('estado', 'finalizado');

    const { data: partidos } = await query;

    const stats: Record<string, Row> = {};
    const getRow = (equipo: string): Row => {
      if (!stats[equipo]) stats[equipo] = { equipo, pj: 0, g: 0, e: 0, gpe: 0, lpe: 0, p: 0, gf: 0, gc: 0, pts: 0 };
      return stats[equipo];
    };

    for (const p of (partidos ?? [])) {
      // Para ligamx2026 solo incluir partidos de Liga MX — excluye LC, UCL, ENG, etc.
      if (esLigaMX && !(p.grupo ?? '').startsWith('LMX')) continue;

      const gl = p.goles_local ?? 0;
      const gv = p.goles_visitante ?? 0;
      const local = getRow(p.equipo_local);
      const visit = getRow(p.equipo_visitante);

      local.pj++; visit.pj++;
      local.gf += gl; local.gc += gv;
      visit.gf += gv; visit.gc += gl;

      if (esLigaMX) {
        // Puntuación estándar Liga MX: V=3, E=1, D=0
        if (gl > gv) {
          local.g++; local.pts += 3;
          visit.p++;
        } else if (gl < gv) {
          visit.g++; visit.pts += 3;
          local.p++;
        } else {
          local.e++; local.pts += 1;
          visit.e++; visit.pts += 1;
        }
      } else {
        // Puntuación Leagues Cup
        const esReglamentario = p.como_termino === 'reglamentario';
        const esPenalesOTE = p.como_termino === 'penales' || p.como_termino === 'tiempo_extra';

        if (esReglamentario) {
          if (gl > gv) {
            local.g++; local.pts += 3;
            visit.p++;
          } else if (gl < gv) {
            visit.g++; visit.pts += 3;
            local.p++;
          } else {
            local.pts += 1; local.lpe++;
            visit.pts += 1; visit.lpe++;
          }
        } else if (esPenalesOTE) {
          const ganador = p.clasificado;
          if (ganador === p.equipo_local) {
            local.gpe++; local.pts += 2;
            visit.lpe++; visit.pts += 1;
          } else if (ganador === p.equipo_visitante) {
            visit.gpe++; visit.pts += 2;
            local.lpe++; local.pts += 1;
          } else {
            local.pts += 1; local.lpe++;
            visit.pts += 1; visit.lpe++;
          }
        } else {
          if (gl > gv) {
            local.g++; local.pts += 3; visit.p++;
          } else if (gl < gv) {
            visit.g++; visit.pts += 3; local.p++;
          }
        }
      }
    }

    const sort = (rows: Row[]) =>
      [...rows].sort((a, b) =>
        b.pts - a.pts ||
        (b.gf - b.gc) - (a.gf - a.gc) ||
        b.gf - a.gf
      );

    const all = Object.values(stats);
    setRowsLigamx(sort(all.filter(r => EQUIPOS_LIGAMX.has(r.equipo))));
    if (!esLigaMX) setRowsMls(sort(all.filter(r => !EQUIPOS_LIGAMX.has(r.equipo))));
    setLoading(false);
  };

  useEffect(() => {
    if (esLigaMX) {
      supabase
        .from('quiniela_partidos')
        .select('grupo, fecha_hora')
        .eq('temporada', TEMPORADA_ACTIVA)
        .like('grupo', 'LMX%')
        .then(({ data }) => setHayLigaMX((data ?? []).some(esVigente)));
      return;
    }
    cargar();
  }, []);

  useEffect(() => {
    if (esLigaMX) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') cargar();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return (
    <div className="min-h-screen bg-base pb-24 px-4" style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}>
      <h1 className="font-display" style={{ fontSize: 32, lineHeight: 1, color: 'var(--ink)' }}>
        {esLigaMX
          ? (tab === 'ucl' ? 'Champions' : 'Liga MX')
          : 'Leagues Cup'}
      </h1>
      <p className="text-[14px] font-medium mt-1 mb-4" style={{ color: 'var(--mut)' }}>
        {esLigaMX
          ? (tab === 'ucl' ? 'Fase de liga · 36 equipos' : 'Tabla oficial')
          : `Solo partidos finalizados · ${TEMPORADA_ACTIVA}`}
      </p>

      <Metrin accion="balon" className="mb-4" consejos={[
        'Esta tabla se actualiza sola cuando termina cada partido.',
        'Échale ojo a la tabla antes de llenar tu quiniela.',
      ]} />

      {esLigaMX && hayLigaMX && (
        <div className="flex gap-2 mb-4" role="tablist">
          {([['lmx', 'Liga MX'], ['ucl', 'Champions']] as const).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className="px-4 rounded-full text-[14px] font-semibold transition-all active:scale-95 min-h-[44px]"
              style={{
                background: tab === key ? 'var(--ink)' : 'var(--sf)',
                color: tab === key ? 'var(--bg)' : 'var(--ink2)',
                border: `1px solid ${tab === key ? 'var(--ink)' : 'var(--ln)'}`,
                fontFamily: 'var(--font-sans)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {esLigaMX ? (
        <PosicionesOficiales tabla={tab === 'ucl' ? 'ucl_posiciones' : 'ligamx_posiciones'} />
      ) : loading ? (
        <MetrinCargando />
      ) : (
        <>
          <TablaLC rows={rowsLigamx} titulo="🇲🇽 Liga MX" cutoff={4} />
          <TablaLC rows={rowsMls}    titulo="🇺🇸 MLS"     cutoff={4} />
        </>
      )}
    </div>
  );
}
