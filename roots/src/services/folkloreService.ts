/**
 * Folklore data service — the single seam between the UI and the folklore
 * dataset.
 *
 * Data source behaviour:
 * - **No backend configured** (`VITE_API_BASE_URL` unset): the synchronous
 *   bundled facade (`src/mock/atlas.ts`) is served, exactly as before.
 * - **Backend configured**: on first use the service loads the real
 *   catalogue from the ROOTS backend (`GET /api/items` + detail + graph)
 *   and swaps it into the same synchronous facade the pages already
 *   import (`stories`, `getStory`, …). `App` calls
 *   `useFolkloreVersion()` once so the tree re-renders when the swap
 *   lands. Backend records are mapped onto `StoryRecord`; because the
 *   backend's demo dataset is seeded from this same bundled dataset,
 *   the rendered content is unchanged — it now comes from the database.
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

import { useEffect, useState } from 'react';
import * as mockAtlas from '../mock/atlas';
import type { StoryRecord } from '../mock/atlas';
import type { CategoryId } from '../map/categories';
import { apiConfig } from '../config/apiConfig';
import { apiGet, ApiError } from './apiClient';
import type {
  BackendItemDetail,
  BackendItemsPage,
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

/** Countries present in the current dataset (recomputed on backend load). */
export let storyCountries: string[] = Array.from(new Set(stories.map((s) => s.country)));

export function getStory(id: string): StoryRecord | undefined {
  return stories.find((s) => s.id === id);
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
  const [version, setVersion] = useState(backendVersion);
  useEffect(() => {
    const fn = () => setVersion(backendVersion);
    listeners.add(fn);
    void loadBackendFolklore();
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return version;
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

function toStoryRecord(detail: BackendItemDetail, graph: BackendStoryGraph): StoryRecord {
  const accounts = detail.accounts ?? [];
  const [first, ...rest] = accounts;
  const meta = detail.contributors ?? [];
  const contributorIds = meta.map((c) => c.id).filter((id) => KNOWN_CONTRIBUTOR_IDS.has(id));
  const permitted = contributorIds.length > 0 || accounts.some((a) => a.attribution);
  const related = graph.edges
    .filter((e) => e.source === detail.id && e.type === 'related')
    .map((e) => e.target);
  return {
    id: detail.id,
    title: detail.title,
    category: BACKEND_TO_FRONTEND_CATEGORY[detail.category] ?? 'folklore',
    country: detail.country,
    state: detail.state,
    district: detail.district ?? '',
    village: detail.place,
    lat: detail.latitude ?? 0,
    lng: detail.longitude ?? 0,
    language: languageName(first?.language) || detail.language || '',
    summary: detail.excerpt ?? '',
    entry: first ? first.text.split('\n\n').filter((p) => p.trim().length > 0) : [],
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
    related,
  };
}

/**
 * Load the real catalogue from the backend (once) and swap it into the
 * facade. Resolves false when unconfigured or on failure (facade keeps
 * bundled data; the failure is logged, never silent).
 */
export async function loadBackendFolklore(): Promise<boolean> {
  if (!apiConfig.isConfigured || backendLoaded) return backendLoaded;
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const list = await fetchStories();
        const details = await Promise.all(list.map((i) => fetchStory(i.id)));
        const present = details.filter((d): d is BackendItemDetail => Boolean(d));
        const graphs = await Promise.all(
          present.map((d) => fetchStoryGraph(d.id).catch(() => ({ nodes: [], edges: [] }) as BackendStoryGraph)),
        );
        if (!present.length) return false;
        stories = present.map((d, i) => toStoryRecord(d, graphs[i]));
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
  const collected: import('./backendTypes').BackendItemListItem[] = [];
  for (let page = 0; page < 100; page += 1) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== '' && value !== false && value !== undefined) query.set(key, String(value));
    }
    query.set('limit', '100');
    query.set('offset', String(collected.length));
    const result = await apiGet<BackendItemsPage>(`/api/items?${query.toString()}`);
    collected.push(...result.items);
    if (!result.items.length || collected.length >= result.total) break;
  }
  return collected;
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
