import { Component, inject, signal } from '@angular/core';
import { AnalyticsService } from './analytics';

/** The podcast's feed, made by the podcast Cloud Function (functions/src/podcast.ts). Never changes. */
export const PODCAST_FEED = 'https://yuleswoon.com/podcast.xml';

/**
 * The podcast's page in each app, filled in as each directory lists it (README, "Podcast"). Only the ones
 * filled in are shown.
 */
export const PODCAST_LINKS: { platform: string; label: string; url: string }[] = [
  { platform: 'apple', label: 'Apple Podcasts', url: 'https://podcasts.apple.com/us/podcast/kikis-yule-swoon/id6840784194' },
  { platform: 'spotify', label: 'Spotify', url: 'https://open.spotify.com/show/12yGp3YLUDjO3F9dGa4uns' },
  { platform: 'youtube', label: 'YouTube Music', url: '' },
  { platform: 'pocketcasts', label: 'Pocket Casts', url: 'https://pca.st/pofi5gzo' },
  { platform: 'overcast', label: 'Overcast', url: 'https://overcast.fm/itunes6840784194' },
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
      <p class="muted">Find Kiki's reviews in your favorite podcast app.</p>
      @if (links.length) {
        <ul class="podcast-apps">
          @for (l of links; track l.platform) {
            <li>
              <a class="podcast-app" [href]="l.url" target="_blank" rel="noopener" (click)="chose(l.platform)">
                <!-- Each app's logo, as a bauble with a gold cap. -->
                <svg class="podcast-app-logo" viewBox="0 0 24 27" aria-hidden="true">
                  <rect x="9" y="1" width="6" height="4" rx="1" fill="#f4c542" stroke="#a8770f" stroke-width="0.8" />
                  @switch (l.platform) {
                    @case ('apple') {
                      <defs>
                        <linearGradient id="podcast-logo-apple" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stop-color="#f452ff" />
                          <stop offset="1" stop-color="#832bc1" />
                        </linearGradient>
                      </defs>
                      <circle cx="12" cy="15" r="11" fill="url(#podcast-logo-apple)" />
                      <g fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round">
                        <path d="M7.8 19.2a6 6 0 1 1 8.4 0" />
                        <path d="M9.6 17.2a3.4 3.4 0 1 1 4.8 0" />
                      </g>
                      <circle cx="12" cy="14.4" r="1.5" fill="#fff" />
                      <path d="M11 17h2l-.3 5h-1.4z" fill="#fff" />
                    }
                    @case ('spotify') {
                      <circle cx="12" cy="15" r="11" fill="#1ed760" />
                      <g fill="none" stroke="#000" stroke-linecap="round">
                        <path stroke-width="2" d="M6.2 11.8c3.9-1.2 8.3-.8 11.7 1" />
                        <path stroke-width="1.7" d="M7 15.2c3.2-.9 6.6-.6 9.4.9" />
                        <path stroke-width="1.4" d="M7.6 18.3c2.6-.7 5.2-.4 7.4.7" />
                      </g>
                    }
                    @case ('youtube') {
                      <circle cx="12" cy="15" r="11" fill="#ff0033" />
                      <circle cx="12" cy="15" r="5.6" fill="none" stroke="#fff" stroke-width="1.3" />
                      <path d="M10.4 12.4v5.2l4.4-2.6z" fill="#fff" />
                    }
                    @case ('pocketcasts') {
                      <circle cx="12" cy="15" r="11" fill="#f43e37" />
                      <path d="M12 7.5a7.5 7.5 0 1 0 7.5 7.5h-2.3a5.2 5.2 0 1 1-5.2-5.2z" fill="#fff" />
                      <path d="M12 11.3a3.7 3.7 0 1 0 3.7 3.7h-1.6a2.1 2.1 0 1 1-2.1-2.1z" fill="#fff" />
                    }
                    @case ('overcast') {
                      <circle cx="12" cy="15" r="11" fill="#fc7e0f" />
                      <circle cx="12" cy="15" r="7.5" fill="none" stroke="#fff" stroke-width="1.4" />
                      <g fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round">
                        <path d="M9.6 12.6a3.4 3.4 0 0 0 0 4.8M14.4 12.6a3.4 3.4 0 0 1 0 4.8" />
                      </g>
                      <circle cx="12" cy="15" r="1.2" fill="#fff" />
                      <path d="M11.3 16.5h1.4l.9 5.6h-3.2z" fill="#fff" />
                    }
                  }
                  <ellipse cx="8" cy="10.5" rx="2.6" ry="1.6" fill="#fff" opacity="0.35" transform="rotate(-35 8 10.5)" />
                </svg>
                <span class="podcast-app-text">
                  <small>Listen on</small>
                  {{ l.label }}
                </span>
                <svg class="podcast-app-go" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M5 3h8v8M13 3 4 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </a>
            </li>
          }
        </ul>
      }
      <div class="podcast-rss">
        <button type="button" class="podcast-app" (click)="copy()">
          <svg class="podcast-app-logo" viewBox="0 0 24 27" aria-hidden="true">
            <rect x="9" y="1" width="6" height="4" rx="1" fill="#f4c542" stroke="#a8770f" stroke-width="0.8" />
            <circle cx="12" cy="15" r="11" fill="#e0a526" />
            <g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">
              <path d="M7.5 11a8 8 0 0 1 8 8" />
              <path d="M7.5 14.5a4.5 4.5 0 0 1 4.5 4.5" />
            </g>
            <circle cx="8.3" cy="18.2" r="1.4" fill="#fff" />
            <ellipse cx="8" cy="10.5" rx="2.6" ry="1.6" fill="#fff" opacity="0.35" transform="rotate(-35 8 10.5)" />
          </svg>
          <span class="podcast-app-text">
            <small>Any other app</small>
            {{ copied() ? 'Copied!' : 'Copy RSS link' }}
          </span>
          <svg class="podcast-app-go" viewBox="0 0 16 16" aria-hidden="true">
            @if (copied()) {
              <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            } @else {
              <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
                <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                <path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" />
              </g>
            }
          </svg>
        </button>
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
