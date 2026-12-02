import { Component, inject, signal } from '@angular/core';
import { AnalyticsService } from './analytics';
import { AuthService } from './auth';

/**
 * The Web3Forms access key that emails each letter to kiki@yuleswoon.com. Made at web3forms.com with that
 * address. Not a secret: it can only send to that inbox, and is meant to sit in a page's code.
 */
export const WEB3FORMS_KEY = '58cbdfec-70e0-47e3-9c13-06966ecdec34';

/** The longest each answer can be. */
export const RECOMMEND_LIMITS = { name: 80, title: 120, where: 120, why: 2000 } as const;

/**
 * The line under the search bar inviting visitors to suggest a movie, and the letter it opens to Kiki. Sending
 * it posts to Web3Forms, which emails it to Kiki. Kiki doesn't see it.
 */
@Component({
  selector: 'app-recommend',
  template: `
    @if (!auth.isEditor()) {
      <p class="suggest">
        <span class="suggest-row">
          <span class="suggest-ask">Don’t see your favorite holiday romance?</span>
          <button type="button" class="suggest-link" popovertarget="recommend-box">
            Let Kiki know!
          </button>
        </span>
      </p>

      <div
        id="recommend-box"
        class="letter"
        popover
        role="dialog"
        aria-labelledby="recommend-title"
        (toggle)="toggled($event)"
      >
        <!-- A stamp in the corner: a little tree on a perforated edge. -->
        <svg class="letter-stamp" viewBox="0 0 48 56" aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="44"
            height="52"
            fill="#fffaf0"
            stroke="#c8102e"
            stroke-width="2"
            stroke-dasharray="3 2.2"
          />
          <rect x="7" y="7" width="34" height="42" fill="#c8102e" />
          <path
            d="M24 12 33 26h-4l6 9h-6l6 8H13l6-8h-6l6-9h-4z"
            fill="#1a7a4a"
            stroke="#0f4a2c"
            stroke-width="0.8"
            stroke-linejoin="round"
          />
          <path
            d="M24 8.5l1.2 2.5 2.7.3-2 1.8.6 2.7-2.5-1.4-2.5 1.4.6-2.7-2-1.8 2.7-.3z"
            fill="#f4c542"
          />
          <rect x="21.5" y="43" width="5" height="4" fill="#8a5a35" />
          <circle cx="20" cy="24" r="1.3" fill="#f4c542" />
          <circle cx="27" cy="30" r="1.3" fill="#fff" />
          <circle cx="19" cy="37" r="1.3" fill="#f4c542" />
          <circle cx="29" cy="39" r="1.3" fill="#fff" />
        </svg>
        <!-- Postmarked from the North Pole. -->
        <svg class="letter-postmark" viewBox="0 0 90 50" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="25" cy="25" r="21" />
            <circle cx="25" cy="25" r="16" />
            <path
              d="M50 14q8-5 16 0t16 0M50 22q8-5 16 0t16 0M50 30q8-5 16 0t16 0M50 38q8-5 16 0t16 0"
            />
          </g>
          <text
            x="25"
            y="23"
            text-anchor="middle"
            font-size="6.5"
            font-weight="700"
            fill="currentColor"
          >
            NORTH
          </text>
          <text
            x="25"
            y="31"
            text-anchor="middle"
            font-size="6.5"
            font-weight="700"
            fill="currentColor"
          >
            POLE
          </text>
        </svg>

        @if (sent()) {
          <div class="letter-sent" role="status">
            <svg class="letter-envelope" viewBox="0 0 120 84" aria-hidden="true">
              <rect
                x="4"
                y="10"
                width="112"
                height="70"
                rx="6"
                fill="#fffaf0"
                stroke="#a8770f"
                stroke-width="2"
              />
              <path
                d="M4 16 60 52l56-36"
                fill="none"
                stroke="#a8770f"
                stroke-width="2"
                stroke-linejoin="round"
              />
              <path d="M4 76 46 44M116 76 74 44" fill="none" stroke="#e5d6b8" stroke-width="2" />
              <circle cx="60" cy="52" r="12" fill="#b01e3a" stroke="#7a0a1c" stroke-width="1.5" />
              <path
                d="M60 46c-2 3-6 3-6 6s3 4 6 2c3 2 6 1 6-2s-4-3-6-6z"
                fill="#7a0a1c"
                opacity="0.6"
              />
            </svg>
            <h2 id="recommend-title">Sealed and sent!</h2>
            <p>
              Thanks{{ sentName() ? ', ' + sentName() : '' }}! Your letter is on its way to Kiki.
            </p>
            <button
              type="button"
              class="btn quiet"
              popovertarget="recommend-box"
              popovertargetaction="hide"
            >
              Close
            </button>
          </div>
        } @else {
          <form class="letter-form" (submit)="send($event)">
            <h2 id="recommend-title">Dear Kiki,</h2>
            <p class="letter-lede">You simply <em>must</em> watch…</p>

            <label class="letter-field">
              <span>Movie Title</span>
              <input
                type="text"
                name="title"
                required
                [maxLength]="limits.title"
                autocomplete="off"
              />
            </label>
            <label class="letter-field">
              <span>Where to Watch</span>
              <input
                type="text"
                name="where"
                required
                [maxLength]="limits.where"
                autocomplete="off"
                placeholder="Netflix, Hallmark, Lifetime…"
              />
            </label>
            <label class="letter-field">
              <span>Why do you recommend it?</span>
              <textarea name="why" required rows="4" [maxLength]="limits.why"></textarea>
            </label>
            <label class="letter-field letter-sign">
              <span>With Love,</span>
              <input
                type="text"
                name="name"
                required
                [maxLength]="limits.name"
                autocomplete="given-name"
                placeholder="Your Name"
                aria-label="Your Name"
              />
            </label>
            <!-- Left empty by people; bots that fill every box are thanked and nothing is sent. -->
            <input
              class="letter-trap"
              type="text"
              name="website"
              tabindex="-1"
              autocomplete="off"
              aria-hidden="true"
            />

            @if (error()) {
              <p class="note" role="alert">{{ error() }}</p>
            }
            <div class="letter-actions">
              <button
                type="button"
                class="btn quiet"
                popovertarget="recommend-box"
                popovertargetaction="hide"
              >
                Cancel
              </button>
              <button type="submit" class="btn primary" [disabled]="sending()">
                {{ sending() ? 'Sending…' : 'Send' }}
              </button>
            </div>
          </form>
        }
      </div>
    }
  `,
})
export class Recommend {
  private readonly analytics = inject(AnalyticsService);
  protected readonly auth = inject(AuthService);
  protected readonly limits = RECOMMEND_LIMITS;
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly sentName = signal('');
  protected readonly error = signal('');

