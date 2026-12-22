/**
 * The shared selection store.
 *
 * Explore (the atlas) and Search are separate routes, but they are two views of
 * one selection. This is a tiny external store — no dependency, no context
 * provider — so both pages read and write the same place and the same story.
 *
 * A selection is "synchronised" in both directions:
 *   - pick a place in Search        → the map drills to it
 *   - click a place on the map      → Search shows its folklore
 */

import { useSyncExternalStore } from 'react';
import { getStory } from '../services/folkloreService';
import type { StoryRecord } from '../services/folkloreService';
import type { CategoryId } from '../map/categories';
import type { DrillPath } from './drill';

export interface AtlasState {
  /** The place currently selected, deepest level wins. */
  path: DrillPath;
  /** The story whose panel is open, if any. */
  selectedStoryId: string | null;
  /** The story to pulse on the map (search hits, deep links). */
  highlightedStoryId: string | null;
  /** Visible categories for the map pins. */
  activeCategories: CategoryId[];
  /** Free-text query, shared so Search → Explore keeps its context. */
  query: string;
}

const ALL_CATEGORIES: CategoryId[] = [
  'folklore',
  'festivals',
  'traditions',
  'arts',
  'cuisine',
  'oral',
];

let state: AtlasState = {
  path: {},
  selectedStoryId: null,
  highlightedStoryId: null,
  activeCategories: ALL_CATEGORIES,
  query: '',
};

type Listener = () => void;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function set(next: Partial<AtlasState>) {
  state = { ...state, ...next };
  emit();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

/** Read the whole selection. Re-renders the caller on any change. */
export function useAtlasState(): AtlasState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/* ------------------------------------------------------------------ */
/* Actions                                                            */
/* ------------------------------------------------------------------ */

/**
 * Select a place.
 *
 * Always clears the highlighted story — the highlight belongs to a search hit,
 * not to a place — and keeps the open panel's story only if it is still inside
 * the new place (so drilling up does not leave a stale panel behind).
 */
export function selectPlace(path: DrillPath) {
  set({
    path,
    highlightedStoryId: null,
    selectedStoryId: keepSelectedIfInside(path),
  });
}

function keepSelectedIfInside(path: DrillPath): string | null {
  if (!state.selectedStoryId) return null;
  const story = getStory(state.selectedStoryId);
  if (!story) return null;
  if (path.country && story.country !== path.country) return null;
  if (path.state && story.state !== path.state) return null;
  if (path.district && story.district !== path.district) return null;
  if (path.village && story.village !== path.village) return null;
  return state.selectedStoryId;
}

/** Open a story's panel and select the place it sits in. */
export function selectStory(story: StoryRecord, options: { highlight?: boolean } = {}) {
  set({
    path: {
      country: story.country,
      state: story.state,
      district: story.district,
      village: story.village,
    },
    selectedStoryId: story.id,
    highlightedStoryId: options.highlight ? story.id : null,
  });
}

/** Close the story panel without moving the map. */
export function clearStory() {
  set({ selectedStoryId: null });
}

/** Pulse a story on the map without changing the place. */
export function highlightStory(id: string | null) {
  set({ highlightedStoryId: id });
}

export function setActiveCategories(next: CategoryId[]) {
  // Never leave the map with nothing visible.
  set({ activeCategories: next.length ? next : state.activeCategories });
}

export function toggleCategory(id: CategoryId) {
  const has = state.activeCategories.includes(id);
  const next = has
    ? state.activeCategories.filter((c) => c !== id)
    : [...state.activeCategories, id];
  set({ activeCategories: next.length ? next : state.activeCategories });
}

export function setQuery(query: string) {
  set({ query });
}

/* ------------------------------------------------------------------ */
/* URL persistence                                                     */
/* ------------------------------------------------------------------ */

import { paramsToPath, pathToParams } from './drill';

/**
 * Read a selection out of a URL's query string, on first load only.
 *
 * Lets `/explore?country=India&state=Kerala` and `/search?country=Peru` open
 * with the place already selected — so a selection survives a refresh and can
 * be shared as a link, without putting the whole store in the URL.
 */
export function hydrateFromParams(params: URLSearchParams) {
  const path = paramsToPath(params);
  if (Object.keys(path).length === 0) return;
  state = { ...state, path };
  emit();
}

/** The query string for the current selection, for the caller to merge. */
export function selectionParams(): Record<string, string> {
  return pathToParams(state.path);
}

/** Reset to the world view. */
export function resetAtlas() {
  set({
    path: {},
    selectedStoryId: null,
    highlightedStoryId: null,
    activeCategories: ALL_CATEGORIES,
  });
}
