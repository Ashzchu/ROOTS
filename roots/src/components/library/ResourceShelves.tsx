import { useMemo, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fold } from '../../explore/searchIndex';
import {
  countryOptions, districtOptions, filterByLocation, inventoryStories,
  isCategoryId, stateOptions, villageOptions,
} from '../../inventory/inventory';
import { categories, categoryById } from '../../map/categories';
import { inventoryRecords, placeLabel } from '../../services/folkloreService';
import InventoryFilters from '../inventory/InventoryFilters';
import { BookCard } from './BookVisual';

interface ShelfProps {
  tilt: (id: string) => string;
  openReader: (id: string, invoker: HTMLElement) => void;
  savedIds: string[];
  loading: boolean;
  failed: boolean;
}

const batch = 24;
const locationKeys = ['country', 'state', 'district', 'village'];

export default function ResourceShelves({ tilt, openReader, savedIds, loading, failed }: ShelfProps) {
  const [params, setParams] = useSearchParams();
  const [limit, setLimit] = useState(batch);
  const query = params.get('q') ?? '';
  const rawCategory = params.get('category');
  const normalizedCategory = rawCategory?.trim().toLowerCase() ?? '';
  const hasCategoryParam = normalizedCategory.length > 0 && normalizedCategory !== 'all';
  const invalidCategory = hasCategoryParam && !isCategoryId(normalizedCategory);
  const selection = isCategoryId(normalizedCategory) ? normalizedCategory : 'all';
  const type = params.get('type');
  const savedOnly = params.has('saved');
  const country = params.get('country') || undefined;
  const state = params.get('state') || undefined;
  const district = params.get('district') || undefined;
  const village = params.get('village') || undefined;
  const records = inventoryRecords;
  const types = useMemo(() => [...new Set(records.flatMap(s => s.library ? [s.library.type] : []))]
    .sort((a, b) => a.localeCompare(b)), [records]);
  const index = useMemo(() => new Map(records.map(s => [s.id, fold([
    s.title, s.summary, ...s.entry, placeLabel(s), s.language, categoryById[s.category].label,
    s.library?.type, s.library?.zone, s.attribution === 'permitted' ? s.contributor : '',
  ].join(' '))])), [records]);
  const words = fold(query).split(' ').filter(Boolean);
  const matches = invalidCategory
    ? []
    : filterByLocation(inventoryStories(selection), { country, state, district, village })
        .filter(s => (!savedOnly || savedIds.includes(s.id)) && (!type || s.library?.type === type)
          && words.every(word => index.get(s.id)?.includes(word)));

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    const level = locationKeys.indexOf(key);
    if (level >= 0 || key === 'category') locationKeys.slice(level + 1).forEach(k => next.delete(k));
    if (key === 'category') next.delete('type');
    if (value) next.set(key, value);
    else next.delete(key);
    setLimit(batch);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return (
    <section className="lib-resources" aria-label="Search the Library">
      <div className="lib-resource-tools">
        <input id="inventory-query" type="search" aria-label="Search contributions"
          placeholder="Search titles, stories, places or contributors" value={query}
          onChange={event => update('q', event.target.value)} />
        <select aria-label="Category" value={selection === 'all' ? '' : selection} onChange={event => update('category', event.target.value)}>
          <option value="">All categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select aria-label="Resource type" value={type ?? ''} onChange={event => update('type', event.target.value)}>
          <option value="">All types</option>
          {types.map(t => <option key={t}>{t}</option>)}
        </select>
        <button type="button" aria-pressed={savedOnly} onClick={() => update('saved', savedOnly ? '' : '1')}>
          Reading list ({savedIds.length})
        </button>
      </div>
      <InventoryFilters filter={{ country, state, district, village }}
        countries={countryOptions(selection)} states={stateOptions(selection, { country })}
        districts={districtOptions(selection, { country, state })}
        villages={villageOptions(selection, { country, state, district })}
        onCountryChange={value => update('country', value)}
        onStateChange={value => update('state', value)}
        onDistrictChange={value => update('district', value)}
        onVillageChange={value => update('village', value)}
        onClear={() => update('country', '')} />
      <div className="lib-results">
        <span role="status">{loading ? 'Opening the Library…' : failed ? 'Some books could not load.'
          : invalidCategory ? `Unknown category “${rawCategory?.trim()}”. Choose a valid category or return to the full Library.`
          : matches.length ? `${matches.length} ${matches.length === 1 ? 'book' : 'books'}`
          : savedOnly && !savedIds.length ? 'Open a book to save it to your reading list.' : 'No books match these filters.'}</span>
        {failed && <button onClick={() => window.location.reload()}>Retry</button>}
        {invalidCategory && <button type="button" onClick={() => update('category', '')}>Show all books</button>}
        {params.size > 0 && <button onClick={() => {
          setLimit(batch);
          setParams({}, { replace: true, preventScrollReset: true });
        }}>Clear all</button>}
      </div>
      <div className="lib-shelf__grid">
        {matches.slice(0, limit).map(story => {
          const cat = categoryById[story.category];
          const place = placeLabel(story);
          return (
            <BookCard key={story.id} className="lib-shelf-book" badge="Read"
              ariaLabel={`Read ${story.title} — ${place}`} saved={savedIds.includes(story.id)}
              onClick={event => openReader(story.id, event.currentTarget)}
              style={{ '--r': tilt(story.id) } as CSSProperties}
              coverColor="#404e37" coverInk="#f3ead2" kicker={story.library?.type ?? cat.label}
              title={story.title} subtitle={place} footer={story.library?.zone ?? story.language} />
          );
        })}
      </div>
      {limit < matches.length && <button type="button" className="lib-more"
        onClick={() => setLimit(limit + batch)}>Show more books</button>}
    </section>
  );
}
