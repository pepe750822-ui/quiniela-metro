import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { TEMPORADA_ACTIVA } from '@/lib/utils'
import { encontrarEvento, espnAPartido, fechaCdmx, fechaUtc, slugEspn, type EventoEspn, type PartidoFuente } from '@/lib/envivo'
import { getLigaPartido } from '@/lib/liga'

// Marcador en vivo (ESPN, sin llave). SOLO escribe columnas *_vivo / api_fixture_id /
// minuto_* / estado_vivo / vivo_actualizado. NUNCA goles_local, goles_visitante, estado,
// clasificado ni como_termino (el trigger de puntos depende de ellos).

const ESPN_URL = 'https://site.api.espn.com/apis/site/v2/sports/soccer'
const MAX_LLAMADAS = 6
const COLS_BASE = 'id, equipo_local, equipo_visitante, fecha_hora, estado, jornada, grupo'
const COLS_VIEJAS = `${COLS_BASE}, liga`
const COLS_VIVO = 'api_fixture_id, goles_local_vivo, goles_visitante_vivo, minuto_en_vivo, minuto_extra_vivo, estado_vivo'
const HEADERS_CACHE = { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=30' }

interface Fila {
  id: string
  jornada: number
  grupo?: string | null
  liga?: string | null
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

async function traerEventos(url: string): Promise<PartidoFuente[]> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 60 },
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; QuinielaMetro/1.0)', Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) { console.warn('[api/live] ESPN http', res.status, url); return [] }
    const data = await res.json()
    const eventos: unknown = data?.events
    if (!Array.isArray(eventos)) return []
    return eventos.map(e => espnAPartido(e as EventoEspn)).filter((e): e is PartidoFuente => e !== null)
  } catch {
    console.warn('[api/live] ESPN falló', url)
    return []
  }
}

export async function GET() {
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
      // puede faltar `liga` o las columnas *_vivo: se prueba sin las vivo, y luego sin liga
      columnasOk = false
      avisarColumnas()
      r = await consulta(COLS_VIEJAS)
      if (r.error && columnaFaltante(r.error)) r = await consulta(COLS_BASE)
    }
    if (r.error) return sinDatos('error_bd')
    const filas = (r.data ?? []) as unknown as Fila[]
    if (filas.length === 0) return NextResponse.json({ ok: true, partidos: [] }, { headers: HEADERS_CACHE })

    // URLs únicas (liga × fecha CDMX/UTC), acotadas
    const urls = new Set<string>()
    for (const f of filas) {
      if (Number.isNaN(new Date(f.fecha_hora).getTime())) continue
      const slug = slugEspn(getLigaPartido(f))
      for (const d of new Set([fechaCdmx(f.fecha_hora), fechaUtc(f.fecha_hora)])) {
        urls.add(`${ESPN_URL}/${slug}/scoreboard?dates=${d}`)
      }
    }
    const resultados = await Promise.allSettled([...urls].slice(0, MAX_LLAMADAS).map(traerEventos))
    const porId = new Map<number, PartidoFuente>()
    for (const x of resultados) {
      if (x.status === 'fulfilled') for (const e of x.value) porId.set(e.id, e)
    }
    const eventos = [...porId.values()]

    const ahoraIso = new Date().toISOString()
    const partidos: Record<string, unknown>[] = []

    for (const fila of filas) {
      const hallado = encontrarEvento(fila, eventos)
      if (!hallado) continue
      const { evento: ev, invertido } = hallado
      const gl = invertido ? ev.golesVisitante : ev.golesLocal
      const gv = invertido ? ev.golesLocal : ev.golesVisitante
      const nuevo = {
        api_fixture_id: ev.id,
        goles_local_vivo: gl ?? 0,
        goles_visitante_vivo: gv ?? 0,
        minuto_en_vivo: ev.minuto,
        minuto_extra_vivo: ev.extra,
        estado_vivo: ev.estadoCorto,
      }
      // 'pre': la tarjeta sigue mostrando la hora; solo se guarda el id
      if (ev.fase === 'in' || ev.fase === 'post') partidos.push({ id: fila.id, ...nuevo })

      if (!columnasOk) continue
      const aEscribir = ev.fase === 'in' || ev.fase === 'post' ? nuevo : { api_fixture_id: ev.id }
      const cambio = (Object.keys(aEscribir) as (keyof typeof nuevo)[]).some(k => (fila[k] ?? null) !== nuevo[k])
      if (!cambio) continue

      // Solo columnas *_vivo; nunca filas finalizadas
      const { error } = await supabase
        .from('quiniela_partidos')
        .update({ ...aEscribir, vivo_actualizado: ahoraIso })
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
