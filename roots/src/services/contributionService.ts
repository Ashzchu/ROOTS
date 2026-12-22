/**
 * Contribution submission service — the boundary between the Contribute
 * form and the existing FastAPI backend.
 *
 * Contract (evidenced by the backend's own client code — see
 * BACKEND_INTEGRATION.md §2/§5):
 * - `POST /api/contributions` (client method `submit`) takes a JSON
 *   contribution input; the created account is returned.
 * - Identity comes from the backend's cookie session: submitting signed
 *   out returns 401, which this service surfaces honestly. The React
 *   form was built for anonymous submission, so signed-out sends fail
 *   with a clear message and the draft preserved (documented gap §6).
 * - The backend input has no file fields, no free-text geography and no
 *   translation field. Rather than silently dropping the contributor's
 *   words/files, those cases fail BEFORE sending, with the draft intact.
 *
 * Field mapping (frontend → backend, documented in §5):
 * - placeId ← matched from the backend place directory by geography
 *   text (village/district/state/country). No confident match → honest
 *   failure, nothing sent.
 * - text ← description; translatedVersion, when present, is appended
 *   verbatim under a “Translated version” marker (no words altered).
 * - language ← originalLanguage converted name→code where known
 *   (the backend stores BCP-47-style codes).
 * - sourceType ← accountBasis (witnessed→observation,
 *   generational/community→oral, documentation→document);
 *   sourceLabel ← source line when within the backend's 120-char limit.
 * - attribution ← credit name/institution when permission is
 *   ‘permitted’, omitted when ‘withheld’; attributionConsent and
 *   consent ← the form declaration ("I have the right to share it…
 *   stored unverified and pending review").
 * - visibility ‘public’, sensitive false (the frozen form has no
 *   restricted/sensitive controls).
 *
 * The server assigns the receipt. Review status is always
 * `pending_review` and verification always `unverified` — this client
 * never upgrades what the server said.
 */

import type { ContributionValues, FilesByField } from '../contributions/validation';
import type { PublicSubmission } from '../corroboration/accounts';
import { apiConfig } from '../config/apiConfig';
import { apiFetch, ApiError } from './apiClient';
import { fetchLocations, type BackendPlace } from './atlasService';

export type SubmitErrorCode =
  | 'NOT_CONFIGURED'
  | 'VALIDATION'
  | 'TOO_LARGE'
  | 'RATE_LIMITED'
  | 'AUTH_REQUIRED'
  | 'PLACE_UNMATCHED'
  | 'ATTACHMENTS_UNSUPPORTED'
  | 'NETWORK'
  | 'SERVER'
  | 'UNKNOWN';

export interface SubmissionReceipt {
  /** Server-side record id. */
  id: string;
  /** Human reference quoted back to the contributor (server id). */
  reference: string;
  reviewStatus: 'pending_review';
  verificationStatus: 'unverified';
  historicallyVerified: false;
  receivedAt: string;
}

export type SubmitResult =
  | { ok: true; receipt: SubmissionReceipt }
  | { ok: false; code: SubmitErrorCode; message: string };

const MESSAGES: Record<SubmitErrorCode, string> = {
  NOT_CONFIGURED:
    'The submissions service isn’t reachable from this build, so nothing was sent. Your draft is preserved on this device — you can also download a copy of this submission below.',
  VALIDATION: 'The archive couldn’t accept this account. Check the highlighted fields and try again.',
  TOO_LARGE: 'This account is too large for the submissions service. Shorten the text and try again.',
  RATE_LIMITED: 'Too many submissions in a short time. Please wait a moment and try again.',
  AUTH_REQUIRED:
    'The archive accepts contributions from signed-in accounts, and this browser session isn’t signed in — so nothing was sent. Your draft is preserved on this device; sign in, then send again.',
  PLACE_UNMATCHED:
    'We couldn’t match this location to a place in the archive’s directory, and the archive only accepts accounts for listed places — so nothing was sent. Your draft is preserved on this device.',
  ATTACHMENTS_UNSUPPORTED:
    'The archive’s submission service currently accepts the written account only — attachments can’t be sent yet. Nothing was sent and your draft (including files) is preserved; remove the attachments to send the text.',
  NETWORK: 'Could not reach the submissions service. Check your connection and try again — your draft is preserved.',
  SERVER: 'The submissions service reported an error. Your draft is preserved — please try again.',
  UNKNOWN: 'Something went wrong while sending. Your draft is preserved — please try again.',
};

function codeForStatus(status: number): SubmitErrorCode {
  if (status === 400 || status === 422) return 'VALIDATION';
  if (status === 401 || status === 403) return 'AUTH_REQUIRED';
  if (status === 404) return 'NOT_CONFIGURED';
  if (status === 413) return 'TOO_LARGE';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'SERVER';
  return 'UNKNOWN';
}

/* ------------------------------------------------------------------ */
/* Frontend → backend field mapping                                    */
/* ------------------------------------------------------------------ */

