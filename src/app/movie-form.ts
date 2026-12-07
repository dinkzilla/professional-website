import { Component, ElementRef, OnDestroy, OnInit, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { AudioReviews } from './audio-reviews';
import { AuthService } from './auth';
import { BASE, CRITERIA, Criterion, DEFAULT_NETWORKS, MovieData, PEOPLE, answered, choiceColor, fmt, total, groupStart, orderViewers, watchDates } from './criteria';
import { clearDraft, keepDraft, readDraft } from './drafts';
import { EmojiBurst } from './emoji-burst';
import { OrnamentCheck } from './ornament-check';
import { RatingIcons } from './rating-icons';
import { MovieStore } from './movie-store';
import { ReviewStore } from './review-store';

@Component({
  selector: 'app-movie-form',
  imports: [AudioReviews, RatingIcons, EmojiBurst, OrnamentCheck],
  template: `
    @if (draft(); as d) {
      <form class="form" (submit)="save($event)">
        @if (restored()) {
          <p class="note" role="status">Your unsaved changes are back. Cancel drops them.</p>
        }
        <div class="field">
          <label for="f-title">Title</label>
          <input id="f-title" type="text" required [value]="d.title" (input)="patch({ title: $any($event.target).value })" />
        </div>

        <div class="field" role="group" aria-labelledby="f-networks">
          <span class="label" id="f-networks">Network</span>
          <div class="date-row">
            <input
              #other
              type="text"
              aria-label="Another network"
              placeholder="Another network"
              (keydown.enter)="$event.preventDefault(); addNetwork(other)"
            />
            <button type="button" class="chip" (click)="addNetwork(other)">Add</button>
          </div>
          <div class="chips">
            @for (n of networks(); track n) {
              <button type="button" class="chip" [class.on]="d.networks.includes(n)" [attr.aria-pressed]="d.networks.includes(n)" (click)="toggleNetwork(n)">
                {{ n }}
              </button>
            }
          </div>
        </div>

        <div class="field" role="group" aria-labelledby="f-watched">
          <span class="label" id="f-watched">Dates watched</span>
          @for (w of d.watched; track $index) {
            <div class="date-row">
              <input type="date" [value]="w" [attr.aria-label]="'Watch date ' + ($index + 1)" (input)="setDate($index, $any($event.target).value)" />
              @if (d.watched.length > 1) {
                <button type="button" class="clear" (click)="removeDate($index)">Remove</button>
              }
            </div>
          }
          <button type="button" class="chip add-date" (click)="addDate()">+ Add another date</button>
        </div>

        <div class="field" role="group" aria-labelledby="f-viewers">
          <span class="label" id="f-viewers">Who watched</span>
          @if (addingViewer()) {
            <div class="date-row">
              <input
                #guest
                type="text"
                aria-label="Someone else"
                placeholder="Someone else"
                (keydown.enter)="$event.preventDefault(); addViewer(guest)"
                (keydown.escape)="addingViewer.set(false)"
              />
              <button type="button" class="chip" (click)="addViewer(guest)">Add</button>
              <button type="button" class="clear dismiss" aria-label="Cancel" (click)="addingViewer.set(false)">✕</button>
            </div>
          } @else {
            <div class="chips">
              @for (p of people(); track p) {
                <button type="button" class="chip" [class.on]="d.viewers.includes(p)" [attr.aria-pressed]="d.viewers.includes(p)" (click)="toggleViewer(p)">
                  {{ p }}
                </button>
              }
              <button type="button" class="chip" aria-label="Add someone else" (click)="addingViewer.set(true)">+</button>
            </div>
          }
        </div>

        @for (c of criteria; track c.key) {
          @if (groupStart($index); as g) {
            <h3 class="divider" [class.base]="g === baseGroup">{{ g }}</h3>
          }
          <section class="crit" [class.sub]="c.bonusOf" role="group" [attr.aria-label]="c.label">
            <h3 [class.divider]="c.kind === 'choice'" [style.color]="choiceColor(c, d.scores[c.key])">@if (c.bonusOf) {<b class="bonus">BONUS:</b>&ngsp;}{{ c.label }}</h3>
            @if (c.hint) {
              <p class="muted">{{ c.hint }}</p>
            }

            @if (c.kind === 'scale') {
              <div class="scale">
                @for (n of [1, 2, 3, 4, 5]; track n) {
                  <button type="button" [class.on]="d.scores[c.key] === n" [attr.aria-pressed]="d.scores[c.key] === n" [attr.aria-label]="n + ' out of 5'" (click)="pick(c, n); burst(c, $event)">
                    <app-rating-icons [criterion]="c.key" single [off]="d.scores[c.key] == null || n > d.scores[c.key]!" />
                  </button>
                }
              </div>
              <div class="notes">
                <p class="note low"><b>1</b>{{ c.low }}</p>
                <p class="note high"><b>5</b>{{ c.high }}</p>
              </div>
            } @else if (c.kind === 'choice') {
              <div class="choices">
                @for (o of c.options; track o.value) {
                  <button type="button" [class.on]="d.scores[c.key] === o.value" [attr.aria-pressed]="d.scores[c.key] === o.value" (click)="pick(c, o.value); burst(c, $event)">
                    <span>{{ o.label }}</span>
                    <b>{{ o.value > 0 ? '+' : '' }}{{ num(o.value) }}</b>
                  </button>
                }
              </div>
            } @else {
              <div class="stepper">
                <button type="button" [attr.aria-label]="'Lower ' + c.label" (click)="step(c, -1); burst(c, $event)">−</button>
                <output [class.unset]="d.scores[c.key] == null">{{ d.scores[c.key] == null ? '—' : num(d.scores[c.key]!) }}</output>
                <button type="button" [attr.aria-label]="'Raise ' + c.label" (click)="step(c, 1); burst(c, $event)">+</button>
                @if (d.scores[c.key] != null) {
                  <button type="button" class="clear" (click)="pick(c, d.scores[c.key]!)">Clear</button>
                }
              </div>
            }
          </section>
        }

        <app-audio-reviews [movieId]="id()" />

        <div class="savebar">
          <app-ornament-check [checked]="d.recommend" (checkedChange)="patch({ recommend: $event })" />
          <p>
            <strong>{{ sum() }} pts</strong>
            <span class="muted">{{ reviews.recording() ? 'Stop recording first' : count() + ' of ' + criteria.length + ' scored' }}</span>
          </p>
          <button type="button" class="btn quiet" [disabled]="reviews.recording()" (click)="cancel()">Cancel</button>
          <button type="submit" class="btn primary" [disabled]="saving() || reviews.recording() || !d.title.trim()">
            {{ saving() ? 'Saving…' : 'Save' }}
          </button>
        </div>
      </form>
      <app-emoji-burst />
    } @else {
      <p class="empty">That movie isn’t in the list any more.</p>
    }
  `,
})
export class MovieForm implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  protected readonly store = inject(MovieStore);
  protected readonly reviews = inject(ReviewStore);
  readonly id = input.required<string>();

  protected readonly groupStart = groupStart;
  protected readonly baseGroup = BASE;
  protected readonly choiceColor = choiceColor;
  protected readonly criteria = CRITERIA;
  protected readonly draft = signal<MovieData | null>(null);
  protected readonly saving = signal(false);
  /** Whether it opened with changes left unsaved earlier. */
  protected readonly restored = signal(false);
  /** Where this form's unsaved changes are kept, the movie as it was when the form opened, and what's kept now. */
  private draftKey = '';
  private base = '';
  private kept = '';
  private destroyed = false;
  private readonly bursts = viewChild(EmojiBurst);

  protected readonly sum = computed(() => fmt(total(this.draft()?.scores ?? {})));
  protected readonly count = computed(() => answered(this.draft()?.scores ?? {}));
  /** Every network to offer: the usual ones, any other movie's, and any added on this form. */
  protected readonly networks = computed(() => [
    ...new Set([...DEFAULT_NETWORKS, ...this.store.movies().flatMap((m) => m.networks), ...(this.draft()?.networks ?? [])]),
  ]);

  /** Who to offer: Kiki and Matt always, and anyone else typed in for this movie. Other movies' extras aren't offered. */
  protected readonly people = computed(() => [...new Set([...PEOPLE, ...(this.draft()?.viewers ?? [])])]);
  /** Whether the box for typing someone else's name has taken the chips' place. */
  protected readonly addingViewer = signal(false);
  private readonly guest = viewChild<ElementRef<HTMLInputElement>>('guest');

  constructor() {
    // The box is ready to type in as soon as it appears.
    effect(() => this.guest()?.nativeElement.focus());
  }

  ngOnInit() {
    const m = this.store.byId(this.id());
    if (m) {
      const { id, ...data } = m;
      // Changes made while previewing are kept apart, so they can't turn up in the real form.
      this.draftKey = `yule-swoon-${this.auth.previewing() ? 'preview-' : ''}draft-${id}`;
      this.base = JSON.stringify(data);
      const left = readDraft(this.draftKey, this.base);
      if (left) {
        this.kept = left.text;
        this.restored.set(true);
        this.draft.set(left.draft);
        return;
      }
      // Always offer one date box, even before anything has been watched.
      this.draft.set({ ...data, watched: data.watched.length ? [...data.watched] : [''], viewers: [...data.viewers], scores: { ...data.scores } });
    }
  }

  ngOnDestroy() {
    this.destroyed = true;
  }

  protected num(n: number) {
    return fmt(n);
  }

  protected patch(change: Partial<MovieData>) {
    const d = this.draft();
    if (!d) return;
    const draft = { ...d, ...change };
    this.draft.set(draft);
    this.kept = keepDraft(this.draftKey, { base: this.base, draft });
  }

  protected toggleNetwork(n: string) {
    const d = this.draft();
    if (!d) return;
    this.patch({ networks: d.networks.includes(n) ? d.networks.filter((x) => x !== n) : [...d.networks, n] });
  }

  /** Picks the network typed in, matching one already offered whatever its case. */
  protected addNetwork(input: HTMLInputElement) {
    const d = this.draft();
    const typed = input.value.trim().replace(/\s+/g, ' ');
    input.value = '';
    if (!d || !typed) return;
    const n = this.networks().find((x) => x.toLowerCase() === typed.toLowerCase()) ?? typed;
    if (!d.networks.includes(n)) this.patch({ networks: [...d.networks, n] });
  }

  protected setDate(i: number, value: string) {
    const d = this.draft();
    if (d) this.patch({ watched: d.watched.map((w, j) => (j === i ? value : w)) });
  }

  protected addDate() {
    const d = this.draft();
    if (d) this.patch({ watched: [...d.watched, ''] });
  }

  protected removeDate(i: number) {
    const d = this.draft();
    if (d) this.patch({ watched: d.watched.filter((_, j) => j !== i) });
  }

  protected toggleViewer(p: string) {
    const d = this.draft();
    if (!d) return;
    // Kiki and Matt keep a fixed order however they were tapped. Anyone else goes for good once tapped off.
    this.patch({ viewers: orderViewers(d.viewers.includes(p) ? d.viewers.filter((x) => x !== p) : [...d.viewers, p]) });
  }

  /** Adds the name typed in, matching one already offered whatever its case, and brings the chips back. */
  protected addViewer(input: HTMLInputElement) {
    const d = this.draft();
    const typed = input.value.trim().replace(/\s+/g, ' ');
    this.addingViewer.set(false);
    if (!d || !typed) return;
    const p = this.people().find((x) => x.toLowerCase() === typed.toLowerCase()) ?? typed;
    if (!d.viewers.includes(p)) this.patch({ viewers: orderViewers([...d.viewers, p]) });
  }

  /** Sets a score; picking the current value again clears it. */
  protected pick(c: Criterion, value: number) {
    const d = this.draft();
    if (!d) return;
    this.patch({ scores: { ...d.scores, [c.key]: d.scores[c.key] === value ? null : value } });
  }

  protected step(c: Criterion, dir: 1 | -1) {
    const d = this.draft();
    if (!d) return;
    const cur = d.scores[c.key];
    // The first tap on minus records a zero; from there it goes negative.
    const next = cur == null ? (dir > 0 ? 0.5 : 0) : cur + dir * 0.5;
    this.patch({ scores: { ...d.scores, [c.key]: Math.round(next * 2) / 2 } });
  }

  /** Showers the screen with the criterion's icon from the button that was pressed. */
  protected burst(c: Criterion, event: Event) {
    this.bursts()?.fire(c.key, event.currentTarget as Element);
  }

  protected cancel() {
    // A save under way may yet be refused, and then they're wanted.
    if (!this.saving()) clearDraft(this.draftKey, this.kept);
    const rated = answered(this.store.byId(this.id())?.scores ?? {}) > 0;
    this.store.go(rated ? { name: 'detail', id: this.id() } : { name: 'list' });
  }

  protected async save(event: Event) {
    event.preventDefault();
    const d = this.draft();
    if (!d || this.saving() || this.reviews.recording()) return;
    this.saving.set(true);
    const { draftKey, kept } = this;
    const data = { ...d, title: d.title.trim(), networks: d.networks.map((n) => n.trim()).filter(Boolean), watched: watchDates(d.watched) };
    const id = await this.store.save(this.id(), data, () => clearDraft(draftKey, kept));
    this.saving.set(false);
    if (id && !this.destroyed) this.store.go({ name: 'detail', id });
  }
}
