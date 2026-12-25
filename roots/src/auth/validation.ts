/**
 * Client-side validation for the ROOTS auth forms.
 * Pure functions — no DOM, no network — so they are trivially testable.
 *
 * These rules are a courtesy to the user, not a security control: the server
 * must repeat every check it cares about.
 */

export interface FieldErrors {
  [field: string]: string | undefined;
}

/** Deliberately permissive: one @, a dot in the domain, no whitespace. */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export interface PasswordStrength {
  /** 0–4, useful for a strength meter. */
  score: number;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
}

/** Minimum policy: 10+ characters (matches backend signup/create-user validation). */
export const MIN_PASSWORD_LENGTH = 10;

export function assessPassword(value: string): PasswordStrength {
  if (value.length < MIN_PASSWORD_LENGTH) {
    return { score: 0, label: 'Too short' };
  }

  let score = 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^\w\s]/.test(value)) score += 1;

  const capped = Math.min(score, 4);
  const labels: PasswordStrength['label'][] = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score: capped, label: labels[capped] };
}

export interface SignInValues {
  email: string;
  password: string;
}

export function validateSignIn(values: SignInValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.email.trim()) {
    errors.email = 'Enter your email address.';
  } else if (!isValidEmail(values.email)) {
    errors.email = 'That does not look like a valid email address.';
  }

  if (!values.password) {
    errors.password = 'Enter your password.';
  }

  return errors;
}

export interface SignUpValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}

export function validateSignUp(values: SignUpValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.fullName.trim()) {
    errors.fullName = 'Enter your full name.';
  } else if (values.fullName.trim().length < 2) {
    errors.fullName = 'Name is too short.';
  }

  if (!values.email.trim()) {
    errors.email = 'Enter your email address.';
  } else if (!isValidEmail(values.email)) {
    errors.email = 'That does not look like a valid email address.';
  }

  if (!values.password) {
    errors.password = 'Choose a password.';
  } else if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'The passwords do not match.';
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms = 'You must accept the terms to create an account.';
  }

  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}
