import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { MovieStore } from './movie-store';
import { RANGES, Range, StatsReport, fetchStats, sampleStats } from './stats-data';

const RANGE_NAMES: Record<Range, string> = { 7: '7 days', 30: '30 days', 90: '90 days', 365: 'Year' };

/** The apps the stats function picks out of user agents (APP in functions/src/stats.ts). */
const APP_NAMES: Record<string, string> = {
  apple: 'Apple Podcasts',
  spotify: 'Spotify',
  overcast: 'Overcast',
  pocketcasts: 'Pocket Casts',
  castro: 'Castro',
  podcastaddict: 'Podcast Addict',
  castbox: 'Castbox',
  amazon: 'Amazon Music or Alexa',
  youtube: 'YouTube',
  iheart: 'iHeartRadio',
  playerfm: 'Player FM',
  'other-app': 'Other podcast apps',
  browser: 'A web browser',
  other: 'Something else',
};

const PLATFORM_NAMES: Record<string, string> = {
  apple: 'Apple Podcasts',
  spotify: 'Spotify',
  youtube: 'YouTube',
  overcast: 'Overcast',
  pocketcasts: 'Pocket Casts',
  rss_copy: 'Copied the feed',
};

/** The page at /stats: Google Analytics' numbers for the editors. Asks the stats Cloud Function only when shown. */
@Component({
  selector: 'app-stats',
  template: `
    <section class="stats">
      <h2 class="stats-title">Swoon Stats</h2>
      @if (!auth.enabled) {
        <p class="muted">Stats need Firebase. Add its settings in src/app/firebase.ts.</p>
      } @else if (!auth.checked()) {
        <p class="muted">Checking…</p>
      } @else if (!auth.email() && !auth.previewing()) {
        <p class="muted">Only Kiki and Matt can see the stats.</p>
        <button type="button" class="btn primary" (click)="store.go({ name: 'signin' })">Sign in</button>
      } @else {
        <div class="tray sort stats-range">
          <span class="tray-tag">Last</span>
          <div class="tray-keys">
            @for (r of ranges; track r) {
              <button type="button" class="chip" [class.on]="days() === r" [attr.aria-pressed]="days() === r" (click)="days.set(r)">
                {{ rangeNames[r] }}
              </button>
            }
          </div>
        </div>
        @if (auth.previewing()) {
          <p class="note" role="status">Previewing: these are made-up numbers. Sign in on the real site to see the real ones.</p>
        }
        @if (error()) {
          <p class="error" role="alert">
            {{ error() }}
            <button type="button" class="clear" (click)="load()">Try again</button>
          </p>
        }
        @if (report(); as r) {
          <div class="ornaments" [class.stale]="loading()">
            @for (o of ornaments(); track o.label) {
              <div class="ornament">
                <span class="ornament-num">{{ o.value }}</span>
                <span class="ornament-label">{{ o.label }}</span>
              </div>
            }
          </div>

          @if (r.daily.length) {
            <figure class="stats-box">
              <figcaption class="stats-tag">Visitors each day</figcaption>
              <div class="stocking-chart" role="img" [attr.aria-label]="dailyLabel()">
                @for (d of r.daily; track d.date) {
                  <div
                    class="stocking-bar"
                    [class.best]="d.visitors === bestDay()"
                    [style.height.%]="(d.visitors / bestDay()) * 100"
                    [title]="day(d.date) + ': ' + d.visitors + ' visitors, ' + d.pageViews + ' page views, ' + d.plays + ' plays'"
                  ></div>
                }
              </div>
              <div class="stocking-axis muted">
                <span>{{ day(r.daily[0].date) }}</span>
                <span>Best day: {{ bestDay() }}</span>
                <span>{{ day(r.daily.at(-1)!.date) }}</span>
              </div>
            </figure>
          }

          <section class="stats-box">
            <h3 class="stats-tag">Episodes played on this site</h3>
            @for (e of r.episodes; track e.id) {
              <article class="episode-stats">
                <h4>{{ e.title }}</h4>
                <p class="muted">
                  {{ e.plays }} {{ e.plays === 1 ? 'play' : 'plays' }} by {{ e.listeners }} {{ e.listeners === 1 ? 'person' : 'people' }}
                  · {{ e.completes }} finished
                  @if (e.durationSec) {
                    · {{ clock(e.durationSec) }} long
                  }
                </p>
                <div class="dropoff" role="img" [attr.aria-label]="dropLabel(e)">
                  @for (b of bulbs(e); track b.label) {
                    <div class="drop-col" [class.end]="b.short === 'End'" [title]="b.label + ': ' + b.count + ' of ' + e.plays + ' plays'">
                      <span class="drop-count">{{ b.count }}</span>
                      <span class="drop-bar" [style.height.%]="b.lit * 100"></span>
                      <span class="drop-label">{{ b.short }}</span>
                    </div>
                  }
                </div>
                <p class="muted episode-seeks">
                  Went back {{ e.seeksBack }} {{ e.seeksBack === 1 ? 'time' : 'times' }}
                  @if (e.rewindSpots.length) {
                    (mostly to {{ spots(e) }})
                  }
                  · Skipped ahead {{ e.seeksForward }} {{ e.seeksForward === 1 ? 'time' : 'times' }}
                </p>
              </article>
            } @empty {
              <p class="muted">No episodes played in this range.</p>
            }
          </section>

          <section class="stats-box">
            <h3 class="stats-tag">Episode downloads, every app</h3>
            @if (!r.downloads.total) {
              <p class="muted">No downloads yet.</p>
            } @else {
              <div class="stats-pair downloads">
                <div>
                  <h4 class="stats-sub">By app</h4>
                  <ol class="stat-bars">
                    @for (a of r.downloads.apps; track a.app) {
                      <li [style.--share]="a.downloads / r.downloads.apps[0].downloads">
                        <span class="stat-name">{{ appName(a.app) }}</span>
                        <span class="stat-num">{{ a.downloads }}</span>
                      </li>
                    }
                  </ol>
                </div>
                <div>
                  <h4 class="stats-sub">By episode</h4>
                  <ol class="stat-bars">
                    @for (e of r.downloads.episodes; track e.versionId) {
                      <li [style.--share]="e.downloads / r.downloads.episodes[0].downloads">
                        <span class="stat-name">{{ store.byId(e.movieId)?.title ?? e.movieId }}</span>
                        <span class="stat-num">{{ e.downloads }}</span>
                      </li>
                    }
                  </ol>
                </div>
              </div>
            }
          </section>

          <section class="stats-box">
            <h3 class="stats-tag">Most-viewed pages</h3>
            <ol class="stat-bars">
              @for (p of r.pages; track p.path) {
                <li [style.--share]="p.views / r.pages[0].views">
                  <span class="stat-name">{{ pageName(p.path) }}</span>
                  <span class="stat-num">{{ p.views }} <small>by {{ p.visitors }}</small></span>
                </li>
              }
            </ol>
          </section>

          <section class="stats-box">
            <h3 class="stats-tag">How new visitors found the site</h3>
            <ol class="stat-bars">
              @for (s of r.sources; track s.source + s.medium) {
                <li [style.--share]="s.visitors / r.sources[0].visitors">
                  <span class="stat-name">{{ sourceName(s.source, s.medium) }}</span>
                  <span class="stat-num">{{ s.visitors }}</span>
                </li>
              }
            </ol>
          </section>

          <section class="stats-box stats-pair">
            <div>
              <h3 class="stats-tag">Where they are</h3>
              <ol class="stat-bars">
                @for (c of r.countries; track c.country) {
                  <li [style.--share]="c.visitors / r.countries[0].visitors">
                    <span class="stat-name">{{ c.country }}</span>
                    <span class="stat-num">{{ c.visitors }}</span>
                  </li>
                }
              </ol>
            </div>
            <div>
              <h3 class="stats-tag">What they use</h3>
              <ol class="stat-bars">
                @for (d of r.devices; track d.device) {
                  <li [style.--share]="d.visitors / r.devices[0].visitors">
                    <span class="stat-name">{{ cap(d.device) }}</span>
                    <span class="stat-num">{{ d.visitors }}</span>
                  </li>
                }
              </ol>
              @if (r.subscribes.length) {
                <h3 class="stats-tag">Subscribe clicks</h3>
                <ol class="stat-bars">
                  @for (s of r.subscribes; track s.platform) {
                    <li [style.--share]="s.clicks / r.subscribes[0].clicks">
                      <span class="stat-name">{{ platformName(s.platform) }}</span>
                      <span class="stat-num">{{ s.clicks }}</span>
                    </li>
                  }
                </ol>
              }
            </div>
          </section>
        } @else if (loading()) {
          <p class="muted">Counting the stockings…</p>
        }
      }
    </section>
  `,
})
export class Stats {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(MovieStore);

