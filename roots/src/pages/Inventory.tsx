import { useEffect, useMemo } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import CategoryCard from '../components/inventory/CategoryCard';
import ContributionCard from '../components/inventory/ContributionCard';
import InventoryFilters from '../components/inventory/InventoryFilters';
import {
  INVENTORY_META,
  categorySummaries,
  countryOptions,
  describeFilter,
  districtOptions,
  filterByLocation,
  hasLocationFilter,
  inventoryStories,
  inventoryTotals,
  isCategoryId,
  stateOptions,
  summariseCategory,
  villageOptions,
  type InventoryLocationFilter,
} from '../inventory/inventory';
import { categories, type CategoryId } from '../map/categories';
import { useFolkloreVersion } from '../services/folkloreService';
import './Inventory.css';

/**
 * /inventory and /inventory/:categoryId — the ROOTS Cultural Inventory.
 *
 * Six illustrated shelves over the same records the atlas pins and Search
 * indexes. Choosing a shelf (a card above, or a tab in the browser) puts
 * the category in the URL; country → state → district → village filters
 * narrow it further, also in the URL, so any shelf view can be shared or
 * refreshed. Every card on the shelf opens its contribution.
 */
export default function Inventory() {
  const catalogueVersion = useFolkloreVersion();
  const totals = useMemo(inventoryTotals, [catalogueVersion]);
  const summaries = useMemo(categorySummaries, [catalogueVersion]);
  const { categoryId } = useParams<{ categoryId?: string }>();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const isValidCategory = isCategoryId(categoryId);
  const selection: CategoryId | 'all' = categoryId
    ? isValidCategory
      ? categoryId
      : 'all'
    : 'all';

  const filter: InventoryLocationFilter = useMemo(
    () => ({
      country: searchParams.get('country') ?? undefined,
      state: searchParams.get('state') ?? undefined,
      district: searchParams.get('district') ?? undefined,
      village: searchParams.get('village') ?? undefined,
    }),
    [searchParams],
  );

  /* Arriving from a shelf card (…#inventory-browser) lands on the browser,
     not back at the header. Filter changes carry no hash, so they don't jump. */
  useEffect(() => {
    if (location.hash !== '#inventory-browser') return;
    const t = window.setTimeout(() => {
      document
        .getElementById('inventory-browser')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [location.hash, selection]);

  const shelf = useMemo(
    () => inventoryStories(selection),
    [selection, catalogueVersion],
  );
  const results = useMemo(() => filterByLocation(shelf, filter), [shelf, filter]);

  /* Each level offers only what exists under the levels above it. */
  const countries = useMemo(() => countryOptions(selection), [selection, catalogueVersion]);
  const states = useMemo(
    () => stateOptions(selection, { country: filter.country }),
    [selection, filter.country, catalogueVersion],
  );
  const districts = useMemo(
    () => districtOptions(selection, { country: filter.country, state: filter.state }),
    [selection, filter.country, filter.state, catalogueVersion],
  );
  const villages = useMemo(
    () =>
      villageOptions(selection, {
        country: filter.country,
        state: filter.state,
        district: filter.district,
      }),
    [selection, filter.country, filter.state, filter.district, catalogueVersion],
  );

  const updateFilter = (next: InventoryLocationFilter) => {
    const params = new URLSearchParams();
    if (next.country) params.set('country', next.country);
    if (next.state) params.set('state', next.state);
    if (next.district) params.set('district', next.district);
    if (next.village) params.set('village', next.village);
    setSearchParams(params, { preventScrollReset: true });
  };

  const clearFilters = () => updateFilter({});

  const activeSummary =
    selection !== 'all' ? summariseCategory(selection) : null;

  return (
    <div className="inventory">
      <div className="page">
        <header className="inventory__head">
          <p className="section-label">Cultural Inventory</p>
          <h1 className="inventory__title">
            Six shelves of <em>living memory</em>
          </h1>
          <p className="inventory__lede">
            Everything ROOTS holds, shelved the way communities keep it: tales, festivals,
            customs, made things, dishes and spoken history. Pick a shelf, narrow it by
            country and location, and open any contribution to read it in full. These are
            the same records the atlas pins and Search indexes — one archive, three doors.
          </p>

          <dl className="inventory__stats" aria-label="Archive totals">
            <div>
              <dt>Contributions</dt>
              <dd>{totals.contributions}</dd>
            </div>
            <div>
              <dt>Countries</dt>
              <dd>{totals.countries}</dd>
            </div>
            <div>
              <dt>Places</dt>
              <dd>{totals.places}</dd>
            </div>
            <div>
              <dt>Tellings held</dt>
              <dd>{totals.versions}</dd>
            </div>
          </dl>
        </header>

        {categoryId && !isValidCategory ? (
          <section className="inventory__invalid" aria-labelledby="inventory-invalid-title">
            <p className="section-label">That shelf is not in the inventory</p>
            <h2 id="inventory-invalid-title" className="inventory__invalid-title">
              “{categoryId}” isn’t one of the six shelves
            </h2>
            <p className="inventory__invalid-lede">
              The inventory keeps Folklore, Festivals, Traditions, Arts and Crafts, Cuisine
              and Oral Histories. Choose one below — or browse everything at once.
            </p>
            <p className="inventory__invalid-actions">
              <Link to="/inventory" className="btn btn--primary btn--md">
                Browse the whole inventory
              </Link>
            </p>
          </section>
        ) : (
          <>
            {/* ---- the six shelves ---- */}
            <section aria-labelledby="inventory-shelves-title">
              <h2 id="inventory-shelves-title" className="sr-only">
                The six categories
              </h2>
              <ul className="inventory__shelves">
                {summaries.map((summary) => (
                  <li key={summary.category.id}>
                    <CategoryCard summary={summary} />
                  </li>
                ))}
              </ul>
            </section>

            {/* ---- the browser for the selected shelf ---- */}
            <section
              id="inventory-browser"
              className="inventory__browser"
              aria-labelledby="inventory-browser-title"
            >
              <div className="inventory__browser-head">
                <p className="section-label">
                  {selection === 'all'
                    ? 'Browsing everything'
                    : `Shelf ${INVENTORY_META[selection].index} · ${INVENTORY_META[selection].shelf}`}
                </p>
                <h2 id="inventory-browser-title" className="inventory__browser-title">
                  {selection === 'all'
                    ? 'Every contribution'
                    : activeSummary?.category.label}
                </h2>
                <p className="inventory__browser-blurb">
                  {selection === 'all'
                    ? 'All six shelves at once. Narrow the list by country, then state or province, district and village — each choice only ever offers places the archive actually holds.'
                    : INVENTORY_META[selection].longBlurb}
                </p>

                {activeSummary && (
                  <p className="inventory__browser-counts">
                    <span>
                      <strong>{activeSummary.contributions}</strong> contributions
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong>{activeSummary.countries}</strong> countries
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong>{activeSummary.places}</strong> places
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong>{activeSummary.versions}</strong> tellings
                    </span>
                  </p>
                )}
              </div>

              <nav className="inventory__tabs" aria-label="Choose a category">
                <Link
                  to="/inventory#inventory-browser"
                  className="inventory__tab"
                  data-active={selection === 'all'}
                  aria-current={selection === 'all' ? 'page' : undefined}
                >
                  All contributions
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/inventory/${cat.id}#inventory-browser`}
                    className="inventory__tab"
                    style={{ '--cat-ink': cat.ink } as React.CSSProperties}
                    data-active={selection === cat.id}
                    aria-current={selection === cat.id ? 'page' : undefined}
                  >
                    {cat.label}
                  </Link>
                ))}
              </nav>

              <InventoryFilters
                filter={filter}
                countries={countries}
                states={states}
                districts={districts}
                villages={villages}
                onCountryChange={(value) => updateFilter({ country: value || undefined })}
                onStateChange={(value) =>
                  updateFilter({ country: filter.country, state: value || undefined })
                }
                onDistrictChange={(value) =>
                  updateFilter({
                    country: filter.country,
                    state: filter.state,
                    district: value || undefined,
                  })
                }
                onVillageChange={(value) =>
                  updateFilter({
                    country: filter.country,
                    state: filter.state,
                    district: filter.district,
                    village: value || undefined,
                  })
                }
                onClear={clearFilters}
              />

              <p className="inventory__results" role="status" aria-live="polite">
                Showing <strong>{results.length}</strong> of {shelf.length}{' '}
                {shelf.length === 1 ? 'contribution' : 'contributions'} —{' '}
                {describeFilter(selection, filter)}
                {hasLocationFilter(filter) && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      className="inventory__results-clear"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </button>
                  </>
                )}
              </p>

              {results.length > 0 ? (
                <ul className="inventory__results-grid">
                  {results.map((story) => (
                    <li key={story.id}>
                      <ContributionCard story={story} />
                    </li>
                  ))}
                </ul>
              ) : (
                <section className="inventory__empty" aria-labelledby="inventory-empty-title">
                  <p className="section-label">Nothing on this shelf, here</p>
                  <h3 id="inventory-empty-title" className="inventory__empty-title">
                    No contributions match that place yet
                  </h3>
                  <p className="inventory__empty-lede">
                    There is nothing {describeFilter(selection, filter)} in the archive. Step
                    back up the cascade — or be the first to contribute it.
                  </p>
                  <p className="inventory__empty-actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--md"
                      onClick={clearFilters}
                    >
                      Clear location filters
                    </button>
                    <Link to="/contribute" className="inventory__empty-link">
                      Contribute a story
                    </Link>
                  </p>
                </section>
              )}
            </section>

            <section className="inventory__elsewhere" aria-labelledby="inventory-elsewhere-title">
              <h2 id="inventory-elsewhere-title" className="section-label">
                The same archive, other doors
              </h2>
              <p className="inventory__elsewhere-lede">
                Every contribution above is also pinned on the atlas and findable through
                Search — by place, title, contributor or category.
              </p>
              <p className="inventory__elsewhere-actions">
                <Link to="/explore" className="btn btn--secondary btn--md">
                  Open the atlas
                </Link>
                <Link to="/search" className="btn btn--secondary btn--md">
                  Search the archive
                </Link>
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
