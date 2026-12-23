import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { verificarAdmin } from '@/lib/adminAuth';
import {
  NFL_SIEMBRA_TABLA,
  NFL_SIEMBRA_TAG,
  clienteServicio,
  esTablaInexistente,
  pedirEspn,
  siembraDeArchivo,
} from '@/lib/nflSiembraServer';
import {
  NFL_STANDINGS_SEASON,
  armarRespuesta,
  validarSiembraManual,
  type NflStandingsRespuesta,
} from '@/lib/nflStandings';

const FALTA_SQL = 'falta aplicar el SQL (docs/sql/nfl_siembra_respaldo.sql)';

async function guardar(tipo: 'respaldo' | 'manual', datos: NflStandingsRespuesta, userId: string) {
  const { error } = await clienteServicio().from(NFL_SIEMBRA_TABLA).insert({
    tipo,
    datos: { temporada: datos.temporada, fuente: datos.fuente, conferencias: datos.conferencias },
    corte: datos.actualizado,
    creado_por: userId,
  });
  if (!error) return null;
  return esTablaInexistente(error) ? FALTA_SQL : error.message;
}

export async function POST(request: Request) {
  const admin = await verificarAdmin(request);
  if (!admin.ok) return admin.response;

  const body = (await request.json().catch(() => null)) as { accion?: string; equipos?: unknown } | null;

  if (body?.accion === 'actualizar') {
    let datos: NflStandingsRespuesta;
    try {
      datos = await pedirEspn({ sinCache: true });
    } catch (e) {
      return NextResponse.json(
        { ok: false, error: e instanceof Error ? e.message : 'No se pudo consultar ESPN' },
        { status: 502 },
      );
    }
    const fallo = await guardar('respaldo', datos, admin.userId);
    revalidateTag(NFL_SIEMBRA_TAG, { expire: 0 });
    return NextResponse.json({
      ...datos,
      guardado: fallo === null,
      mensaje: fallo === null
        ? 'Datos de ESPN actualizados y respaldo guardado.'
        : `Datos de ESPN actualizados, pero el respaldo no se guardó: ${fallo}.`,
    });
  }

  if (body?.accion === 'manual') {
    const resultado = validarSiembraManual(
      body.equipos,
      siembraDeArchivo().conferencias.flatMap(c => c.equipos),
    );
    if (!resultado.ok) {
      return NextResponse.json({ ok: false, error: resultado.error }, { status: 400 });
    }
    const datos = armarRespuesta(resultado.data, {
      temporada: NFL_STANDINGS_SEASON,
      actualizado: new Date().toISOString(),
      fuente: 'Captura manual',
      origen: 'manual',
    });
    const fallo = await guardar('manual', datos, admin.userId);
    if (fallo !== null) {
      return NextResponse.json(
        { ok: false, guardado: false, error: `La captura no se guardó: ${fallo}.` },
        { status: 503 },
      );
    }
    revalidateTag(NFL_SIEMBRA_TAG, { expire: 0 });
    return NextResponse.json({
      ...datos,
      guardado: true,
      mensaje: 'Captura manual guardada. Se mostrará cuando ESPN no responda.',
    });
  }

  return NextResponse.json({ ok: false, error: 'Acción no válida' }, { status: 400 });
}
