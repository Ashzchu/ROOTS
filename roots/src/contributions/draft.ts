/**
 * On-device draft for the contribution form.
 *
 * A long account should not be lost to a closed tab or a failed send.
 * The text fields (never files, and the consent declaration is reset on
 * restore) are kept in this browser only, labelled in the UI as exactly
 * that: a draft on this device, not a submission. Storage access is
 * guarded — private browsing and sandboxed frames may refuse it.
 */

import { EMPTY_VALUES, type ContributionValues } from './validation';

const KEY = 'roots-contribution-draft-v1';

export interface StoredDraft {
  values: ContributionValues;
  savedAt: string;
}

export function loadDraft(): StoredDraft | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { values?: Partial<ContributionValues>; savedAt?: string };
    if (!parsed || typeof parsed !== 'object' || !parsed.values) return null;
    return {
      values: {
        ...EMPTY_VALUES,
        ...parsed.values,
        // Consent must be given afresh on the submission that is sent.
        declaration: false,
      },
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveDraft(values: ContributionValues): string | null {
  try {
    const savedAt = new Date().toISOString();
    window.localStorage.setItem(KEY, JSON.stringify({ values, savedAt }));
    return savedAt;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
}

export function hasDraftContent(values: ContributionValues): boolean {
  return Object.entries(values).some(([key, value]) =>
    key === 'declaration' ? false : typeof value === 'string' ? value.trim() !== '' : Boolean(value),
  );
}
