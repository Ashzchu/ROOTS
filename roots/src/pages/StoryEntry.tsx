import { Link, useNavigate, useParams } from 'react-router-dom';
import { placeLabel, stories, useStory } from '../services/folkloreService';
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
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { story, loading } = useStory(id);
  if (loading) return <p className="page entry" role="status">Opening contribution…</p>;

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
        {placeLabel(story)}
      </p>

      <p className="entry__summary">{story.summary}</p>

      <div className="entry__body">
        {story.entry.map((para, idx) => (
          <p key={`${idx}-${para.slice(0, 24)}`} className="entry__para">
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
            <Link to={`/libraries?category=${story.category}#lib-shelves`} className="entry__category-link">
              {cat.label}
            </Link>
          </dd>
        </div>
        <div>
          <dt>{story.library ? 'Type' : 'Map location'}</dt>
          <dd>
            {story.library?.type ?? (story.locationPrecision === 'unmapped' ? 'Unmapped'
              : story.locationPrecision === 'district' ? `${story.mapLabel || story.district} · Approximate district location`
              : story.locationPrecision === 'nearby' ? `Near ${story.mapLabel} · Approximate location`
              : story.locationPrecision === 'city' ? `${story.mapLabel} · City location`
              : `${story.lat.toFixed(4)}, ${story.lng.toFixed(4)}`)}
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
        {story.library?.reference && (
          <a className="entry__link" target="_blank" rel="noopener noreferrer" href={story.library.reference}>
            View reference ↗
          </a>
        )}
        {story.library ? (
          <Link className="btn btn--primary btn--md" to="/libraries#lib-shelves">Browse the Library</Link>
        ) : story.locationPrecision !== 'unmapped' && <button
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

      {moreInCategory.length > 0 && (
        <section className="entry__related" aria-labelledby="entry-category-title">
          <h2 id="entry-category-title" className="section-label">
            More in {cat.label}
          </h2>
          <p className="entry__shelf-link-wrap">
            <Link to={`/libraries?category=${story.category}#lib-shelves`} className="entry__shelf-link">
              Browse the whole {cat.label} shelf in the Library →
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
