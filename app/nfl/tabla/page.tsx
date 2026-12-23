import NflSimulacro from '@/components/NflSimulacro';
import { NFL_TOTAL_PARTIDOS } from '@/lib/nfl';
import '../nfl.css';

type Parametros = { vista?: string | string[]; avance?: string | string[] };

export default async function NflTablaPage({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { vista, avance } = await searchParams;
  // El avance de prueba solo existe en vistas previas; en producción no se lee.
  const preview = process.env.VERCEL_ENV === 'preview';
  const prueba = preview && typeof avance === 'string' && /^\d+$/.test(avance) && Number(avance) <= NFL_TOTAL_PARTIDOS
    ? Number(avance)
    : null;
  return <NflSimulacro vistaInicial={vista === 'hoy' ? 'hoy' : 'real'} avanceInicial={prueba} preview={preview} />;
}
