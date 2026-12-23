import NflTablaCompleta from '@/components/NflTablaCompleta';
import { simularTablaNfl } from '@/lib/nflSimulacro';
import '../nfl.css';

export default async function NflTablaPage({ searchParams }: { searchParams: Promise<{ simulacro?: string | string[] }> }) {
  // El simulacro solo existe en vistas previas; en producción el parámetro no se lee.
  if (process.env.VERCEL_ENV === 'preview') {
    const { simulacro } = await searchParams;
    if (simulacro === 'medio' || simulacro === 'final') {
      return <NflTablaCompleta simulacro={simularTablaNfl(simulacro)} />;
    }
  }
  return <NflTablaCompleta />;
}
