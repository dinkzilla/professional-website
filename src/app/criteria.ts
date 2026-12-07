export interface Criterion {
  key: string;
  label: string;
  /** A stepper is a bonus: it moves by half points and can go below zero. */
  kind: 'scale' | 'stepper' | 'choice';
  hint?: string;
  /** scale: what a 1 and a 5 mean */
  low?: string;
  high?: string;
  /** choice, coldest to hottest; each has its own colour on the thermometer */
  options?: { value: number; label: string; color: string }[];
  /** Key of the criterion this one is a bonus to; it is shown attached to that one. */
  bonusOf?: string;
  /** Heading that consecutive criteria are gathered under. */
  group?: string;
}

export const BASE = 'Base Score';
const BONUS = 'Bonus Points';

export const CRITERIA: Criterion[] = [
  {
    key: 'decor',
    group: BASE,
    label: 'Holiday Decorations and Scenery',
    kind: 'scale',
    low: 'Can barely tell it’s a holiday movie',
    high: 'I think this was filmed in an @Home store / Macy’s is taking notes for their windows',
  },
  {
    key: 'traditions',
    group: BASE,
    label: 'Holiday Traditions',
    kind: 'scale',
    low: 'Do these people even know it is a holiday?',
    high: 'I may add some of these to my family’s traditions',
  },
  {
    key: 'originality',
    group: BASE,
    label: 'Originality',
    kind: 'scale',
    low: 'No originality',
    high: 'Extremely original',
  },
  {
    key: 'better',
    group: BASE,
    label: 'Did It Better',
    kind: 'stepper',
    hint: 'Not original, but a better version. Not full points, just a bonus.',
    bonusOf: 'originality',
  },
  {
    key: 'cheese',
    group: BASE,
    label: 'Cheese Factor',
    kind: 'scale',
    low: 'Hate it and not a good cheese',
    high: 'Love the squeaky cheese',
  },
  {
    key: 'couples',
    group: BONUS,
    label: 'Successful Relationships',
    kind: 'stepper',
    hint: '1 pt for every couple at the end of the movie',
  },
  {
    key: 'kisses',
    group: BONUS,
    label: 'Max People That 1 Person Gets to Kiss',
    kind: 'stepper',
  },
  { key: 'accents', group: BONUS, label: 'Accents', kind: 'stepper' },
  { key: 'celebrity', group: BONUS, label: 'Legit Celebrity', kind: 'stepper' },
  {
    key: 'saved',
    group: BONUS,
    label: 'Saved a Nice/Thwarted a Naughty Business',
    kind: 'stepper',
  },
  { key: 'soundtrack', group: BONUS, label: 'Soundtrack', kind: 'stepper' },
  {
    key: 'horny',
    label: 'Horny Meter',
    kind: 'choice',
    options: [
      { value: -1, label: 'Not horny. Disappointed.', color: '#2f7df6' },
      { value: 0, label: 'Appropriately horny.', color: 'var(--holly)' },
      { value: 1, label: 'Pleasantly more horny than expected.', color: 'var(--bonus)' },
      { value: -2, label: 'Cool it mister! Too horny.', color: '#ff9a1f' },
    ],
  },
];

/** The two always offered as having watched. Anyone else is typed in on the movie they watched. */
export const PEOPLE = ['Kiki', 'Matt'];
export const DEFAULT_NETWORKS = ['Hallmark', 'Netflix'];

export type Scores = Record<string, number | null>;

export interface MovieData {
  title: string;
  /** Every network it's on, in the order they were picked. */
  networks: string[];
  /** Every date it was watched, as ISO dates (yyyy-mm-dd), oldest first. */
  watched: string[];
  viewers: string[];
  scores: Scores;
  /** Poster image URL, or '' */
  poster: string;
  /** ISO release date or '' */
  released: string;
  overview: string;
  director: string;
  /** The two top-billed cast members. */
  stars: string[];
  /** On unless Kiki has said not to bother with it. */
  recommend: boolean;
  addedAt: string;
}

export interface Movie extends MovieData {
  id: string;
}

export function blankMovie(title: string): MovieData {
  return {
    title,
    networks: [],
    watched: [],
    viewers: [],
    scores: {},
    poster: '',
    released: '',
    overview: '',
    director: '',
    stars: [],
    recommend: true,
    addedAt: new Date().toISOString(),
  };
}

