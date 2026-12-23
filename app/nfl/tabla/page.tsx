import NflSimulacro from '@/components/NflSimulacro';
import NflTablaCompleta from '@/components/NflTablaCompleta';
import { simularTablaNfl } from '@/lib/nflSimulacro';
import { obtenerSiembra } from '@/lib/nflSiembraServer';
import '../nfl.css';

type Parametros = { simulacro?: string | string[]; vista?: string | string[] };

export default async function NflTablaPage({ searchParams }: { searchParams: Promise<Parametros> }) {
  // El simulacro solo existe en vistas previas; en producción el parámetro no se lee.
  if (process.env.VERCEL_ENV === 'preview') {
    const { simulacro, vista } = await searchParams;
    if (simulacro === 'medio' || simulacro === 'final') {
      const siembra = await obtenerSiembra();
      return (
        <NflSimulacro
          tabla={simularTablaNfl(simulacro, siembra)}
          modo={simulacro}
          corte={siembra.actualizado}
          fuente={siembra.fuente}
          vistaInicial={vista === 'pronosticos' ? 'pronosticos' : 'tabla'}
        />
      );
    }
  }
  return <NflTablaCompleta />;
}
