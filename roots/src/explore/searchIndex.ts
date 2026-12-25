/**
 * The search index — one entry per way a user can name a place or a story.
 *
 * Seven facets, as requested: country, state or province, district, village,
 * story title, contributor, cultural category. Each facet carries the records it
 * resolves to, so picking a result can open a place *or* a story.
 */

import type { StoryRecord } from '../services/folkloreService';
import { contributors, stories, inventoryRecords } from '../services/folkloreService';
import { categories } from '../map/categories';
import type { CategoryId } from '../map/categories';
import type { DrillPath, PlaceLevel } from './drill';

export type FacetId =
  | 'country'
  | 'state'
  | 'district'
  | 'village'
  | 'title'
  | 'contributor'
  | 'category';

export interface SearchEntry {
  /** Stable id, `facet:key`. */
  id: string;
  facet: FacetId;
  /** The text shown as the result's headline. */
  label: string;
  /** Where it sits, e.g. "West Bengal, India". */
  context: string;
  /** Folded search text (lowercase, accents stripped). */
  haystack: string;
  /** Accent-aware text for the match excerpt. */
  plain: string;
  /** Records this entry resolves to. */
  recordIds: string[];
  /** Present for place facets — what to select when the result is picked. */
  path?: DrillPath;
  /** Place level for place facets. */
  level?: PlaceLevel;
  /** Present for the category facet. */
  category?: CategoryId;
  /** Present for the contributor facet. */
  contributorId?: string;
  /** How many records this entry resolves to. */
  count: number;
}

/** Lowercase, strip diacritics, collapse whitespace. */
export function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const FACET_LABELS: Record<FacetId, string> = {
  country: 'Country',
  state: 'State or province',
  district: 'District',
  village: 'Village',
  title: 'Story title',
  contributor: 'Contributor',
  category: 'Cultural category',
};

export const FACET_ORDER: FacetId[] = [
  'title',
  'country',
  'state',
  'district',
  'village',
  'contributor',
  'category',
];

/** Country names, taken from the records so there is one source of truth. */
function uniqueCountries() {
  const map = new Map<string, StoryRecord[]>();
  for (const s of stories) {
    const list = map.get(s.country) ?? [];
    list.push(s);
    map.set(s.country, list);
  }
  return [...map.entries()].map(([name, records]) => ({
    name,
    records,
    context: records[0].state,
  }));
}

function uniqueStates() {
  const map = new Map<string, { country: string; state: string; records: StoryRecord[] }>();
  for (const s of stories) {
    const key = `${s.country}|${s.state}`;
    const existing = map.get(key);
    if (existing) existing.records.push(s);
    else map.set(key, { country: s.country, state: s.state, records: [s] });
  }
  return [...map.values()];
}

function uniqueDistricts() {
  const map = new Map<
    string,
    { country: string; state: string; district: string; records: StoryRecord[] }
  >();
  for (const s of stories) {
    const key = `${s.country}|${s.state}|${s.district}`;
    const existing = map.get(key);
    if (existing) existing.records.push(s);
    else
      map.set(key, {
        country: s.country,
        state: s.state,
        district: s.district,
        records: [s],
      });
  }
  return [...map.values()];
}

function uniqueVillages() {
  const map = new Map<
    string,
    {
      country: string;
      state: string;
      district: string;
      village: string;
      records: StoryRecord[];
    }
  >();
  for (const s of stories) {
    const key = `${s.country}|${s.state}|${s.district}|${s.village}`;
    const existing = map.get(key);
    if (existing) existing.records.push(s);
    else
      map.set(key, {
        country: s.country,
        state: s.state,
        district: s.district,
        village: s.village,
        records: [s],
      });
  }
  return [...map.values()];
}

function buildSearchIndex(): SearchEntry[] {
  const entries: SearchEntry[] = [];
  const add = (e: Omit<SearchEntry, 'id' | 'count' | 'haystack'>) => {
    entries.push({
      ...e,
      id: `${e.facet}:${e.label}|${e.context}`,
      count: e.recordIds.length,
      haystack: fold(`${e.label} ${e.context}`),
    });
  };

  // --- titles ---
  for (const s of inventoryRecords) {
    add({
      facet: 'title',
      label: s.title,
      context: `${s.village}, ${s.country}`,
      plain: `${s.title} — ${s.village}, ${s.country}`,
      recordIds: [s.id],
    });
  }

  // --- countries ---
  for (const { name, records } of uniqueCountries()) {
    add({
      facet: 'country',
      label: name,
      context: `${records.length} contribution${records.length === 1 ? '' : 's'}`,
      plain: name,
      recordIds: records.map((r) => r.id),
      path: { country: name },
      level: 'country',
    });
  }

  // --- states / provinces ---
  for (const { country, state, records } of uniqueStates()) {
    add({
      facet: 'state',
      label: state,
      context: country,
      plain: `${state}, ${country}`,
      recordIds: records.map((r) => r.id),
      path: { country, state },
      level: 'state',
    });
  }

  // --- districts ---
  for (const { country, state, district, records } of uniqueDistricts()) {
    add({
      facet: 'district',
      label: district,
      context: `${state}, ${country}`,
      plain: `${district}, ${state}, ${country}`,
      recordIds: records.map((r) => r.id),
      path: { country, state, district },
      level: 'district',
    });
  }

  // --- villages ---
  for (const { country, state, district, village, records } of uniqueVillages()) {
    add({
      facet: 'village',
      label: village,
      context: `${district}, ${country}`,
      plain: `${village}, ${district}, ${country}`,
      recordIds: records.map((r) => r.id),
      path: { country, state, district, village },
      level: 'village',
    });
  }

  // --- contributors (only those who may be named) ---
  const byContributor = new Map<string, StoryRecord[]>();
  for (const s of stories) {
    if (s.attribution === 'withheld') continue;
    for (const cid of s.contributors) {
      const list = byContributor.get(cid) ?? [];
      list.push(s);
      byContributor.set(cid, list);
    }
  }
  for (const c of contributors) {
    if (c.attribution === 'withheld') continue;
    const records = byContributor.get(c.id) ?? [];
    if (!records.length) continue;
    add({
      facet: 'contributor',
      label: c.name,
      context: `${c.place} · ${records.length} contribution${records.length === 1 ? '' : 's'}`,
      plain: c.name,
      recordIds: records.map((r) => r.id),
      contributorId: c.id,
    });
  }
  const communityByName = new Map<string, StoryRecord[]>();
  for (const s of stories) {
    if (s.attribution === 'withheld' || s.contributors.length > 0) continue;
    const name = s.contributor.trim();
    if (!name) continue;
    const list = communityByName.get(name) ?? [];
    list.push(s);
    communityByName.set(name, list);
  }
  for (const [name, records] of communityByName.entries()) {
    add({
      facet: 'contributor',
      label: name,
      context: `${records[0].village} · ${records.length} contribution${records.length === 1 ? '' : 's'}`,
      plain: name,
      recordIds: records.map((r) => r.id),
      contributorId: `community:${fold(name)}`,
    });
  }

  // --- categories ---
  for (const cat of categories) {
    const records = stories.filter((s) => s.category === cat.id);
    add({
      facet: 'category',
      label: cat.label,
      context: `${records.length} contribution${records.length === 1 ? '' : 's'}`,
      plain: cat.label,
      recordIds: records.map((r) => r.id),
      category: cat.id,
    });
  }

  return entries;
}

