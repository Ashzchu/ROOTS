/**
 * Digital-library service — the seam between the Libraries page and the
 * collection dataset.
 *
 * The page reads the bundled collections synchronously (re-exported
 * below from `src/library/collections.ts`). The connected backend has
 * no collections endpoint, so `fetchCollections()` rejects honestly
 * when a backend is configured rather than silently falling back —
 * see BACKEND_INTEGRATION.md §6.
 *
 * The reading list (bookmarks) is device-local by design today
 * (`loadReadingList`/`storeReadingList` in the collections module);
 * syncing it to a user account belongs to `userService` once profiles
 * exist.
 */

import { collections, type LibraryCollection } from '../library/collections';
import { apiConfig } from '../config/apiConfig';
import { ApiError } from './apiClient';

/** Synchronous facade over the bundled collections (development fallback). */
export * from '../library/collections';

/**
 * All library collections. The existing backend has NO collections
 * endpoint (its catalogue is stories/items; "collections" are this
 * frontend's editorial grouping of them), so when a backend is
 * configured this rejects honestly instead of inventing a mapping —
 * the Libraries page reads the synchronous bundled facade meanwhile.
 * See BACKEND_INTEGRATION.md §6.
 */
export async function fetchCollections(): Promise<LibraryCollection[]> {
  if (!apiConfig.isConfigured) return collections;
  throw new ApiError(
    'NOT_CONFIGURED',
    'The connected backend does not offer library collections — collections remain bundled with this frontend.',
  );
}
