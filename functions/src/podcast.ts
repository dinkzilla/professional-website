// Only imports sitemap.ts, which has none, so the app's tests can check it (src/app/podcast.spec.ts).
import { SITE, fullyRated } from './sitemap.js';

/** The podcast's details, as podcast apps show them. */
export const SHOW = {
  title: 'Kiki’s Yule Swoon',
  author: 'YuleSwoon.com',
  /** Placeholder until the podcast goes live (README, "Podcast"). */
  description: 'Kiki and her own holiday hunk husband Matt review holiday romance movies. See all the reviews at YuleSwoon.com.',
  ownerName: 'YuleSwoon.com',
  /**
   * Spotify, YouTube and others send their verification codes here, so it must be a real address that's ours.
   * Anyone who opens the feed can read it.
   */
  ownerEmail: 'kiki@yuleswoon.com',
  language: 'en-us',
  category: 'TV & Film',
  subcategory: 'Film Reviews',
  link: `${SITE}/`,
  /** A new design gets a new name (cover-v2.jpg), so apps fetch it again. */
  image: `${SITE}/podcast/cover-v1.jpg`,
  /** Never change this once the podcast is listed anywhere: it's how every app finds it. */
  feed: `${SITE}/podcast.xml`,
  /**
   * The show's Podcasting 2.0 id: UUIDv5 of 'yuleswoon.com/podcast.xml' in the namespace
   * ead4c236-bf58-58c6-a2c6-a1b28c128cb6. src/app/podcast.spec.ts checks it.
   */
  guid: '99d4ea70-d12c-5bc0-bc31-9f6b4c97c6e3',
};

/** A movie, as far as the feed needs it. */
export interface FeedMovie {
  id: string;
  title: string;
  scores: Record<string, unknown> | undefined;
}

/** A finished published version (movies/<movie>/published/<id>, status done). */
export interface FeedVersion {
  movieId: string;
  id: string;
  /** The recording it was published from (source.reviewId). */
  recordingId: string;
  title: string;
  description: string;
  path: string;
  seconds: number;
  bytes: number;
  publishedAt: string;
  createdAt: string;
}

/** One episode: a published recording, played from its newest finished version. */
export interface Episode {
  guid: string;
  movieId: string;
  title: string;
  description: string;
  /** The version whose file is played (its id), and the facts about it. */
  versionId: string;
  path: string;
  seconds: number;
  bytes: number;
  /** When the recording was first published: a republish doesn't move it. */
  pubDate: string;
  /** When the version played was published. */
  updated: string;
}

const when = (v: FeedVersion) => v.publishedAt || v.createdAt;

/**
 * The podcast's episodes, newest first. Each published recording is one episode, played from its newest
 * finished version, so publishing it again quietly replaces the audio; a different recording of the same
 * movie (a re-review) is another episode. Only movies the site shows, those with every score in, are included.
 */
export function pickEpisodes(movies: FeedMovie[], versions: FeedVersion[]): Episode[] {
  const shown = new Map(movies.filter((m) => fullyRated(m.scores)).map((m) => [m.id, m]));
  const groups = new Map<string, FeedVersion[]>();
  for (const v of versions) {
    if (!shown.has(v.movieId) || !v.path || !(v.bytes > 0) || !(v.seconds > 0) || !when(v)) continue;
    const key = `${v.movieId}/${v.recordingId || v.id}`;
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }
  const episodes = [...groups.values()].map((group): Episode => {
    const sorted = [...group].sort((a, b) => when(a).localeCompare(when(b)));
    const first = sorted[0];
    const newest = sorted[sorted.length - 1];
    return {
      guid: `yuleswoon-recording-${newest.recordingId || newest.id}`,
      movieId: newest.movieId,
      title: newest.title.trim() || shown.get(newest.movieId)!.title,
      description: newest.description.trim(),
      versionId: newest.id,
      path: newest.path,
      seconds: newest.seconds,
      bytes: newest.bytes,
      pubDate: when(first),
      updated: when(newest),
    };
  });
  return episodes.sort((a, b) => b.pubDate.localeCompare(a.pubDate) || a.guid.localeCompare(b.guid));
}

