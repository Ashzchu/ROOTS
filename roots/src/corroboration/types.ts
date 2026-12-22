/**
 * Corroboration domain types — shared by the picker, the results view
 * and the API client. Mirrors the server's analysis contract
 * (`server/corroboration.mjs`).
 */

export type ClassificationId =
  | 'uncorroborated'
  | 'corroborated-folklore'
  | 'cultural-practice'
  | 'documented-heritage'
  | 'contested-narrative'
  | 'historical-claim';

export const CLASSIFICATION_META: Record<
  ClassificationId,
  { label: string; definition: string }
> = {
  uncorroborated: {
    label: 'Uncorroborated',
    definition: 'Single contributed account.',
  },
  'corroborated-folklore': {
    label: 'Corroborated folklore',
    definition:
      'Multiple sufficiently independent accounts describe similar folklore. This describes agreement between reports — it is not proof that narrated events happened.',
  },
  'cultural-practice': {
    label: 'Cultural practice',
    definition: 'Reported tradition, festival or ritual.',
  },
  'documented-heritage': {
    label: 'Documented heritage',
    definition:
      'Supported by credible external records cited within the accounts (ROOTS does not check those records in this step).',
  },
  'contested-narrative': {
    label: 'Contested narrative',
    definition: 'Multiple conflicting versions.',
  },
  'historical-claim': {
    label: 'Historical claim',
    definition: 'Requires independent historical evidence.',
  },
};

export type AccountKind = 'archive' | 'version' | 'submission' | 'custom';

/** One account as sent to (and stored by) the analysis endpoint. */
export interface AccountInput {
  refId: string;
  kind: AccountKind;
  /** Story record id for archive/version accounts (grouping tellings). */
  recordId?: string;
  title: string;
  category: string;
  country?: string;
  state?: string;
  district?: string;
  village?: string;
  language: string;
  text: string;
  source: string;
  contributorType?: string;
  accountBasis?: string;
  creditDisplay: string;
  contributorIds: string[];
}

export interface ClassificationResult {
  id: ClassificationId;
  confidence: number;
  rationale: string;
}

export interface PairwiseResult {
  aRef: string;
  bRef: string;
  similarityScore: number;
  relationship: 'same_story' | 'same_motif' | 'related_tradition' | 'conflicting' | 'unrelated';
  rationale: string;
}

export interface CommonElement {
  element: string;
  accountRefs: string[];
  note: string;
}

export interface Difference {
  detail: string;
  accountRefs: string[];
  kind: 'conflict' | 'variation' | 'omission';
  severity: 'high' | 'medium' | 'low';
}

export interface AccountSnapshot extends AccountInput {
  hash: string;
}

export interface AnalysisResult {
  id: string;
  createdAt: string;
  model: string;
  primaryClassification: ClassificationId;
  classifications: ClassificationResult[];
  overallConfidence: number;
  pairwise: PairwiseResult[];
  commonElements: CommonElement[];
  differences: Difference[];
  independence: {
    rating: 'high' | 'medium' | 'low' | 'insufficient';
    groups: { id: string; accountRefs: string[]; basis: string }[];
    notes: string[];
  };
  consolidatedSummary: string;
  evidenceAssessment: string;
  disagreementsSummary: string;
  guardrailsApplied: string[];
  counts: {
    accounts: number;
    independentGroups: number;
    namedContributors: number;
    places: number;
    languages: number;
  };
  accountsSnapshot: AccountSnapshot[];
  verificationStatus: 'unverified';
  historicallyVerified: false;
}

export interface AnalysisSummary {
  id: string;
  createdAt: string;
  model: string;
  primaryClassification: ClassificationId;
  overallConfidence: number;
  accountCount: number;
  independentGroupCount: number;
  accountTitles: string[];
  accountRefs: string[];
}

export interface AIStatus {
  aiConfigured: boolean;
  model: string | null;
  baseHost: string | null;
}
