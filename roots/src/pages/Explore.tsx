import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AtlasMap from '../components/map/AtlasMap';
import AtlasFilters from '../components/map/AtlasFilters';
import StoryPanel from '../components/map/StoryPanel';
import UnifiedSearch from '../components/explore/UnifiedSearch';
import LocationDossier from '../components/explore/LocationDossier';
import { stories, getStory, useFolkloreVersion, type StoryRecord } from '../services/folkloreService';
import { categoryIds, type CategoryId } from '../map/categories';
import {
  clearStory,
  highlightStory,
  hydrateFromParams,
  selectPlace,
  selectStory,
  setActiveCategories,
  toggleCategory,
  useAtlasState,
} from '../explore/store';
import { isPlaceSelected, type DrillPath } from '../explore/drill';
import './Explore.css';

/**
 * /explore — the interactive 2D atlas.
 *
 * Selection lives in the shared store (`src/explore/store.ts`), so whatever is
 * picked here is also what Search shows, and vice versa. The map view itself is
 * driven by that same path.
 */
export default function Explore() {
  const catalogueVersion = useFolkloreVersion();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const state = useAtlasState();

  const activeCategories = useMemo(
    () => new Set<CategoryId>(state.activeCategories),
    [state.activeCategories],
  );

  const selected = state.selectedStoryId ? getStory(state.selectedStoryId) ?? null : null;
  const mappedStories = useMemo(
    () => stories.filter(story => story.locationPrecision !== 'unmapped'),
    [catalogueVersion],
  );

  const highlightTimer = useRef<number | null>(null);

  const counts = useMemo(() => {
    const c = {} as Record<CategoryId, number>;
    for (const id of categoryIds) c[id] = 0;
    for (const s of stories) c[s.category] += 1;
    return c;
  }, [catalogueVersion]);

  const onToggleCategory = useCallback((id: CategoryId) => {
    toggleCategory(id);
  }, []);

  const onlyCategory = useCallback((id: CategoryId) => {
    setActiveCategories([id]);
  }, []);

  const showAll = useCallback(() => {
    setActiveCategories(categoryIds);
  }, []);

  /** A search hit on a story: drill to its place, open the panel, pulse the pin. */
  const openStoryFromMap = useCallback((story: StoryRecord) => {
    selectStory(story, { highlight: true });

    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => highlightStory(null), 5200);
  }, []);

  /* Deep link: /explore?story=<id> opens that pin; a bare place in the query
     string (/explore?country=India&state=Kerala) opens that place. */
  useEffect(() => {
    hydrateFromParams(searchParams);
    // Only on first mount; later navigation is driven by the UI.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = searchParams.get('story');
    if (id) {
      const story = mappedStories.find(record => record.id === id);
      if (story) openStoryFromMap(story);
    }
  }, [mappedStories, openStoryFromMap, searchParams]);

  const openEntry = useCallback(
    (story: StoryRecord) => navigate(`/story/${story.id}`),
    [navigate],
  );

  const onPathChange = useCallback((path: DrillPath) => {
    selectPlace(path);
  }, []);

  return (
    <div className="explore">
      <div className="page explore__head">
        <div className="explore__intro">
          <p className="section-label">Explore</p>
          <h1 className="explore__title">
            The illustrated <em>atlas</em>
          </h1>
          <p className="explore__lede">
            Panorama, zoom and drag across the world. Pins mark where folklore has been
            contributed — tap one to read its entry, or search for a place, a story or a
            contributor.
          </p>
        </div>

        <UnifiedSearch destination="explore" />
      </div>

      <div className="page explore__layout">
        <div className="explore__mapwrap">
          <AtlasMap
            stories={mappedStories}
            activeCategories={activeCategories}
            path={state.path}
            onPathChange={onPathChange}
            highlightedId={state.highlightedStoryId}
            selectedId={state.selectedStoryId}
            onSelect={(story) => (story ? selectStory(story) : clearStory())}
          />

          {selected && (
            <StoryPanel
              story={selected}
              onClose={() => clearStory()}
              onOpenEntry={openEntry}
            />
          )}
        </div>

        <aside className="explore__rail">
          <AtlasFilters
            active={activeCategories}
            counts={counts}
            onToggle={onToggleCategory}
            onOnly={onlyCategory}
            onAll={showAll}
          />

          {/* The dossier for the place currently selected on the map. At the
              world view there is no single place, so the legend stands in. */}
          {isPlaceSelected(state.path) ? (
            <LocationDossier
              path={state.path}
              onOpenStory={openStoryFromMap}
              onSelectPlace={selectPlace}
              compact
            />
          ) : (
            <div className="explore__legend explore__legend--inline">
              <p className="section-label explore__legend-label">Reading the atlas</p>
              <p className="explore__legend-body">
                Six categories, each with its own marker. Click a pin for the village and
                story title; click again to open the panel.
              </p>
              <p className="explore__legend-body">
                Select a country on the map, or search for a place, to see what folklore is
                held there.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
