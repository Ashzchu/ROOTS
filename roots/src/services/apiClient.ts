import { apiConfig, apiUrl, getAccessToken } from '../config/apiConfig';

/**
 * The one HTTP client every service goes through: consistent base URL,
 * credentials/token handling, timeouts, and error shapes — so connecting
 * the external backend later means configuring `VITE_API_BASE_URL` (see
 * BACKEND_INTEGRATION.md), not editing components.
 *
 * Failures are never hidden: a configured-but-failing backend surfaces as
 * an `ApiError` for the calling service to present honestly. This client
 * contains no mock-data fallback.
 */

export type ApiErrorCode = 'NOT_CONFIGURED' | 'NETWORK' | 'TIMEOUT' | 'HTTP' | 'BAD_RESPONSE';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  /** HTTP status, when the failure came from a response. */
  readonly status?: number;

  constructor(code: ApiErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export interface ApiRequestInit extends Omit<RequestInit, 'body'> {
  /** JSON body, serialised automatically (unless `body` is also given). */
  json?: unknown;
  /** Raw body (e.g. FormData for uploads). Takes precedence over `json`. */
  body?: BodyInit | null;
  /**
   * Milliseconds before the request aborts. Defaults to
   * `apiConfig.timeoutMs`; pass `null` for no client-side timeout (the
   * server's own timeout then governs, as with AI analysis).
   */
  timeoutMs?: number | null;
}

function buildHeaders(init: ApiRequestInit): Headers {
  const headers = new Headers(init.headers);
  if (init.json !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

/**
 * Perform a request against the configured backend and return the raw
 * `Response` (for services that map statuses themselves). Throws
 * `ApiError` with code `NOT_CONFIGURED` when no backend is configured, or
 * `NETWORK`/`TIMEOUT` when the request could not be completed.
 */
export async function apiFetch(path: string, init: ApiRequestInit = {}): Promise<Response> {
  if (!apiConfig.isConfigured) {
    throw new ApiError('NOT_CONFIGURED', 'No backend is configured (VITE_API_BASE_URL is unset).');
  }

  const timeoutMs = init.timeoutMs === undefined ? apiConfig.timeoutMs : init.timeoutMs;
  const controller = timeoutMs === null ? null : new AbortController();
  const timer =
    controller && timeoutMs !== null
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    return await fetch(apiUrl(path), {
      method: init.method ?? 'GET',
      headers: buildHeaders(init),
      credentials: init.credentials ?? apiConfig.credentials,
      body: init.body ?? (init.json !== undefined ? JSON.stringify(init.json) : undefined),
      signal: controller?.signal ?? init.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('TIMEOUT', 'The request timed out.');
    }
    throw new ApiError('NETWORK', 'The request could not be completed.');
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

/**
 * Perform a request and parse the JSON body. Translates the ways a missing
 * or wrong backend answers into typed errors:
 * - HTML where JSON was expected (e.g. a static host's SPA fallback)
 *   → `NOT_CONFIGURED`;
 * - a non-2xx status → `HTTP` (carrying the status and, when the backend
 *   sends one, its `message`);
 * - an unparseable body → `BAD_RESPONSE`.
 */
export async function apiJson<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const response = await apiFetch(path, init);

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    throw new ApiError('NOT_CONFIGURED', 'The configured address did not answer as an API.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    let serverMessage: string | undefined;
    if (data !== null && typeof data === 'object') {
      const rec = data as { message?: unknown; detail?: unknown };
      if (typeof rec.message === 'string') {
        serverMessage = rec.message;
      } else if (typeof rec.detail === 'string') {
        serverMessage = rec.detail;
      } else if (Array.isArray(rec.detail) && rec.detail.length > 0) {
        const first = rec.detail[0] as { msg?: unknown; message?: unknown } | undefined;
        if (typeof first?.msg === 'string') serverMessage = first.msg;
        else if (typeof first?.message === 'string') serverMessage = first.message;
      }
    }
    throw new ApiError('HTTP', serverMessage ?? `Request failed (${response.status}).`, response.status);
  }

  if (data === null) {
    throw new ApiError('BAD_RESPONSE', 'The service returned an unreadable response.');
  }

  return data as T;
}

/** Convenience GET returning parsed JSON. */
export function apiGet<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  return apiJson<T>(path, { ...init, method: 'GET' });
}

/** Convenience POST returning parsed JSON. */
export function apiPost<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  return apiJson<T>(path, { ...init, method: 'POST' });
}
