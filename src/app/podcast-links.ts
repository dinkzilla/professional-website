import { Component, inject, signal } from '@angular/core';
import { AnalyticsService } from './analytics';

/** The podcast's feed, made by the podcast Cloud Function (functions/src/podcast.ts). Never changes. */
export const PODCAST_FEED = 'https://yuleswoon.com/podcast.xml';

/**
 * The podcast's page in each app, filled in as each directory lists it (README, "Podcast"). Only the ones
 * filled in are shown.
 */
export const PODCAST_LINKS: { platform: string; label: string; url: string }[] = [
  { platform: 'apple', label: 'Apple Podcasts', url: '' },
  { platform: 'spotify', label: 'Spotify', url: '' },
  { platform: 'youtube', label: 'YouTube Music', url: '' },
  { platform: 'pocketcasts', label: 'Pocket Casts', url: '' },
  { platform: 'overcast', label: 'Overcast', url: '' },
];

/**
 * The podcast button on the home page, and the box it opens of apps to listen in. The site's one link to the
 * podcast. Each choice is counted (podcast_subscribe, with its platform).
 */
@Component({
  selector: 'app-podcast-links',
  template: `
    <button type="button" class="podcast-key" popovertarget="podcast-box">
      <svg class="podcast-mic" viewBox="0 0 32 32" aria-hidden="true">
        <g stroke="#14402f" stroke-width="1.2" stroke-linejoin="round">
          <path fill="#1a7a4a" d="M15 27C11 29 6 29 3 26C5 25 5 23 4 21C8 20 12 22 15 27Z" />
          <path fill="#1a7a4a" d="M17 27C21 29 26 29 29 26C27 25 27 23 28 21C24 20 20 22 17 27Z" />
        </g>
        <g fill="#c8102e" stroke="#7a0a1c" stroke-width="0.8">
          <circle cx="13" cy="28.5" r="2" />
          <circle cx="19" cy="28.5" r="2" />
          <circle cx="16" cy="30" r="2" />
        </g>
        <path fill="none" stroke="#a8770f" stroke-width="2.4" stroke-linecap="round" d="M8 12.5a8 8 0 0 0 16 0M16 20.5v4.5" />
        <rect x="11" y="1.5" width="10" height="16" rx="5" fill="#f4c542" stroke="#a8770f" stroke-width="1.4" />
        <path fill="none" stroke="#a8770f" stroke-width="1" stroke-linecap="round" d="M13.5 5.5h5M13 8.5h6M13 11.5h6M13.5 14.5h5" />
      </svg>
      Podcast
    </button>

    <div id="podcast-box" class="podcast-box" popover role="dialog" aria-labelledby="podcast-box-title">
      <span class="podcast-bow" aria-hidden="true"></span>
      <h2 id="podcast-box-title">
        <!-- The podcast's logo, made with its cover art by podcast-art/build.sh. -->
        <img src="/podcast/logo-v1.webp" width="720" height="422" alt="Kiki’s Yule Swoon, the podcast" />
      </h2>
      <p class="muted">Every review, in your favorite podcast app.</p>
      @if (links.length) {
        <ul class="podcast-apps">
          @for (l of links; track l.platform) {
            <li>
              <a class="btn podcast-app" [href]="l.url" target="_blank" rel="noopener" (click)="chose(l.platform)">{{ l.label }}</a>
            </li>
          }
        </ul>
      }
      <div class="podcast-rss">
        <button type="button" class="btn" (click)="copy()">{{ copied() ? 'Copied!' : 'Copy RSS link' }}</button>
        <p class="muted" role="status">
          @if (copyFailed()) {
            Copy this into your app: <span class="podcast-feed">{{ feed }}</span>
          }
        </p>
      </div>
      <button type="button" class="btn quiet podcast-close" popovertarget="podcast-box" popovertargetaction="hide">Close</button>
    </div>
  `,
})
export class PodcastLinks {
  private readonly analytics = inject(AnalyticsService);
  protected readonly feed = PODCAST_FEED;
  protected readonly links = PODCAST_LINKS.filter((l) => l.url);
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  protected chose(platform: string) {
    this.analytics.log('podcast_subscribe', { platform });
  }

  protected async copy() {
    this.chose('rss_copy');
    try {
      await navigator.clipboard.writeText(PODCAST_FEED);
      this.copied.set(true);
      this.copyFailed.set(false);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.copyFailed.set(true);
    }
  }
}
