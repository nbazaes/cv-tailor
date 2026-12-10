export type MatchScoreBandId = 'high' | 'good' | 'partial' | 'low';

export interface MatchScoreBand {
  id: MatchScoreBandId;
  min: number;
  max: number;
  range: string;
  es: string;
  en: string;
}

export const MATCH_SCORE_BANDS: readonly MatchScoreBand[] = [
  {
    id: 'high',
    min: 80,
    max: 100,
    range: '80% – 100%',
    es: 'Muy buena alineación con los requisitos clave de la oferta.',
    en: 'Strong alignment with the role’s key requirements.',
  },
  {
    id: 'good',
    min: 60,
    max: 79,
    range: '60% – 79%',
    es: 'Buena base; revisa si tienes experiencia en los requisitos faltantes.',
    en: 'Solid base; check if you have experience in the remaining gaps.',
  },
  {
    id: 'partial',
    min: 40,
    max: 59,
    range: '40% – 59%',
    es: 'Coincidencia parcial; revisa si puedes respaldar algunos requisitos clave.',
    en: 'Partial match; check if you can back up some of the key requirements.',
  },
  {
    id: 'low',
    min: 0,
    max: 39,
    range: '0% – 39%',
    es: 'Faltan varios requisitos clave; revisa si tienes experiencia en alguno.',
    en: 'Several key requirements are missing; check if you have experience in any of them.',
  },
] as const;

export function getMatchScoreBand(score: number): MatchScoreBand {
  const clamped = Math.max(0, Math.min(100, Math.round(Number.isFinite(score) ? score : 0)));
  return (
    MATCH_SCORE_BANDS.find((band) => clamped >= band.min && clamped <= band.max) ??
    MATCH_SCORE_BANDS[MATCH_SCORE_BANDS.length - 1]
  );
}

export function getMatchScorePhrase(score: number, locale: 'es' | 'en'): string {
  const band = getMatchScoreBand(score);
  return locale === 'es' ? band.es : band.en;
}
