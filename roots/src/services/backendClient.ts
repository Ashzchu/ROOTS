/**
 * Central client for the existing ROOTS backend (FastAPI) — the single
 * place that knows the backend's paths, verbs and cookie-session auth.
 *
 * Provenance (see BACKEND_INTEGRATION.md §2/§9): the backend's own
 * browser client (`integration/roots-api.mjs`, method names), its
 * service-worker route list, and one literal href (`/api/programmer/
 * backup.sql`) evidence the routes below. Paths marked [guess] are
 * REST-conventional inferences from those method names and MUST be
 * verified against the backend OpenAPI spec when provided — the method
 * names and payload shapes themselves are evidenced.
 *
 * Auth: the backend uses cookie sessions. Every request therefore sends
 * `credentials: 'include'`; there is no bearer-token storage. A 401 from
 * an authenticated endpoint clears the frontend's session state via the
 * `roots-session-expired` window event (listened to in authService).
 *
 * Failures are never hidden: a configured-but-failing backend surfaces
 * as an `ApiError`. With no backend configured, `VITE_API_BASE_URL`
 * unset, calls reject with `NOT_CONFIGURED` (via apiClient).
 */

import { apiFetch, apiJson, ApiError } from './apiClient';
import type {
  BackendAnalysis,
  BackendBackupResult,
  BackendContributionDetail,
  BackendContributionInput,
  BackendContributionsPage,
  BackendContributionsParams,
  BackendCreateUserInput,
  BackendDbStatus,
  BackendDecisionInput,
  BackendHealth,
  BackendItemDetail,
  BackendItemsPage,
  BackendItemsParams,
  BackendLensResult,
  BackendMe,
  BackendPlace,
  BackendReportInput,
  BackendRequestTicket,
  BackendResolveInput,
  BackendStoryGraph,
  BackendStoryVersion,
  BackendUser,
} from './backendTypes';

const JSON_HEADERS = { 'Content-Type': 'application/json' } as const;

/** Window event authService uses to drop stale session state on 401. */
export const SESSION_EXPIRED_EVENT = 'roots-session-expired';

function notifySessionExpired(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
}

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== false) {
      query.set(key, String(value));
    }
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

async function authedJson<T>(path: string, init: Parameters<typeof apiJson>[1] = {}): Promise<T> {
  try {
    return await apiJson<T>(path, { credentials: 'include', ...init });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) notifySessionExpired();
    throw err;
  }
}

