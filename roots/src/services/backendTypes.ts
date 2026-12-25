/**
 * Types for the existing ROOTS backend (FastAPI), transcribed from the
 * backend's own browser client code (`site.js`, `app.js`, `workspace.js`)
 * and its service-worker route list. Where the uploaded bundle does not
 * prove a field/path/verb, the member is optional and the uncertainty is
 * recorded in BACKEND_INTEGRATION.md §9 — nothing here invents capability.
 *
 * Evidence key: [sw] service-worker route · [ui] read by the backend's
 * own pages · [guess] inferred, must be verified against OpenAPI.
 */

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

export type BackendRole = 'contributor' | 'steward' | 'programmer';

/** A user row as the backend's own console renders it [ui]. */
export interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: BackendRole;
}

/** Payloads for programmer user creation [ui: createUser form]. */
export interface BackendCreateUserInput {
  name: string;
  email: string;
  password: string;
  role: 'contributor' | 'steward';
}

/** Session probe payload: `api.me()` resolves the user or 401s [ui]. */
export type BackendMe = BackendUser;

/* ------------------------------------------------------------------ */
/* Places, categories, languages                                       */
/* ------------------------------------------------------------------ */

/**
 * A settlement/place [ui: explore + archive pages].
 * Coordinates: the backend map positions places, but field names live
 * in the not-yet-provided `world-map.mjs` — optional/unconfirmed [guess].
 */
export interface BackendPlace {
  id: string;
  name: string;
  kind: string;
  fictional: boolean;
  district: string;
  state: string;
  country: string;
  summary: string;
  /** Accounts held at this place [ui]. */
  accounts: number;
  /** Distinct categories represented [ui]. */
  categoryCount: number;
  /** Stories (items) at this place [ui]. */
  count: number;
  /** True when the place has no published story yet [ui]. */
  gap: boolean;
  latitude?: number;
  longitude?: number;
}

/* ------------------------------------------------------------------ */
/* Stories (items) and accounts                                        */
/* ------------------------------------------------------------------ */

/** Support/evidence summary attached to stories [ui: support()]. */
export interface BackendSupport {
  status: string;
  accounts: number;
  supportingGroups?: number;
  declaredGroups?: number;
  unknownProvenance?: number;
  nearDuplicates?: number;
  disagreements?: number;
  references?: number;
}

/** One account (telling) inside a story detail [ui: reader]. */
export interface BackendAccount {
  id: string;
  language: string;
  sourceType: string;
  relation: string;
  title: string;
  text: string;
  attribution: string | null;
  evidenceUrl?: string | null;
  /** Where this telling is current (extra field, version accounts). */
  place?: string | null;
}

/** List entry from `GET /api/items` [ui: cards]. */
export interface BackendItemListItem {
  id: string;
  folio: string;
  category: string;
  title: string;
  excerpt: string;
  place: string;
  country: string;
  support: BackendSupport;
}

/** Story detail from `GET /api/items/:id` [ui: reader]. */
export interface BackendItemDetail {
  library?: { zone: string; type: string; reference: string | null } | null;
  id: string;
  folio: string;
  category: string;
  title: string;
  excerpt?: string;
  place: string;
  district: string;
  state: string;
  country: string;
  mapLabel?: string;
  locationPrecision?: 'district' | 'city' | 'nearby';
  latitude?: number | null;
  longitude?: number | null;
  /** Editorial contributor metadata (seed items); absent for community items. */
  contributors?: Array<{
    id: string; name: string; kind: string; place: string; credit: string; attribution: string;
  }>;
  language?: string;
  placeId: string;
  year: number;
  support: BackendSupport;
  accounts: BackendAccount[];
}

/** Paged envelope from `GET /api/items` [ui]. */
export interface BackendItemsPage {
  items: BackendItemListItem[];
  total: number;
  limit: number;
  offset: number;
}

/** Query params the backend's archive page sends [ui]. */
export interface BackendItemsParams {
  q?: string;
  category?: string;
  language?: string;
  country?: string;
  state?: string;
  district?: string;
  placeId?: string;
  trending?: boolean;
  checkout?: boolean;
  limit?: number;
  offset?: number;
}

/** Narrative graph from `GET /api/items/:id/graph` [sw]. */
export interface BackendStoryGraph {
  nodes: Array<{ id: string; type: string; storyId?: string; title?: string }>;
  edges: Array<{ source: string; type: string; target: string }>;
}

/** Publication-history entry from `GET /api/items/:id/versions` [sw]. */
export interface BackendStoryVersion {
  version: number;
  at: string;
  accountIds: string[];
  corroborated: boolean;
}

/** Health probe `GET /api/health` [ui: app.js]. */
export interface BackendHealth {
  database: string;
  demo: boolean;
  encoder: string;
}

