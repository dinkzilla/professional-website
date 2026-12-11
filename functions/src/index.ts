import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';
import { getDownloadURL, getStorage } from 'firebase-admin/storage';
import { onObjectFinalized } from 'firebase-functions/v2/storage';
import { RECORDING, makePeaks, renderPublished } from './jobs.js';
import { FeedVersion, SHOW, parseAudioPath, pickEpisodes, podcastXml } from './podcast.js';
import { fullyRated, sitemapXml } from './sitemap.js';
import { EDITOR_EMAILS, RANGES, statsReport } from './stats.js';

initializeApp();

/** Must be the Storage bucket's region, or the upload trigger can't be deployed. */
setGlobalOptions({ region: 'us-east1', maxInstances: 3 });

/** Makes the waveform of each recording uploaded, for the editor. */
export const recordingUploaded = onObjectFinalized({ memory: '512MiB', timeoutSeconds: 300 }, async (event) => {
  const { name, contentType } = event.data;
  if (!RECORDING.test(name) || !contentType?.startsWith('audio/')) return;
  await makePeaks(name);
});

/** Makes the file of each version published, and again when one is retried. */
export const publishedWritten = onDocumentWritten({ document: 'movies/{movie}/published/{episode}', memory: '1GiB', timeoutSeconds: 540 }, async (event) => {
  if (event.data?.after.get('status') !== 'pending') return;
  await renderPublished(event.params.movie, event.params.episode);
});

/**
 * /sitemap.xml (firebase.json sends it here): the list and every fully rated movie, read fresh from Firestore,
 * so new ratings are listed without a deploy. Kept for an hour by Hosting's cache.
 */
export const sitemap = onRequest({ memory: '256MiB', maxInstances: 1 }, async (_req, res) => {
  const snap = await getFirestore().collection('movies').select('scores').get();
  const ids = snap.docs.filter((d) => fullyRated(d.get('scores'))).map((d) => d.id).sort();
  res.set('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.type('application/xml').send(sitemapXml(ids));
});

/**
 * /podcast.xml (firebase.json sends it here): the podcast's RSS feed, read fresh from Firestore, for Apple
 * Podcasts, Spotify and every other app. Kept for 15 minutes by Hosting's cache. If anything goes wrong it
 * answers with an error, never with fewer episodes, since apps can take missing episodes as deleted.
 */
export const podcast = onRequest({ memory: '256MiB', maxInstances: 1 }, async (_req, res) => {
  try {
    const db = getFirestore();
    const [movies, done] = await Promise.all([
      db.collection('movies').select('title', 'scores').get(),
      db.collectionGroup('published').where('status', '==', 'done').get(),
    ]);
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const versions: FeedVersion[] = done.docs.flatMap((d) => {
      const movieId = d.ref.parent.parent?.id;
      if (!movieId) return [];
      return [
        {
          movieId,
          id: d.id,
          recordingId: str(d.get('source.reviewId')),
          title: str(d.get('title')),
          description: str(d.get('description')),
          path: str(d.get('path')),
          seconds: num(d.get('seconds')),
          bytes: num(d.get('bytes')),
          publishedAt: str(d.get('publishedAt')),
          createdAt: str(d.get('createdAt')),
        },
      ];
    });
    const episodes = pickEpisodes(
      movies.docs.map((d) => ({ id: d.id, title: str(d.get('title')), scores: d.get('scores') })),
      versions,
    );
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.set('Access-Control-Allow-Origin', '*');
    res.type('application/rss+xml; charset=utf-8').send(podcastXml(SHOW, episodes));
  } catch (err) {
    console.error('Couldn’t make the podcast feed', err);
    res.set('Cache-Control', 'no-store');
    res.status(500).type('text/plain').send('The podcast feed is unavailable right now. Try again soon.');
  }
});

/**
 * /podcast/audio/<movie>/<version>.m4a (firebase.json sends it here): the address the feed gives for each
 * episode's audio, sent on to its file in Storage. Only finished versions are sent on. Hosting keeps each
 * answer for a day, so this rarely runs; a version's file never changes, and a republish gets a new address.
 */
export const podcastAudio = onRequest({ memory: '256MiB', maxInstances: 3 }, async (req, res) => {
  const notFound = () => {
    res.set('Cache-Control', 'public, max-age=60, s-maxage=60');
    res.status(404).type('text/plain').send('No such episode.');
  };
  const asked = parseAudioPath(req.path);
  if (!asked) return notFound();
  try {
    const snap = await getFirestore().doc(`movies/${asked.movieId}/published/${asked.versionId}`).get();
    const path = snap.get('path');
    if (!snap.exists || snap.get('status') !== 'done' || typeof path !== 'string' || !path) return notFound();
    const url = await getDownloadURL(getStorage().bucket().file(path));
    res.set('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.redirect(302, url);
  } catch (err) {
    const code = (err as { code?: unknown })?.code;
    if (code === 'storage/no-download-token' || code === 404) return notFound();
    console.error(`Couldn’t send on ${req.path}`, err);
    res.set('Cache-Control', 'no-store');
    res.status(500).type('text/plain').send('This episode is unavailable right now. Try again soon.');
  }
});

/**
 * The /stats page's numbers, from Google Analytics' daily export to BigQuery. Runs only when that page asks,
 * and only for a signed-in editor. Asks for { days }, one of RANGES.
 */
export const stats = onCall({ memory: '256MiB', maxInstances: 1, timeoutSeconds: 60 }, async (req) => {
  const token = req.auth?.token;
  if (!token?.email_verified || !EDITOR_EMAILS.includes(String(token.email ?? '').toLowerCase())) {
    throw new HttpsError('permission-denied', 'Only Kiki and Matt can see the stats.');
  }
  const days = Number((req.data as { days?: unknown } | null)?.days);
  if (!(RANGES as readonly number[]).includes(days)) throw new HttpsError('invalid-argument', 'Unknown range.');
  try {
    return await statsReport(days);
  } catch (err) {
    console.error('Couldn’t read the stats', err);
    throw new HttpsError('unavailable', 'Couldn’t read the stats right now. Try again soon.');
  }
});