async function authedFetch(path: string, init: Parameters<typeof apiFetch>[1] = {}): Promise<Response> {
  try {
    return await apiFetch(path, { credentials: 'include', ...init });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) notifySessionExpired();
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Session / identity — [guess] paths, evidenced cookie mechanism      */
/* ------------------------------------------------------------------ */

/** Current signed-in user, or null when signed out (401). Other failures throw. */
export async function backendMe(): Promise<BackendMe | null> {
  try {
    return await apiJson<BackendMe>('/api/me', { credentials: 'include' });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export async function backendLogin(email: string, password: string): Promise<BackendMe> {
  return authedJson<BackendMe>('/api/auth/login', {
    method: 'POST',
    headers: JSON_HEADERS,
    json: { email, password },
  });
}

export async function backendSignup(input: {
  name: string;
  email: string;
  password: string;
}): Promise<BackendMe> {
  return authedJson<BackendMe>('/api/auth/signup', {
    method: 'POST',
    headers: JSON_HEADERS,
    json: input,
  });
}

export async function backendLogout(): Promise<void> {
  await authedFetch('/api/auth/logout', { method: 'POST', headers: JSON_HEADERS });
}

/* ------------------------------------------------------------------ */
/* Public directory — [sw] evidenced routes                            */
/* ------------------------------------------------------------------ */

export async function backendHealth(): Promise<BackendHealth> {
  return apiJson<BackendHealth>('/api/health', { credentials: 'include' });
}

export async function backendPlaces(): Promise<BackendPlace[]> {
  return apiJson<BackendPlace[]>('/api/places', { credentials: 'include' });
}

export async function backendCategories(): Promise<string[]> {
  return apiJson<string[]>('/api/categories', { credentials: 'include' });
}

export async function backendLanguages(): Promise<string[]> {
  return apiJson<string[]>('/api/languages', { credentials: 'include' });
}

export async function backendItems(params: BackendItemsParams = {}): Promise<BackendItemsPage> {
  return apiJson<BackendItemsPage>(`/api/items${toQuery({ ...params })}`, {
    credentials: 'include',
  });
}

export async function backendItem(id: string): Promise<BackendItemDetail> {
  return apiJson<BackendItemDetail>(`/api/items/${encodeURIComponent(id)}`, {
    credentials: 'include',
  });
}

export async function backendStoryGraph(id: string): Promise<BackendStoryGraph> {
  return apiJson<BackendStoryGraph>(`/api/items/${encodeURIComponent(id)}/graph`, {
    credentials: 'include',
  });
}

export async function backendStoryVersions(id: string): Promise<BackendStoryVersion[]> {
  return apiJson<BackendStoryVersion[]>(`/api/items/${encodeURIComponent(id)}/versions`, {
    credentials: 'include',
  });
}

/**
 * Boundary geometry endpoint [sw]. Its payload shape is defined by the
 * backend's not-yet-provided `world-map.mjs`, so this returns `unknown`
 * until that client (or the OpenAPI spec) is supplied — the React atlas
 * keeps drawing its static GeoJSON meanwhile.
 */
export async function backendMapGeoJson(): Promise<unknown> {
  return apiJson<unknown>('/api/map.geojson', { credentials: 'include' });
}

/** Record a story view [ui: api.view] — path [guess]. */
export async function backendRecordView(storyId: string): Promise<void> {
  await authedFetch(`/api/items/${encodeURIComponent(storyId)}/view`, {
    method: 'POST',
    headers: JSON_HEADERS,
  });
}

/** Report a public account [ui: api.report] — path [guess]. */
export async function backendReport(accountId: string, input: BackendReportInput): Promise<void> {
  await authedFetch(`/api/accounts/${encodeURIComponent(accountId)}/report`, {
    method: 'POST',
    headers: JSON_HEADERS,
    json: input,
  });
}

/* ------------------------------------------------------------------ */
/* Contributions & review — methods [ui], paths/verbs partly [guess]   */
/* ------------------------------------------------------------------ */

/** Submit a new account for review [ui: api.submit]. Response: created contribution [guess shape]. */
export async function backendSubmitContribution(
  input: BackendContributionInput,
): Promise<BackendContributionDetail> {
  return authedJson<BackendContributionDetail>('/api/contributions', {
    method: 'POST',
    headers: JSON_HEADERS,
    json: input,
  });
}

/** The signed-in contributor's submissions [ui: api.mine]. */
export async function backendMyContributions(
  params: BackendContributionsParams = {},
): Promise<BackendContributionsPage> {
  return authedJson<BackendContributionsPage>(`/api/contributions/mine${toQuery({ ...params })}`);
}

/** Steward review queue [ui: api.queue]. */
export async function backendContributionQueue(
  params: BackendContributionsParams = {},
): Promise<BackendContributionsPage> {
  return authedJson<BackendContributionsPage>(`/api/contributions/queue${toQuery({ ...params })}`);
}

/** One contribution with review history + analysis [ui: api.contribution]. */
export async function backendContribution(id: string): Promise<BackendContributionDetail> {
  return authedJson<BackendContributionDetail>(`/api/contributions/${encodeURIComponent(id)}`);
}

/** Replace own submission and resubmit for review [ui: api.replace]. */
export async function backendReplaceContribution(
  id: string,
  input: BackendContributionInput,
): Promise<BackendContributionDetail> {
  return authedJson<BackendContributionDetail>(`/api/contributions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    json: input,
  });
}

/** Withdraw own submission permanently [ui: api.withdraw]. */
export async function backendWithdrawContribution(id: string): Promise<void> {
  await authedFetch(`/api/contributions/${encodeURIComponent(id)}/withdraw`, {
    method: 'POST',
    headers: JSON_HEADERS,
  });
}

/** Steward decision: approve/reject/request_changes/restrict [ui: api.decide]. */
export async function backendDecideContribution(
  id: string,
  input: BackendDecisionInput,
): Promise<void> {
  await authedFetch(`/api/contributions/${encodeURIComponent(id)}/decide`, {
    method: 'POST',
    headers: JSON_HEADERS,
    json: input,
  });
}

/** “Check for similar stories” without submitting [ui: api.analyze]. */
export async function backendAnalyzeContribution(
  input: BackendContributionInput,
): Promise<BackendAnalysis> {
  return authedJson<BackendAnalysis>('/api/contributions/analyze', {
    method: 'POST',
    headers: JSON_HEADERS,
    json: input,
  });
}

/* ------------------------------------------------------------------ */
/* Correction/removal requests — [guess] paths                         */
/* ------------------------------------------------------------------ */

export async function backendMyRequests(): Promise<BackendRequestTicket[]> {
  return authedJson<BackendRequestTicket[]>('/api/requests/mine');
}

export async function backendRequests(): Promise<BackendRequestTicket[]> {
  return authedJson<BackendRequestTicket[]>('/api/requests');
}

export async function backendResolveRequest(id: string, input: BackendResolveInput): Promise<void> {
  await authedFetch(`/api/requests/${encodeURIComponent(id)}/resolve`, {
    method: 'POST',
    headers: JSON_HEADERS,
    json: input,
  });
}

/* ------------------------------------------------------------------ */
/* Witness Lens — [guess] paths                                        */
/* ------------------------------------------------------------------ */

/** Simulate excluding source groups for one published story [ui: api.lens]. */
export async function backendLens(
  storyId: string,
  excludedGroupIds: string[],
  includePending: boolean,
): Promise<BackendLensResult> {
  return authedJson<BackendLensResult>(`/api/items/${encodeURIComponent(storyId)}/lens`, {
    method: 'POST',
    headers: JSON_HEADERS,
    json: { excludedGroups: excludedGroupIds, includePending },
  });
}

/** Mark a story corroborated after Lens review [ui: api.corroborate]. */
export async function backendCorroborate(storyId: string): Promise<void> {
  await authedFetch(`/api/items/${encodeURIComponent(storyId)}/corroborate`, {
    method: 'POST',
    headers: JSON_HEADERS,
  });
}

/* ------------------------------------------------------------------ */
/* Programmer console — backup.sql [ui literal], rest [guess]          */
/* ------------------------------------------------------------------ */

export async function backendDbStatus(): Promise<BackendDbStatus> {
  return authedJson<BackendDbStatus>('/api/programmer/status');
}

export async function backendUsers(): Promise<BackendUser[]> {
  return authedJson<BackendUser[]>('/api/programmer/users');
}

export async function backendCreateUser(input: BackendCreateUserInput): Promise<BackendUser> {
  return authedJson<BackendUser>('/api/programmer/users', {
    method: 'POST',
    headers: JSON_HEADERS,
    json: input,
  });
}

export async function backendBackup(): Promise<BackendBackupResult> {
  return authedJson<BackendBackupResult>('/api/programmer/backup', {
    method: 'POST',
    headers: JSON_HEADERS,
  });
}

/** Evidenced literal download route [ui: workspace.js href]. */
export const BACKEND_BACKUP_SQL_PATH = '/api/programmer/backup.sql';
