import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// Solo servidor: verifica que la petición traiga un Bearer token de un usuario con rol 'admin'
export async function verificarAdmin(
  request: Request
): Promise<{ ok: true; userId: string } | { ok: false; response: NextResponse }> {
  const noAutorizado = () => ({
    ok: false as const,
    response: NextResponse.json({ error: 'No autorizado' }, { status: 401 }),
  })

  const header = request.headers.get('authorization') ?? ''
  const match = header.match(/^Bearer\s+(.+)$/i)
  if (!match) return noAutorizado()
  const token = match[1].trim()

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token)
  if (userErr || !userData?.user) return noAutorizado()

  const { data: jugador } = await supabaseAdmin
    .from('quiniela_jugadores')
    .select('rol')
    .eq('id', userData.user.id)
    .maybeSingle()

  if (jugador?.rol !== 'admin') return noAutorizado()

  return { ok: true, userId: userData.user.id }
}
