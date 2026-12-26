/**
 * Folklore data service — the single seam between the UI and the folklore
 * dataset.
 *
 * Data source behaviour:
 * - **No backend configured** (`VITE_API_BASE_URL` unset): the synchronous
 *   bundled facade (`src/mock/atlas.ts`) is served, exactly as before.
 * - **Backend configured**: on first use the service loads the real
 *   catalogue from the ROOTS backend (`GET /api/items?detail=true`)
 *   and swaps it into the same synchronous facade the pages already
 *   import (`stories`, `getStory`, …). Catalogue views subscribe through
 *   `useFolkloreVersion()` and update when the swap lands.
 *   A failed load leaves the bundled facade in place and is logged; the
 *   async fetchers below still reject honestly for direct callers.
 *
 * Mapping (backend item -> StoryRecord), see BACKEND_INTEGRATION.md:
 * - category slug -> frontend CategoryId via alias table (backend has
 *   finer categories than the six frontend ids).
 * - entry[] <- first account's text split into paragraphs; further
 *   accounts become versions[] (label = account title, place = account
 *   place, language name via Intl, note = account text).
 * - summary <- item excerpt; language <- first account language name.
 * - contributors[] <- seeded contributor metadata ids (validated
 *   against the bundled contributor list); attribution is 'permitted'
 *   when any account carries public credit, else 'withheld'.
 * - related[] <- graph edges of type 'related'.
 * - lat/lng <- place coordinates returned on the item detail.
 */

import { useEffect, useState, useSyncExternalStore } from 'react';
import * as mockAtlas from '../mock/atlas';
import type { StoryRecord } from '../mock/atlas';
import type { CategoryId } from '../map/categories';
import { apiConfig } from '../config/apiConfig';
import { apiGet, ApiError } from './apiClient';
import { districtLocation } from '../map/districtLocation';
import type {
  BackendItemDetail,
  BackendStoryGraph,
  BackendStoryVersion,
} from './backendTypes';

/* ------------------------------------------------------------------ */
/* Synchronous facade (live dataset)                                   */
/* ------------------------------------------------------------------ */

/**
 * The live story dataset. Starts as the bundled mock; replaced by
 * backend records once `loadBackendFolklore()` succeeds. Explicit
 * exports shadow the `export *` re-export below, so every existing
 * importer (pages, search index, dossier helpers) reads current data.
 */
export let stories: StoryRecord[] = mockAtlas.stories;
export let inventoryRecords = stories;
const libraryRecords = new Map<string, StoryRecord>();
let libraryLoaded = false;
let inventoryRequest: Promise<void> | undefined;

/** Countries present in the current dataset (recomputed on backend load). */
export let storyCountries: string[] = Array.from(new Set(stories.map((s) => s.country)));

export function getStory(id: string): StoryRecord | undefined {
  return libraryRecords.get(id) ?? stories.find((s) => s.id === id);
}

export function placeLabel(story: StoryRecord) {
  return [story.village, story.district, story.state, story.country]
    .filter(part => part && part !== '—').join(' · ');
}

// Direct links can open any published story (including newly contributed ones)
// directly from the backend without waiting for the full catalogue cache.
export function useStory(id?: string | null) {
  useFolkloreVersion();
  const [failedId, setFailedId] = useState<string>();
  const story = id ? getStory(id) : undefined;
  const shouldFetch = Boolean(id && !story && apiConfig.isConfigured);
  useEffect(() => {
    setFailedId(undefined);
    if (!id || story || !apiConfig.isConfigured) return;
    let active = true;
    fetchStory(id).then(detail => {
      if (!active) return;
      if (!detail) return setFailedId(id);
      libraryRecords.set(id, toStoryRecord({ ...detail, relatedIds: [] }));
      notifyFolkloreChanged();
    }).catch(() => { if (active) setFailedId(id); });
    return () => { active = false; };
  }, [id, story]);
  return { story, loading: shouldFetch && failedId !== id };
}

export function useInventoryVersion(enabled = true) {
  const version = useFolkloreVersion();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled || !apiConfig.isConfigured) return;
    void loadBackendFolklore().then(ok => { if (!ok) setFailed(true); });
    inventoryRequest ??= fetchCatalogue<BackendItemDetail & { relatedIds: string[] }>(
      { detail: true, libraryOnly: true },
    ).then(items => {
      libraryLoaded = true;
      const imported = items.map(toStoryRecord);
      for (const story of imported) libraryRecords.set(story.id, story);
      inventoryRecords = [...stories, ...imported];
      notifyFolkloreChanged();
    });
    inventoryRequest.catch(() => { inventoryRequest = undefined; setFailed(true); });
  }, [enabled]);
  return { version, failed, loading: apiConfig.isConfigured && !failed && (!libraryLoaded || !backendLoaded) };
}

