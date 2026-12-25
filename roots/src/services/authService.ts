/**
 * Authentication service — the boundary between the sign-in/sign-up forms
 * and the existing ROOTS backend (FastAPI cookie sessions).
 *
 * Contract (evidenced from the backend's own client code; see
 * BACKEND_INTEGRATION.md §2): `api.login({email,password})`,
 * `api.signup({name,email,password})`, `api.me()`, `api.logout()` — the
 * backend sets/holds the session cookie; this client sends
 * `credentials: 'include'` on every request and stores NO credential or
 * token itself. Session persistence is therefore the backend cookie's
 * job; `fetchCurrentUser()` restores the signed-in user from
 * `GET /api/me` whenever a UI needs it.
 *
 * With no backend configured (`VITE_API_BASE_URL` unset) every call
 * resolves to `{ ok: false, code: 'NOT_CONFIGURED' }` (or `null` for
 * probes) and the UI reports honestly that accounts are unavailable.
 * Nothing here fabricates a session: a user object is only ever
 * returned when the backend actually sent one.
 */

import { useSyncExternalStore } from 'react';
import { apiConfig } from '../config/apiConfig';
import { ApiError } from './apiClient';
import {
  backendLogin,
  backendLogout,
  backendMe,
  backendSignup,
  SESSION_EXPIRED_EVENT,
} from './backendClient';
import type { BackendMe } from './backendTypes';

export type AuthErrorCode =
  | 'NOT_CONFIGURED'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_IN_USE'
  | 'WEAK_PASSWORD'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'SERVER'
  | 'UNKNOWN';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  /** Backend display name (same value as fullName). */
  name?: string;
  /** Backend role: 'contributor' | 'steward' | 'programmer'. */
  role?: string;
}

export interface SignInPayload {
  email: string;
  password: string;
  remember: boolean;
}

export interface SignUpPayload {
  fullName: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
}

export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; code: AuthErrorCode; message: string };

/** True when an external backend has actually been configured. */
export function isAuthConfigured(): boolean {
  return apiConfig.isConfigured;
}

const NOT_CONFIGURED_MESSAGE =
  'Accounts are not available yet — no authentication service is connected to this build. Nothing was submitted.';

function notConfigured(): AuthResult {
  return { ok: false, code: 'NOT_CONFIGURED', message: NOT_CONFIGURED_MESSAGE };
}

/** Maps a non-2xx response to a stable code the UI can act on. */
function codeForStatus(status: number): AuthErrorCode {
  if (status === 400 || status === 422) return 'WEAK_PASSWORD';
  if (status === 401 || status === 403) return 'INVALID_CREDENTIALS';
  if (status === 409) return 'EMAIL_IN_USE';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'SERVER';
  return 'UNKNOWN';
}

const MESSAGES: Record<AuthErrorCode, string> = {
  NOT_CONFIGURED: NOT_CONFIGURED_MESSAGE,
  INVALID_CREDENTIALS: 'That email and password combination was not recognised.',
  EMAIL_IN_USE: 'An account already exists for that email address.',
  WEAK_PASSWORD: 'That password does not meet the requirements.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  NETWORK: 'Could not reach the authentication service. Check your connection.',
  SERVER: 'The authentication service reported an error. Please try again.',
  UNKNOWN: 'Something went wrong. Please try again.',
};

/** Backend user → frontend AuthUser (name shown as fullName). */
export function toAuthUser(user: BackendMe): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.name,
    name: user.name,
    role: user.role,
  };
}

function unwrapUser(data: unknown): BackendMe | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (typeof record.id === 'string' && typeof record.email === 'string') {
    return data as BackendMe;
  }
  if ('user' in record) return unwrapUser(record.user);
  return null;
}

function failureFrom(err: unknown): AuthResult {
  if (err instanceof ApiError) {
    if (err.code === 'NOT_CONFIGURED') return notConfigured();
    if (err.code === 'NETWORK' || err.code === 'TIMEOUT') {
      return { ok: false, code: 'NETWORK', message: MESSAGES.NETWORK };
    }
    if (err.status !== undefined) {
      const code = codeForStatus(err.status);
      return { ok: false, code, message: err.message || MESSAGES[code] };
    }
  }
  return { ok: false, code: 'SERVER', message: MESSAGES.SERVER };
}

