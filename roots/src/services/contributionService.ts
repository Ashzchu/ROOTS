/**
 * Contribution submission service — the boundary between the Contribute
 * form and the existing FastAPI backend.
 *
 * The signed-in form submits its location and account in one request.
 * The server resolves existing places and holds new ones for review.
 * Attachments stay on the device because the API accepts JSON only.
 *
 * - text ← description; translatedVersion, when present, is appended
 *   verbatim under a “Translated version” marker (no words altered).
 * - language ← originalLanguage converted name→code where known
 *   (the backend stores BCP-47-style codes).
 * - sourceType ← accountBasis (witnessed→observation,
 *   generational/community→oral, documentation→document);
 *   sourceLabel ← source line up to 500 characters.
 * - attribution ← credit name/institution when permission is
 *   ‘permitted’, omitted when ‘withheld’; attributionConsent and
 *   consent ← the form declaration ("I have the right to share it…
 *   stored unverified and pending review").
 * - visibility ‘public’, sensitive false (the frozen form has no
 *   restricted/sensitive controls).
 *
 * The server assigns the receipt and decides whether to publish.
 */

import type { ContributionValues, FilesByField } from '../contributions/validation';
import type { PublicSubmission } from '../corroboration/accounts';
import { apiConfig } from '../config/apiConfig';
import { apiFetch, ApiError } from './apiClient';

export type SubmitErrorCode =
  | 'NOT_CONFIGURED'
  | 'VALIDATION'
  | 'TOO_LARGE'
  | 'RATE_LIMITED'
  | 'AUTH_REQUIRED'
  | 'ATTACHMENTS_UNSUPPORTED'
  | 'NETWORK'
  | 'SERVER'
  | 'UNKNOWN';

export interface SubmissionReceipt {
  /** Server-side record id. */
  id: string;
  /** Human reference quoted back to the contributor (server id). */
  reference: string;
  reviewStatus: 'pending_review' | 'published' | 'changes_requested';
  reason?: string;
  storyId?: string;
  duplicate?: boolean;
  verificationStatus: 'unverified';
  historicallyVerified: false;
  receivedAt: string;
}

export interface SubmitOptions {
  clientRequestId?: string;
  replaceId?: string;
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
  AUTH_REQUIRED: 'Sign in to send your account. Your draft will reopen after sign-in.',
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

/** Language name → code for the common cases (backend stores codes). */
const LANGUAGE_CODES: Record<string, string> = {
  quechua: 'qu', bhojpuri: 'bho', maithili: 'mai', konkani: 'kok',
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
  location: { mapId?: number; name: string; district: string; state: string; country: string };
  title: string;
  text: string;
  category: string;
  language: string;
  sourceType: BackendSourceType;
  sourceLabel?: string;
  evidenceUrl?: string;
  accountBasis: ContributionValues['accountBasis'];
  attribution?: string;
  attributionConsent: boolean;
  visibility: 'public';
  sensitive: false;
  consent: boolean;
  clientRequestId?: string;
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

function toBackendInput(
  values: ContributionValues,
  mapId?: number,
  clientRequestId?: string,
): BackendContributionInput {
  const translation = values.translatedVersion.trim();
  const text = translation
    ? `${values.description}\n\n— Translated version —\n${values.translatedVersion}`
    : values.description;

  const input: BackendContributionInput = {
    location: {
      name: values.village,
      mapId,
      district: values.district,
      state: values.state,
      country: values.country,
    },
    title: values.title,
    text,
    category: values.category
      ? (FRONTEND_TO_BACKEND_CATEGORY[values.category] ?? values.category)
      : values.category,
    language: languageCode(values.originalLanguage),
    sourceType: sourceTypeFor(values.accountBasis),
    accountBasis: values.accountBasis,
    attributionConsent: values.declaration,
    visibility: 'public',
    sensitive: false,
    consent: values.declaration,
    ...(clientRequestId ? { clientRequestId } : {}),
  };

  const source = values.source.trim();
  if (source.length >= 2 && source.length <= 500) input.sourceLabel = source;
  const reference = source.match(/https:\/\/[^\s<>]+/i)?.[0].replace(/[.,;)]+$/, '');
  if (reference) input.evidenceUrl = reference;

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
    note: 'Copy of the contribution as entered. Publication does not verify historical accuracy.',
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
  mapId?: number,
  options: SubmitOptions = {},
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

  const endpoint = options.replaceId
    ? `/api/contributions/${encodeURIComponent(options.replaceId)}`
    : '/api/contributions';
  const method = options.replaceId ? 'PATCH' : 'POST';

  let response: Response;
  try {
    response = await apiFetch(endpoint, {
      method,
      json: toBackendInput(values, mapId, options.clientRequestId),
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
    const serverMessage =
      (code === 'VALIDATION' || response.status === 409) && typeof data?.detail === 'string'
        ? data.detail
        : null;
    return { ok: false, code, message: serverMessage ?? MESSAGES[code] };
  }

  const id = typeof data?.id === 'string' ? data.id : null;
  const status = typeof data?.status === 'string' ? data.status : null;
  if (!id || !status) {
    // Accepted, but nothing quotable came back — never fabricate a receipt.
    return { ok: false, code: 'SERVER', message: MESSAGES.SERVER };
  }

  const received =
    typeof data?.createdAt === 'string'
      ? data.createdAt
      : typeof data?.updatedAt === 'string'
        ? data.updatedAt
        : new Date().toISOString();
  const reviews = Array.isArray(data?.reviews) ? data.reviews : [];
  const lastReview = reviews[reviews.length - 1];

  return {
    ok: true,
    receipt: {
      id,
      reference: typeof data?.reference === 'string' ? data.reference : id,
      // Never upgrade what the server said.
      reviewStatus: status === 'approved' ? 'published'
        : status === 'request_changes' ? 'changes_requested' : 'pending_review',
      reason: typeof lastReview?.reason === 'string' ? lastReview.reason : undefined,
      storyId: typeof data?.storyId === 'string' ? data.storyId : undefined,
      duplicate: Boolean(data?.duplicate),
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
