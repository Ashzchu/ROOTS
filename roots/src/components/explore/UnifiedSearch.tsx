import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FACET_LABELS, groupHits, searchAll, type SearchHit } from '../../explore/searchIndex';
import { selectPlace, selectStory, setActiveCategories, setQuery } from '../../explore/store';
import { categoryById } from '../../map/categories';
import { markerSvg } from '../../map/markerSvg';
import { getStory, useInventoryVersion } from '../../services/folkloreService';
import './UnifiedSearch.css';

interface UnifiedSearchProps {
  /** Controlled initial value (the shared store's query). */
  initialQuery?: string;
  /** Where picking a result should land. Defaults to the atlas. */
  destination?: 'explore' | 'search';
  /** Called after a result is picked, for pages that want to react. */
  onPick?: (hit: SearchHit) => void;
  /** Larger, hero-sized variant for the Search page. */
  size?: 'default' | 'large';
  autoFocus?: boolean;
}

/**
 * One search bar over all seven facets — country, state/province, district,
 * village, story title, contributor and cultural category.
 *
 * Results are grouped by facet and update as you type. Picking a place selects
 * it in the shared store (so the atlas drills to it) and, from the atlas,
 * staying in place is the sensible default; from elsewhere we navigate to the
 * atlas with the selection already applied.
 */
export default function UnifiedSearch({
  initialQuery = '',
  destination = 'explore',
  onPick,
  size = 'default',
  autoFocus = false,
}: UnifiedSearchProps) {
  const { version: catalogueVersion } = useInventoryVersion();
  const navigate = useNavigate();
  const [query, setQueryLocal] = useState(initialQuery);
  const [open, setOpen] = useState(Boolean(initialQuery.trim()));
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 560px)').matches : false,
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listId = useId();

  useEffect(() => {
    setQueryLocal(initialQuery);
    if (initialQuery.trim()) setOpen(true);
  }, [initialQuery]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 560px)');
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const hits = useMemo(() => searchAll(query, 12), [query, catalogueVersion]);
  const groups = useMemo(() => groupHits(hits), [hits]);

  // Flatten the grouped hits so arrow keys walk one list.
  const flat: SearchHit[] = useMemo(() => groups.flatMap((g) => g.hits), [groups]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const applyHit = (hit: SearchHit) => {
    setQuery(hit.facet === 'category' ? '' : hit.label);
    setQueryLocal(hit.facet === 'category' ? '' : hit.label);
    setOpen(false);
    inputRef.current?.blur();

    if (hit.facet === 'title') {
      const story = getStory(hit.recordIds[0]);
      if (story?.library || story?.locationPrecision === 'unmapped') {
        navigate(`/story/${story.id}`);
        return;
      }
      if (story) selectStory(story, { highlight: true });
    } else if (hit.path) {
      selectPlace(hit.path);
    }

    if (hit.facet === 'category' && hit.category) {
      setActiveCategories([hit.category]);
    }

    onPick?.(hit);

    if (destination === 'explore') {
      navigate('/explore');
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => Math.min(i + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && flat[activeIndex]) {
        e.preventDefault();
        applyHit(flat[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const clear = () => {
    setQueryLocal('');
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const hasQuery = query.trim().length >= 1;

  return (
    <div className={`usearch usearch--${size}`} ref={rootRef}>
      <div className="usearch__field">
        <span className="usearch__icon" aria-hidden="true">
          <svg viewBox="0 0 18 18" fill="none">
            <circle cx="7.8" cy="7.8" r="5.1" stroke="currentColor" strokeWidth="1.3" />
            <path d="M11.6 11.6 15.6 15.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </span>

        <label className="sr-only" htmlFor={`${listId}-input`}>
          Search by country, state, district, village, story title, contributor or category
        </label>
        <input
          ref={inputRef}
          id={`${listId}-input`}
          className="usearch__input"
          type="search"
          role="combobox"
          aria-expanded={open && flat.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && flat[activeIndex] ? `${listId}-opt-${flat[activeIndex].id}` : undefined
          }
          placeholder={
            isMobile
              ? 'Search places, stories…'
              : 'Country, state, district, village, story, contributor…'
          }
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQueryLocal(e.target.value);
            setOpen(true);
          }}
          onFocus={() => hasQuery && setOpen(true)}
          onKeyDown={onKeyDown}
        />

        {query && (
          <button type="button" className="usearch__clear" onClick={clear} aria-label="Clear search">
            <svg viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {open && hasQuery && (
        <div className="usearch__results" id={listId} role="listbox" aria-label="Search results">
          {flat.length === 0 ? (
            <p className="usearch__empty">
              Nothing in the atlas matches “{query.trim()}”. Try a country, a village, a
              contributor’s name or a story title.
            </p>
          ) : (
            groups.map(({ facet, hits: facetHits }) => (
              <section key={facet} className="usearch__group">
                <h3 className="usearch__group-label">{FACET_LABELS[facet]}</h3>
                <ul className="usearch__list">
                  {facetHits.map((hit) => {
                    const idx = flat.indexOf(hit);
                    const cat =
                      hit.facet === 'category' && hit.category
                        ? categoryById[hit.category]
                        : null;
                    const story =
                      hit.facet === 'title' ? getStory(hit.recordIds[0]) : null;
                    
                    return (
                      <li key={hit.id} role="presentation">
                        <button
                          type="button"
                          id={`${listId}-opt-${hit.id}`}
                          role="option"
                          aria-selected={idx === activeIndex}
                          className="usearch__hit"
                          data-active={idx === activeIndex}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => applyHit(hit)}
                        >
                          <span className="usearch__glyph" aria-hidden="true">
                            {cat ? (
                              <span
                                dangerouslySetInnerHTML={{ __html: markerSvg(cat, 18) }}
                              />
                            ) : story ? (
                              <span
                                dangerouslySetInnerHTML={{
                                  __html: markerSvg(categoryById[story.category], 18),
                                }}
                              />
                            ) : (
                              <svg viewBox="0 0 18 18" fill="none">
                                <circle cx="9" cy="9" r="6.4" stroke="currentColor" strokeWidth="1.1" />
                                <path d="M9 5.4v3.9l2.3 1.7" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
                              </svg>
                            )}
                          </span>

                          <span className="usearch__text">
                            <span className="usearch__label">
                              {highlightMatch(hit.label, hit.index, query)}
                            </span>
                            <span className="usearch__context">
                              {hit.context}
                              {hit.count > 1 && hit.facet !== 'country' && hit.facet !== 'category'
                                ? ` · ${hit.count} contributions`
                                : ''}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Wrap the matched run of a label in <mark>. Matching is accent-insensitive, so
 * the index is applied loosely and falls back to the whole label if it misses.
 */
function highlightMatch(label: string, index: number, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return label;
  const start = index;
  const end = Math.min(label.length, start + q.length);
  if (start > end || start >= label.length) return label;
  const before = label.slice(0, start);
  const mid = label.slice(start, end);
  const after = label.slice(end);
  if (!mid) return label;
  return (
    <>
      {before}
      <mark className="usearch__mark">{mid}</mark>
      {after}
    </>
  );
}
