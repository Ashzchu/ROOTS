import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import UnifiedSearch from '../components/explore/UnifiedSearch';
import LocationDossier from '../components/explore/LocationDossier';
import { facetOptions, FACET_LABELS, type FacetId } from '../explore/searchIndex';
import { hydrateFromParams, selectPlace, selectStory, useAtlasState } from '../explore/store';
import { isPlaceSelected, storiesIn } from '../explore/drill';
import { stories, useFolkloreVersion, type StoryRecord } from '../services/folkloreService';
import { categoryById } from '../map/categories';
import { markerSvg } from '../map/markerSvg';
import './Search.css';

/** The seven things a user can discover through. */
const BROWSE_FACETS: FacetId[] = [
  'country',
  'state',
  'district',
  'village',
  'title',
  'contributor',
  'category',
];

export default function Search() {
  const catalogueVersion = useFolkloreVersion();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { path } = useAtlasState();
  const [browseFacet, setBrowseFacet] = useState<FacetId>('country');

  /* Open with the selection named in the URL, if there is one. */
  useEffect(() => {
    hydrateFromParams(searchParams);
    // Once, on mount — later changes are driven by the UI.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = useMemo(() => facetOptions(browseFacet), [browseFacet, catalogueVersion]);
  const selectedRecords = useMemo(() => storiesIn(path, stories), [path, catalogueVersion]);
  // An empty path is the world view, not a selection — so the prompt state shows.
  const hasSelection = isPlaceSelected(path) && selectedRecords.length > 0;

  const openStory = (story: StoryRecord) => {
    selectStory(story, { highlight: true });
    navigate(
      `/explore?country=${encodeURIComponent(story.country)}&state=${encodeURIComponent(story.state)}&district=${encodeURIComponent(story.district)}&village=${encodeURIComponent(story.village)}&story=${encodeURIComponent(story.id)}`,
    );
  };

  const goToPlace = (next: Parameters<typeof selectPlace>[0]) => {
    selectPlace(next);
    const qs = new URLSearchParams();
    if (next.country) qs.set('country', next.country);
    if (next.state) qs.set('state', next.state);
    if (next.district) qs.set('district', next.district);
    if (next.village) qs.set('village', next.village);
    navigate(`/explore?${qs.toString()}`);
  };

  const pickOption = (value: string) => {
    const opt = options.find((o) => o.value === value);
    if (!opt) return;
    if (opt.category) {
      // Category selections are a filter, not a place — send them to the atlas
      // with the filter applied and let the map do the rest.
      selectPlace({});
      navigate('/explore');
      return;
    }
    if (opt.path) goToPlace(opt.path);
  };

  return (
    <div className="search-page">
      <div className="page">
        <header className="search-page__head">
          <p className="section-label">Search</p>
          <h1 className="search-page__title">
            Find a place, a story, or <em>a person</em>
          </h1>
          <p className="search-page__lede">
            Search across countries, states and provinces, districts, villages, story
            titles, contributors and cultural categories. Pick a place and the atlas
            opens it.
          </p>

          <div className="search-page__bar">
            <UnifiedSearch size="large" destination="search" />
          </div>
        </header>

        <div className="search-page__layout">
          {/* ---- browse by facet ---- */}
          <aside className="search-page__browse">
            <div className="search-page__facets" role="tablist" aria-label="Browse by">
              {BROWSE_FACETS.map((facet) => (
                <button
                  key={facet}
                  type="button"
                  role="tab"
                  aria-selected={browseFacet === facet}
                  className="search-facet"
                  data-active={browseFacet === facet}
                  onClick={() => setBrowseFacet(facet)}
                >
                  {FACET_LABELS[facet]}
                </button>
              ))}
            </div>

            <div className="search-page__options" role="tabpanel">
              <p className="search-page__options-label">
                {FACET_LABELS[browseFacet]} · {options.length}
              </p>
              <ul className="search-options">
                {options.map((opt) => (
                  <li key={opt.value}>
                    <button
                      type="button"
                      className="search-option"
                      onClick={() => pickOption(opt.value)}
                    >
                      <span className="search-option__label">{opt.label}</span>
                      <span className="search-option__meta">
                        {opt.context && <span>{opt.context}</span>}
                        <span className="search-option__count">{opt.count}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* ---- the selected location's dossier ---- */}
          <section className="search-page__result" aria-label="Selected location">
            {hasSelection ? (
              <LocationDossier
                path={path}
                onOpenStory={openStory}
                onSelectPlace={goToPlace}
                showAtlasLink
              />
            ) : (
              <section className="search-page__empty">
                <p className="section-label">Nothing selected yet</p>
                <h2 className="search-page__empty-title">
                  Choose a place to see its folklore
                </h2>
                <p className="search-page__empty-lede">
                  Every record in the archive belongs to a country, a state or province, a
                  district and a village. Select any of them — with the search bar above,
                  the lists beside this panel, or a pin on the atlas — and its folklore
                  appears here.
                </p>

                <dl className="search-page__stats">
                  <div>
                    <dt>Records</dt>
                    <dd>{stories.length}</dd>
                  </div>
                  <div>
                    <dt>Countries</dt>
                    <dd>{new Set(stories.map((s) => s.country)).size}</dd>
                  </div>
                  <div>
                    <dt>Villages</dt>
                    <dd>{new Set(stories.map((s) => s.village)).size}</dd>
                  </div>
                </dl>

                <div className="search-page__categories">
                  {(() => {
                    const cats = facetOptions('category');
                    return cats.map((c) => {
                      const cat = categoryById[c.value as keyof typeof categoryById];
                      if (!cat) return null;
                      return (
                        <span key={c.value} className="search-page__cat">
                          <span
                            className="search-page__cat-glyph"
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{ __html: markerSvg(cat, 16) }}
                          />
                          {cat.label}
                        </span>
                      );
                    });
                  })()}
                </div>
              </section>
            )}
          </section>
        </div>

        {/* ---- what the page can do, so the facets are discoverable ---- */}
        {!hasSelection && (
          <section className="search-page__hint" aria-label="How search works">
            <h2 className="section-label">What you can search by</h2>
            <ul className="search-page__hint-list">
              {(
                [
                  ['Country', 'e.g. Japan, Peru, Nigeria'],
                  ['State or province', 'e.g. Kerala, Yunnan, Osun'],
                  ['District', 'e.g. Thrissur, Birbhum, Cusco'],
                  ['Village', 'e.g. Raghurajpur, Karasjok, Osogbo'],
                  ['Story title', 'e.g. The Onam Sadya, Gion Matsuri'],
                  ['Contributor', 'e.g. Marit Bongo, Helga Þórsdóttir'],
                  ['Cultural category', 'e.g. Cuisine, Oral Histories'],
                ] as const
              ).map(([label, example]) => (
                <li key={label}>
                  <span className="search-page__hint-label">{label}</span>
                  <span className="search-page__hint-example">{example}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
