import { BigQuery } from '@google-cloud/bigquery';

/** The Google accounts allowed to see the stats. Must match EDITOR_EMAILS in src/app/firebase.ts. */
export const EDITOR_EMAILS = ['venablekd@gmail.com', 'dinkzilla@gmail.com'];

/** The ranges the stats page offers, in days. */
export const RANGES = [7, 30, 90, 365] as const;

/** Google Analytics' daily export to BigQuery. Google picks the dataset's name; each day is a table, events_YYYYMMDD. */
const EVENTS = '`yule-swoon.analytics_565812133.events_*`';

/** Days are counted in the site's home time zone. */
const ZONE = 'America/New_York';

/** What the stats page shows. Must match StatsReport in src/app/stats-data.ts. */
export interface StatsReport {
  days: number;
  /** The last day in the export, YYYY-MM-DD, or '' when there's nothing yet. Google sends each day the next morning. */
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
    /** Where people most often went back to, in seconds from the start, a 30-second stretch each. */
    rewindSpots: { sec: number; count: number }[];
    durationSec: number;
  }[];
  downloads: Downloads;
}

/** Episode audio fetched through /podcast/audio/, by any podcast app. Must match Downloads in src/app/stats-data.ts. */
export interface Downloads {
  /** False until Firebase Hosting's request logs have reached BigQuery for the first time. */
  ready: boolean;
  total: number;
  daily: { date: string; downloads: number }[];
  apps: { app: string; downloads: number }[];
  episodes: { movieId: string; versionId: string; downloads: number }[];
}

/**
 * Firebase Hosting's request log, copied to BigQuery by the podcast-downloads log sink, which keeps only requests
 * for /podcast/audio/. Hosting logs every request, even the ones it answers from its cache without running podcastAudio.
 */
const REQUESTS = '`yule-swoon.podcast_downloads.firebasehosting_googleapis_com_webrequests`';

/**
 * Which app asked, from its user agent. Apps name themselves in it; the order matters, since some mention others.
 * Must cover what APP_NAMES in src/app/stats.ts names.
 */
const APP = `CASE
  WHEN REGEXP_CONTAINS(ua, r'(?i)spotify') THEN 'spotify'
  WHEN REGEXP_CONTAINS(ua, r'(?i)overcast') THEN 'overcast'
  WHEN REGEXP_CONTAINS(ua, r'(?i)pocket ?casts') THEN 'pocketcasts'
  WHEN REGEXP_CONTAINS(ua, r'(?i)castro') THEN 'castro'
  WHEN REGEXP_CONTAINS(ua, r'(?i)podcastaddict') THEN 'podcastaddict'
  WHEN REGEXP_CONTAINS(ua, r'(?i)castbox') THEN 'castbox'
  WHEN REGEXP_CONTAINS(ua, r'(?i)amazonmusic|alexa|echo/') THEN 'amazon'
  WHEN REGEXP_CONTAINS(ua, r'(?i)youtube') THEN 'youtube'
  WHEN REGEXP_CONTAINS(ua, r'(?i)iheart') THEN 'iheart'
  WHEN REGEXP_CONTAINS(ua, r'(?i)player ?fm') THEN 'playerfm'
  WHEN REGEXP_CONTAINS(ua, r'(?i)fountain|podverse|antenna|podcast ?guru|goodpods|tunein|deezer|audible') THEN 'other-app'
  WHEN REGEXP_CONTAINS(ua, r'^Podcasts/|(?i)itms|applecoremedia|watchos|airpodcasts|balloon') THEN 'apple'
  WHEN REGEXP_CONTAINS(ua, r'^Mozilla/') THEN 'browser'
  ELSE 'other'
END`;

/**
 * One download per person, episode and day, the usual podcast rule: apps fetch an episode in many pieces, and
 * fetch it again when it's resumed, so each IP address and app counts once a day for each episode.
 * Bots, link previews and failed requests aren't counted.
 */
const DOWNLOADS = `
  WITH r AS (
    SELECT timestamp AS ts, IFNULL(httpRequest.userAgent, '') AS ua, httpRequest.remoteIp AS ip,
      REGEXP_EXTRACT(httpRequest.requestUrl, r'/podcast/audio/([^/?#]+)/') AS movieId,
      REGEXP_EXTRACT(httpRequest.requestUrl, r'/podcast/audio/[^/]+/([^/?#.]+)') AS versionId
    FROM ${REQUESTS}
    WHERE timestamp >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL @days DAY)
      AND httpRequest.requestMethod = 'GET' AND httpRequest.status < 400
  )
  SELECT movieId, versionId, ${APP} AS app, FORMAT_DATE('%F', DATE(MIN(ts), '${ZONE}')) AS date
  FROM r
  WHERE movieId IS NOT NULL AND versionId IS NOT NULL
    AND NOT REGEXP_CONTAINS(ua, r'(?i)bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python|go-http|check|monitor|uptime')
  GROUP BY movieId, versionId, ip, ua, DATE(ts, '${ZONE}')`;

