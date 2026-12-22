/**
 * Corroboration API client — the boundary between the Corroborate page
 * and the external backend.
 *
 * Reality check against the existing backend (see
 * BACKEND_INTEGRATION.md §6): the backend's automated analysis is a
 * SINGLE-account similarity check (`api.analyze` in its workspace: a
 * suggested category, review flags, and similar published stories via
 * a lexical/minilm encoder). It has NO multi-account comparison
 * endpoint, stores no analysis reports, and offers no LLM
 * classification. The Corroborate page's picker comparison therefore
 * cannot run against this backend without inventing results — so:
 *
 * - `fetchAIStatus()` reports from the backend health probe
 *   (`GET /api/health` → `{database, demo, encoder}`): the AI encoder
 *   counts as configured only when it is `minilm`.
 * - `runAnalysis()` honestly resolves `AI_NOT_CONFIGURED` with an
 *   explanation whenever asked — no canned or fabricated analysis,
 *   exactly as when no backend was configured.
 * - `fetchAnalyses()` / `fetchAnalysis()` resolve empty/null (the
 *   backend stores no analysis reports to list or fetch).
 *
 * `AI_NOT_CONFIGURED` means "no AI endpoint answered this request".
 * There is still no local/mock AI path.
 */

import type {
  AIStatus,
  AccountInput,
  AnalysisResult,
  AnalysisSummary,
} from '../corroboration/types';
import { apiConfig } from '../config/apiConfig';
import { backendHealth } from './backendClient';

export type CorroborationErrorCode =
  | 'AI_NOT_CONFIGURED'
  | 'AI_ERROR'
  | 'AI_TIMEOUT'
  | 'VALIDATION'
  | 'NETWORK'
  | 'UNKNOWN';

export type RunResult =
  | { ok: true; analysis: AnalysisResult }
  | { ok: false; code: CorroborationErrorCode; message: string };

const NOT_CONFIGURED_MESSAGE =
  'The corroboration service isn’t reachable from this build, so no AI comparison ran. Nothing was analysed or stored.';

const NO_MULTI_ACCOUNT_MESSAGE =
  'The connected archive checks a single new account against published stories (suggested category and similar stories) from its workspace — it offers no multi-account comparison, so no AI comparison ran here. Nothing was analysed or stored.';

/** Bounded reads: a service that never answers must surface as unreachable. */
const READ_TIMEOUT_MS = 10_000;

/**
 * Whether an AI endpoint is configured on the backend, and which model
 * would answer. Returns `null` when a configured service could not be
 * reached at all — callers must track "answer received" separately from
 * this value, so an unreachable service is never mistaken for a
 * still-loading check. With no backend configured at all, the AI is
 * simply reported as not configured.
 *
 * Mapping: the backend health probe reports its similarity `encoder`
 * (`minilm` | `lexical`). Only `minilm` counts as an AI encoder;
 * `lexical` is plain keyword matching, reported honestly as not
 * AI-configured (the model field then stays null).
 */
export async function fetchAIStatus(): Promise<AIStatus | null> {
  if (!apiConfig.isConfigured) {
    return { aiConfigured: false, model: null, baseHost: null };
  }
  try {
    const health = await withTimeout(backendHealth(), READ_TIMEOUT_MS);
    const aiConfigured = health.encoder === 'minilm';
    return {
      aiConfigured,
      model: aiConfigured ? health.encoder : null,
      baseHost: null,
    };
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('AI status check timed out.')), ms),
    ),
  ]);
}

/**
 * Previously stored analyses. The backend stores none (its analysis is
 * a transient workspace check), so this always resolves empty.
 */
export async function fetchAnalyses(): Promise<AnalysisSummary[]> {
  return [];
}

/** One stored analysis by id. The backend stores none — always null. */
export async function fetchAnalysis(_id: string): Promise<AnalysisResult | null> {
  return null;
}

/**
 * Run a multi-account AI comparison. The connected backend offers no
 * such endpoint (see header), so this never fabricates a result: it
 * resolves `AI_NOT_CONFIGURED` — with the unconfigured message when no
 * backend is set, and an explanation of the backend's actual
 * single-account check when one is.
 */
export async function runAnalysis(_accounts: AccountInput[]): Promise<RunResult> {
  if (!apiConfig.isConfigured) {
    return { ok: false, code: 'AI_NOT_CONFIGURED', message: NOT_CONFIGURED_MESSAGE };
  }
  return { ok: false, code: 'AI_NOT_CONFIGURED', message: NO_MULTI_ACCOUNT_MESSAGE };
}
