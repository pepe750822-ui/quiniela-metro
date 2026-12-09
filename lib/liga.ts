import { esFinalLigaMX } from '@/lib/utils';

export type PartidoLigaInfo = {
  jornada: number;
  grupo?: string | null;
  equipo_local: string;
  equipo_visitante: string;
  liga?: string | null;
  marcador_url?: string | null;
};

export const LIGAS_SUGERIDAS = [
  'Liga MX', 'Champions League', 'Europa League', 'Conference League', 'LaLiga', 'Premier League',
  'Bundesliga', 'Serie A', 'Ligue 1', 'Leagues Cup', 'Copa Intercontinental', 'Fecha FIFA',
];

/** Liga derivada del grupo (respaldo cuando el partido no trae `liga`). */
export function ligaPorGrupo(grupo?: string | null): string {
  const g = (grupo ?? '').trim().toUpperCase();
  if (!g) return 'Fútbol';
  if (g === 'LIGUILLA' || g.startsWith('LMX')) return 'Liga MX';
  if (g.startsWith('UCL')) return 'Champions League';
  if (g.startsWith('UECL')) return 'Conference League';
  if (g.startsWith('UEL')) return 'Europa League';
  if (g === 'ESP' || g.startsWith('LALIGA')) return 'LaLiga';
  if (g === 'ENG' || g.startsWith('EPL')) return 'Premier League';
  if (g.startsWith('BUND')) return 'Bundesliga';
  if (g.startsWith('SERIEA')) return 'Serie A';
  if (g.startsWith('LIGUE1')) return 'Ligue 1';
  if (g === 'LC') return 'Leagues Cup';
  if (g === 'FIFA') return 'Copa Intercontinental';
  if (g.startsWith('FIFA') || g.startsWith('MEX') || g.startsWith('UEFA')) return 'Fecha FIFA';
  if (g === 'EUROPA') return 'Fútbol europeo';
  return 'Fútbol';
}

/** Etiqueta de liga que se muestra en la tarjeta del partido. */
export function getLigaPartido(p: PartidoLigaInfo): string {
  const base = p.liga?.trim() || ligaPorGrupo(p.grupo);
  if (p.grupo === 'LIGUILLA' && base === 'Liga MX') {
    return `${base} · ${esFinalLigaMX(p) ? 'Final' : 'Liguilla'}`;
  }
  return base;
}

const LIGA_CORTA: Record<string, string> = {
  'Champions League': 'Champions',
  'Premier League': 'Premier',
  'Conference League': 'Conference',
  'Copa Intercontinental': 'Intercontinental',
};

/** Texto corto del chip: "Champions · Ver en vivo". */
export function getEtiquetaChip(p: PartidoLigaInfo): string {
  const liga = getLigaPartido(p);
  const base = liga.split(' · ')[0];
  const corta = (LIGA_CORTA[base] ?? base) + liga.slice(base.length);
  return `${corta} · Ver en vivo`;
}

/** Enlace al marcador en vivo: el manual (https) o una búsqueda de Google. */
export function getMarcadorUrl(p: PartidoLigaInfo): string {
  const manual = p.marcador_url?.trim();
  if (manual) {
    try {
      if (new URL(manual).protocol === 'https:') return manual;
    } catch {
      // URL inválida: se usa Google
    }
  }
  return `https://www.google.com/search?q=${encodeURIComponent(`${p.equipo_local} vs ${p.equipo_visitante}`)}`;
}
