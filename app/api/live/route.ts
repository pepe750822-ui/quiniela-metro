import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { TEMPORADA_ACTIVA } from '@/lib/utils'
import { encontrarFixture, traducirEstado, type FixtureApi } from '@/lib/envivo'

// Marcador en vivo (API-Football). SOLO escribe columnas *_vivo / api_fixture_id /
// minuto_* / estado_vivo / vivo_actualizado. NUNCA goles_local, goles_visitante, estado,
// clasificado ni como_termino (el trigger de puntos depende de ellos).

const API_URL = 'https://v3.football.api-sports.io'
const COLS_VIEJAS = 'id, equipo_local, equipo_visitante, fecha_hora, estado'
const COLS_VIVO = 'api_fixture_id, goles_local_vivo, goles_visitante_vivo, minuto_en_vivo, minuto_extra_vivo, estado_vivo'
const HEADERS_CACHE = { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=30' }

interface Fila {
  id: string
  equipo_local: string
  equipo_visitante: string
  fecha_hora: string
  estado: string
  api_fixture_id?: number | null
  goles_local_vivo?: number | null
  goles_visitante_vivo?: number | null
  minuto_en_vivo?: number | null
  minuto_extra_vivo?: number | null
  estado_vivo?: string | null
}

let avisoColumnas = false
function columnaFaltante(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  const msg = err.message ?? ''
  return err.code === '42703' || err.code === 'PGRST204' || /column .* does not exist/i.test(msg) || /Could not find the .* column/i.test(msg)
}
function avisarColumnas() {
  if (avisoColumnas) return
  avisoColumnas = true
  console.warn('[api/live] columnas *_vivo no existen todavía; se omiten las escrituras')
}

function sinDatos(motivo: string) {
  return NextResponse.json({ ok: false, motivo, partidos: [] }, { status: 200 })
}

async function llamarApi(path: string, key: string): Promise<{ fixtures: FixtureApi[]; error?: string }> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'x-apisports-key': key },
    next: { revalidate: 60 },
  })
  if (!res.ok) return { fixtures: [], error: `api_http_${res.status}` }
  const data = await res.json()
  const errs = data?.errors
  const hayErrores = Array.isArray(errs) ? errs.length > 0 : errs && typeof errs === 'object' && Object.keys(errs).length > 0
  if (hayErrores) return { fixtures: [], error: 'api_error' }
  return { fixtures: Array.isArray(data?.response) ? (data.response as FixtureApi[]) : [] }
}

export async function GET() {
  const key = process.env.API_SPORTS_KEY
  if (!key) return sinDatos('sin_api_key')

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const ahora = Date.now()
    const desde = new Date(ahora - 3 * 3600_000).toISOString()
    const hasta = new Date(ahora + 5 * 60_000).toISOString()

    const consulta = (cols: string) => supabase
      .from('quiniela_partidos')
      .select(cols)
      .eq('temporada', TEMPORADA_ACTIVA)
      .in('estado', ['pendiente', 'en_curso'])
      .gte('fecha_hora', desde)
      .lte('fecha_hora', hasta)

    let columnasOk = true
    let r = await consulta(`${COLS_VIEJAS}, ${COLS_VIVO}`)
    if (r.error && columnaFaltante(r.error)) {
      columnasOk = false
      avisarColumnas()
      r = await consulta(COLS_VIEJAS)
    }
    if (r.error) return sinDatos('error_bd')
    const filas = (r.data ?? []) as unknown as Fila[]
    if (filas.length === 0) return NextResponse.json({ ok: true, partidos: [] }, { headers: HEADERS_CACHE })

    // Llamada 1: todo lo que está en vivo
    const vivo = await llamarApi('/fixtures?live=all', key)
    if (vivo.error) return sinDatos(vivo.error)
    const fixtures = [...vivo.fixtures]

    // Llamada 2 (opcional): filas con id conocido que ya no están en la lista en vivo (silbatazo final)
    const idsVivos = new Set(vivo.fixtures.map(f => f.fixture.id))
    const faltantes = filas
      .filter(f => f.api_fixture_id != null && !idsVivos.has(f.api_fixture_id)
        && (f.estado_vivo == null || traducirEstado(f.estado_vivo) === 'vivo'))
      .map(f => f.api_fixture_id as number)
    const idsUnicos = [...new Set(faltantes)].slice(0, 20)
    if (idsUnicos.length > 0) {
      const extra = await llamarApi(`/fixtures?ids=${idsUnicos.join('-')}`, key)
      if (!extra.error) fixtures.push(...extra.fixtures)
    }

    const ahoraIso = new Date().toISOString()
    const partidos: Record<string, unknown>[] = []

    for (const fila of filas) {
      const fx = encontrarFixture(fila, fixtures)
      if (!fx) continue
      const nuevo = {
        api_fixture_id: fx.fixture.id,
        goles_local_vivo: fx.goals.home ?? 0,
        goles_visitante_vivo: fx.goals.away ?? 0,
        minuto_en_vivo: fx.fixture.status.elapsed ?? null,
        minuto_extra_vivo: fx.fixture.status.extra ?? null,
        estado_vivo: fx.fixture.status.short,
      }
      partidos.push({ id: fila.id, ...nuevo })

      if (!columnasOk) continue
      const cambio = (Object.keys(nuevo) as (keyof typeof nuevo)[]).some(k => (fila[k] ?? null) !== nuevo[k])
      if (!cambio) continue

      // Solo columnas *_vivo; nunca filas finalizadas
      const { error } = await supabase
        .from('quiniela_partidos')
        .update({ ...nuevo, vivo_actualizado: ahoraIso })
        .eq('id', fila.id)
        .neq('estado', 'finalizado')
      if (error) {
        if (columnaFaltante(error)) { columnasOk = false; avisarColumnas() }
        else console.error('[api/live] update falló', error.code)
      }
    }

    return NextResponse.json({ ok: true, actualizado: ahoraIso, partidos }, { headers: HEADERS_CACHE })
  } catch {
    return sinDatos('error_interno')
  }
}
