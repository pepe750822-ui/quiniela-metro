import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { TEMPORADA_ACTIVA } from '@/lib/utils'
import { encontrarEvento, fechaCdmx, fechaUtc, slugEspn, type PartidoFuente } from '@/lib/envivo'
import { getLigaPartido } from '@/lib/liga'
import { esCronDeVercel } from '@/lib/cronAuth'
import { verificarAdmin } from '@/lib/adminAuth'
import { fuenteSecundaria, traerEventosEspn } from '@/lib/fuentesResultado'
import { correrNflAuto } from '@/lib/nflAutoServer'
import { decidirResultado, type Decision, type IdaFinalizada } from '@/lib/registroAuto'

// Registra el resultado OFICIAL de partidos terminados SOLO cuando ESPN y una segunda
// fuente independiente coinciden. Si hay duda: no toca el resultado y lo marca para el admin.
// Escribe únicamente goles_local, goles_visitante, estado, como_termino, clasificado
// (en un solo UPDATE, igual que el admin) y auto_*. Nunca toca quiniela_pozo ni filas finalizadas.

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const ESPN_URL = 'https://site.api.espn.com/apis/site/v2/sports/soccer'
const MAX_LLAMADAS_ESPN = 8
const MAX_FILAS = 30
const COLS_BASE = 'id, jornada, grupo, es_vuelta, equipo_local, equipo_visitante, fecha_hora, estado, api_fixture_id'
const COLS_AUTO = 'auto_resultado, auto_nota'

interface Fila {
  id: string
  jornada: number
  grupo: string | null
  liga?: string | null
  es_vuelta?: boolean | null
  equipo_local: string
  equipo_visitante: string
  fecha_hora: string
  estado: string
  api_fixture_id?: number | null
  auto_resultado?: string | null
  auto_nota?: string | null
}

function columnaFaltante(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  const msg = err.message ?? ''
  return err.code === '42703' || err.code === 'PGRST204' || /column .* does not exist/i.test(msg) || /Could not find the .* column/i.test(msg)
}

const fechaValida = (s: string | null): string | null => (s && !Number.isNaN(new Date(s).getTime()) ? new Date(s).toISOString() : null)