const str = (key: string) => `(SELECT value.string_value FROM UNNEST(event_params) WHERE key = '${key}')`;
const int = (key: string) =>
  `(SELECT COALESCE(value.int_value, CAST(value.double_value AS INT64)) FROM UNNEST(event_params) WHERE key = '${key}')`;

/** Only the tables for the range asked for are read, which keeps each query small. */
const IN_RANGE = `_TABLE_SUFFIX >= FORMAT_DATE('%Y%m%d', DATE_SUB(CURRENT_DATE('${ZONE}'), INTERVAL @days DAY))`;

const QUERIES = {
  downloads: `
    WITH d AS (${DOWNLOADS})
    SELECT 'day' AS kind, date AS k1, '' AS k2, COUNT(*) AS n FROM d GROUP BY date
    UNION ALL SELECT 'app', app, '', COUNT(*) FROM d GROUP BY app
    UNION ALL SELECT 'episode', movieId, versionId, COUNT(*) FROM d GROUP BY movieId, versionId`,
  totals: `
    SELECT
      COUNT(DISTINCT user_pseudo_id) AS visitors,
      COUNTIF(event_name = 'first_visit') AS newVisitors,
      COUNTIF(event_name = 'session_start') AS visits,
      COUNTIF(event_name = 'page_view') AS pageViews,
      IFNULL(SUM(${int('engagement_time_msec')}) / 1000 / NULLIF(COUNTIF(event_name = 'session_start'), 0), 0) AS engagedSecPerVisit,
      COUNTIF(event_name = 'podcast_start') AS plays,
      COUNT(DISTINCT IF(event_name = 'podcast_start', user_pseudo_id, NULL)) AS listeners,
      COUNTIF(event_name = 'podcast_complete') AS completes,
      COUNTIF(event_name = 'podcast_subscribe') AS subscribes,
      COUNTIF(event_name = 'recommend_open') AS recommendOpens,
      COUNTIF(event_name = 'recommend_send') AS recommendSends,
      IFNULL(FORMAT_DATE('%F', PARSE_DATE('%Y%m%d', MAX(event_date))), '') AS through
    FROM ${EVENTS} WHERE ${IN_RANGE}`,
  daily: `
    SELECT
      FORMAT_DATE('%F', PARSE_DATE('%Y%m%d', event_date)) AS date,
      COUNT(DISTINCT user_pseudo_id) AS visitors,
      COUNTIF(event_name = 'session_start') AS visits,
      COUNTIF(event_name = 'page_view') AS pageViews,
      COUNTIF(event_name = 'podcast_start') AS plays
    FROM ${EVENTS} WHERE ${IN_RANGE}
    GROUP BY event_date ORDER BY event_date`,
  pages: `
    SELECT
      IFNULL(REGEXP_EXTRACT(${str('page_location')}, r'^https?://[^/]+(/[^?#]*)'), '/') AS path,
      COUNT(*) AS views,
      COUNT(DISTINCT user_pseudo_id) AS visitors
    FROM ${EVENTS} WHERE ${IN_RANGE} AND event_name = 'page_view'
    GROUP BY path ORDER BY views DESC LIMIT 15`,
  sources: `
    SELECT IFNULL(traffic_source.source, '(direct)') AS source, IFNULL(traffic_source.medium, '(none)') AS medium, COUNT(*) AS visitors
    FROM ${EVENTS} WHERE ${IN_RANGE} AND event_name = 'first_visit'
    GROUP BY source, medium ORDER BY visitors DESC LIMIT 10`,
  countries: `
    SELECT IFNULL(geo.country, '(unknown)') AS country, COUNT(DISTINCT user_pseudo_id) AS visitors
    FROM ${EVENTS} WHERE ${IN_RANGE}
    GROUP BY country ORDER BY visitors DESC LIMIT 8`,
  devices: `
    SELECT IFNULL(device.category, '(unknown)') AS device, COUNT(DISTINCT user_pseudo_id) AS visitors
    FROM ${EVENTS} WHERE ${IN_RANGE}
    GROUP BY device ORDER BY visitors DESC`,
  subscribes: `
    SELECT IFNULL(${str('platform')}, '(unknown)') AS platform, COUNT(*) AS clicks
    FROM ${EVENTS} WHERE ${IN_RANGE} AND event_name = 'podcast_subscribe'
    GROUP BY platform ORDER BY clicks DESC`,
  episodes: `
    WITH e AS (
      SELECT event_name, user_pseudo_id, ${str('podcast_id')} AS id, ${str('podcast_title')} AS title,
        ${int('percent')} AS percent, ${str('direction')} AS direction, ${int('to_sec')} AS to_sec, ${int('duration_sec')} AS duration
      FROM ${EVENTS} WHERE ${IN_RANGE} AND STARTS_WITH(event_name, 'podcast_') AND event_name != 'podcast_subscribe'
    ),
    spots AS (
      SELECT id, ARRAY_AGG(STRUCT(sec, count) ORDER BY count DESC, sec LIMIT 3) AS rewindSpots
      FROM (SELECT id, DIV(to_sec, 30) * 30 AS sec, COUNT(*) AS count FROM e WHERE direction = 'back' AND to_sec IS NOT NULL GROUP BY id, sec)
      GROUP BY id
    )
    SELECT
      e.id,
      ANY_VALUE(title) AS title,
      COUNTIF(event_name = 'podcast_start') AS plays,
      COUNT(DISTINCT IF(event_name = 'podcast_start', user_pseudo_id, NULL)) AS listeners,
      COUNTIF(event_name = 'podcast_complete') AS completes,
      [${[10, 20, 30, 40, 50, 60, 70, 80, 90].map((p) => `COUNTIF(event_name = 'podcast_progress' AND percent = ${p})`).join(', ')}] AS reached,
      COUNTIF(event_name = 'podcast_seek' AND direction = 'back') AS seeksBack,
      COUNTIF(event_name = 'podcast_seek' AND direction = 'forward') AS seeksForward,
      IFNULL(ANY_VALUE(spots.rewindSpots), []) AS rewindSpots,
      IFNULL(MAX(duration), 0) AS durationSec
    FROM e LEFT JOIN spots USING (id)
    WHERE e.id IS NOT NULL
    GROUP BY e.id ORDER BY plays DESC, title`,
};

