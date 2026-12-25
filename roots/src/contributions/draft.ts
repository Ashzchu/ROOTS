/**
 * On-device draft for the contribution form.
 *
 * Scoped per signed-in user (`roots-contribution-draft-v1:<userId>`, or
 * `:anon` before sign-in) so logging out or switching accounts never leaks
 * one contributor's draft into another's session. Each draft carries a
 * stable `clientRequestId` so retries/refreshes cannot create duplicate
 * rows in the database, plus an optional `editingId` when revising a
 * contribution returned with `changes_requested`.
 *
 * This draft is strictly temporary editor state on this device — never
 * permanent storage or proof of submission.
 */

import { EMPTY_VALUES, type ContributionValues } from './validation';

const KEY_PREFIX = 'roots-contribution-draft-v1';

export interface StoredDraft {
  values: ContributionValues;
  savedAt: string;
  clientRequestId: string;
  editingId?: string;
}

export function createClientRequestId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    /* fallback below */
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function keyFor(userId?: string | null): string {
  return `${KEY_PREFIX}:${userId || 'anon'}`;
}

function readRaw(key: string): StoredDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      values?: Partial<ContributionValues>;
      savedAt?: string;
      clientRequestId?: string;
      editingId?: string;
    };
    if (!parsed || typeof parsed !== 'object' || !parsed.values) return null;
    return {
      values: {
        ...EMPTY_VALUES,
        ...parsed.values,
        // Consent must be given afresh on the submission that is sent.
        declaration: false,
      },
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      clientRequestId:
        typeof parsed.clientRequestId === 'string' && parsed.clientRequestId.length >= 8
          ? parsed.clientRequestId
          : createClientRequestId(),
      editingId:
        typeof parsed.editingId === 'string' && parsed.editingId.length > 0
          ? parsed.editingId
          : undefined,
    };
  } catch {
    return null;
  }
}

export function loadDraft(userId?: string | null): StoredDraft | null {
  const scoped = readRaw(keyFor(userId));
  if (scoped) return scoped;
  // One-time read of legacy unscoped key when still signed out only.
  if (!userId) return readRaw(KEY_PREFIX);
  return null;
}

export function saveDraft(
  values: ContributionValues,
  options: { userId?: string | null; clientRequestId?: string; editingId?: string } = {},
): string | null {
  try {
    const savedAt = new Date().toISOString();
    const payload = {
      values,
      savedAt,
      clientRequestId: options.clientRequestId || createClientRequestId(),
      editingId: options.editingId,
    };
    window.localStorage.setItem(keyFor(options.userId), JSON.stringify(payload));
    return savedAt;
  } catch {
    return null;
  }
}

export function clearDraft(userId?: string | null): void {
  try {
    window.localStorage.removeItem(keyFor(userId));
    if (!userId) window.localStorage.removeItem(KEY_PREFIX);
  } catch {
    /* storage unavailable — nothing to clear */
  }
}

/** Move an anonymous pre-sign-in draft into the newly signed-in user's slot. */
export function adoptAnonymousDraft(userId: string): void {
  const anon = readRaw(keyFor(null)) ?? readRaw(KEY_PREFIX);
  if (!anon) return;
  if (!readRaw(keyFor(userId))) {
    saveDraft(anon.values, {
      userId,
      clientRequestId: anon.clientRequestId,
      editingId: anon.editingId,
    });
  }
  clearDraft(null);
}

export function hasDraftContent(values: ContributionValues): boolean {
  return Object.entries(values).some(([key, value]) =>
    key === 'declaration' ? false : typeof value === 'string' ? value.trim() !== '' : Boolean(value),
  );
}
