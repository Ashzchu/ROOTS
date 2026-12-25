/**
 * Lookups over the relationships in `src/mock/atlas.ts`:
 * attributions (with the withheld guard), versions, and related traditions.
 */

import type { Contributor, StoryRecord } from '../services/folkloreService';
import { contributors as allContributors, getStory } from '../services/folkloreService';

const contributorById = new Map(allContributors.map((c) => [c.id, c]));

/** A contributor as resolved for display. */
export interface ResolvedContributor {
  id: string;
  name: string;
  kind: Contributor['kind'];
  place: string;
  credit: string;
}

/**
 * The named contributors for a record.
 *
 * **Withheld means withheld.** If the record's attribution is `withheld`, this
 * returns an empty list no matter what ids the record carries — the UI renders
 * a withheld notice instead. Names are never resolved, so there is nothing for
 * a template to leak.
 */
export function namedContributors(story: StoryRecord): ResolvedContributor[] {
  if (story.library) {
    return [{ id: 'roots-library', name: 'ROOTS Library', kind: 'institution',
      place: story.library.zone, credit: 'Editorial summary' }];
  }
  if (story.attribution === 'withheld') return [];
  const out: ResolvedContributor[] = [];
  for (const id of story.contributors) {
    const c = contributorById.get(id);
    if (!c) continue;
    if (c.attribution === 'withheld') continue;
    out.push({
      id: c.id,
      name: c.name,
      kind: c.kind,
      place: c.place,
      credit: c.credit,
    });
  }
  if (!out.length && story.contributor.trim()) {
    out.push({
      id: `contributor:${story.id}`,
      name: story.contributor.trim(),
      kind: 'contributor',
      place: story.village,
      credit: 'Contributed account',
    });
  }
  return out;
}

/** True when at least one contributor on this record may be named. */
export function canAttribute(story: StoryRecord): boolean {
  return namedContributors(story).length > 0;
}

/** The withheld notice, or null when attribution is permitted. */
export function withheldNotice(story: StoryRecord): string | null {
  if (canAttribute(story)) return null;
  return 'The people who shared this asked not to be named. The record is held in trust.';
}

/** Records that share a contributor with this one, excluding itself. */
export function alsoByContributors(story: StoryRecord, all: StoryRecord[]): StoryRecord[] {
  if (story.attribution === 'withheld') return [];
  const mine = new Set(namedContributors(story).map((c) => c.id));
  if (!mine.size) return [];
  return all.filter(
    (s) =>
      s.id !== story.id &&
      s.attribution !== 'withheld' &&
      namedContributors(s).some((c) => mine.has(c.id)),
  );
}

/** The records a story is culturally related to, resolved and in order. */
export function relatedStories(story: StoryRecord): StoryRecord[] {
  const out: StoryRecord[] = [];
  for (const id of story.related) {
    const s = getStory(id);
    if (s) out.push(s);
  }
  return out;
}

/** Every record that names this one as related (so links are reciprocal in UI). */
export function relatedBy(story: StoryRecord, all: StoryRecord[]): StoryRecord[] {
  return all.filter((s) => s.id !== story.id && s.related.includes(story.id));
}

/**
 * Related traditions for a set of records — the union of each record's related
 * list, minus anything already in the set, de-duplicated.
 */
export function relatedTraditions(records: StoryRecord[]): StoryRecord[] {
  const inSet = new Set(records.map((r) => r.id));
  const seen = new Set<string>();
  const out: StoryRecord[] = [];
  for (const r of records) {
    for (const id of r.related) {
      if (inSet.has(id) || seen.has(id)) continue;
      const s = getStory(id);
      if (!s) continue;
      seen.add(id);
      out.push(s);
    }
  }
  return out;
}

/** How many versions a record has, including the record's own telling. */
export function versionCount(story: StoryRecord): number {
  return 1 + story.versions.length;
}

/** All versions across a set of records. */
export function versionsIn(records: StoryRecord[]): {
  story: StoryRecord;
  label: string;
  place: string;
  language: string;
  note: string;
  isPrimary: boolean;
}[] {
  const out: {
    story: StoryRecord;
    label: string;
    place: string;
    language: string;
    note: string;
    isPrimary: boolean;
  }[] = [];
  for (const story of records) {
    for (const v of story.versions) {
      out.push({ story, ...v, isPrimary: false });
    }
  }
  return out;
}