/** BigQuery hands back whole numbers as numbers here, but sums and averages can come back as other types. */
function plain<T>(rows: unknown[]): T[] {
  return JSON.parse(JSON.stringify(rows, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
}

let bigquery: BigQuery | undefined;

/** Runs every query for the last `days` days. */
export async function statsReport(days: number): Promise<StatsReport> {
  bigquery ??= new BigQuery({ projectId: 'yule-swoon' });
  const run = async (sql: string) => {
    const [rows] = await bigquery!.query({ query: sql, params: { days }, location: 'US' });
    return plain<any>(rows);
  };
  const [totals, daily, pages, sources, countries, devices, subscribes, episodes, downloads] = await Promise.all([
    run(QUERIES.totals),
    run(QUERIES.daily),
    run(QUERIES.pages),
    run(QUERIES.sources),
    run(QUERIES.countries),
    run(QUERIES.devices),
    run(QUERIES.subscribes),
    run(QUERIES.episodes),
    // The table only appears once the first request has been logged.
    run(QUERIES.downloads).catch((err) => {
      if (/not found: table/i.test(String(err?.message))) return null;
      throw err;
    }),
  ]);
  const { through, ...t } = totals[0] ?? {};
  return {
    days,
    through: through ?? '',
    totals: { ...t, engagedSecPerVisit: Math.round(Number(t.engagedSecPerVisit) || 0) },
    daily,
    pages,
    sources,
    countries,
    devices,
    subscribes,
    episodes,
    downloads: downloadsFrom(downloads),
  };
}

function downloadsFrom(rows: { kind: string; k1: string; k2: string; n: number }[] | null): Downloads {
  const of = (kind: string) => (rows ?? []).filter((r) => r.kind === kind).map((r) => ({ ...r, n: Number(r.n) }));
  const byCount = (a: { downloads: number }, b: { downloads: number }) => b.downloads - a.downloads;
  const daily = of('day')
    .map((r) => ({ date: r.k1, downloads: r.n }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    ready: rows !== null,
    total: daily.reduce((sum, d) => sum + d.downloads, 0),
    daily,
    apps: of('app').map((r) => ({ app: r.k1, downloads: r.n })).sort(byCount),
    episodes: of('episode').map((r) => ({ movieId: r.k1, versionId: r.k2, downloads: r.n })).sort(byCount),
  };
}
