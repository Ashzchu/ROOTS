import type { ContributionValues, FilesByField } from '../../contributions/validation';
import {
  FILE_FIELD_LABELS,
  accountBasisLabel,
  contributorTypeLabel,
} from '../../contributions/validation';
import { categoryById } from '../../map/categories';
import { markerSvg } from '../../map/markerSvg';
import './SubmissionPreview.css';

interface SubmissionPreviewProps {
  values: ContributionValues;
  files: FilesByField;
}

/**
 * "How this is preserved" — a live reading of the form, exactly as it
 * stands, in the shape it will be stored.
 *
 * This panel is also where the verification rule is made visible before
 * anyone submits: whatever is entered here is kept as received, with the
 * contributor's own provenance statement attached, and stamped
 * unverified pending review. Nothing on this page calls a submission
 * historically verified.
 */
export default function SubmissionPreview({ values, files }: SubmissionPreviewProps) {
  const cat = values.category ? categoryById[values.category] : null;
  const placeParts = [values.village, values.district, values.state, values.country]
    .map((p) => p.trim())
    .filter(Boolean);

  const credit =
    values.attribution === 'withheld'
      ? 'Withheld — never published'
      : values.contributorName.trim() || values.institutionName.trim() || 'Not yet given';

  const excerpt = values.description.trim();
  const fileCounts = (Object.keys(files) as (keyof FilesByField)[])
    .filter((k) => files[k].length > 0)
    .map((k) => `${files[k].length} ${FILE_FIELD_LABELS[k].toLowerCase()}`);

  return (
    <aside className="submission-preview" aria-labelledby="submission-preview-title">
      <p className="section-label">How this is preserved</p>
      <h2 id="submission-preview-title" className="submission-preview__title">
        As received, in your words
      </h2>

      <p className="submission-preview__stamp" aria-label="Status: unverified, pending review">
        Unverified · Pending review
      </p>

      <div className="submission-preview__head">
        {cat && (
          <span
            className="submission-preview__glyph"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: markerSvg(cat, 20) }}
          />
        )}
        <span className="submission-preview__category">
          {cat ? cat.label : 'Category not chosen'}
        </span>
      </div>

      <p className="submission-preview__story-title">
        {values.title.trim() || <em>Your title will appear here</em>}
      </p>

      {excerpt ? (
        <p className="submission-preview__excerpt">
          {excerpt.length > 260 ? `${excerpt.slice(0, 260).trimEnd()}…` : excerpt}
        </p>
      ) : (
        <p className="submission-preview__excerpt submission-preview__excerpt--empty">
          Your description will appear here, word for word.
        </p>
      )}

      <dl className="submission-preview__meta">
        <div>
          <dt>Place</dt>
          <dd>{placeParts.length ? placeParts.join(' · ') : 'Not yet given'}</dd>
        </div>
        <div>
          <dt>Original language</dt>
          <dd>{values.originalLanguage.trim() || 'Not yet given'}</dd>
        </div>
        <div>
          <dt>Translation</dt>
          <dd>{values.translatedVersion.trim() ? 'Provided, kept alongside' : 'Not provided'}</dd>
        </div>
        <div>
          <dt>Contributor</dt>
          <dd>
            {contributorTypeLabel(values.contributorType, values.contributorTypeOther)}
          </dd>
        </div>
        <div>
          <dt>How you know it</dt>
          <dd>{accountBasisLabel(values.accountBasis)}</dd>
        </div>
        <div>
          <dt>Credit</dt>
          <dd>{credit}</dd>
        </div>
        <div>
          <dt>Attachments</dt>
          <dd>{fileCounts.length ? fileCounts.join(' · ') : 'None'}</dd>
        </div>
      </dl>

      <p className="submission-preview__note">
        Your provenance statement is stored as <em>your statement</em> — it is not a
        verdict by ROOTS. New accounts are reviewed with the community before anything
        is published, and they are never labelled historically verified on submission.
      </p>
    </aside>
  );
}