export function normalize(id: string, raw: Record<string, unknown> | undefined): Movie {
  const r = raw ?? {};
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const scores: Scores = {};
  const rs = (r['scores'] ?? {}) as Record<string, unknown>;
  for (const c of CRITERIA) {
    const v = rs[c.key];
    scores[c.key] = typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
  return {
    id,
    title: str(r['title']) || 'Untitled',
    // Movies saved before more than one network could be picked have a single one.
    networks: Array.isArray(r['networks'])
      ? r['networks'].filter((v) => typeof v === 'string' && v)
      : str(r['network'])
        ? [str(r['network'])]
        : [],
    watched: watchDates(r['watched']),
    viewers: Array.isArray(r['viewers']) ? r['viewers'].filter((v) => typeof v === 'string' && v) : [],
    scores,
    poster: str(r['poster']),
    released: str(r['released']),
    overview: str(r['overview']),
    director: str(r['director']),
    stars: Array.isArray(r['stars']) ? r['stars'].filter((v) => typeof v === 'string') : [],
    // Movies saved before this was asked count as recommended.
    recommend: r['recommend'] !== false,
    addedAt: str(r['addedAt']),
  };
}

/** A movie's networks read as a list: "Hallmark and Netflix". */
export function networkList(m: Pick<MovieData, 'networks'>): string {
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(m.networks);
}

/** Kiki and Matt in the order given, whichever of them watched, then anyone else in the order they were added. */
export function orderViewers(viewers: string[], regulars = PEOPLE): string[] {
  return [...regulars.filter((p) => viewers.includes(p)), ...viewers.filter((v) => !PEOPLE.includes(v))];
}

/** Who watched, as "Kiki and Matt" or "Kiki, Matt, and Nana". */
export function viewerList(m: Pick<MovieData, 'viewers'>, regulars = PEOPLE): string {
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(orderViewers(m.viewers, regulars));
}

/** Lower case with accents and punctuation dropped, so "Noël's" is found by typing "noels". */
function searchable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** True when every word typed appears in the movie's title, network, director, stars or release year. */
export function matchesSearch(m: Movie, query: string): boolean {
  const words = searchable(query).split(' ').filter(Boolean);
  const text = searchable([m.title, ...m.networks, m.director, ...m.stars, m.released.slice(0, 4)].join(' '));
  return words.every((w) => text.includes(w));
}

export function answered(scores: Scores): number {
  return CRITERIA.filter((c) => scores[c.key] != null).length;
}

export function total(scores: Scores): number {
  return CRITERIA.reduce((sum, c) => sum + (scores[c.key] ?? 0), 0);
}

/** Every fully rated movie, best score first, ties by title. A movie's ranking is its place in this order. */
export function ranked<T extends MovieData>(movies: T[]): T[] {
  return movies
    .filter((m) => answered(m.scores) === CRITERIA.length)
    .sort((a, b) => total(b.scores) - total(a.scores) || a.title.localeCompare(b.title));
}

export function fmt(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace('-', '−');
}

export function fmtDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return '';
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Only https and same-site image paths are ever used as a poster source. */
export function safePoster(url: string): string {
  return /^https:\/\//.test(url) || /^(\/_blob\/|posters\/)[\w./-]+$/.test(url) ? url : '';
}

/** The smaller picture of a poster, sized for lists: TMDB's own, or the copy in posters/small. */
export function thumbPoster(url: string): string {
  return url
    .replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)w342\//, '$1w185/')
    .replace(/^posters\/([\w.-]+)$/, 'posters/small/$1');
}

/** The colour of a choice's heading: that of the chosen option, or grey until one is chosen. Unset for other criteria. */
export function choiceColor(c: Criterion, v: number | null | undefined): string | undefined {
  return c.options && (c.options.find((o) => o.value === v)?.color ?? 'var(--muted)');
}

/** The group heading to show above the criterion at this position, if it starts a group. */
export function groupStart(i: number): string | undefined {
  const g = CRITERIA[i].group;
  return g && CRITERIA[i - 1]?.group !== g ? g : undefined;
}

/** Tidies watch dates: real dates only, no repeats, oldest first. Older saves hold a single date string. */
export function watchDates(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : [raw];
  const dates = list.filter((v): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v));
  return [...new Set(dates)].sort();
}

/** The most recent watch date, or '' if it hasn't been watched. */
export function lastWatched(m: { watched: string[] }): string {
  return m.watched[m.watched.length - 1] ?? '';
}
