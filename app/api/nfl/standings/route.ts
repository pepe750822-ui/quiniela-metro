import { NextResponse, connection } from 'next/server';
import { obtenerSiembra } from '@/lib/nflSiembraServer';

export async function GET() {
  // Dinámica sin `force-dynamic`, que anularía la caché de 5 min del fetch a ESPN.
  await connection();
  return NextResponse.json(await obtenerSiembra(), { headers: { 'Cache-Control': 'no-store' } });
}