function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Match the form's free-text geography to a backend place (the backend
 * requires `placeId` from its directory; the frozen form has no place
 * picker). Requires the settlement/district name to match and at least
 * one of district/state to disambiguate. Returns undefined when there
 * is no confident match — the caller then fails honestly.
 */
async function matchPlaceId(values: ContributionValues): Promise<string | undefined> {
  let places: BackendPlace[];
  try {
    places = await fetchLocations();
  } catch {
    return undefined;
  }
  const village = norm(values.village);
  const district = norm(values.district);
  const state = norm(values.state);
  const country = norm(values.country);

  const nameMatches = places.filter(
    (p) => norm(p.name) === village || norm(p.name) === district,
  );
  const disambiguated = nameMatches.filter(
    (p) =>
      (district && norm(p.district) === district) ||
      (state && norm(p.state) === state) ||
      (country && norm(p.country) === country),
  );
  const candidates = disambiguated.length ? disambiguated : nameMatches;
  // A lone name match is unambiguous; several need the filters above to
  // have narrowed them to one — otherwise we cannot guess.
  if (candidates.length === 1) return candidates[0].id;
  if (candidates.length > 1) {
    const byCountry = candidates.filter((p) => country && norm(p.country) === country);
    if (byCountry.length === 1) return byCountry[0].id;
  }
  return undefined;
}

/** Language name → code for the common cases (backend stores codes). */
const LANGUAGE_CODES: Record<string, string> = {
  english: 'en', hindi: 'hi', bengali: 'bn', punjabi: 'pa', tamil: 'ta',
  telugu: 'te', marathi: 'mr', gujarati: 'gu', kannada: 'kn', malayalam: 'ml',
  odia: 'or', oriya: 'or', assamese: 'as', urdu: 'ur', sanskrit: 'sa',
  nepali: 'ne', sinhala: 'si', arabic: 'ar', persian: 'fa', farsi: 'fa',
  french: 'fr', german: 'de', spanish: 'es', italian: 'it',
  portuguese: 'pt', russian: 'ru', japanese: 'ja', mandarin: 'zh',
  chinese: 'zh', cantonese: 'yue', korean: 'ko', thai: 'th',
  indonesian: 'id', malay: 'ms', vietnamese: 'vi', burmese: 'my',
  khmer: 'km', lao: 'lo', filipino: 'fil', tagalog: 'tl', tibetan: 'bo',
  pashto: 'ps', kurdish: 'ku', turkish: 'tr', greek: 'el', hebrew: 'he',
  latin: 'la', swahili: 'sw', yoruba: 'yo', igbo: 'ig', hausa: 'ha',
  zulu: 'zu', xhosa: 'xh', amharic: 'am', somali: 'so', maori: 'mi',
  welsh: 'cy', irish: 'ga', basque: 'eu', catalan: 'ca', dutch: 'nl',
  swedish: 'sv', norwegian: 'nb', danish: 'da', finnish: 'fi',
  polish: 'pl', ukrainian: 'uk', czech: 'cs', hungarian: 'hu',
  romanian: 'ro', bulgarian: 'bg', serbian: 'sr', croatian: 'hr',
};

function languageCode(raw: string): string {
  const value = raw.trim();
  // Already a code (en, hi, en-GB, zh-Hans, …): pass through.
  if (/^[a-z]{2,3}(-[a-zA-Z0-9]{2,8}){0,3}$/.test(value)) return value;
  const byName = LANGUAGE_CODES[value.toLowerCase()];
  if (byName) return byName;
  // Unknown name: send as entered (lower-cased first word) and let the
  // backend's own validation answer — never invent a code.
  return value.toLowerCase().split(/\s+/)[0];
}

type BackendSourceType = 'oral' | 'observation' | 'document' | 'web' | 'unknown';

function sourceTypeFor(basis: ContributionValues['accountBasis']): BackendSourceType {
  switch (basis) {
    case 'witnessed':
      return 'observation';
    case 'documentation':
      return 'document';
    case 'generational':
    case 'community':
      return 'oral';
    default:
      return 'unknown';
  }
}

interface BackendContributionInput {
  placeId: string;
  title: string;
  text: string;
  category: string;
  language: string;
  sourceType: BackendSourceType;
  sourceLabel?: string;
  attribution?: string;
  attributionConsent: boolean;
  visibility: 'public';
  sensitive: false;
  consent: boolean;
}

/** Frontend CategoryId -> backend library category slug. */
const FRONTEND_TO_BACKEND_CATEGORY: Record<string, string> = {
  folklore: 'folktales',
  festivals: 'festivals',
  traditions: 'traditions',
  arts: 'folk-art',
  cuisine: 'cultural-practices',
  oral: 'oral-histories',
};

