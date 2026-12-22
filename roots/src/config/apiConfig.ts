/**
 * Centralized backend configuration — the single place the frontend learns
 * where its API lives.
 *
 * The base URL comes from the `VITE_API_BASE_URL` environment variable
 * (see `.env.example`). When it is unset the app runs in "no backend"
 * mode: read features serve the bundled mock data in `src/mock/`, and
 * write features (sign-in/up, contributing, corroboration) report honestly
 * that no service is connected — they never fake success.
 *
 * There are no hardcoded backend URLs anywhere else in the codebase; every
 * service builds its URLs through `apiUrl()` from here.
 */

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL;
const configuredBaseUrl = typeof rawBaseUrl === 'string' ? rawBaseUrl.trim() : '';

export const apiConfig = {
  /** Backend base URL without a trailing slash. Use "/" for the current origin. */
  baseUrl: configuredBaseUrl.replace(/\/+$/, ''),

  /** True when a backend has been configured via the environment. */
  get isConfigured(): boolean {
    return configuredBaseUrl === '/' || this.baseUrl.length > 0;
  },

  /** Default per-request timeout. Individual services may override or omit. */
  timeoutMs: 15_000,

  /**
   * Credential mode for API requests. `'include'` supports secure-session-
   * cookie backends; bearer-token backends work too — register a token
   * provider with `setAccessTokenProvider` and the API client attaches
   * `Authorization: Bearer …` automatically.
   */
  credentials: 'include' as RequestCredentials,
} as const;

/** Join an API path (replaceable placeholder route) onto the configured base. */
export function apiUrl(path: string): string {
  return `${apiConfig.baseUrl}/${path.replace(/^\/+/, '')}`;
}

/* ------------------------------------------------------------------ */
/* Optional bearer-token hook (placeholder for token-based backends)   */
/* ------------------------------------------------------------------ */

type AccessTokenProvider = () => string | null;

let accessTokenProvider: AccessTokenProvider | null = null;

/**
 * Register a function that returns the current access token (or `null` when
 * signed out). The API client calls it on every request. Leave unset for
 * cookie-session backends.
 */
export function setAccessTokenProvider(provider: AccessTokenProvider | null): void {
  accessTokenProvider = provider;
}

export function getAccessToken(): string | null {
  return accessTokenProvider ? accessTokenProvider() : null;
}
