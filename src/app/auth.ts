import { Injectable, computed, signal } from '@angular/core';
import {
  Auth,
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  browserSessionPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithCredential,
  signOut,
} from 'firebase/auth';
import { EDITOR_EMAILS, GOOGLE_CLIENT_ID, firebaseApp } from './firebase';

/** The parts of Google's sign-in script (accounts.google.com/gsi/client) used here. */
interface GoogleId {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    context?: 'signin' | 'signup' | 'use';
    itp_support?: boolean;
    use_fedcm_for_button?: boolean;
    use_fedcm_for_prompt?: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
  disableAutoSelect(): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

// Set by the Angular build: false in production.
declare const ngDevMode: unknown;

const PREVIEW_KEY = 'yule-swoon-preview';

function rememberedPreview(): boolean {
  try {
    return sessionStorage.getItem(PREVIEW_KEY) !== null;
  } catch {
    return false;
  }
}

let googleScript: Promise<GoogleId> | null = null;

/** Loads Google's sign-in script once. Only the sign-in page asks for it, so nothing else waits on it. */
function loadGoogleId(): Promise<GoogleId> {
  googleScript ??= new Promise<GoogleId>((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve(window.google.accounts.id);
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('gsi')));
    script.onerror = () => reject(new Error('gsi'));
    document.head.appendChild(script);
  }).catch((e) => {
    googleScript = null;
    throw e;
  });
  return googleScript;
}

function isEditorUser(user: User | null): boolean {
  return !!user?.emailVerified && EDITOR_EMAILS.includes(user.email?.toLowerCase() ?? '');
}

/**
 * Google sign-in. Only EDITOR_EMAILS stay signed in; any other account is
 * signed straight back out. This only decides which controls are shown:
 * firestore.rules is what actually stops anyone else from changing the list.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  /** False when Firebase isn't set up, where the app is a single-browser scratchpad. */
  readonly enabled = !!firebaseApp;
  /** The signed-in editor's email, or '' when nobody is signed in. */
  readonly email = signal('');
  /** True once the browser's remembered sign-in has been checked. */
  readonly checked = signal(!firebaseApp);
  readonly busy = signal(false);
  readonly error = signal('');
  /** Whether this build can show the editor's side without signing in: only `ng serve`, never the deployed site. */
  readonly canPreview = (typeof ngDevMode === 'undefined' || !!ngDevMode) && !!firebaseApp;
  /** True while showing the editor's side without being signed in. Changes made then never leave the page. */
  readonly previewing = signal(this.canPreview && rememberedPreview());
  readonly isEditor = computed(() => !this.enabled || !!this.email() || this.previewing());

  /**
   * No pop-up or redirect helper: sign-in goes through Google's own button (see renderButton), which hands back
   * a Google ID token without leaving the page, and Firebase only turns that token into a session.
   */
  private readonly auth: Auth | null = firebaseApp
    ? initializeAuth(firebaseApp, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
      })
    : null;
  private googleReady = false;
  /** Called after a sign-in through the button finishes, with whether the editor ended up signed in. */
  private afterSignIn: ((ok: boolean) => void) | null = null;

  constructor() {
    if (!this.auth) return;
    onAuthStateChanged(this.auth, (user) => {
      const allowed = isEditorUser(user);
      if (user && !allowed) {
        this.error.set(`${user.email ?? 'That account'} can’t edit this list. Sign in with Kiki’s Google account.`);
        void signOut(this.auth!);
        return;
      }
      if (allowed) this.preview(false);
      this.email.set(allowed ? user!.email! : '');
      this.checked.set(true);
    });
  }

  /** Starts or stops showing the editor's side without signing in. Lasts as long as this tab, reloads included. */
  preview(on: boolean) {
    if (!this.canPreview) return;
    this.previewing.set(on);
    try {
      if (on) sessionStorage.setItem(PREVIEW_KEY, '1');
      else sessionStorage.removeItem(PREVIEW_KEY);
    } catch {}
  }

  /**
   * Draws Google's "Sign in with Google" button into `parent`. On Android it opens the device's own account
   * picker over the page, and elsewhere a small Google window, so the page never navigates away.
   * `done` runs after each sign-in with whether the editor ended up signed in.
   */
  async renderButton(parent: HTMLElement, dark: boolean, done: (ok: boolean) => void) {
    if (!this.auth) return;
    this.afterSignIn = done;
    let id: GoogleId;
    try {
      id = await loadGoogleId();
    } catch {
      this.error.set('Couldn’t load Google sign-in. Check your connection and reload the page.');
      return;
    }
    if (!this.googleReady) {
      id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: ({ credential }) => void this.finishSignIn(credential),
        auto_select: false,
        cancel_on_tap_outside: true,
        context: 'signin',
        itp_support: true,
        use_fedcm_for_button: true,
        use_fedcm_for_prompt: true,
      });
      this.googleReady = true;
    }
    parent.replaceChildren();
    id.renderButton(parent, {
      type: 'standard',
      theme: dark ? 'filled_black' : 'outline',
      size: 'large',
      shape: 'pill',
      text: 'signin_with',
      logo_alignment: 'left',
      width: 260,
    });
  }

  /** Turns the Google ID token from the button into a Firebase session. */
  private async finishSignIn(credential: string | undefined) {
    if (!this.auth || !credential) return;
    this.error.set('');
    this.busy.set(true);
    let ok = false;
    try {
      const { user } = await signInWithCredential(this.auth, GoogleAuthProvider.credential(credential));
      ok = isEditorUser(user);
    } catch (e: any) {
      const code = String(e?.code ?? '');
      this.error.set(
        code === 'auth/network-request-failed'
          ? 'Couldn’t reach Google. Check your connection and try again.'
          : 'Couldn’t sign in. Try again.',
      );
    } finally {
      this.busy.set(false);
    }
    this.afterSignIn?.(ok);
  }

  async signOut() {
    if (!this.auth) return;
    this.error.set('');
    window.google?.accounts?.id.disableAutoSelect();
    await signOut(this.auth);
  }
}
