/**
 * User service — account-bound reads against the existing backend:
 * the signed-in profile (`api.me()`) and the contributor's own
 * submissions (`api.mine()` + `api.contribution(id)`).
 *
 * With no backend configured there can be no session: `fetchProfile`
 * resolves `null` and `fetchMyContributions` rejects with
 * `NOT_CONFIGURED`, exactly as before — no user is ever invented.
 * With a backend configured these call the real endpoints through
 * `backendClient` (cookie session) and map the responses faithfully;
 * fields the backend does not store (e.g. contributor type) stay empty
 * rather than being guessed. See BACKEND_INTEGRATION.md §5.
 */

import { apiConfig } from '../config/apiConfig';
import { ApiError } from './apiClient';
import { backendContribution, backendMe, backendMyContributions, backendPlaces } from './backendClient';
import { toAuthUser, type AuthUser } from './authService';
import type { PublicSubmission } from '../corroboration/accounts';

export type UserProfile = AuthUser;

/**
 * The signed-in user's profile, or `null` when nobody is signed in.
 * Resolves from the backend session (`GET /api/me`); rejects on
 * network/server failure other than “not signed in”.
 */
export async function fetchProfile(): Promise<UserProfile | null> {
  if (!apiConfig.isConfigured) return null;
  const me = await backendMe();
  return me ? toAuthUser(me) : null;
}

/**
 * Submissions made by the signed-in user, projected onto the
 * `PublicSubmission` shape the corroboration picker uses. The backend
 * stores no front-end reference/taxonomy fields, so `reference` is the
 * server record id and unknown fields (contributor type, account
 * basis) are empty strings — never invented values. Verification is
 * always reported `unverified`.
 *
 * Requires a backend: rejects with `NOT_CONFIGURED` while none is set,
 * so a future UI must handle the no-accounts state explicitly instead
 * of showing an empty list by accident.
 */
export async function fetchMyContributions(): Promise<PublicSubmission[]> {
  if (!apiConfig.isConfigured) {
    throw new ApiError(
      'NOT_CONFIGURED',
      'Accounts are not available yet — no backend is connected to this build.',
    );
  }
  const [page, places] = await Promise.all([
    backendMyContributions({ limit: 100, offset: 0 }),
    backendPlaces(),
  ]);
  const placeById = new Map(places.map((p) => [p.id, p]));

  return Promise.all(
    page.items.map(async (item) => {
      const detail = await backendContribution(item.id);
      const place = placeById.get(detail.placeId);
      return {
        id: item.id,
        reference: item.id,
        title: detail.title,
        category: detail.category,
        country: place?.country ?? '',
        state: place?.state ?? '',
        district: place?.district ?? '',
        village: place?.name ?? '',
        description: detail.text,
        originalLanguage: detail.language,
        source: detail.sourceLabel ?? '',
        contributorType: '',
        accountBasis: '',
        attribution: detail.attribution ? 'permitted' : 'withheld',
        contributorName: null,
        creditNamePublic: detail.attribution ?? null,
        reviewStatus: detail.status,
        verificationStatus: 'unverified',
        receivedAt: detail.createdAt ?? detail.updatedAt,
      } satisfies PublicSubmission;
    }),
  );
}
