'use client'
// IMPORTANTE: la llave de API-Sports vive SOLO en el servidor (API_SPORTS_KEY). NUNCA crear NEXT_PUBLIC_API_SPORTS_KEY en Vercel: quedaría pública en el navegador.
import { useEffect, useState } from 'react';

type Equipo = { nombre: string; logo: string };
type Fixture = {
  id: number; fecha: string; ronda: string; estado: string;
  local: Equipo; visitante: Equipo; goles_local: number | null; goles_visitante: number | null;
};
type FilaTabla = {
  rank: number; nombre: string; logo: string; pj: number; g: number; e: number; p: number;
  gf: number; gc: number; dg: number; pts: number;
};
type Datos = { fixtures: Fixture[]; standings: { grupo: string; equipos: FilaTabla[] }[] };

const fechaMx = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
const horaMx = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-MX', {
    timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit',
  });

function Logo({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="w-5 h-5 object-contain" loading="lazy" />;
}

export default function MundialPage() {
  const [season, setSeason] = useState('2022');
  const [res, setRes] = useState<{ season: string; datos: Datos | null }>({ season: '', datos: null });
  const cargando = res.season !== season;
  const datos = res.datos;
  const error = !cargando && !datos;

  // Datos desde nuestro servidor (la llave de API-Sports nunca llega al navegador)
  useEffect(() => {
    let activo = true;
    fetch(`/api/mundial/datos?season=${season}`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => { if (activo) setRes({ season, datos: d }); })
      .catch(() => { if (activo) setRes({ season, datos: null }); });
    return () => { activo = false; };
  }, [season]);

  const porRonda = new Map<string, Fixture[]>();
  datos?.fixtures.forEach(f => porRonda.set(f.ronda, [...(porRonda.get(f.ronda) ?? []), f]));

  return (
    <div className="min-h-screen bg-base pb-24">

      <div className="px-4 pt-6 pb-2">
        <h1 className="font-display text-3xl text-orange-500">
          🏆 MUNDIAL 2026
        </h1>
        <p className="text-slate-400 text-sm">
          Estadísticas y resultados oficiales
        </p>
      </div>

      {/* Selector de temporada */}
      <div className="px-4 pb-4 flex items-center gap-2">
        <span className="text-xs text-slate-500 uppercase tracking-widest">Temporada:</span>
        {['2022', '2026'].map(y => (
          <button
            key={y}
            onClick={() => setSeason(y)}
            className="px-3 py-1 rounded-lg text-sm font-bold transition-all active:scale-95"
            style={{
              background: season === y ? 'var(--br)' : 'color-mix(in srgb, var(--ink) 6%, transparent)',
              color: season === y ? 'var(--brI)' : 'var(--mut)',
              border: `1px solid ${season === y ? 'var(--br)' : 'color-mix(in srgb, var(--ink) 10%, transparent)'}`,
            }}
          >
            {y}
          </button>
        ))}
      </div>

      <div className="px-2 space-y-4">
        {cargando && (
          <div className="bg-surface rounded-xl p-6 text-center text-sm" style={{ color: 'var(--mut)' }}>
            Cargando…
          </div>
        )}

        {!cargando && (error || !datos) && (
          <div className="bg-surface rounded-xl p-6 text-center text-sm" style={{ color: 'var(--mut)' }}>
            Datos del Mundial no disponibles por ahora
          </div>
        )}

        {!cargando && datos && (
          <>
            {/* Resultados / Calendario por ronda */}
            {[...porRonda.entries()].map(([ronda, partidos]) => (
              <div key={ronda} className="bg-surface rounded-xl overflow-hidden">
                <div className="px-3 py-2 text-xs uppercase tracking-widest" style={{ color: 'var(--mut)' }}>
                  {ronda}
                </div>
                {partidos.map(f => {
                  const jugado = f.goles_local !== null && f.goles_visitante !== null;
                  return (
                    <div key={f.id} className="px-3 py-2 flex items-center gap-2 text-sm"
                      style={{ color: 'var(--ink)', borderTop: '1px solid color-mix(in srgb, var(--ink) 8%, transparent)' }}>
                      <span className="flex-1 flex items-center justify-end gap-2 text-right truncate">
                        {f.local.nombre} <Logo src={f.local.logo} />
                      </span>
                      <span className="w-16 text-center font-bold" title={fechaMx(f.fecha)}>
                        {jugado ? `${f.goles_local} - ${f.goles_visitante}` : horaMx(f.fecha)}
                      </span>
                      <span className="flex-1 flex items-center gap-2 truncate">
                        <Logo src={f.visitante.logo} /> {f.visitante.nombre}
                      </span>
                      <span className="hidden sm:block text-xs w-24 text-right" style={{ color: 'var(--mut)' }}>
                        {fechaMx(f.fecha)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Standings por grupo */}
            {datos.standings.map(g => (
              <div key={g.grupo} className="bg-surface rounded-xl overflow-x-auto">
                <div className="px-3 py-2 text-xs uppercase tracking-widest" style={{ color: 'var(--mut)' }}>
                  {g.grupo}
                </div>
                <table className="w-full text-xs" style={{ color: 'var(--ink)' }}>
                  <thead>
                    <tr style={{ color: 'var(--mut)' }}>
                      <th className="px-2 py-1 text-left">#</th>
                      <th className="px-2 py-1 text-left">Equipo</th>
                      {['PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts'].map(h => (
                        <th key={h} className="px-1 py-1 text-center">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {g.equipos.map(t => (
                      <tr key={t.nombre} style={{ borderTop: '1px solid color-mix(in srgb, var(--ink) 8%, transparent)' }}>
                        <td className="px-2 py-1">{t.rank}</td>
                        <td className="px-2 py-1 flex items-center gap-2"><Logo src={t.logo} /> {t.nombre}</td>
                        {[t.pj, t.g, t.e, t.p, t.gf, t.gc, t.dg].map((v, i) => (
                          <td key={i} className="px-1 py-1 text-center">{v}</td>
                        ))}
                        <td className="px-1 py-1 text-center font-bold">{t.pts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