/* ------------------------------------------------------------------ */
/* Contributions (review workflow)                                     */
/* ------------------------------------------------------------------ */

export type BackendSourceType =
  | 'oral'
  | 'observation'
  | 'document'
  | 'web'
  | 'unknown';

export type BackendVisibility = 'public' | 'restricted';

export type BackendContributionStatus =
  | 'pending'
  | 'request_changes'
  | 'approved'
  | 'restricted'
  | 'rejected'
  | string;

/**
 * Contribution input — the backend workspace form's payload [ui].
 * Empty fields are omitted by the backend's own client; booleans are
 * always sent. `storyId` attaches to an existing story at the place;
 * omitted means “new story”. `newStory` is set by the decide flow.
 */
export interface BackendContributionInput {
  placeId: string;
  storyId?: string;
  title: string;
  text: string;
  category?: string;
  language: string;
  sourceType: BackendSourceType;
  sourceLabel?: string;
  evidenceUrl?: string;
  attribution?: string;
  attributionConsent: boolean;
  visibility: BackendVisibility;
  sensitive: boolean;
  consent: boolean;
  newStory?: boolean;
}

/** One review-history entry on a contribution detail [ui]. */
export interface BackendReviewEntry {
  decision: string;
  at: string;
  reason: string;
}

/** Automated-analysis match candidate [ui: analysis()]. */
export interface BackendAnalysisMatch {
  storyId: string;
  title: string;
  similarity: number;
  nearDuplicate?: boolean;
}

/** Automated analysis attached to a contribution / returned by analyze [ui]. */
export interface BackendAnalysis {
  prediction: { category: string };
  flags: string[];
  candidates: BackendAnalysisMatch[];
  related: BackendAnalysisMatch[];
}

/** Contribution detail `api.contribution(id)` [ui: detail modal]. */
export interface BackendContributionDetail extends BackendAnalysis {
  id: string;
  status: BackendContributionStatus;
  visibility: BackendVisibility;
  language: string;
  title: string;
  text: string;
  category: string;
  sourceType: BackendSourceType;
  sourceLabel?: string | null;
  attribution?: string | null;
  evidenceUrl?: string | null;
  sensitive: boolean;
  consent: boolean;
  placeId: string;
  storyId?: string | null;
  updatedAt: string;
  createdAt?: string;
  reviews: BackendReviewEntry[];
}

/** Queue / “mine” list entry [ui: records()]. */
export interface BackendContributionListItem {
  id: string;
  status: BackendContributionStatus;
  title: string;
  placeId: string;
  language: string;
  updatedAt: string;
  createdAt?: string;
  category?: string;
  storyId?: string | null;
  sourceLabel?: string | null;
  attribution?: string | null;
  reason?: string | null;
  location?: {
    id: string;
    name: string;
    district: string;
    state: string;
    country: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
}

/** Paged envelope for contribution lists [ui: pager()]. */
export interface BackendContributionsPage {
  items: BackendContributionListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface BackendContributionsParams {
  status?: string;
  limit?: number;
  offset?: number;
}

/** Steward decision payload [ui: detail form]. */
export interface BackendDecisionInput {
  decision: 'approve' | 'reject' | 'request_changes' | 'restrict';
  reason: string;
  storyId?: string;
  relation?: 'supports' | 'disagrees';
  newStory?: boolean;
}

/** Correction/removal request ticket [ui: records()]. */
export interface BackendRequestTicket {
  id: string;
  kind: string;
  status: string;
  message: string;
  response?: string | null;
  createdAt: string;
  accountId: string;
}

/** Resolve-request payload [ui: ticket form]. */
export interface BackendResolveInput {
  decision: 'dismiss' | 'unpublish';
  reason: string;
}

/** Report payload for public accounts [ui: report()]. */
export interface BackendReportInput {
  kind: string;
  message: string;
}

/* ------------------------------------------------------------------ */
/* Witness Lens                                                        */
/* ------------------------------------------------------------------ */

export interface BackendLensGroup {
  id: string;
  label: string;
  accountIds: string[];
}

export interface BackendLensResult {
  groups: BackendLensGroup[];
  before: BackendSupport;
  after: BackendSupport;
}

/* ------------------------------------------------------------------ */
/* Programmer console                                                  */
/* ------------------------------------------------------------------ */

/** Database status from `api.status()` [ui: consolePanel]. */
export interface BackendDbStatus {
  provider: string;
  path?: string;
  databaseUrl?: string;
  bytes?: number;
  demo: boolean;
  tables: Record<string, number>;
}

/** Result of `api.backup()` [ui]. */
export interface BackendBackupResult {
  path: string;
}