/* ------------------------------------------------------------------ */
/* In-memory session cache (the cookie is the durable store)           */
/* ------------------------------------------------------------------ */

let currentUser: AuthUser | null = null;
let authResolved = false;
let currentUserPromise: Promise<AuthUser | null> | null = null;
const authListeners = new Set<() => void>();

function notifyAuthChanged(): void {
  authListeners.forEach((fn) => fn());
}

function setCurrentUser(user: AuthUser | null, resolved = true): void {
  currentUser = user;
  if (resolved) authResolved = true;
  notifyAuthChanged();
}

function subscribeAuth(listener: () => void): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

/** React hook synced with the backend-confirmed auth session. */
export function useAuthUser(): { user: AuthUser | null; resolved: boolean } {
  const user = useSyncExternalStore(subscribeAuth, () => currentUser);
  const resolved = useSyncExternalStore(subscribeAuth, () => authResolved);
  return { user, resolved };
}

/** The last user the backend confirmed, or null. Synchronous getter. */
export function getCurrentUser(): AuthUser | null {
  return currentUser;
}

if (typeof window !== 'undefined') {
  // Any authenticated call answering 401 means the cookie session is
  // gone (expired/revoked) — drop the cached identity immediately.
  window.addEventListener(SESSION_EXPIRED_EVENT, () => {
    setCurrentUser(null, true);
  });
}

/**
 * Restore the signed-in user from the backend session cookie
 * (`GET /api/me`). Resolves `null` when signed out or unconfigured;
 * rejects on network/server failure so callers don't mistake an
 * outage for “signed out”.
 */
export async function fetchCurrentUser(): Promise<AuthUser | null> {
  if (!apiConfig.isConfigured) {
    setCurrentUser(null, true);
    return null;
  }
  if (!currentUserPromise) {
    currentUserPromise = backendMe()
      .then((me) => {
        const next = me ? toAuthUser(me) : null;
        setCurrentUser(next, true);
        return next;
      })
      .catch((err) => {
        // Ensure UI forms (e.g. draft loading/saving) never freeze waiting on /api/me.
        authResolved = true;
        notifyAuthChanged();
        throw err;
      })
      .finally(() => {
        currentUserPromise = null;
      });
  }
  return currentUserPromise;
}

/** End the backend session and clear the local cache. */
export async function signOut(): Promise<void> {
  try {
    if (apiConfig.isConfigured) await backendLogout();
  } catch {
    // Local state is cleared either way; a failed logout call must not
    // strand the UI in a signed-in state.
  } finally {
    setCurrentUser(null, true);
  }
}

/**
 * Attempts a sign-in against the backend. With no backend configured
 * this always resolves to `NOT_CONFIGURED` — it never fabricates a
 * session. The `remember` flag has no backend equivalent (the session
 * cookie governs persistence) and is accepted for form compatibility.
 */
export async function signIn(payload: SignInPayload): Promise<AuthResult> {
  if (!apiConfig.isConfigured) return notConfigured();
  try {
    const user = unwrapUser(await backendLogin(payload.email, payload.password));
    if (!user) return { ok: false, code: 'SERVER', message: MESSAGES.SERVER };
    const authUser = toAuthUser(user);
    setCurrentUser(authUser, true);
    return { ok: true, user: authUser };
  } catch (err) {
    return failureFrom(err);
  }
}

/**
 * Attempts a sign-up against the backend (creates a contributor
 * account). With no backend configured this always resolves to
 * `NOT_CONFIGURED` — no account is created. The backend enforces its
 * own password rules (10–128 chars); the form's `acceptedTerms` gate
 * stays client-side.
 */
export async function signUp(payload: SignUpPayload): Promise<AuthResult> {
  if (!apiConfig.isConfigured) return notConfigured();
  try {
    const user = unwrapUser(
      await backendSignup({ name: payload.fullName, email: payload.email, password: payload.password }),
    );
    if (!user) return { ok: false, code: 'SERVER', message: MESSAGES.SERVER };
    const authUser = toAuthUser(user);
    setCurrentUser(authUser, true);
    return { ok: true, user: authUser };
  } catch (err) {
    return failureFrom(err);
  }
}
