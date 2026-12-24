import { Link, useNavigate, useParams } from 'react-router-dom';
import { getStory, stories, useFolkloreVersion } from '../services/folkloreService';
import {
  namedContributors,
  relatedStories,
  withheldNotice,
} from '../explore/relations';
import { categoryById } from '../map/categories';
import { markerSvg } from '../map/markerSvg';
import Button from '../components/ui/Button';
import './StoryEntry.css';

/**
 * /story/:id — the folklore entry a pin opens.
 *
 * Reads from the same records the atlas pins are drawn from, so the map and
 * the entry can never disagree about a story.
 */
export default function StoryEntry() {
  useFolkloreVersion();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const story = id ? getStory(id) : undefined;

  if (!story) {
    return (
      <section className="page entry entry--missing" aria-labelledby="entry-missing">
        <p className="section-label">Entry not found</p>
        <h1 id="entry-missing" className="entry__title">
          That story isn’t in the atlas
        </h1>
        <p className="entry__lede">
          It may have been moved or never recorded. Try the atlas to find it.
        </p>
        <Button to="/explore" variant="primary">
          Open the atlas
        </Button>
      </section>
    );
  }

  const cat = categoryById[story.category];
  const named = namedContributors(story);
  const notice = withheldNotice(story);
  const related = relatedStories(story);
  const moreInCategory = stories
    .filter((s) => s.id !== story.id && s.category === story.category)
    .slice(0, 3);

  return (
    <article className="page entry" aria-labelledby="entry-title">
      <p className="section-label entry__label">
        <span
          className="entry__glyph"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: markerSvg(cat, 18) }}
        />
        {cat.label}{story.automaticallyPublished && ' · Unverified'}
      </p>

      <h1 id="entry-title" className="entry__title">
        {story.title}
      </h1>

      <p className="entry__place">
        {story.village} · {story.district} · {story.state}, {story.country}
      </p>

      <p className="entry__summary">{story.summary}</p>

      <div className="entry__body">
        {story.entry.map((para) => (
          <p key={para.slice(0, 32)} className="entry__para">
            {para}
          </p>
        ))}
      </div>

      <dl className="entry__meta">
        <div>
          <dt>Language</dt>
          <dd>{story.language}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>
            <Link to={`/inventory/${story.category}`} className="entry__category-link">
              {cat.label}
            </Link>
          </dd>
        </div>
        <div>
          <dt>Map location</dt>
          <dd>
            {story.locationPrecision === 'unmapped' ? 'Unmapped'
              : story.locationPrecision === 'district' ? `${story.mapLabel || story.district} · Approximate district location`
              : story.locationPrecision === 'nearby' ? `Near ${story.mapLabel} · Approximate location`
              : story.locationPrecision === 'city' ? `${story.mapLabel} · City location`
              : `${story.lat.toFixed(4)}, ${story.lng.toFixed(4)}`}
          </dd>
        </div>
        <div>
          <dt>{named.length ? 'Contributors' : 'Attribution'}</dt>
          <dd>
            {named.length
              ? named.map((c) => c.name).join(', ')
              : 'Withheld at the contributors’ request'}
          </dd>
        </div>
      </dl>

      {/* ---- versions of this story ---- */}
      {story.versions.length > 0 && (
        <section className="entry__section" aria-labelledby="entry-versions-title">
          <h2 id="entry-versions-title" className="section-label">
            {story.versions.length + 1} versions of this story
          </h2>
          <ul className="entry__versions">
            <li className="entry__version entry__version--primary">
              <span className="entry__version-label">This telling</span>
              <span className="entry__version-meta">
                {story.village} · {story.language}
              </span>
              <span className="entry__version-note">{story.summary}</span>
            </li>
            {story.versions.map((v) => (
              <li key={v.label} className="entry__version">
                <span className="entry__version-label">{v.label}</span>
                <span className="entry__version-meta">
                  {v.place} · {v.language}
                </span>
                <span className="entry__version-note">{v.note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---- contributors, or the withheld notice ---- */}
      <section className="entry__section" aria-labelledby="entry-contributors-title">
        <h2 id="entry-contributors-title" className="section-label">
          {named.length ? 'Contributors' : 'Attribution'}
        </h2>
        {named.length > 0 ? (
          <ul className="entry__contributors">
            {named.map((c) => (
              <li key={c.id} className="entry__contributor">
                <span className="entry__contributor-name">{c.name}</span>
                <span className="entry__contributor-credit">
                  {c.kind === 'institution' ? 'Institution · ' : ''}
                  {c.place} · {c.credit}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="entry__withheld">{notice}</p>
        )}
      </section>

      <div className="entry__actions">
        {story.locationPrecision !== 'unmapped' && <button
          type="button"
          className="btn btn--primary btn--md"
          onClick={() => navigate(`/explore?story=${story.id}`)}
        >
          Show on the atlas
        </button>}
        <Link to="/contribute" className="entry__link">
          Add your own account
        </Link>
      </div>

      {/* ---- related traditions: the cultural graph, not just the category ---- */}
      {related.length > 0 && (
        <section className="entry__related" aria-labelledby="entry-related-title">
          <h2 id="entry-related-title" className="section-label">
            Related traditions
          </h2>
          <ul className="entry__related-list">
            {related.map((s) => (
              <li key={s.id}>
                <Link to={`/story/${s.id}`} className="entry__related-link">
                  <span className="entry__related-title">{s.title}</span>
                  <span className="entry__related-place">
                    {categoryById[s.category].label} · {s.village}, {s.country}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---- corroboration: compare this account with its relatives ---- */}
      <section className="entry__related" aria-labelledby="entry-corroborate-title">
        <h2 id="entry-corroborate-title" className="section-label">
          Corroboration
        </h2>
        <p className="entry__corroborate-lede">
          Is this telling echoed elsewhere? Compare it with its related traditions using
          the AI corroboration tool — it maps similarities and disagreements and writes a
          consolidated summary <em>beside</em> the originals, which are never replaced.
          Agreement between accounts attests a story as folklore; it does not prove the
          events it narrates.
        </p>
        <p className="entry__corroborate-actions">
          <Link
            to={`/corroborate?accounts=${[story.id, ...related.map((s) => s.id)].join(',')}`}
            className="btn btn--secondary btn--md"
          >
            Compare with {related.length} related {related.length === 1 ? 'account' : 'accounts'}
          </Link>
        </p>
      </section>

      {moreInCategory.length > 0 && (
        <section className="entry__related" aria-labelledby="entry-category-title">
          <h2 id="entry-category-title" className="section-label">
            More in {cat.label}
          </h2>
          <p className="entry__shelf-link-wrap">
            <Link to={`/inventory/${story.category}`} className="entry__shelf-link">
              Browse the whole {cat.label} shelf in the Cultural Inventory →
            </Link>
          </p>
          <ul className="entry__related-list">
            {moreInCategory.map((s) => (
              <li key={s.id}>
                <Link to={`/story/${s.id}`} className="entry__related-link">
                  <span className="entry__related-title">{s.title}</span>
                  <span className="entry__related-place">
                    {s.village} · {s.country}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
