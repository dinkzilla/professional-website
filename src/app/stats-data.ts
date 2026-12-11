import { firebaseApp } from './firebase';

/** What the stats Cloud Function sends back. Must match StatsReport in functions/src/stats.ts. */
export interface StatsReport {
  days: number;
  /** The last day in Google's export, YYYY-MM-DD, or '' when there's nothing yet. Each day arrives the next morning. */
  through: string;
  totals: {
    visitors: number;
    newVisitors: number;
    visits: number;
    pageViews: number;
    engagedSecPerVisit: number;
    plays: number;
    listeners: number;
    completes: number;
    subscribes: number;
    recommendOpens: number;
    recommendSends: number;
  };
  daily: { date: string; visitors: number; visits: number; pageViews: number; plays: number }[];
  pages: { path: string; views: number; visitors: number }[];
  sources: { source: string; medium: string; visitors: number }[];
  countries: { country: string; visitors: number }[];
  devices: { device: string; visitors: number }[];
  subscribes: { platform: string; clicks: number }[];
  episodes: {
    id: string;
    title: string;
    plays: number;
    listeners: number;
    completes: number;
    /** Listens that reached 10%, 20% … 90%. */
    reached: number[];
    seeksBack: number;
    seeksForward: number;
    rewindSpots: { sec: number; count: number }[];
    durationSec: number;
  }[];
  downloads: Downloads;
}

/** Episode audio fetched by any podcast app. Must match Downloads in functions/src/stats.ts. */
export interface Downloads {
  /** False until Firebase Hosting's request logs have reached BigQuery for the first time. */
  ready: boolean;
  total: number;
  daily: { date: string; downloads: number }[];
  apps: { app: string; downloads: number }[];
  episodes: { movieId: string; versionId: string; downloads: number }[];
}

/** The ranges offered, in days. Must match RANGES in functions/src/stats.ts. */
export const RANGES = [7, 30, 90, 365] as const;
export type Range = (typeof RANGES)[number];

/**
 * Asks the stats Cloud Function for the last `days` days. Its SDK is loaded here, the first time the stats page
 * asks, so no other page downloads it and nothing runs on sign-in.
 */
export async function fetchStats(days: Range): Promise<StatsReport> {
  if (!firebaseApp) throw new Error('Firebase isn’t set up.');
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const call = httpsCallable<{ days: number }, StatsReport>(getFunctions(firebaseApp, 'us-east1'), 'stats');
  return (await call({ days })).data;
}

/** Made-up numbers for previewing the page with `ng serve`, where there's no sign-in for the function to check. */
export function sampleStats(days: Range): StatsReport {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const n = Math.min(days, 14);
  const daily = Array.from({ length: n }, (_, i) => {
    const d = new Date(end);
    d.setDate(end.getDate() - (n - 1 - i));
    const visitors = 8 + ((i * 7) % 17);
    return { date: d.toISOString().slice(0, 10), visitors, visits: visitors + 4, pageViews: visitors * 3, plays: i % 3 };
  });
  return {
    days,
    through: daily.at(-1)!.date,
    totals: {
      visitors: 154,
      newVisitors: 150,
      visits: 240,
      pageViews: 591,
      engagedSecPerVisit: 38,
      plays: 27,
      listeners: 18,
      completes: 3,
      subscribes: 5,
      recommendOpens: 13,
      recommendSends: 6,
    },
    daily,
    pages: [
      { path: '/', views: 376, visitors: 136 },
      { path: '/movie/the-princess-switch', views: 23, visitors: 12 },
      { path: '/movie/winter-wonderlanes', views: 18, visitors: 12 },
      { path: '/kiki', views: 5, visitors: 2 },
    ],
    sources: [
      { source: '(direct)', medium: '(none)', visitors: 133 },
      { source: 'google', medium: 'organic', visitors: 9 },
      { source: 'facebook.com', medium: 'referral', visitors: 6 },
    ],
    countries: [
      { country: 'United States', visitors: 128 },
      { country: 'Canada', visitors: 7 },
    ],
    devices: [
      { device: 'mobile', visitors: 86 },
      { device: 'desktop', visitors: 68 },
    ],
    subscribes: [
      { platform: 'apple', clicks: 3 },
      { platform: 'spotify', clicks: 2 },
    ],
    episodes: [
      {
        id: 'sample-1',
        title: 'The Princess Switch: Switched Again',
        plays: 8,
        listeners: 5,
        completes: 2,
        reached: [6, 5, 4, 4, 3, 3, 3, 2, 2],
        seeksBack: 2,
        seeksForward: 4,
        rewindSpots: [{ sec: 1170, count: 2 }, { sec: 90, count: 1 }],
        durationSec: 1314,
      },
      {
        id: 'sample-2',
        title: 'Winter Wonderlanes',
        plays: 7,
        listeners: 6,
        completes: 1,
        reached: [4, 2, 1, 1, 1, 1, 1, 1, 1],
        seeksBack: 1,
        seeksForward: 2,
        rewindSpots: [{ sec: 90, count: 1 }],
        durationSec: 1353,
      },
    ],
    downloads: {
      ready: true,
      total: 41,
      daily: daily.map((d, i) => ({ date: d.date, downloads: (i * 5) % 7 })),
      apps: [
        { app: 'apple', downloads: 19 },
        { app: 'spotify', downloads: 14 },
        { app: 'overcast', downloads: 5 },
        { app: 'other', downloads: 3 },
      ],
      episodes: [
        { movieId: 'the-princess-switch', versionId: 'sample-1', downloads: 24 },
        { movieId: 'winter-wonderlanes', versionId: 'sample-2', downloads: 17 },
      ],
    },
  };
}