let indexedStories: StoryRecord[] | undefined;
let entries: SearchEntry[] = [];

function getSearchIndex(): SearchEntry[] {
  if (indexedStories !== inventoryRecords) {
    entries = buildSearchIndex();
    indexedStories = inventoryRecords;
  }
  return entries;
}

export interface SearchHit extends SearchEntry {
  /** Sort quality: 0 exact, 1 prefix, 2 word prefix, 3 substring. */
  rank: number;
  /** Where the match starts in the entry's label, for the excerpt. */
  index: number;
}

/**
 * Query the index.
 *
 * Multi-word queries are ANDed across words, and each word may match any part of
 * the entry (label or context), so "kyoto japan" and "west bengal" both work.
 */
export function searchAll(query: string, limit = 10): SearchHit[] {
  const q = fold(query);
  if (q.length < 1) return [];

  const words = q.split(' ');
  const hits: SearchHit[] = [];

  for (const entry of getSearchIndex()) {
    if (!words.every((w) => entry.haystack.includes(w))) continue;

    const label = fold(entry.label);
    let rank: number;
    let index = 0;

    if (label === q) {
      rank = 0;
      index = 0;
    } else if (label.startsWith(q)) {
      rank = 1;
      index = 0;
    } else if (
      label.split(' ').some((word) => word.startsWith(q)) ||
      label.includes(` ${q}`)
    ) {
      rank = 2;
      index = Math.max(0, label.indexOf(q));
    } else {
      rank = 3;
      index = Math.max(0, entry.haystack.indexOf(words[0]));
    }

    hits.push({ ...entry, rank, index: Math.min(index, entry.label.length) });
  }

  // Rank, then prefer broader places over narrower ones on a tie, then A→Z.
  const facetWeight: Record<FacetId, number> = {
    title: 0,
    country: 1,
    state: 2,
    district: 3,
    village: 4,
    contributor: 5,
    category: 6,
  };

  hits.sort(
    (a, b) =>
      a.rank - b.rank ||
      facetWeight[a.facet] - facetWeight[b.facet] ||
      b.count - a.count ||
      a.label.localeCompare(b.label),
  );

  return hits.slice(0, limit);
}

/** Group a hit list by facet, in display order. */
export function groupHits(hits: SearchHit[]): { facet: FacetId; hits: SearchHit[] }[] {
  const groups: { facet: FacetId; hits: SearchHit[] }[] = [];
  for (const facet of FACET_ORDER) {
    const inFacet = hits.filter((h) => h.facet === facet);
    if (inFacet.length) groups.push({ facet, hits: inFacet });
  }
  return groups;
}

/* ------------------------------------------------------------------ */
/* Browse helpers — the facets as filterable lists, not just search    */
/* ------------------------------------------------------------------ */

export interface FacetOption {
  value: string;
  label: string;
  context: string;
  count: number;
  path?: DrillPath;
  category?: CategoryId;
  contributorId?: string;
}

/** Distinct values for a facet, for the browse panel. */
export function facetOptions(facet: FacetId): FacetOption[] {
  if (facet === 'category') {
    return categories
      .map((c) => ({
        value: c.id,
        label: c.label,
        context: '',
        count: stories.filter((s) => s.category === c.id).length,
        category: c.id,
      }))
      .sort((a, b) => b.count - a.count);
  }

  if (facet === 'contributor') {
    const byContributor = new Map<string, number>();
    for (const s of stories) {
      if (s.attribution === 'withheld') continue;
      for (const cid of s.contributors) {
        byContributor.set(cid, (byContributor.get(cid) ?? 0) + 1);
      }
    }
    return contributors
      .filter((c) => c.attribution !== 'withheld' && byContributor.has(c.id))
      .map((c) => ({
        value: c.id,
        label: c.name,
        context: c.place,
        count: byContributor.get(c.id) ?? 0,
        contributorId: c.id,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  return getSearchIndex()
    .filter((e) => e.facet === facet)
    .map((e) => ({
      value: e.label,
      label: e.label,
      context: e.context,
      count: e.count,
      path: e.path,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