export function storiesInCountry(country: string): StoryRecord[] {
  return stories.filter((s) => s.country === country);
}

export function storiesInState(country: string, state: string): StoryRecord[] {
  return stories.filter((s) => s.country === country && s.state === state);
}

/** Everything else (contributors, types) re-exports the bundled module. */
export * from '../mock/atlas';

/* ------------------------------------------------------------------ */
/* Backend load + version subscription                                 */
/* ------------------------------------------------------------------ */

let backendVersion = 0;
let backendLoaded = false;
let loadPromise: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

/** True while the facade is still serving bundled mock data. */
export function isUsingMockData(): boolean {
  return !backendLoaded;
}

function notifyFolkloreChanged(): void {
  backendVersion += 1;
  listeners.forEach((fn) => fn());
}

/**
 * Root-component hook: triggers the one-time backend load (when
 * configured) and re-renders the tree when the dataset swaps in.
 * Call exactly once from `App`. Visual output is unaffected — this is
 * purely data loading/state.
 */
export function useFolkloreVersion(): number {
  useEffect(() => {
    void loadBackendFolklore();
  }, []);
  return useSyncExternalStore(subscribeToCatalogue, () => backendVersion);
}

function subscribeToCatalogue(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Backend category slug -> frontend CategoryId. */
const BACKEND_TO_FRONTEND_CATEGORY: Record<string, CategoryId> = {
  folktales: 'folklore',
  mythology: 'folklore',
  legends: 'folklore',
  'historical-narratives': 'folklore',
  festivals: 'festivals',
  traditions: 'traditions',
  rituals: 'traditions',
  'cultural-practices': 'cuisine',
  'folk-art': 'arts',
  'music-and-dance': 'arts',
  'oral-histories': 'oral',
  uncategorised: 'folklore',
};

const languageDisplay = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' });
  } catch {
    return null;
  }
})();

function languageName(code: string | undefined): string {
  if (!code) return '';
  try {
    return languageDisplay?.of(code) ?? code;
  } catch {
    return code;
  }
}

const KNOWN_CONTRIBUTOR_IDS = new Set(mockAtlas.contributors.map((c) => c.id));

function toStoryRecord(detail: BackendItemDetail & { relatedIds: string[] }): StoryRecord {
  const exact = detail.latitude != null && detail.longitude != null &&
    Number.isFinite(detail.latitude) && Number.isFinite(detail.longitude) &&
    Math.abs(detail.latitude) <= 90 && Math.abs(detail.longitude) <= 180;
  const district = detail.library ? null :
    districtLocation(detail.country, detail.state, detail.district ?? '', detail.place);
  const accounts = detail.accounts ?? [];
  const [first, ...rest] = accounts;
  const meta = detail.contributors ?? [];
  const contributorIds = meta.map((c) => c.id).filter((id) => KNOWN_CONTRIBUTOR_IDS.has(id));
  const permitted = contributorIds.length > 0 || accounts.some((a) => a.attribution);
  return {
    id: detail.id,
    library: detail.library ?? undefined,
    sourceUrl: [detail.library?.reference, first?.evidenceUrl].find(
      (url): url is string => !!url && /^https?:\/\//i.test(url),
    ),
    automaticallyPublished: detail.folio.startsWith('Auto-'),
    backendCategory: detail.category,
    title: detail.title,
    category: BACKEND_TO_FRONTEND_CATEGORY[detail.category] ?? 'folklore',
    country: detail.country,
    state: detail.state,
    district: detail.district || district?.district || '',
    village: detail.place,
    mapLabel: detail.mapLabel,
    locationPrecision: exact ? detail.locationPrecision ?? 'exact' : district ? 'district' : 'unmapped',
    lat: exact ? detail.latitude! : district?.lat ?? 0,
    lng: exact ? detail.longitude! : district?.lng ?? 0,
    language: languageName(first?.language) || detail.language || '',
    summary: detail.excerpt ?? '',
    entry: first ? first.text.split('\n\n').filter((p, index) =>
      p.trim().length > 0 && !(index === 0 && p.trim() === detail.excerpt?.trim())) : [],
    contributor:
      meta[0]?.name ?? accounts.find((a) => a.attribution)?.attribution ?? '',
    attribution: permitted ? 'permitted' : 'withheld',
    contributors: contributorIds,
    versions: rest.map((a) => ({
      label: a.title || 'Another telling',
      place: a.place ?? detail.place,
      language: languageName(a.language),
      note: a.text,
    })),
    related: detail.relatedIds,
  };
}

