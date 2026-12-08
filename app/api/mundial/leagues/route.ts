// IMPORTANTE: la llave de API-Sports vive SOLO en el servidor (API_SPORTS_KEY). NUNCA crear NEXT_PUBLIC_API_SPORTS_KEY en Vercel: quedaría pública en el navegador.
import { NextResponse } from 'next/server'

export async function GET() {
  const key = process.env.API_SPORTS_KEY
  if (!key) return NextResponse.json({ error: 'API_SPORTS_KEY no configurada' }, { status: 503 })

  try {
    const res = await fetch('https://v3.football.api-sports.io/leagues?name=FIFA%20World%20Cup', {
      headers: { 'x-apisports-key': key },
    })
    const data = await res.json()
    if (!res.ok || (data.errors && Object.keys(data.errors).length > 0)) {
      return NextResponse.json({ error: 'Error de API-Sports' }, { status: 502 })
    }

    const ligas = (data.response ?? []).map(
      (l: { league: { id: number; name: string }; seasons?: { year: number }[] }) => ({
        id: l.league.id,
        name: l.league.name,
        seasons: (l.seasons ?? []).map(s => s.year),
      })
    )

    return NextResponse.json(ligas, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600' },
    })
  } catch {
    return NextResponse.json({ error: 'Error de API-Sports' }, { status: 502 })
  }
}