  protected readonly ranges = RANGES;
  protected readonly rangeNames = RANGE_NAMES;
  protected readonly days = signal<Range>(30);
  protected readonly report = signal<StatsReport | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** Each answer, by range, so switching back and forth doesn't ask again. Gone when the page is left. */
  private readonly cache = new Map<Range, StatsReport>();
  private asked = 0;

  constructor() {
    // Asks once the sign-in is known, and again when the range changes. Never before this page is opened.
    effect(() => {
      const ready = this.auth.checked() && (!!this.auth.email() || this.auth.previewing());
      this.days();
      if (ready) untracked(() => void this.load());
    });
  }

  protected async load() {
    const days = this.days();
    if (this.auth.previewing()) {
      this.report.set(sampleStats(days));
      return;
    }
    const cached = this.cache.get(days);
    if (cached) {
      this.report.set(cached);
      return;
    }
    const ask = ++this.asked;
    this.loading.set(true);
    this.error.set('');
    try {
      const report = await fetchStats(days);
      this.cache.set(days, report);
      if (ask === this.asked) this.report.set(report);
    } catch (e: any) {
      console.error('Couldn’t load the stats', e);
      if (ask === this.asked) this.error.set(e?.message || 'Couldn’t load the stats. Check your connection and try again.');
    } finally {
      if (ask === this.asked) this.loading.set(false);
    }
  }

