/** Where visitors' movie suggestions go (src/app/recommend.ts). */
export const RECOMMEND_TO = 'kiki@yuleswoon.com';

export interface Recommendation {
  name: string;
  title: string;
  where: string;
  why: string;
}

/** Reads a recommendations doc, or null if anything is missing. */
export function readRecommendation(
  data: Record<string, unknown> | undefined,
): Recommendation | null {
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const r = {
    name: str(data?.['name']),
    title: str(data?.['title']),
    where: str(data?.['where']),
    why: str(data?.['why']),
  };
  return r.name && r.title && r.where && r.why ? r : null;
}

/** The email to Kiki: "X has recommended that you watch Y", with everything they wrote. */
export function recommendationEmail(r: Recommendation) {
  const line = (s: string) => s.replace(/\s+/g, ' ');
  return {
    subject: `${line(r.name)} has recommended that you watch ${line(r.title)}`,
    text: [
      `${line(r.name)} has recommended that you watch ${line(r.title)}.`,
      '',
      `Your Name: ${line(r.name)}`,
      `Movie Title: ${line(r.title)}`,
      `Where to Watch: ${line(r.where)}`,
      '',
      'Why do you recommend it?',
      r.why,
      '',
      '— Sent from the "Let Kiki know!" letter on yuleswoon.com',
    ].join('\n'),
  };
}