/**
 * Load the real catalogue from the backend (once) and swap it into the
 * facade. Resolves false when unconfigured or on failure (facade keeps
 * bundled data; the failure is logged, never silent).
 */
export async function loadBackendFolklore(force = false): Promise<boolean> {
  if (!apiConfig.isConfigured) return false;
  if (backendLoaded && !force) return true;
  if (!loadPromise || force) {
    loadPromise = (async () => {
      try {
        const details = await fetchCatalogue<BackendItemDetail & { relatedIds: string[] }>(
          { detail: true, libraryOnly: 'false' },
        );
        const imported = [...libraryRecords.values()].filter(s => s.library);
        libraryRecords.clear();
        for (const item of imported) libraryRecords.set(item.id, item);
        stories = details.map(toStoryRecord);
        for (const story of stories) libraryRecords.set(story.id, story);
        inventoryRecords = [...stories, ...imported];
        storyCountries = Array.from(new Set(stories.map((s) => s.country)));
        backendLoaded = true;
        notifyFolkloreChanged();
        return true;
      } catch (err) {
        console.warn('[roots] Backend folklore load failed; serving bundled data.', err);
        loadPromise = null;
        return false;
      }
    })();
  }
  return loadPromise;
}

/** Force a fresh reload from the database after a contribution is published. */
export async function refreshFolklore(): Promise<boolean> {
  if (!apiConfig.isConfigured) return false;
  inventoryRequest = undefined;
  return loadBackendFolklore(true);
}

/* ------------------------------------------------------------------ */
/* Async backend fetchers (backend shapes; reject on failure)          */
/* ------------------------------------------------------------------ */

export type {
  BackendAccount,
  BackendItemDetail,
  BackendItemListItem,
  BackendItemsPage,
  BackendStoryGraph,
  BackendStoryVersion,
  BackendSupport,
} from './backendTypes';

/**
 * All story summaries from `GET /api/items`, following the backend's own
 * pagination (limit=100 pages until `total`). Rejects on failure —
 * including NOT_CONFIGURED when no backend is set; never falls back to
 * mock data disguised as backend shapes.
 */
export async function fetchStories(
  filters: Record<string, string | number | boolean> = {},
): Promise<import('./backendTypes').BackendItemListItem[]> {
  return fetchCatalogue<import('./backendTypes').BackendItemListItem>(filters);
}

async function fetchCatalogue<T>(filters: Record<string, string | number | boolean>): Promise<T[]> {
  const pageSize = 100;
  const fetchPage = async (offset: number): Promise<{ items: T[]; total: number }> => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== '' && value !== false && value !== undefined) query.set(key, String(value));
    }
    query.set('limit', String(pageSize));
    query.set('offset', String(offset));
    // Retry only the interrupted read, keeping the pages already received.
    const readPage = () => apiGet<{ items: T[]; total: number }>(
      `/api/items?${query.toString()}`, { timeoutMs: 60000 },
    );
    return readPage().catch(async (error: unknown) => {
      if (!(error instanceof ApiError) ||
          (error.code !== 'NETWORK' && (error.status ?? 0) < 500)) throw error;
      await new Promise(resolve => window.setTimeout(resolve, 650));
      return readPage();
    });
  };

  const first = await fetchPage(0);
  if (!first.items.length || first.items.length >= first.total) return first.items;
  const offsets: number[] = [];
  for (let offset = first.items.length; offset < first.total && offsets.length < 99; offset += pageSize) {
    offsets.push(offset);
  }
  const rest = await Promise.all(offsets.map(fetchPage));
  return [...first.items, ...rest.flatMap(page => page.items)];
}

/** One story detail from `GET /api/items/:id`, or `undefined` on 404. */
export async function fetchStory(id: string): Promise<BackendItemDetail | undefined> {
  try {
    return await apiGet<BackendItemDetail>(`/api/items/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return undefined;
    throw err;
  }
}

/** Narrative graph for one story (`GET /api/items/:id/graph`). */
export async function fetchStoryGraph(id: string): Promise<BackendStoryGraph> {
  return apiGet<BackendStoryGraph>(`/api/items/${encodeURIComponent(id)}/graph`);
}

/** Publication history for one story (`GET /api/items/:id/versions`). */
export async function fetchStoryVersions(id: string): Promise<BackendStoryVersion[]> {
  return apiGet<BackendStoryVersion[]>(`/api/items/${encodeURIComponent(id)}/versions`);
}

/** Language codes offered by the backend (`GET /api/languages`). */
export async function fetchLanguages(): Promise<string[]> {
  return apiGet<string[]>('/api/languages');
}

/** Frontend record type handy for the mapping layer. */
export type { StoryRecord };