  protected readonly ornaments = computed(() => {
    const t = this.report()?.totals;
    if (!t) return [];
    return [
      { label: 'Visitors', value: t.visitors },
      { label: 'Visits', value: t.visits },
      { label: 'Page views', value: t.pageViews },
      { label: 'Active time a visit', value: this.clock(t.engagedSecPerVisit) },
      { label: 'Episode plays', value: t.plays },
      { label: 'Finished an episode', value: t.completes },
      { label: 'Subscribe clicks', value: t.subscribes },
      { label: 'Letters sent', value: `${t.recommendSends} of ${t.recommendOpens}` },
    ];
  });

  protected readonly bestDay = computed(() => Math.max(1, ...(this.report()?.daily ?? []).map((d) => d.visitors)));

  protected readonly dailyLabel = computed(() =>
    (this.report()?.daily ?? []).map((d) => `${this.day(d.date)}: ${d.visitors}`).join(', '),
  );

  /** A bar for the start, each tenth, and the end, as tall as the share of plays that got that far. */
  protected bulbs(e: StatsReport['episodes'][number]) {
    const plays = Math.max(1, e.plays);
    return [
      { short: 'Start', label: 'Started', count: e.plays },
      ...e.reached.map((count, i) => ({ short: `${(i + 1) * 10}%`, label: `Reached ${(i + 1) * 10}%`, count })),
      { short: 'End', label: 'Finished', count: e.completes },
    ].map((b) => ({ ...b, lit: Math.min(1, b.count / plays) }));
  }

  protected dropLabel(e: StatsReport['episodes'][number]) {
    return this.bulbs(e)
      .map((b) => `${b.label}: ${b.count}`)
      .join(', ');
  }

  protected spots(e: StatsReport['episodes'][number]) {
    return e.rewindSpots.map((s) => this.clock(s.sec)).join(', ');
  }

  protected pageName(path: string) {
    if (path === '/') return 'The movie list';
    if (path === '/kiki') return 'Sign-in page';
    if (path === '/stats') return 'This page';
    const slug = /^\/movie\/([^/]+)/.exec(path)?.[1];
    if (slug) {
      try {
        return this.store.byId(decodeURIComponent(slug))?.title ?? path;
      } catch {}
    }
    return path;
  }

  protected sourceName(source: string, medium: string) {
    if (source === '(direct)') return 'Direct, or a shared link';
    const name = this.cap(source.replace(/^(m|l|lm)\./, '').replace(/\.com$/, ''));
    if (medium === 'organic') return `${name} search`;
    return name;
  }

  protected appName(a: string) {
    return APP_NAMES[a] ?? this.cap(a);
  }

  protected platformName(p: string) {
    return PLATFORM_NAMES[p] ?? this.cap(p);
  }

  protected cap(s: string) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  protected day(iso: string) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  protected clock(sec: number) {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }
}
