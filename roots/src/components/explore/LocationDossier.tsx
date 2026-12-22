import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { stories, useFolkloreVersion, type StoryRecord } from '../../services/folkloreService';
import { pathLabel, pathLevel, storiesIn } from '../../explore/drill';
import type { DrillPath } from '../../explore/drill';
import {
  canAttribute,
  namedContributors,
  relatedTraditions,
  withheldNotice,
} from '../../explore/relations';
import { categoryById } from '../../map/categories';
import { markerSvg } from '../../map/markerSvg';
import './LocationDossier.css';

interface LocationDossierProps {
  path: DrillPath;
  /** Open a story's panel in the atlas. */
  onOpenStory: (story: StoryRecord) => void;
  /** Jump to a related place. */
  onSelectPlace?: (path: DrillPath) => void;
  /** Tighter type for the atlas sidebar. */
  compact?: boolean;
  /**
   * Show a "view on the atlas" action. Used on the Search page, where the
   * dossier is shown away from the map.
   */
  showAtlasLink?: boolean;
}

const LEVEL_NOUN: Record<string, string> = {
  world: 'the world',
  country: 'country',
  state: 'state or province',
  district: 'district',
  village: 'village',
};

/**
 * The dossier for a selected location.
 *
 * Shows what folklore is held there, how many contributions, the different
 * versions of each story, who contributed them (only where attribution is
 * permitted), and the traditions the place connects to.
 */
export default function LocationDossier({
  path,
  onOpenStory,
  onSelectPlace,
  compact = false,
  showAtlasLink = false,
}: LocationDossierProps) {
  const catalogueVersion = useFolkloreVersion();
  const level = pathLevel(path);
  const records = useMemo(() => storiesIn(path, stories), [path, catalogueVersion]);
  const related = useMemo(() => relatedTraditions(records), [records]);

  const contributorsShown = useMemo(
    () => records.filter((r) => canAttribute(r)).length,
    [records],
  );
  const versionTotal = useMemo(
    () => records.reduce((n, r) => n + r.versions.length, 0),
    [records],
  );

  if (!records.length) {
    return (
      <section className={`dossier${compact ? ' dossier--compact' : ''}`} aria-label="Location">
        <p className="dossier__level">No records</p>
        <h2 className="dossier__title">{pathLabel(path)}</h2>
        <p className="dossier__lede">
          Nothing has been contributed for this {LEVEL_NOUN[level]} yet. The atlas still
          shows the place itself.
        </p>
        <Link to="/contribute" className="dossier__link">
          Contribute the first story
        </Link>
      </section>
    );
  }

  return (
    <section className={`dossier${compact ? ' dossier--compact' : ''}`} aria-label="Location">
      <header className="dossier__head">
        <p className="dossier__level">{LEVEL_NOUN[level]}</p>
        <h2 className="dossier__title">{pathLabel(path)}</h2>
        {path.state && path.district ? (
          <p className="dossier__place">
            {[path.village, path.district, path.state, path.country]
              .filter(Boolean)
              .join(' · ')}
          </p>
        ) : null}

        {showAtlasLink && onSelectPlace && (
          <button
            type="button"
            className="dossier__atlas-link"
            onClick={() => onSelectPlace(path)}
          >
            View this place on the atlas
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M3 8h10M9 4l4 4-4 4"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </header>

      {/* ---- counts ---- */}
      <dl className="dossier__stats">
        <div>
          <dt>Contributions</dt>
          <dd>{records.length}</dd>
        </div>
        <div>
          <dt>Versions</dt>
          <dd>{versionTotal}</dd>
        </div>
        <div>
          <dt>Named contributors</dt>
          <dd>{contributorsShown}</dd>
        </div>
      </dl>

      {/* ---- the folklore held here ---- */}
      <div className="dossier__section">
        <h3 className="dossier__section-label">Folklore held here</h3>
        <ul className="dossier__stories">
          {records.map((story) => {
            const cat = categoryById[story.category];
            const names = namedContributors(story);
            const notice = withheldNotice(story);

            return (
              <li key={story.id} className="dossier__story">
                <button
                  type="button"
                  className="dossier__story-btn"
                  onClick={() => onOpenStory(story)}
                >
                  <span
                    className="dossier__glyph"
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: markerSvg(cat, 18) }}
                  />
                  <span className="dossier__story-text">
                    <span className="dossier__story-title">{story.title}</span>
                    <span className="dossier__story-meta">
                      {cat.label} · {story.language} · {story.village}
                    </span>
                  </span>
                </button>

                <p className="dossier__story-summary">{story.summary}</p>

                {/* versions */}
                {story.versions.length > 0 && (
                  <div className="dossier__versions">
                    <p className="dossier__sub-label">
                      {story.versions.length + 1} versions
                    </p>
                    <ul className="dossier__version-list">
                      <li className="dossier__version dossier__version--primary">
                        <span className="dossier__version-label">This telling</span>
                        <span className="dossier__version-meta">
                          {story.village} · {story.language}
                        </span>
                      </li>
                      {story.versions.map((v) => (
                        <li key={v.label} className="dossier__version">
                          <span className="dossier__version-label">{v.label}</span>
                          <span className="dossier__version-meta">
                            {v.place} · {v.language}
                          </span>
                          <span className="dossier__version-note">{v.note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* contributors */}
                <div className="dossier__contributors">
                  <p className="dossier__sub-label">Contributors</p>
                  {names.length > 0 ? (
                    <ul className="dossier__contributor-list">
                      {names.map((c) => (
                        <li key={c.id} className="dossier__contributor">
                          <span className="dossier__contributor-name">{c.name}</span>
                          <span className="dossier__contributor-credit">
                            {c.kind === 'institution' ? 'Institution · ' : ''}
                            {c.credit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="dossier__withheld">{notice}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* ---- related traditions ---- */}
      {related.length > 0 && (
        <div className="dossier__section">
          <h3 className="dossier__section-label">Related traditions</h3>
          <ul className="dossier__related">
            {related.slice(0, 6).map((s) => {
              const cat = categoryById[s.category];
              return (
                <li key={s.id} className="dossier__related-row">
                  <button
                    type="button"
                    className="dossier__related-btn"
                    onClick={() => onOpenStory(s)}
                  >
                    <span
                      className="dossier__glyph dossier__glyph--sm"
                      aria-hidden="true"
                      dangerouslySetInnerHTML={{ __html: markerSvg(cat, 15) }}
                    />
                    <span className="dossier__related-text">
                      <span className="dossier__related-title">{s.title}</span>
                      <span className="dossier__related-place">
                        {s.village}, {s.country}
                      </span>
                    </span>
                  </button>

                  {onSelectPlace && (
                    <button
                      type="button"
                      className="dossier__related-go"
                      onClick={() =>
                        onSelectPlace({
                          country: s.country,
                          state: s.state,
                          district: s.district,
                          village: s.village,
                        })
                      }
                      aria-label={`Go to ${s.village} in ${s.country}`}
                      title={`Go to ${s.village}`}
                    >
                      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path
                          d="M6 3.5 10.5 8 6 12.5"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
