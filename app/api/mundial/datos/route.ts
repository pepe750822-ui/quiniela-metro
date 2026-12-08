// IMPORTANTE: la llave de API-Sports vive SOLO en el servidor (API_SPORTS_KEY). NUNCA crear NEXT_PUBLIC_API_SPORTS_KEY en Vercel: quedaría pública en el navegador.
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function GET(request: Request) {
  const key = process.env.API_SPORTS_KEY
  if (!key) return NextResponse.json({ error: 'API_SPORTS_KEY no configurada' }, { status: 503 })

  const season = new URL(request.url).searchParams.get('season')
  if (season !== '2022' && season !== '2026') {
    return NextResponse.json({ error: 'season inválida' }, { status: 400 })
  }

  const base = 'https://v3.football.api-sports.io'
  const opts = { headers: { 'x-apisports-key': key } }

  try {
    const [rf, rs] = await Promise.all([
      fetch(`${base}/fixtures?league=1&season=${season}`, opts),
      fetch(`${base}/standings?league=1&season=${season}`, opts),
    ])
    const [df, ds] = await Promise.all([rf.json(), rs.json()])

    const hayError = (d: any) => d?.errors && Object.keys(d.errors).length > 0
    if (!rf.ok || !rs.ok || hayError(df) || hayError(ds)) {
      return NextResponse.json({ error: 'Error de API-Sports' }, { status: 502 })
    }

    const fixtures = (df.response ?? []).map((f: any) => ({
      id: f.fixture.id,
      fecha: f.fixture.date,
      ronda: f.league.round,
      estado: f.fixture.status.short,
      local: { nombre: f.teams.home.name, logo: f.teams.home.logo },
      visitante: { nombre: f.teams.away.name, logo: f.teams.away.logo },
      goles_local: f.goals.home,
      goles_visitante: f.goals.away,
    }))

    const grupos: any[][] = ds.response?.[0]?.league?.standings ?? []
    const standings = grupos.map(g => ({
      grupo: g[0]?.group ?? '',
      equipos: g.map((t: any) => ({
        rank: t.rank,
        nombre: t.team.name,
        logo: t.team.logo,
        pj: t.all.played,
        g: t.all.win,
        e: t.all.draw,
        p: t.all.lose,
        gf: t.all.goals.for,
        gc: t.all.goals.against,
        dg: t.goalsDiff,
        pts: t.points,
      })),
    }))

    return NextResponse.json(
      { fixtures, standings },
      { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300' } }
    )
  } catch {
    return NextResponse.json({ error: 'Error de API-Sports' }, { status: 502 })
  }
}