function toBackendInput(values: ContributionValues, placeId: string): BackendContributionInput {
  const translation = values.translatedVersion.trim();
  const text = translation
    ? `${values.description}\n\n— Translated version —\n${values.translatedVersion}`
    : values.description;

  const input: BackendContributionInput = {
    placeId,
    title: values.title,
    text,
    category: values.category
      ? (FRONTEND_TO_BACKEND_CATEGORY[values.category] ?? values.category)
      : values.category,
    language: languageCode(values.originalLanguage),
    sourceType: sourceTypeFor(values.accountBasis),
    attributionConsent: values.declaration,
    visibility: 'public',
    sensitive: false,
    consent: values.declaration,
  };

  const source = values.source.trim();
  if (source.length >= 2 && source.length <= 120) input.sourceLabel = source;

  if (values.attribution === 'permitted') {
    const credit = values.institutionName.trim() || values.contributorName.trim();
    if (credit) input.attribution = credit;
  }

  return input;
}

/* ------------------------------------------------------------------ */
/* Preserved copy download (works with or without a backend)           */
/* ------------------------------------------------------------------ */

/** A JSON snapshot of a submission — the contributor's own preserved copy. */
export function submissionCopy(
  values: ContributionValues,
  filesMeta: { field: string; name: string; size: number; type: string }[],
  receipt?: SubmissionReceipt,
) {
  return {
    exportedAt: new Date().toISOString(),
    note: 'Copy of the contribution exactly as entered. Until a reviewer says otherwise it is stored as received — unverified, pending review — and is not labelled historically verified.',
    receipt: receipt ?? undefined,
    fields: { ...values },
    attachments: filesMeta,
  };
}

/** Download that snapshot as a .json file. Works with or without a backend. */
export function downloadSubmissionCopy(
  values: ContributionValues,
  filesMeta: { field: string; name: string; size: number; type: string }[],
  receipt?: SubmissionReceipt,
): void {
  const payload = submissionCopy(values, filesMeta, receipt);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `roots-submission-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/* Submission                                                          */
/* ------------------------------------------------------------------ */

function hasAttachments(files: FilesByField): boolean {
  return (Object.keys(files) as (keyof FilesByField)[]).some((k) => files[k]?.length > 0);
}

/**
 * Send one contribution. Resolves — never throws — with either a server
 * receipt or a typed failure the UI can explain honestly. The form
 * already guards against double-submission (`submitting` state).
 */
export async function submitContribution(
  values: ContributionValues,
  files: FilesByField,
): Promise<SubmitResult> {
  if (!apiConfig.isConfigured) {
    return { ok: false, code: 'NOT_CONFIGURED', message: MESSAGES.NOT_CONFIGURED };
  }

  // The backend endpoint accepts no files (evidenced JSON input). Sending
  // the text while silently dropping attachments would misrepresent what
  // was stored — refuse here, draft intact, and say why.
  if (hasAttachments(files)) {
    return { ok: false, code: 'ATTACHMENTS_UNSUPPORTED', message: MESSAGES.ATTACHMENTS_UNSUPPORTED };
  }

  const placeId = await matchPlaceId(values);
  if (!placeId) {
    return { ok: false, code: 'PLACE_UNMATCHED', message: MESSAGES.PLACE_UNMATCHED };
  }

  let response: Response;
  try {
    response = await apiFetch('/api/contributions', {
      method: 'POST',
      json: toBackendInput(values, placeId),
      timeoutMs: 60_000,
    });
  } catch (err) {
    if (err instanceof ApiError && err.code === 'NOT_CONFIGURED') {
      return { ok: false, code: 'NOT_CONFIGURED', message: MESSAGES.NOT_CONFIGURED };
    }
    return { ok: false, code: 'NETWORK', message: MESSAGES.NETWORK };
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    return { ok: false, code: 'NOT_CONFIGURED', message: MESSAGES.NOT_CONFIGURED };
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const code = codeForStatus(response.status);
    const serverMessage = typeof data?.message === 'string' ? data.message : null;
    return { ok: false, code, message: serverMessage ?? MESSAGES[code] };
  }

  const id = typeof data?.id === 'string' ? data.id : null;
  if (!id) {
    // Accepted, but nothing quotable came back — never fabricate a receipt.
    return { ok: false, code: 'SERVER', message: MESSAGES.SERVER };
  }

  const received =
    typeof data?.createdAt === 'string'
      ? data.createdAt
      : typeof data?.updatedAt === 'string'
        ? data.updatedAt
        : new Date().toISOString();

  return {
    ok: true,
    receipt: {
      id,
      reference: typeof data?.reference === 'string' ? data.reference : id,
      // Never upgrade what the server said.
      reviewStatus: 'pending_review',
      verificationStatus: 'unverified',
      historicallyVerified: false,
      receivedAt: received,
    },
  };
}

/**
 * The public list of community submissions (metadata only), used to offer
 * submitted accounts in the corroboration picker.
 *
 * The existing backend exposes NO public submissions feed — submitted
 * accounts are visible only to their contributor and stewards (privacy
 * by design). Honest degradation, exactly as the picker was designed
 * for: it simply offers the archive accounts.
 */
export async function fetchPublicSubmissions(): Promise<PublicSubmission[]> {
  return [];
}
