import { timingSafeEqual } from 'crypto'

// Vercel Cron envía `Authorization: Bearer ${CRON_SECRET}`; sin CRON_SECRET siempre es false
export function esCronDeVercel(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false

  const recibido = Buffer.from(request.headers.get('authorization') ?? '')
  const esperado = Buffer.from(`Bearer ${secret}`)
  if (recibido.length !== esperado.length) return false
  return timingSafeEqual(recibido, esperado)
}
