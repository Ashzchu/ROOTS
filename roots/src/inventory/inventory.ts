/**
 * Cultural Inventory domain logic — framework-free, over the same records
 * the atlas pins, the Search page and the entry pages read from
 * (`src/mock/atlas.ts`). One database, several views: nothing here copies
 * story data, it only narrows it.
 */

import { inventoryRecords as stories, type StoryRecord } from '../services/folkloreService';
import { categories, categoryById, type Category, type CategoryId } from '../map/categories';
import { versionCount } from '../explore/relations';

export type InventoryCategorySelection = CategoryId | 'all';

/** The location narrowing a user can apply inside a category. */
export interface InventoryLocationFilter {
  country?: string;
  state?: string;
  district?: string;
  village?: string;
}

/** One dropdown option, with how many contributions sit behind it. */
export interface InventoryOption {
  value: string;
  label: string;
  count: number;
}

export interface CategorySummary {
  category: Category;
  /** Contributions filed under this category. */
  contributions: number;
  /** Distinct countries those contributions come from. */
  countries: number;
  /** Distinct villages (places) among them. */
  places: number;
  /** Total tellings, including each record's own telling. */
  versions: number;
}

/**
 * Editorial copy that sits alongside the atlas's own category definitions.
 * The atlas keeps the one-line `blurb`; the inventory adds the longer
 * shelf-label a reader meets before picking a category.
 */
export const INVENTORY_META: Record<
  CategoryId,
  { index: string; shelf: string; longBlurb: string }
> = {
  folklore: {
    index: 'I',
    shelf: 'Tales told after dark',
    longBlurb:
      'Trickster tales, origin myths and sung stories — the narrative memory a community carries from teller to listener, changed a little at every telling.',
  },
  festivals: {
    index: 'II',
    shelf: 'The year, marked together',
    longBlurb:
      'Processions, pilgrimages and seasonal rites when a whole place gathers. The festival is the calendar made visible: who we are, and when.',
  },
  traditions: {
    index: 'III',
    shelf: 'Customs kept by doing',
    longBlurb:
      'Practices handed down hand to hand — dance, apprenticeship, blessing and rite. Traditions survive because somebody repeats them.',
  },
  arts: {
    index: 'IV',
    shelf: 'Made things, made well',
    longBlurb:
      'Scrolls, textiles, carving and clay: objects in which a place stores its patterns, its stories and its skill, one pair of hands at a time.',
  },
  cuisine: {
    index: 'V',
    shelf: 'Recipes are memories, too',
    longBlurb:
      'Dishes and their occasions — what is cooked, by whom, and for whom. A recipe is an inheritance you can taste.',
  },
  oral: {
    index: 'VI',
    shelf: 'Voices, kept in the air',
    longBlurb:
      'Testimony and spoken history: elders recounting, singers answering, memory spoken aloud before it is written anywhere.',
  },
};

export function isCategoryId(value: string | undefined | null): value is CategoryId {
  return typeof value === 'string' && value in INVENTORY_META;
}

/** Every contribution in the inventory, optionally narrowed to one category. */
export function inventoryStories(selection: InventoryCategorySelection): StoryRecord[] {
  if (selection === 'all') return stories;
  return stories.filter((s) => s.category === selection);
}

/** Apply the cascade: country → state → district → village. */
export function filterByLocation(
  records: StoryRecord[],
  filter: InventoryLocationFilter,
): StoryRecord[] {
  return records.filter((s) => {
    if (filter.country && s.country !== filter.country) return false;
    if (filter.state && s.state !== filter.state) return false;
    if (filter.district && s.district !== filter.district) return false;
    if (filter.village && s.village !== filter.village) return false;
    return true;
  });
}

function countOptions(records: StoryRecord[], pick: (s: StoryRecord) => string): InventoryOption[] {
  const counts = new Map<string, number>();
  for (const r of records) {
    const value = pick(r);
    if (!value || value === '—') continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, label: value, count }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * The options a filter level may offer, given everything above it.
 * Changing a country therefore re-offers only that country's states, and
 * so on down the cascade — a user can never pick a combination that
 * cannot exist in the archive.
 */
export function countryOptions(selection: InventoryCategorySelection): InventoryOption[] {
  return countOptions(inventoryStories(selection), (s) => s.country);
}

export function stateOptions(
  selection: InventoryCategorySelection,
  filter: InventoryLocationFilter,
): InventoryOption[] {
  return countOptions(filterByLocation(inventoryStories(selection), filter), (s) => s.state);
}

export function districtOptions(
  selection: InventoryCategorySelection,
  filter: InventoryLocationFilter,
): InventoryOption[] {
  return countOptions(filterByLocation(inventoryStories(selection), filter), (s) => s.district);
}

export function villageOptions(
  selection: InventoryCategorySelection,
  filter: InventoryLocationFilter,
): InventoryOption[] {
  return countOptions(filterByLocation(inventoryStories(selection), filter), (s) => s.village);
}

export function hasLocationFilter(filter: InventoryLocationFilter): boolean {
  return Boolean(filter.country || filter.state || filter.district || filter.village);
}

/** A short, honest summary of the current narrowing, for empty states. */
export function describeFilter(
  selection: InventoryCategorySelection,
  filter: InventoryLocationFilter,
): string {
  const parts: string[] = [];
  parts.push(selection === 'all' ? 'all categories' : categoryById[selection].label);
  if (filter.village) parts.push(`in ${filter.village}`);
  else if (filter.district) parts.push(`in ${filter.district} district`);
  else if (filter.state) parts.push(`in ${filter.state}`);
  else if (filter.country) parts.push(`in ${filter.country}`);
  return parts.join(' ');
}

export function summariseCategory(id: CategoryId): CategorySummary {
  const records = inventoryStories(id);
  return {
    category: categoryById[id],
    contributions: records.length,
    countries: new Set(records.map((r) => r.country)).size,
    places: new Set(records.map((r) => `${r.village}|${r.district}`)).size,
    versions: records.reduce((n, r) => n + versionCount(r), 0),
  };
}

export function categorySummaries(): CategorySummary[] {
  return categories.map((category) => summariseCategory(category.id));
}

/** Totals for the inventory header — computed, never hard-coded. */
export function inventoryTotals() {
  return {
    contributions: stories.length,
    countries: new Set(stories.map((story) => story.country)).size,
    places: new Set(stories.map((story) => `${story.village}|${story.district}`)).size,
    versions: stories.reduce((total, story) => total + versionCount(story), 0),
  };
}
