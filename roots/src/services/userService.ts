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
import { apiJson, ApiError } from './apiClient';
import { backendMe, backendMyContributions } from './backendClient';
import { toAuthUser, type AuthUser } from './authService';
import type { BackendContributionDetail, BackendContributionListItem } from './backendTypes';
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
 * Direct database list of the signed-in user's contributions (newest first).
 * Works for all locations including newly proposed places.
 */
export async function fetchMyContributionItems(): Promise<BackendContributionListItem[]> {
  if (!apiConfig.isConfigured) {
    throw new ApiError(
      'NOT_CONFIGURED',
      'Accounts are not available yet — no backend is connected to this build.',
    );
  }
  const collected: BackendContributionListItem[] = [];
  for (let page = 0; page < 10; page += 1) {
    const res = await backendMyContributions({ limit: 100, offset: collected.length });
    collected.push(...res.items);
    if (!res.items.length || collected.length >= res.total) break;
  }
  return collected;
}

/**
 * Submissions made by the signed-in user, projected onto the
 * `PublicSubmission` shape. Uses `detail.location` directly so
 * contributions at newly proposed locations retain their place metadata.
 */
export async function fetchMyContributions(): Promise<PublicSubmission[]> {
  const items = await fetchMyContributionItems();
  return Promise.all(
    items.map(async (item) => {
      const detail = await apiJson<
        BackendContributionDetail & {
          location?: BackendContributionListItem['location'];
        }
      >(`/api/contributions/${encodeURIComponent(item.id)}?analysis=false`, {
        credentials: 'include',
      });
      const place = detail.location ?? item.location;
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
