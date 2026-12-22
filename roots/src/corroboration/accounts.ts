/**
 * The account catalogue the corroboration picker offers:
 * - every archive record's own telling, plus each version as its own
 *   selectable telling;
 * - community submissions fetched from the contributions API
 *   (public projection — a withheld name never reaches this list);
 * - accounts pasted in by the visitor for one comparison.
 *
 * Candidate *suggestions* ("potentially related accounts") are computed
 * here by plain keyword overlap over titles and texts. That is a
 * transparent retrieval step, labelled as such in the UI — it is not
 * the AI analysis, and it produces no classification.
 */

import { stories, type StoryRecord } from '../services/folkloreService';
import { namedContributors, withheldNotice } from '../explore/relations';
import { fold } from '../explore/searchIndex';
import { categoryById } from '../map/categories';
import type { AccountInput } from './types';

export interface AccountOption extends AccountInput {
  /** One-line place label for the picker row. */
  placeLabel: string;
  /** Short label for the origin of this account. */
  originLabel: string;
  /** Story record id when this telling can open a story page. */
  storyId?: string;
}

function placeOf(s: Pick<StoryRecord, 'village' | 'district' | 'state' | 'country'>): string {
  return [s.village, s.district, s.state, s.country].filter(Boolean).join(' · ');
}

function archiveAccount(story: StoryRecord): AccountOption {
  const names = namedContributors(story);
  return {
    refId: story.id,
    kind: 'archive',
    recordId: story.id,
    storyId: story.id,
    title: story.title,
    category: story.category,
    country: story.country,
    state: story.state,
    district: story.district,
    village: story.village,
    language: story.language,
    text: [story.summary, ...story.entry].join('\n\n'),
    source: names.length
      ? names.map((c) => `${c.name} — ${c.place}`).join('; ')
      : withheldNotice(story) ?? 'Attribution withheld',
    creditDisplay: names.length ? names.map((c) => c.name).join(', ') : 'Withheld — never published',
    contributorIds: names.map((c) => c.id),
    placeLabel: placeOf(story),
    originLabel: 'Archive record',
  };
}

function versionAccount(story: StoryRecord, index: number): AccountOption {
  const names = namedContributors(story);
  const v = story.versions[index];
  return {
    refId: `${story.id}::v${index + 1}`,
    kind: 'version',
    recordId: story.id,
    storyId: story.id,
    title: `${story.title} — ${v.label}`,
    category: story.category,
    country: story.country,
    state: story.state,
    district: story.district,
    village: story.village,
    language: v.language,
    text: `${v.label}. ${v.note} (Told in ${v.place}, in ${v.language}.)`,
    source: names.length
      ? names.map((c) => `${c.name} — ${c.place}`).join('; ')
      : withheldNotice(story) ?? 'Attribution withheld',
    creditDisplay: names.length ? names.map((c) => c.name).join(', ') : 'Withheld — never published',
    contributorIds: names.map((c) => c.id),
    placeLabel: `${v.place} · ${story.country}`,
    originLabel: `Version of “${story.title}”`,
  };
}

/** Every archive telling, primary records first. */
export function archiveAccounts(): AccountOption[] {
  const out: AccountOption[] = [];
  for (const story of stories) {
    out.push(archiveAccount(story));
    story.versions.forEach((_, i) => out.push(versionAccount(story, i)));
  }
  return out;
}

/** Shape of the public submission projection from the backend's submissions list (see BACKEND_INTEGRATION.md). */
export interface PublicSubmission {
  id: string;
  reference: string;
  title: string;
  category: string;
  country: string;
  state: string;
  district: string;
  village: string;
  description: string;
  originalLanguage: string;
  source: string;
  contributorType: string;
  accountBasis: string;
  attribution: string;
  contributorName: string | null;
  creditNamePublic: string | null;
  reviewStatus: string;
  verificationStatus: string;
  receivedAt: string;
}

export function submissionAccount(sub: PublicSubmission): AccountOption {
  return {
    refId: `submission:${sub.id}`,
    kind: 'submission',
    recordId: `submission:${sub.id}`,
    title: sub.title,
    category: sub.category,
    country: sub.country,
    state: sub.state,
    district: sub.district,
    village: sub.village,
    language: sub.originalLanguage,
    text: sub.description,
    // The server re-reads the stored record and re-applies redaction;
    // this copy is already the public projection.
    source: sub.attribution === 'withheld' ? '[withheld]' : sub.source,
    contributorType: sub.contributorType,
    accountBasis: sub.accountBasis,
    creditDisplay: sub.creditNamePublic || 'Withheld — never published',
    contributorIds: [],
    placeLabel: [sub.village, sub.district, sub.state, sub.country].filter(Boolean).join(' · '),
    originLabel: `Community submission ${sub.reference} · pending review`,
  };
}

/* ------------------------------------------------------------------ */
/* Keyword-overlap suggestions (retrieval only — not AI)               */
/* ------------------------------------------------------------------ */

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with',
  'is', 'are', 'was', 'were', 'be', 'been', 'it', 'its', 'as', 'that', 'this', 'from',
  'they', 'he', 'she', 'his', 'her', 'their', 'who', 'when', 'where', 'into', 'over',
  'after', 'before', 'each', 'every', 'one', 'two', 'three', 'also', 'but', 'not',
]);

export function tokenize(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

function termVector(account: AccountInput): Map<string, number> {
  const vector = new Map<string, number>();
  const add = (text: string, weight: number) => {
    for (const token of tokenize(text)) {
      vector.set(token, (vector.get(token) ?? 0) + weight);
    }
  };
  add(account.title, 3);
  add(account.text, 1);
  return vector;
}

export interface RelatedSuggestion {
  account: AccountOption;
  /** Cosine similarity of keyword vectors, 0–100. Retrieval score only. */
  score: number;
  sharedTerms: string[];
}

/**
 * Accounts whose wording overlaps the focus account's. This finds
 * candidates worth reading side by side; it says nothing about whether
 * they corroborate each other — that judgement belongs to the AI
 * comparison (and, ultimately, to human reviewers).
 */
export function relatedSuggestions(
  focus: AccountOption,
  pool: AccountOption[],
  limit = 8,
): RelatedSuggestion[] {
  const focusVec = termVector(focus);
  const focusNorm = Math.sqrt([...focusVec.values()].reduce((n, v) => n + v * v, 0)) || 1;

  const scored = pool
    .filter((a) => a.refId !== focus.refId)
    .map((account) => {
      const vec = termVector(account);
      const norm = Math.sqrt([...vec.values()].reduce((n, v) => n + v * v, 0)) || 1;
      let dot = 0;
      const shared: string[] = [];
      for (const [token, weight] of focusVec) {
        const other = vec.get(token);
        if (other) {
          dot += weight * other;
          shared.push(token);
        }
      }
      return {
        account,
        score: Math.round((dot / (focusNorm * norm)) * 100),
        sharedTerms: shared.slice(0, 8),
      };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit);
}

export function categoryLabel(id: string): string {
  return id in categoryById ? categoryById[id as keyof typeof categoryById].label : id;
}