  /** Opening the letter again after sending one starts a fresh page. */
  protected toggled(e: Event) {
    if ((e as ToggleEvent).newState === 'open') {
      this.analytics.log('recommend_open');
    } else if (this.sent()) {
      this.sent.set(false);
      this.sentName.set('');
    }
  }

  protected async send(e: SubmitEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    const field = (k: keyof typeof RECOMMEND_LIMITS) =>
      String(data.get(k) ?? '')
        .trim()
        .slice(0, RECOMMEND_LIMITS[k]);
    const letter = {
      name: field('name'),
      title: field('title'),
      where: field('where'),
      why: field('why'),
    };
    if (!letter.name || !letter.title || !letter.where || !letter.why) {
      this.error.set('Please fill in every line before sealing it up.');
      return;
    }
    this.error.set('');
    if (data.get('website')) return this.done(form, letter.name);

    this.sending.set(true);
    try {
      if (!WEB3FORMS_KEY) throw new Error('WEB3FORMS_KEY isn’t set');
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        // Each answer is listed in the email under its name here.
        body: JSON.stringify({
          access_key: WEB3FORMS_KEY,
          subject: `${letter.name} has recommended that you watch ${letter.title}`,
          from_name: 'Yule Swoon',
          'Your Name': letter.name,
          'Movie Title': letter.title,
          'Where to Watch': letter.where,
          'Why do you recommend it?': letter.why,
        }),
      });
      const reply = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;
      if (!res.ok || !reply?.success)
        throw new Error(reply?.message || `Web3Forms answered ${res.status}`);
      this.analytics.log('recommend_send');
      this.done(form, letter.name);
    } catch (err) {
      console.error('Couldn’t send the recommendation', err);
      this.error.set('Your letter couldn’t be sent. Check your connection and try again.');
    } finally {
      this.sending.set(false);
    }
  }

  private done(form: HTMLFormElement, name: string) {
    form.reset();
    this.sentName.set(name);
    this.sent.set(true);
  }
}
