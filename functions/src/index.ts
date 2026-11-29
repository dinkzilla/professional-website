import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';
import { getDownloadURL, getStorage } from 'firebase-admin/storage';
import { onObjectFinalized } from 'firebase-functions/v2/storage';
import { RECORDING, makePeaks, renderPublished } from './jobs.js';
import { FeedVersion, SHOW, pickEpisodes, podcastXml } from './podcast.js';
import { fullyRated, sitemapXml } from './sitemap.js';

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

/** Why a file has no address to give: gone, or never given a download token. Anything else is worth retrying. */
function missingFile(e: unknown): boolean {
  const code = (e as { code?: unknown })?.code;
  return code === 'storage/no-download-token' || code === 404;
}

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
    const bucket = getStorage().bucket();
    const found = await Promise.all(
      episodes.map(async (e) => {
        try {
          return { ...e, url: await getDownloadURL(bucket.file(e.path)) };
        } catch (err) {
          if (!missingFile(err)) throw err;
          console.error(`Left ${e.path} out of the podcast: it has no file to play`, err);
          return null;
        }
      }),
    );
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.type('application/rss+xml; charset=utf-8').send(podcastXml(SHOW, found.filter((e) => e !== null)));
  } catch (err) {
    console.error('Couldn’t make the podcast feed', err);
    res.set('Cache-Control', 'no-store');
    res.status(500).type('text/plain').send('The podcast feed is unavailable right now. Try again soon.');
  }
});
