import { FeedMovie, FeedVersion, SHOW, audioUrl, parseAudioPath, pickEpisodes, podcastXml } from '../../functions/src/podcast';
import { CRITERIA } from './criteria';

const rated = Object.fromEntries(CRITERIA.map((c) => [c.key, 1]));
const movie = (id: string, scores: Record<string, unknown> | undefined = rated): FeedMovie => ({ id, title: id.toUpperCase(), scores });

function version(over: Partial<FeedVersion>): FeedVersion {
  return {
    movieId: 'snow',
    id: 'snow-2026-11-27-1200',
    recordingId: 'snow-2026-11-25-2000',
    title: 'Snow',
    description: '',
    path: 'movies/snow/published/snow-2026-11-27-1200.m4a',
    seconds: 600.4,
    bytes: 9_000_000,
    publishedAt: '2026-11-27T12:00:00.000Z',
    createdAt: '2026-11-27T11:59:00.000Z',
    ...over,
  };
}

/** UUIDv5, with the browser's crypto rather than Node's, as the tests are built for the browser. */
async function uuid5(namespace: string, name: string): Promise<string> {
  const ns = namespace.replace(/-/g, '').match(/../g)!.map((h) => parseInt(h, 16));
  const bytes = new Uint8Array([...ns, ...new TextEncoder().encode(name)]);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', bytes)).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

describe('podcast feed', () => {
  it('makes each published recording one episode, playing its newest version but dated by its first', () => {
    const first = version({});
    const again = version({ id: 'snow-2026-11-28-0900', path: 'movies/snow/published/snow-2026-11-28-0900.m4a', title: 'Snow, fixed', publishedAt: '2026-11-28T09:00:00.000Z' });
    const [ep, ...rest] = pickEpisodes([movie('snow')], [again, first]);
    expect(rest).toEqual([]);
    expect(ep.guid).toBe('yuleswoon-recording-snow-2026-11-25-2000');
    expect(ep.path).toBe(again.path);
    expect(ep.title).toBe('Snow, fixed');
    expect(ep.pubDate).toBe(first.publishedAt);
    expect(ep.updated).toBe(again.publishedAt);
  });

  it('makes another recording of the same movie its own episode, newest first', () => {
    const later = version({ id: 'snow-2027-12-01-1200', recordingId: 'snow-2027-11-30-2000', publishedAt: '2027-12-01T12:00:00.000Z' });
    const eps = pickEpisodes([movie('snow')], [version({}), later]);
    expect(eps.map((e) => e.guid)).toEqual(['yuleswoon-recording-snow-2027-11-30-2000', 'yuleswoon-recording-snow-2026-11-25-2000']);
  });

  it('treats a version that doesn’t say its recording as one of its own', () => {
    const [ep] = pickEpisodes([movie('snow')], [version({ recordingId: '' })]);
    expect(ep.guid).toBe('yuleswoon-recording-snow-2026-11-27-1200');
  });

  it('leaves out movies the site doesn’t show, and ones that are gone', () => {
    const notDone = movie('snow', { ...rated, horny: null });
    expect(pickEpisodes([notDone], [version({})])).toEqual([]);
    expect(pickEpisodes([], [version({})])).toEqual([]);
  });

  it('falls back to the previous version when the newest is incomplete', () => {
    const broken = version({ id: 'snow-2026-11-28-0900', path: '', publishedAt: '2026-11-28T09:00:00.000Z' });
    const [ep] = pickEpisodes([movie('snow')], [version({}), broken]);
    expect(ep.path).toBe(version({}).path);
  });

  it('uses the movie’s title when a version has none', () => {
    const [ep] = pickEpisodes([movie('snow')], [version({ title: '  ' })]);
    expect(ep.title).toBe('SNOW');
  });

  it('has the show id worked out the Podcasting 2.0 way', async () => {
    expect(SHOW.guid).toBe(await uuid5('ead4c236-bf58-58c6-a2c6-a1b28c128cb6', 'yuleswoon.com/podcast.xml'));
  });

  it('writes the tags podcast directories need', () => {
    const xml = podcastXml(SHOW, pickEpisodes([movie('snow')], [version({})]));
    for (const t of [
      '<title>Kiki’s Yule Swoon</title>',
      '<itunes:author>YuleSwoon.com</itunes:author>',
      '<itunes:image href="https://yuleswoon.com/podcast/cover-v1.jpg"/>',
      '<itunes:category text="TV &amp; Film"><itunes:category text="Film Reviews"/></itunes:category>',
      '<itunes:explicit>false</itunes:explicit>',
      '<atom:link href="https://yuleswoon.com/podcast.xml" rel="self" type="application/rss+xml"/>',
      `<podcast:guid>${SHOW.guid}</podcast:guid>`,
      '<itunes:email>',
      '<guid isPermaLink="false">yuleswoon-recording-snow-2026-11-25-2000</guid>',
      '<pubDate>Fri, 27 Nov 2026 12:00:00 +0000</pubDate>',
      '<enclosure url="https://yuleswoon.com/podcast/audio/snow/snow-2026-11-27-1200.m4a" length="9000000" type="audio/x-m4a"/>',
      '<itunes:duration>600</itunes:duration>',
      '<link>https://yuleswoon.com/movie/snow</link>',
    ]) {
      expect(xml).toContain(t);
    }
    expect(xml).not.toContain('web.app');
  });

  it('escapes text and drops characters XML can’t hold', () => {
    const [ep] = pickEpisodes([movie('snow')], [version({ title: 'Kiss & <Tell>\u0007', description: 'One\n\nTwo & three' })]);
    const xml = podcastXml(SHOW, [ep]);
    expect(xml).toContain('<title>Kiss &amp; &lt;Tell&gt;</title>');
    expect(xml).not.toContain('\u0007');
    expect(xml).toContain('&lt;p&gt;One&lt;/p&gt;&lt;p&gt;Two &amp;amp; three&lt;/p&gt;');
  });

  it('keeps descriptions within Apple’s limit', () => {
    const [ep] = pickEpisodes([movie('snow')], [version({ description: 'x'.repeat(5000) })]);
    const text = /<description>([^<]*)<\/description>\s*<content:encoded>/.exec(podcastXml(SHOW, [ep]))![1];
    expect(text.length).toBeLessThanOrEqual(4000);
  });

  it('dates the feed by its newest version, so an unchanged feed reads the same, and leaves it out when empty', () => {
    const again = version({ id: 'snow-2026-11-28-0900', publishedAt: '2026-11-28T09:00:00.000Z' });
    const make = () => podcastXml(SHOW, pickEpisodes([movie('snow')], [version({}), again]));
    expect(make()).toBe(make());
    expect(make()).toContain('<lastBuildDate>Sat, 28 Nov 2026 09:00:00 +0000</lastBuildDate>');
    expect(podcastXml(SHOW, [])).not.toContain('lastBuildDate');
  });

  it('plays the newest version from a plain address on the site, which podcastAudio sends on', () => {
    const again = version({ id: 'snow-2026-11-28-0900', publishedAt: '2026-11-28T09:00:00.000Z' });
    const xml = podcastXml(SHOW, pickEpisodes([movie('snow')], [version({}), again]));
    expect(xml).toContain('url="https://yuleswoon.com/podcast/audio/snow/snow-2026-11-28-0900.m4a"');
    expect(xml).not.toMatch(/%2F|firebasestorage/);
  });

  it('reads back only the audio addresses it makes', () => {
    const url = new URL(audioUrl('snow', 'snow-2026-11-27-1200'));
    expect(parseAudioPath(url.pathname)).toEqual({ movieId: 'snow', versionId: 'snow-2026-11-27-1200' });
    expect(parseAudioPath('/podcast/audio/snow/snow-2026-11-27-1200.mp3')).toBeNull();
    expect(parseAudioPath('/podcast/audio/../private/tmdb.m4a')).toBeNull();
    expect(parseAudioPath('/podcast/audio/Snow/x y.m4a')).toBeNull();
    expect(parseAudioPath('/podcast/audio/snow/a/b.m4a')).toBeNull();
  });
});
