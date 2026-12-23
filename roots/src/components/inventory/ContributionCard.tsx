import { Link } from 'react-router-dom';
import type { StoryRecord } from '../../services/folkloreService';
import { namedContributors, versionCount, withheldNotice } from '../../explore/relations';
import { categoryById } from '../../map/categories';
import { markerSvg } from '../../map/markerSvg';
import './ContributionCard.css';

interface ContributionCardProps {
  story: StoryRecord;
}

/**
 * One contribution in the inventory — a story record rendered as a
 * catalogue card.
 *
 * Both actions work: the title/summary open the full entry, and "View on
 * the atlas" deep-links the map to this pin. Contributor names appear only
 * where attribution is permitted (`namedContributors` returns nothing for a
 * withheld record, and the trust notice takes its place).
 */
export default function ContributionCard({ story }: ContributionCardProps) {
  const cat = categoryById[story.category];
  const names = namedContributors(story);
  const notice = withheldNotice(story);
  const versions = versionCount(story);

  return (
    <article
      className="contribution-card"
      style={{ '--cat': cat.color, '--cat-ink': cat.ink } as React.CSSProperties}
    >
      <Link to={`/story/${story.id}`} className="contribution-card__main">
        <span className="contribution-card__head">
          <span
            className="contribution-card__glyph"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: markerSvg(cat, 20) }}
          />
          <span className="contribution-card__category">
            {cat.label}{story.automaticallyPublished && ' · Unverified'}
          </span>
          <span className="contribution-card__versions">
            {versions} {versions === 1 ? 'telling' : 'tellings'}
          </span>
        </span>

        <h3 className="contribution-card__title">{story.title}</h3>

        <p className="contribution-card__summary">{story.summary}</p>

        <dl className="contribution-card__meta">
          <div>
            <dt>Place</dt>
            <dd>
              {story.village} · {story.district}
              <br />
              {story.state}, {story.country}
            </dd>
          </div>
          <div>
            <dt>Language</dt>
            <dd>{story.language}</dd>
          </div>
          <div>
            <dt>{names.length ? 'Contributors' : 'Attribution'}</dt>
            <dd>{names.length ? names.map((c) => c.name).join(', ') : 'Withheld at request'}</dd>
          </div>
        </dl>
      </Link>

      {notice && <p className="contribution-card__withheld">{notice}</p>}

      <p className="contribution-card__actions">
        <Link to={`/story/${story.id}`} className="contribution-card__open">
          Open the contribution
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M2.5 8h11M9 3.5 13.5 8 9 12.5"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
        {story.locationPrecision !== 'unmapped' && <Link
          to={`/explore?story=${story.id}`}
          className="contribution-card__atlas"
          aria-label={`Show ${story.title} on the atlas`}
        >
          View on the atlas
        </Link>}
      </p>
    </article>
  );
}
