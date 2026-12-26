/**
 * Contribution form domain: field values, vocabularies, file rules and
 * pure validation.
 *
 * Like the auth validators, these rules are a courtesy to the contributor —
 * the contributions server repeats the checks that matter. Validation here
 * never changes the contributor's words: lengths are measured on the
 * trimmed copy, but the original text is what gets submitted and stored.
 */

import { categoryById, type CategoryId } from '../map/categories';

export interface FieldErrors {
  [field: string]: string | undefined;
}

/** Who is sharing the account. */
export type ContributorType = 'local' | 'traveller' | 'historian' | 'elder' | 'other';

export const CONTRIBUTOR_TYPES: { id: ContributorType; label: string; blurb: string }[] = [
  { id: 'local', label: 'Local', blurb: 'You live where this account belongs.' },
  { id: 'traveller', label: 'Traveller', blurb: 'You encountered it while travelling.' },
  { id: 'historian', label: 'Historian', blurb: 'You work with records and research.' },
  { id: 'elder', label: 'Elder', blurb: 'You are a keeper of this knowledge.' },
  { id: 'other', label: 'Other', blurb: 'None of these quite fit — tell us below.' },
];

/**
 * How the contributor knows the story. This is the contributor's own
 * statement of provenance. ROOTS stores it verbatim and treats it as
 * unverified until a reviewer — never the form — says otherwise.
 */
export type AccountBasis = 'witnessed' | 'generational' | 'community' | 'documentation';

export const ACCOUNT_BASES: { id: AccountBasis; label: string; blurb: string }[] = [
  {
    id: 'witnessed',
    label: 'Personally witnessed',
    blurb: 'I was there and saw or heard it myself.',
  },
  {
    id: 'generational',
    label: 'Passed down through generations',
    blurb: 'It came to me through my family or community lineage.',
  },
  {
    id: 'community',
    label: 'Heard from a local community',
    blurb: 'People where it belongs told it to me.',
  },
  {
    id: 'documentation',
    label: 'Based on historical documentation',
    blurb: 'I am working from records, texts or archives.',
  },
];

/** Whether the contributor may be named publicly — mirrors the atlas records. */
export type AttributionChoice = 'permitted' | 'withheld';

export interface ContributionValues {
  title: string;
  category: CategoryId | '';
  country: string;
  state: string;
  district: string;
  village: string;
  description: string;
  originalLanguage: string;
  translatedVersion: string;
  source: string;
  contributorType: ContributorType | '';
  contributorTypeOther: string;
  accountBasis: AccountBasis | '';
  contributorName: string;
  institutionName: string;
  attribution: AttributionChoice | '';
  contactEmail: string;
  declaration: boolean;
}

export const EMPTY_VALUES: ContributionValues = {
  title: '',
  category: '',
  country: '',
  state: '',
  district: '',
  village: '',
  description: '',
  originalLanguage: '',
  translatedVersion: '',
  source: '',
  contributorType: '',
  contributorTypeOther: '',
  accountBasis: '',
  contributorName: '',
  institutionName: '',
  attribution: '',
  contactEmail: '',
  declaration: false,
};

/* ------------------------------------------------------------------ */
/* Text fields                                                         */
/* ------------------------------------------------------------------ */

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

const MIN_DESCRIPTION = 60;
const MAX_TEXT = 10000;

export function validateContribution(values: ContributionValues): FieldErrors {
  const errors: FieldErrors = {};
  const t = (v: string) => v.trim();

  if (!t(values.title)) errors.title = 'Give the story or tradition a title.';
  else if (t(values.title).length < 3) errors.title = 'That title is very short — give it at least 3 characters.';
  else if (t(values.title).length > 120) errors.title = 'Keep the title within 120 characters.';

  if (!values.category) errors.category = 'Choose a cultural category.';
  else if (!(values.category in categoryById)) errors.category = 'Choose one of the six cultural categories.';

  if (!t(values.country)) errors.country = 'Tell us the country this account belongs to.';
  else if (t(values.country).length < 2) errors.country = 'Enter the country’s name.';
  else if (t(values.country).length > 80) errors.country = 'Keep the country within 80 characters.';

  if (t(values.state).length > 80) errors.state = 'Keep the state or province within 80 characters.';
  if (t(values.district).length > 80) errors.district = 'Keep the district within 80 characters.';

  if (!t(values.village) && !t(values.district)) errors.village = 'Enter a city, village or district.';
  else if (t(values.village).length > 120) errors.village = 'Keep the location within 120 characters.';

  if (!t(values.description)) {
    errors.description = 'Describe the story — this is the heart of the submission.';
  } else if (t(values.description).length < MIN_DESCRIPTION) {
    errors.description = `Give the account a little more room — at least ${MIN_DESCRIPTION} characters so a reader can follow it.`;
  } else if (values.description.length > MAX_TEXT) {
    errors.description = `Keep the description within ${MAX_TEXT.toLocaleString()} characters.`;
  }

  if (!t(values.originalLanguage)) errors.originalLanguage = 'Tell us the language the account was originally told in.';
  else if (t(values.originalLanguage).length > 60) errors.originalLanguage = 'Keep the language within 60 characters.';

  if (values.translatedVersion.length > MAX_TEXT) {
    errors.translatedVersion = `Keep the translation within ${MAX_TEXT.toLocaleString()} characters.`;
  }

  if (!t(values.source)) errors.source = 'Say where this account comes from — who told it, and where you heard or read it.';
  else if (t(values.source).length < 10) errors.source = 'Give the source a little more detail (at least 10 characters).';
  else if (t(values.source).length > 500) errors.source = 'Keep the source line within 500 characters.';

  if (!values.contributorType) errors.contributorType = 'Tell us who you are in relation to this account.';
  else if (values.contributorType === 'other' && t(values.contributorTypeOther).length < 2) {
    errors.contributorTypeOther = 'Tell us how “Other” applies to you.';
  }

  if (!values.accountBasis) errors.accountBasis = 'Tell us how you know this story.';

  if (!values.attribution) {
    errors.attribution = 'Tell us whether you may be named.';
  } else if (values.attribution === 'permitted' && t(values.contributorName).length < 2) {
    errors.contributorName = 'Give the name you would like to be credited by — or choose “keep my name private”.';
  }

  if (t(values.contributorName).length > 80) errors.contributorName = 'Keep the credit name within 80 characters.';
  if (t(values.institutionName).length > 120) errors.institutionName = 'Keep the institution or community name within 120 characters.';

  if (t(values.contactEmail) && !isValidEmail(values.contactEmail)) {
    errors.contactEmail = 'That email address doesn’t look complete.';
  }

  if (!values.declaration) {
    errors.declaration = 'Please confirm the declaration before submitting.';
  }

  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

export function errorCount(errors: FieldErrors): number {
  return Object.values(errors).filter(Boolean).length;
}

/** Labels for the provenance statements, for the preview and receipts. */
export function accountBasisLabel(basis: AccountBasis | ''): string {
  return ACCOUNT_BASES.find((b) => b.id === basis)?.label ?? 'Not stated';
}

export function contributorTypeLabel(type: ContributorType | '', other = ''): string {
  if (type === 'other') return other.trim() ? `Other — ${other.trim()}` : 'Other';
  return CONTRIBUTOR_TYPES.find((c) => c.id === type)?.label ?? 'Not stated';
}
