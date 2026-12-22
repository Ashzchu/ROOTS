/**
 * Cultural atlas service — the seam between the map/inventory UI and the
 * backend's place directory and category list.
 *
 * Synchronous facade: the category taxonomy in `src/map/categories.ts`
 * (re-exported below) — bundled design tokens (labels, colours, pin
 * shapes) that the frozen UI renders today. Async fetchers call the REAL
 * evidenced backend endpoints (`GET /api/places`, `GET /api/categories`,
 * from the backend's service-worker route list) and return the backend's
 * own shapes. The backend model differs from the frontend's (places are
 * settlements with story/account counts; there is no per-record
 * `StoryRecord`), so no mapping is performed here — see
 * BACKEND_INTEGRATION.md §0 for the decisions needed.
 *
 * Boundary geometry: the frontend atlas currently draws static GeoJSON
 * from `public/geo/`. The backend also exposes `GET /api/map.geojson`
 * (evidenced in its service worker), but its shape is defined by the
 * not-yet-provided `integration/world-map.mjs` client, so the static
 * files remain authoritative for now. `BACKEND_MAP_GEOJSON_PATH` records
 * the evidenced route for the eventual switch.
 */

import { backendCategories, backendPlaces } from './backendClient';
import type { BackendPlace } from './backendTypes';

export type { BackendPlace };

/** Category taxonomy facade (bundled design tokens; see header note). */
export * from '../map/categories';

/**
 * Static boundary datasets the atlas draws from `public/geo/`.
 */
export const GEOJSON_STATIC_PATHS = [
  '/geo/land-50m.geojson',
  '/geo/countries-50m.geojson',
  '/geo/states-50m.geojson',
] as const;

/** Evidenced backend boundary endpoint (shape pending `world-map.mjs`). */
export const BACKEND_MAP_GEOJSON_PATH = '/api/map.geojson';

/**
 * The backend place directory (`GET /api/places`). Rejects with
 * `NOT_CONFIGURED` when no backend is configured, and on any failure —
 * never falls back to bundled data.
 */
export async function fetchLocations(): Promise<BackendPlace[]> {
  return backendPlaces();
}

/**
 * Category labels offered by the backend (`GET /api/categories` returns
 * a plain string list, used directly as filter options by the backend's
 * own archive page). Whether these are ids or display names must be
 * confirmed against the OpenAPI spec before mapping to the frontend's
 * `CategoryId` taxonomy.
 */
export async function fetchCategories(): Promise<string[]> {
  return backendCategories();
}
