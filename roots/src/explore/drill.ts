/**
 * The place hierarchy the atlas and the search index both walk.
 *
 * world → country → state → district → village
 *
 * `country` and `state` are boundary-matched (see `src/mock/atlas.ts`);
 * `district` and `village` are point records. Kept framework-free so the map,
 * the search index and the store all share one definition.
 */

import type { StoryRecord } from '../services/folkloreService';

export type PlaceLevel = 'world' | 'country' | 'state' | 'district' | 'village';

/**
 * The drill path. A level is "set" when its string is non-empty, so a partial
 * path like `{ country: 'India' }` means "inside India, nothing narrowed yet".
 */
export interface DrillPath {
  country?: string;
  state?: string;
  district?: string;
  village?: string;
}

/** True when a path points at an actual place (not the world view). */
export function isPlaceSelected(path: DrillPath): boolean {
  return Boolean(path.country || path.state || path.district || path.village);
}

/** The level a path selects, deepest set field wins. */
export function pathLevel(path: DrillPath): PlaceLevel {
  if (path.village) return 'village';
  if (path.district) return 'district';
  if (path.state) return 'state';
  if (path.country) return 'country';
  return 'world';
}

/** Records inside a path. Every set level narrows the result. */
export function storiesIn(path: DrillPath, stories: StoryRecord[]): StoryRecord[] {
  return stories.filter((s) => {
    if (path.country && s.country !== path.country) return false;
    if (path.state && s.state !== path.state) return false;
    if (path.district && s.district !== path.district) return false;
    if (path.village && s.village !== path.village) return false;
    return true;
  });
}

/** A short human label for the deepest level of a path. */
export function pathLabel(path: DrillPath): string {
  return path.village ?? path.district ?? path.state ?? path.country ?? 'World';
}

/** Serialise a path into URL query params, and back. */
export function pathToParams(path: DrillPath): Record<string, string> {
  const out: Record<string, string> = {};
  if (path.country) out.country = path.country;
  if (path.state) out.state = path.state;
  if (path.district) out.district = path.district;
  if (path.village) out.village = path.village;
  return out;
}

export function paramsToPath(params: URLSearchParams): DrillPath {
  const path: DrillPath = {};
  const country = params.get('country');
  const state = params.get('state');
  const district = params.get('district');
  const village = params.get('village');
  if (country) path.country = country;
  if (state) path.state = state;
  if (district) path.district = district;
  if (village) path.village = village;
  return path;
}

/** True when two paths point at the same place. */
export function samePath(a: DrillPath, b: DrillPath): boolean {
  return (
    (a.country ?? '') === (b.country ?? '') &&
    (a.state ?? '') === (b.state ?? '') &&
    (a.district ?? '') === (b.district ?? '') &&
    (a.village ?? '') === (b.village ?? '')
  );
}

/** The path that selects a single record's deepest place. */
export function pathForStory(story: StoryRecord): DrillPath {
  return {
    country: story.country,
    state: story.state,
    district: story.district,
    village: story.village,
  };
}
