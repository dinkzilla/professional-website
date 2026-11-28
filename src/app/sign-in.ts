import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { AuthService } from './auth';
import { MovieStore } from './movie-store';
import { ThemeService } from './theme';

/** The page at /kiki: Google sign-in for the one person who edits the list. */
@Component({
  selector: 'app-sign-in',
  template: `
    <section class="signin">
      @if (!auth.enabled) {
        <p class="muted">Sign-in isn’t set up yet. Add the Firebase settings in src/app/firebase.ts.</p>
      } @else if (!auth.checked()) {
        <p class="muted">Checking…</p>
      } @else if (auth.email()) {
        <p class="muted">Signed in as {{ auth.email() }}. You can add, rate and delete movies.</p>
        <button type="button" class="btn primary" (click)="store.go({ name: 'list' })">Go to the movies</button>
        <button type="button" class="btn quiet" (click)="auth.signOut()">Sign out</button>
      } @else if (auth.previewing()) {
        <p class="muted">Previewing as Kiki. Changes are never saved and go away when the page reloads.</p>
        <button type="button" class="btn primary" (click)="store.go({ name: 'list' })">Go to the movies</button>
        <button type="button" class="btn quiet" (click)="auth.preview(false)">Stop previewing</button>
      } @else {
        <div class="tray door">
          <span class="tray-tag">Kiki’s Door</span>
          <div class="door-step">
            @if (auth.busy()) {
              <p class="muted">Opening the door…</p>
            }
            <div #google class="door-button" [hidden]="auth.busy()"></div>
          </div>
        </div>
        @if (auth.canPreview) {
          <button type="button" class="btn quiet" (click)="preview()">Preview as Kiki (local only)</button>
        }
      }
      @if (auth.error()) {
        <p class="error" role="alert">{{ auth.error() }}</p>
      }
    </section>
  `,
})
export class SignIn {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(MovieStore);

  private readonly theme = inject(ThemeService);
  private readonly google = viewChild<ElementRef<HTMLElement>>('google');

  constructor() {
    // Draws Google's button whenever its spot appears, and again in the other colours when the theme changes.
    effect(() => {
      const el = this.google()?.nativeElement;
      if (!el) return;
      void this.auth.renderButton(el, this.theme.dark(), (ok) => {
        if (ok) this.store.go({ name: 'list' });
      });
    });
  }

  protected preview() {
    this.auth.preview(true);
    this.store.go({ name: 'list' });
  }
}