/** Leaves out characters XML 1.0 doesn't allow, then escapes what's left. */
function escape(s: string): string {
  return s
    .replace(/[^\x09\x0A\x0D\x20-퟿-�\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Apple's limit on a description. */
const MAX_DESCRIPTION = 4000;

function cap(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + '…';
}

/** RFC 2822, as RSS wants it, in UTC. */
export function rfc2822(iso: string): string {
  return new Date(iso).toUTCString().replace('GMT', '+0000');
}

export const movieUrl = (id: string) => `${SITE}/movie/${encodeURIComponent(id)}`;

/** Ids as the app makes them (src/app/slug.ts): lower-case letters, digits and dashes. */
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Where a version's audio is fetched from: an address on the site with nothing in it to encode, which the
 * podcastAudio Cloud Function sends on to the file in Storage. Storage's own addresses have the file's path
 * encoded (movies%2F…), which some podcast apps and checkers decode and so break.
 */
export function audioUrl(movieId: string, versionId: string): string {
  return `${SITE}/podcast/audio/${movieId}/${versionId}.m4a`;
}

/** The movie and version an audio address asks for (its path, as served), or null if it isn't one. */
export function parseAudioPath(path: string): { movieId: string; versionId: string } | null {
  const m = /^\/podcast\/audio\/([^/]+)\/([^/]+)\.m4a$/.exec(path);
  return m && ID.test(m[1]) && ID.test(m[2]) ? { movieId: m[1], versionId: m[2] } : null;
}

/** The RSS feed podcast apps read. */
export function podcastXml(show: typeof SHOW, episodes: Episode[]): string {
  const newest = episodes.map((e) => e.updated).sort().pop();
  const tag = (name: string, text: string) => `<${name}>${escape(text)}</${name}>`;
  const items = episodes.map((e) => {
    const link = movieUrl(e.movieId);
    const scores = `Kiki’s scores: ${link}`;
    const notes = cap(e.description, MAX_DESCRIPTION - scores.length - 2);
    const text = notes ? `${notes}\n\n${scores}` : scores;
    const html = [...notes.split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`), `<p><a href="${escape(link)}">Kiki’s scores</a></p>`].join('');
    return [
      '    <item>',
      `      ${tag('title', e.title)}`,
      `      <guid isPermaLink="false">${escape(e.guid)}</guid>`,
      `      ${tag('pubDate', rfc2822(e.pubDate))}`,
      `      ${tag('link', link)}`,
      `      ${tag('description', text)}`,
      `      ${tag('content:encoded', html)}`,
      `      <enclosure url="${escape(audioUrl(e.movieId, e.versionId))}" length="${Math.round(e.bytes)}" type="audio/x-m4a"/>`,
      `      ${tag('itunes:duration', String(Math.round(e.seconds)))}`,
      '      <itunes:explicit>false</itunes:explicit>',
      '      <itunes:episodeType>full</itunes:episodeType>',
      '    </item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    '  <channel>',
    `    ${tag('title', show.title)}`,
    `    ${tag('link', show.link)}`,
    `    ${tag('language', show.language)}`,
    `    ${tag('description', show.description)}`,
    `    <atom:link href="${escape(show.feed)}" rel="self" type="application/rss+xml"/>`,
    `    ${tag('itunes:author', show.author)}`,
    `    <itunes:owner>${tag('itunes:name', show.ownerName)}${tag('itunes:email', show.ownerEmail)}</itunes:owner>`,
    `    <itunes:image href="${escape(show.image)}"/>`,
    `    <image>${tag('url', show.image)}${tag('title', show.title)}${tag('link', show.link)}</image>`,
    `    <itunes:category text="${escape(show.category)}"><itunes:category text="${escape(show.subcategory)}"/></itunes:category>`,
    '    <itunes:explicit>false</itunes:explicit>',
    '    <itunes:type>episodic</itunes:type>',
    `    ${tag('podcast:guid', show.guid)}`,
    `    <podcast:locked owner="${escape(show.ownerEmail)}">yes</podcast:locked>`,
    ...(newest ? [`    ${tag('lastBuildDate', rfc2822(newest))}`] : []),
    `    ${tag('generator', 'YuleSwoon.com')}`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
