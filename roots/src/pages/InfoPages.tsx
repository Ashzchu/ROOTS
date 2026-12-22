import type { ReactNode } from 'react';
import Button from '../components/ui/Button';
import './InfoPages.css';

/**
 * Plain-language information pages linked from the authentication
 * experience: password help, the terms of contribution, and the privacy
 * policy. Every statement here describes how ROOTS actually behaves
 * today — in particular, that accounts are not yet available, so no
 * passwords exist to reset and nothing typed into the sign-in forms is
 * sent or stored.
 */

function InfoShell({
  label,
  title,
  intro,
  children,
}: {
  label: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section className="page info-page" aria-labelledby="info-title">
      <div className="info-page__copy">
        <p className="section-label info-page__label">{label}</p>
        <h1 id="info-title" className="info-page__title">
          {title}
        </h1>
        <p className="info-page__intro">{intro}</p>
        {children}
      </div>
    </section>
  );
}

/** /forgot-password — honest help page while accounts are not yet available. */
export function ForgotPassword() {
  return (
    <InfoShell
      label="Account help"
      title="Forgot your password?"
      intro="ROOTS accounts are not open yet, so there is no password to reset — and nothing to recover."
    >
      <div className="info-page__body">
        <p>
          The sign-in and sign-up pages are in place so the experience is
          ready, but no account service is connected yet. No account has
          been created for anyone, and nothing you type into those forms is
          sent anywhere or stored.
        </p>
        <p>
          When accounts open, password reset will be available from this
          page. Until then, everything in ROOTS — the atlas, the inventory,
          the library, and contributing a story — works without an account.
        </p>
      </div>
      <div className="info-page__actions">
        <Button to="/sign-in" variant="primary">
          Back to sign in
        </Button>
        <Button to="/" variant="secondary">
          Back to home
        </Button>
      </div>
    </InfoShell>
  );
}

/** /terms — the terms of contribution, in plain language. */
export function TermsPage() {
  return (
    <InfoShell
      label="Terms of contribution"
      title="Terms of contribution"
      intro="Thank you for keeping living memory alive. These terms describe, in plain language, how ROOTS handles what you share."
    >
      <div className="info-page__body">
        <h2>What you are submitting</h2>
        <p>
          A contribution is a telling you have the right to share: a story,
          song, custom, recipe, artwork, festival, or oral history, together
          with photographs, audio, film, or documents that support it. Please
          only upload material you created yourself or have permission to
          share.
        </p>

        <h2>Review, and what &ldquo;unverified&rdquo; means</h2>
        <p>
          Every submission enters review as <strong>pending</strong> and{' '}
          <strong>unverified</strong>. ROOTS never presents a submission as
          verified merely because it was sent in, and nothing is published
          automatically — entries appear only after review. A submission
          received today is not yet part of the public atlas.
        </p>

        <h2>Attribution is your choice</h2>
        <p>
          You choose how contributors are named on the entry, including the
          option to withhold a name. A withheld name is never published on
          the public entry. Contributors you do name are credited as named
          contributors — that credit records who shared the telling; it is
          not a claim that the telling has been verified.
        </p>

        <h2>Contact details stay private</h2>
        <p>
          The contact email you provide is used only so reviewers can follow
          up about your submission while it is under review. It is never
          shown on the public entry.
        </p>

        <h2>Versions and differing tellings</h2>
        <p>
          Living traditions are retold, and tellings differ. Entries record
          their versions as new material arrives, and where accounts
          disagree, that disagreement is part of the record. The
          corroboration tools compare tellings side by side; they do not
          certify any telling as true.
        </p>

        <h2>Accuracy</h2>
        <p>
          Describe what you know in your own words, and say so where accounts
          differ or sources are uncertain. Honest uncertainty is more useful
          to future readers than false precision.
        </p>
      </div>
      <div className="info-page__actions">
        <Button to="/contribute" variant="primary">
          Contribute a story
        </Button>
        <Button to="/" variant="secondary">
          Back to home
        </Button>
      </div>
    </InfoShell>
  );
}

/** /privacy — what ROOTS collects, stores, and never publishes. */
export function PrivacyPage() {
  return (
    <InfoShell
      label="Privacy policy"
      title="Privacy policy"
      intro="This page describes what ROOTS actually stores today, and what it never does."
    >
      <div className="info-page__body">
        <h2>Accounts</h2>
        <p>
          ROOTS accounts are not available yet. The sign-in and sign-up forms
          send nothing to any server and store nothing about you — they are
          shown only so the experience is ready, and they say so plainly when
          used.
        </p>

        <h2>Contributions</h2>
        <p>
          If you contribute a story, the details you provide — including your
          contact email and any files you attach — are stored on the ROOTS
          review server so the submission can be checked before anything is
          published. Your contact email is never shown on the public entry,
          and if you choose withheld attribution, your name is not published
          either. Reviewers see the full submission; the public sees only the
          published entry.
        </p>

        <h2>Corroboration</h2>
        <p>
          The corroboration tool compares tellings you select. When it is
          enabled, the texts of those tellings are sent to the configured AI
          provider for analysis, and the results are shown as unverified
          readings, not findings. When it is not enabled, the tool says so
          and nothing is sent for analysis.
        </p>

        <h2>On your device</h2>
        <p>
          Two things are saved only in this browser, on your device: an
          unfinished contribution draft, so a half-written telling is not
          lost, and your library reading list. Clearing your browser&rsquo;s
          site data removes both. They are not transmitted anywhere.
        </p>

        <h2>Tracking</h2>
        <p>
          ROOTS does not set advertising or tracking cookies. The atlas, the
          cultural inventory, and the library all work without an account and
          without signing in.
        </p>
      </div>
      <div className="info-page__actions">
        <Button to="/" variant="primary">
          Back to home
        </Button>
        <Button to="/contribute" variant="secondary">
          Contribute a story
        </Button>
      </div>
    </InfoShell>
  );
}