export async function GET(request: Request) {
  const url = new URL(request.url)
  const dry = url.searchParams.get('dry') === '1'
  const preview = process.env.VERCEL_ENV === 'preview'

  // Auth: cron de Vercel o admin. Excepción: dry en preview (nunca escribe).
  if (!(dry && preview)) {
    if (!esCronDeVercel(request)) {
      const auth = await verificarAdmin(request)
      if (!auth.ok) return auth.response
    }
  }

  // Esta ruta corre cada 10 min cuando hay partidos sin resultado, también los de la NFL.
  // Va aparte: si la NFL falla, el fútbol sigue. En vistas previas no escribe (misma base).
  const nfl = await correrNflAuto({ dry: dry || preview, soloSiHayResultados: true }).catch(e => {
    console.error('[cron/registrar-resultados] NFL', e)
    return { ok: false }
  })

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const ahora = Date.now()
    const ahoraIso = new Date(ahora).toISOString()
    // Los overrides solo se aceptan en dry
    const desde = (dry && fechaValida(url.searchParams.get('desde'))) || new Date(ahora - 24 * 3600_000).toISOString()
    const hasta = (dry && fechaValida(url.searchParams.get('hasta'))) || new Date(ahora - 100 * 60_000).toISOString()
    const incluirFinalizados = dry && url.searchParams.get('incluir_finalizados') === '1'

    const consulta = (cols: string, conAuto: boolean) => {
      let q = supabase
        .from('quiniela_partidos')
        .select(cols)
        .eq('temporada', TEMPORADA_ACTIVA)
        .in('estado', incluirFinalizados ? ['pendiente', 'en_curso', 'finalizado'] : ['pendiente', 'en_curso'])
        .gte('fecha_hora', desde)
        .lte('fecha_hora', hasta)
      // Cada partido se registra (o se marca) una sola vez: si el admin luego lo limpia o corrige, no se vuelve a tocar
      if (conAuto && !incluirFinalizados) q = q.is('auto_resultado', null)
      return q.order('fecha_hora', { ascending: true }).limit(MAX_FILAS)
    }

    // Con columnas auto_* y liga; si faltan, se degrada y se fuerza dry
    let columnasAuto = true
    let r = await consulta(`${COLS_BASE}, liga, ${COLS_AUTO}`, true)
    if (r.error && columnaFaltante(r.error)) {
      columnasAuto = false
      console.warn('[cron/registrar-resultados] columnas auto_* no existen todavía; solo modo dry')
      r = await consulta(`${COLS_BASE}, liga`, false)
      if (r.error && columnaFaltante(r.error)) r = await consulta(COLS_BASE, false)
    }
    if (r.error) return NextResponse.json({ ok: false, motivo: 'error_bd', nfl }, { status: 200 })
    const filas = (r.data ?? []) as unknown as Fila[]

    const dryEfectivo = dry || !columnasAuto
    const base = { ok: true, dry: dryEfectivo, nfl, ...(columnasAuto ? {} : { motivo: 'faltan_columnas' }) }
    if (filas.length === 0) {
      return NextResponse.json({ ...base, revisados: 0, resultados: [], fuentes: {} })
    }

    // ── Fetch de fuentes ──────────────────────────────────
    const urlsEspn = new Set<string>()
    const fechasUtc = new Set<string>()
    for (const f of filas) {
      const t = new Date(f.fecha_hora).getTime()
      if (Number.isNaN(t)) continue
      const slug = slugEspn(getLigaPartido(f))
      for (const d of new Set([fechaCdmx(f.fecha_hora), fechaUtc(f.fecha_hora)])) {
        urlsEspn.add(`${ESPN_URL}/${slug}/scoreboard?dates=${d}`)
      }
      fechasUtc.add(fechaUtc(f.fecha_hora))
      // Cerca de medianoche UTC el partido puede aparecer en el día vecino
      const msDelDia = t % 86400_000
      if (msDelDia < 3 * 3600_000) fechasUtc.add(fechaUtc(new Date(t - 86400_000).toISOString()))
      if (msDelDia > 21 * 3600_000) fechasUtc.add(fechaUtc(new Date(t + 86400_000).toISOString()))
    }

    const [resEspn, ...resSec] = await Promise.all([
      Promise.allSettled([...urlsEspn].slice(0, MAX_LLAMADAS_ESPN).map(u => traerEventosEspn(u))),
      ...fuenteSecundaria.map(fs => fs.traer([...fechasUtc]).catch(() => [] as PartidoFuente[])),
    ])
    const porId = new Map<number, PartidoFuente>()
    for (const x of resEspn) if (x.status === 'fulfilled') for (const e of x.value) porId.set(e.id, e)
    const eventosEspn = [...porId.values()]
    const eventosSec = fuenteSecundaria.map((fs, i) => ({ nombre: fs.nombre, eventos: resSec[i] as PartidoFuente[] }))

    const fuentes: Record<string, number> = { espn: eventosEspn.length }
    for (const s of eventosSec) fuentes[s.nombre] = s.eventos.length

    // ── Decisión por partido ──────────────────────────────
    const resultados: Record<string, unknown>[] = []
    for (const fila of filas) {
      const tienePase = fila.es_vuelta === true && (fila.grupo === 'LIGUILLA' || fila.grupo === 'FIFA')

      let ida: IdaFinalizada | null = null
      if (tienePase && fila.grupo === 'LIGUILLA') {
        const { data } = await supabase
          .from('quiniela_partidos')
          .select('equipo_local, equipo_visitante, goles_local, goles_visitante')
          .eq('temporada', TEMPORADA_ACTIVA)
          .eq('grupo', 'LIGUILLA')
          .or('es_vuelta.is.null,es_vuelta.eq.false')
          .eq('estado', 'finalizado')
          .eq('equipo_local', fila.equipo_visitante)
          .eq('equipo_visitante', fila.equipo_local)
          .lt('fecha_hora', fila.fecha_hora)
          .order('fecha_hora', { ascending: false })
          .limit(1)
        ida = ((data ?? [])[0] as IdaFinalizada | undefined) ?? null
      }

      let clasificadosPred: string[] = []
      if (tienePase) {
        const { data } = await supabase
          .from('quiniela_predicciones')
          .select('clasificado_pred')
          .eq('partido_id', fila.id)
          .not('clasificado_pred', 'is', null)
        clasificadosPred = [...new Set((data ?? []).map(d => (d as { clasificado_pred: string | null }).clasificado_pred).filter((x): x is string => !!x))]
      }

      const espn = encontrarEvento(fila, eventosEspn)
      const filaSinId = { ...fila, api_fixture_id: null }
      const secundarias = eventosSec.map(s => {
        const h = encontrarEvento(filaSinId, s.eventos)
        return { nombre: s.nombre, evento: h?.evento ?? null, invertido: h?.invertido ?? false }
      })

      const d: Decision = decidirResultado({ partido: fila, espn, secundarias, ida, clasificadosPred, ahora })
      const item: Record<string, unknown> = {
        id: fila.id,
        partido: `${fila.equipo_local} vs ${fila.equipo_visitante}`,
        accion: d.accion,
        nota: d.nota,
      }
      if (d.accion === 'registrar') item.update = d.update

      // ── Escritura (nunca en dry ni sobre filas finalizadas) ──
      if (!dryEfectivo && fila.estado !== 'finalizado') {
        let payload: Record<string, unknown> | null = null
        if (d.accion === 'registrar') {
          payload = { ...d.update, auto_resultado: 'registrado', auto_nota: d.nota, auto_revisado: ahoraIso }
        } else if (d.accion === 'revisar') {
          payload = { auto_resultado: 'revisar', auto_nota: d.nota, auto_revisado: ahoraIso }
        } else if (d.nota !== (fila.auto_nota ?? null)) {
          payload = { auto_nota: d.nota, auto_revisado: ahoraIso }
        }
        if (payload) {
          const { data, error } = await supabase
            .from('quiniela_partidos')
            .update(payload)
            .eq('id', fila.id)
            .in('estado', ['pendiente', 'en_curso'])
            .select('id')
          item.escrito = !error && (data?.length ?? 0) > 0
          if (error) console.error('[cron/registrar-resultados] update falló', fila.id, error.code)
          else if (d.accion === 'registrar' && item.escrito) {
            console.log(`[cron/registrar-resultados] registrado ${item.partido}: ${d.update.goles_local}-${d.update.goles_visitante}${d.update.clasificado ? ` pasa ${d.update.clasificado}` : ''} (${d.nota})`)
          }
        }
      }
      resultados.push(item)
    }

    return NextResponse.json({ ...base, revisados: filas.length, resultados, fuentes })
  } catch (e) {
    console.error('[cron/registrar-resultados] error', (e as Error)?.message)
    return NextResponse.json({ ok: false, motivo: 'error_interno', nfl }, { status: 200 })
  }
}
