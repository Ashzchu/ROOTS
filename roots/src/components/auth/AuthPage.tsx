import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import DeskLamp from './DeskLamp';
import {
  isAuthConfigured,
  signIn,
  signUp,
  type AuthErrorCode,
} from '../../services/authService';
import {
  assessPassword,
  hasErrors,
  validateSignIn,
  validateSignUp,
  type FieldErrors,
} from '../../auth/validation';
import './AuthPage.css';

export type AuthMode = 'sign-in' | 'sign-up';

interface AuthPageProps {
  mode: AuthMode;
}

interface Status {
  tone: 'error' | 'success';
  message: string;
  fieldErrors?: FieldErrors;
}

/**
 * The ROOTS authentication experience: a hanging lamp over a centred card,
 * with Sign In and Sign Up as two modes of the same form.
 *
 * The lamp (DeskLamp) is self-contained: it lights itself while the pointer
 * is over the stage, focus is in the form, or a field holds text.
 */
export default function AuthPage({ mode }: AuthPageProps) {
  const isSignUp = mode === 'sign-up';
  const [params] = useSearchParams();
  const returnToDraft = params.get('returnTo') === 'contribute';
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);

  // ---- Fields -------------------------------------------------------------
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [status, setStatus] = useState<Status | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const configured = isAuthConfigured();
  const uid = useId();

  // ---- Mode switches clear anything that belonged to the other mode --------
  useEffect(() => {
    setStatus(null);
    setTouched({});
    setShowPassword(false);
  }, [mode]);

  // ---- Validation ---------------------------------------------------------
  const values = { fullName, email, password, confirmPassword, acceptedTerms };
  const fieldErrors: FieldErrors = isSignUp
    ? validateSignUp(values)
    : validateSignIn({ email, password });

  const showError = (field: string) =>
    touched[field] ? fieldErrors[field] : undefined;

  const blur = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  const onSubmit = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      if (submitting) return;

      // Reveal every error at once on an explicit submit.
      setTouched({
        fullName: true,
        email: true,
        password: true,
        confirmPassword: true,
        acceptedTerms: true,
      });

      if (hasErrors(fieldErrors)) {
        setStatus({
          tone: 'error',
          message: 'Please correct the highlighted fields.',
        });
        return;
      }

      setStatus(null);
      setSubmitting(true);

      const result = isSignUp
        ? await signUp({ fullName, email, password, acceptedTerms })
        : await signIn({ email, password, remember });

      setSubmitting(false);

      if (result.ok) {
        if (returnToDraft) {
          navigate('/contribute', { replace: true });
          return;
        }
        // Only reachable when a real backend is configured and returned a user.
        setStatus({
          tone: 'success',
          message: `Signed in as ${result.user.email}.`,
        });
        return;
      }

      const code: AuthErrorCode = result.code;
      setStatus({ tone: 'error', message: result.message, fieldErrors });
      if (code === 'EMAIL_IN_USE') setTouched((t) => ({ ...t, email: true }));
    },
    [
      acceptedTerms,
      email,
      fieldErrors,
      fullName,
      isSignUp,
      navigate,
      returnToDraft,
      password,
      remember,
      submitting,
    ],
  );

  const strength = assessPassword(password);

  return (
    <section className="auth" aria-labelledby={`${uid}-title`}>
      <img
        className="auth__specimen auth__specimen--left"
        src="/sketchbook/botany-left.png"
        alt=""
        aria-hidden="true"
      />
      <img
        className="auth__specimen auth__specimen--right"
        src="/sketchbook/botany-right.png"
        alt=""
        aria-hidden="true"
      />

      <div className="auth__stage">
        <DeskLamp />

        <div className="auth__card">
          <header className="auth__head">
            <p className="section-label auth__label">Account</p>
            <h1 id={`${uid}-title`} className="auth__title">
              {isSignUp ? (
                <>
                  Begin your <em>field notes</em>
                </>
              ) : (
                <>
                  Welcome <em>back</em>
                </>
              )}
            </h1>
            <p className="auth__lede">
              {isSignUp
                ? 'Create an account to contribute stories, keep private drafts, and follow the traditions you care about.'
                : 'Sign in to pick up your drafts, revisit saved stories, and keep contributing to the atlas.'}
            </p>
          </header>

          <form className="auth__form" ref={formRef} onSubmit={onSubmit} noValidate>
            {/* ---- Sign up only ---- */}
            <div className="auth__fields" data-mode={mode} aria-hidden={!isSignUp}>
              <div className="field">
                <label className="field__label" htmlFor={`${uid}-name`}>
                  Full name
                </label>
                <input
                  id={`${uid}-name`}
                  name="fullName"
                  className="field__input"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={() => blur('fullName')}
                  aria-invalid={showError('fullName') ? true : undefined}
                  aria-describedby={showError('fullName') ? `${uid}-name-err` : undefined}
                  tabIndex={isSignUp ? 0 : -1}
                />
                {showError('fullName') && (
                  <p className="field__error" id={`${uid}-name-err`} role="alert">
                    {showError('fullName')}
                  </p>
                )}
              </div>
            </div>

            {/* ---- Email ---- */}
            <div className="field">
              <label className="field__label" htmlFor={`${uid}-email`}>
                Email
              </label>
              <input
                id={`${uid}-email`}
                name="email"
                className="field__input"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => blur('email')}
                aria-invalid={showError('email') ? true : undefined}
                aria-describedby={showError('email') ? `${uid}-email-err` : undefined}
              />
              {showError('email') && (
                <p className="field__error" id={`${uid}-email-err`} role="alert">
                  {showError('email')}
                </p>
              )}
            </div>

            {/* ---- Password with show/hide ---- */}
            <div className="field">
              <div className="field__label-row">
                <label className="field__label" htmlFor={`${uid}-password`}>
                  Password
                </label>
                {!isSignUp && (
                  <Link to="/forgot-password" className="field__aside-link">
                    Forgot password?
                  </Link>
                )}
              </div>

              <div className="field__control">
                <input
                  id={`${uid}-password`}
                  name="password"
                  className="field__input field__input--with-action"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => blur('password')}
                  aria-invalid={showError('password') ? true : undefined}
                  aria-describedby={
                    showError('password')
                      ? `${uid}-password-err`
                      : isSignUp && password
                        ? `${uid}-strength`
                        : undefined
                  }
                />
                <button
                  type="button"
                  className="field__action"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-controls={`${uid}-password`}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M2.5 10S5.4 4.8 10 4.8 17.5 10 17.5 10 14.6 15.2 10 15.2 2.5 10 2.5 10Z"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinejoin="round"
                      />
                      <circle cx="10" cy="10" r="2.3" stroke="currentColor" strokeWidth="1.3" />
                      <path
                        d="M3.6 16.4 16.4 3.6"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M2.5 10S5.4 4.8 10 4.8 17.5 10 17.5 10 14.6 15.2 10 15.2 2.5 10 2.5 10Z"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinejoin="round"
                      />
                      <circle cx="10" cy="10" r="2.3" stroke="currentColor" strokeWidth="1.3" />
                    </svg>
                  )}
                </button>
              </div>

              {showError('password') && (
                <p className="field__error" id={`${uid}-password-err`} role="alert">
                  {showError('password')}
                </p>
              )}

              {/* Strength meter, sign-up only, only once typing starts. */}
              {isSignUp && password && (
                <div className="strength" id={`${uid}-strength`}>
                  <div
                    className="strength__track"
                    role="img"
                    aria-label={`Password strength: ${strength.label}`}
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className="strength__seg"
                        data-filled={i < strength.score}
                      />
                    ))}
                  </div>
                  <span className="strength__label">{strength.label}</span>
                </div>
              )}
            </div>

            {/* ---- Confirm password, sign up only ---- */}
            <div className="auth__fields" data-mode={mode} aria-hidden={!isSignUp}>
              <div className="field">
                <label className="field__label" htmlFor={`${uid}-confirm`}>
                  Confirm password
                </label>
                <input
                  id={`${uid}-confirm`}
                  name="confirmPassword"
                  className="field__input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => blur('confirmPassword')}
                  aria-invalid={showError('confirmPassword') ? true : undefined}
                  aria-describedby={
                    showError('confirmPassword') ? `${uid}-confirm-err` : undefined
                  }
                  tabIndex={isSignUp ? 0 : -1}
                />
                {showError('confirmPassword') && (
                  <p className="field__error" id={`${uid}-confirm-err`} role="alert">
                    {showError('confirmPassword')}
                  </p>
                )}
              </div>
            </div>

            {/* ---- Remember me, sign in only ---- */}
            {!isSignUp && (
              <div className="field field--check">
                <label className="check">
                  <input
                    type="checkbox"
                    className="check__input"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  <span className="check__text">Remember me on this device</span>
                </label>
              </div>
            )}

            {/* ---- Terms, sign up only ---- */}
            <div className="auth__fields" data-mode={mode} aria-hidden={!isSignUp}>
              <div className="field field--check">
                <label className="check">
                  <input
                    type="checkbox"
                    className="check__input"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    onBlur={() => blur('acceptedTerms')}
                    aria-invalid={showError('acceptedTerms') ? true : undefined}
                    aria-describedby={
                      showError('acceptedTerms') ? `${uid}-terms-err` : undefined
                    }
                    tabIndex={isSignUp ? 0 : -1}
                  />
                  <span className="check__text">
                    I agree to the{' '}
                    <Link to="/terms" className="field__aside-link">
                      terms of contribution
                    </Link>{' '}
                    and the{' '}
                    <Link to="/privacy" className="field__aside-link">
                      privacy policy
                    </Link>
                    .
                  </span>
                </label>
                {showError('acceptedTerms') && (
                  <p className="field__error" id={`${uid}-terms-err`} role="alert">
                    {showError('acceptedTerms')}
                  </p>
                )}
              </div>
            </div>

            {/* ---- Status: honest about there being no backend ---- */}
            {status && (
              <p
                className={`auth__status auth__status--${status.tone}`}
                role={status.tone === 'error' ? 'alert' : 'status'}
              >
                {status.message}
              </p>
            )}

            {!configured && (
              <p className="auth__notice">
                <strong>Accounts are not open yet.</strong> No authentication service is
                connected to this build, so this form will not create an account or sign
                you in. Your entries stay in this tab only.
              </p>
            )}

            <button type="submit" className="btn btn--primary btn--lg auth__submit" disabled={submitting}>
              {submitting
                ? 'Working…'
                : isSignUp
                  ? 'Create account'
                  : 'Sign in'}
            </button>
          </form>

          <p className="auth__switch">
            {isSignUp ? 'Already have an account? ' : 'New to ROOTS? '}
            <Link
              to={(isSignUp ? '/sign-in' : '/sign-up') + (returnToDraft ? '?returnTo=contribute' : '')}
              className="auth__switch-link"
            >
              {isSignUp ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
