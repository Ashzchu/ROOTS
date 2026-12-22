import { useEffect, useState, type CSSProperties } from 'react';
import { apiGet } from '../../services/apiClient';
import { apiConfig } from '../../config/apiConfig';
import { collections } from '../../library/collections';
import { BookCard } from './BookVisual';

interface Resource {
  id: string;
  zone: string;
  title: string;
  city: string;
  region: string;
  country: string;
  type: string;
  link: string;
}
interface Results { total: number; items: Resource[] }
interface Preview { shelves: (Results & { zone: string })[]; types: string[] }

export default function ResourceShelves({ tilt }: { tilt: (id: string) => string }) {
  const [preview, setPreview] = useState<Preview>();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [offset, setOffset] = useState(0);
  const [results, setResults] = useState<Results>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const q = query.trim();
  const searching = Boolean(q || type);

  useEffect(() => {
    if (!apiConfig.isConfigured || (preview && !searching)) return;
    let active = true;
    setFailed(false);
    const timer = window.setTimeout(async () => {
      try {
        if (!preview) {
          const data = await apiGet<Preview>('/api/library/shelves');
          if (active) setPreview(data);
        } else {
          const params = new URLSearchParams({ q, type, offset: String(offset) });
          const data = await apiGet<Results>('/api/library/search?' + params);
          if (active) setResults(data);
        }
      } catch {
        if (active) setFailed(true);
      }
    }, searching ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [preview, q, type, offset, retry, searching]);

  function reset() {
    setResults(undefined);
    setOffset(0);
    setFailed(false);
  }

  if (!apiConfig.isConfigured) return null;
  const shelves = searching ? [] : preview?.shelves;
  const total = preview?.shelves.reduce((n, shelf) => n + shelf.total, 0);
  return (
    <div className="lib-resources">
      <div className="lib-resource-tools" role="search" aria-label="Folklore resources">
        <input type="search" aria-label="Search folklore resources" maxLength={200}
          placeholder={`Search ${total ?? ''} folklore resources`} value={query}
          onChange={e => {
            if (e.target.value.trim() !== q) reset();
            setQuery(e.target.value);
          }} />
        <select aria-label="Resource type" value={type}
          onChange={e => { reset(); setType(e.target.value); }}>
          <option value="">All types</option>
          {preview?.types.map(t => <option key={t}>{t}</option>)}
        </select>
        {searching && <button onClick={() => { reset(); setQuery(''); setType(''); }}>Clear</button>}
        <a href={`#shelf-${collections[0].id}`}>Reading room collections ↓</a>
      </div>
      <div role="status" className="lib-shelf__desc">
        {failed ? <>Resources unavailable. <button onClick={() => setRetry(n => n + 1)}>Retry</button></>
          : !preview || (searching && !results) ? 'Loading resources…'
          : searching ? results?.total ? `${results.total} matching resources` : 'No matching resources.'
          : total ? 'Open a resource in a new tab, or search all zones by title, place or type.'
          : 'No resources available.'}
      </div>
      {searching && results && (
        <>
          {results.items.map(item => (
            <a key={item.id} className="lib-doc-book lib-resource-result" href={item.link}
              target="_blank" rel="noopener noreferrer">
              <span className="lib-doc-step-copy">
                <strong>{item.title}</strong>
                <span>{[item.city, item.region, item.country, item.zone, item.type].join(' · ')}</span>
              </span>
              <span className="lib-doc-open">Open ↗</span>
            </a>
          ))}
          {results.total > 24 && <div className="lib-resource-tools">
            <button disabled={!offset} onClick={() => { setResults(undefined); setOffset(offset - 24); }}>Previous</button>
            {offset + 1}–{offset + results.items.length} of {results.total}
            <button disabled={offset + results.items.length >= results.total}
              onClick={() => { setResults(undefined); setOffset(offset + 24); }}>Next</button>
          </div>}
        </>
      )}
      {shelves?.map(({ zone, total, items }, i) => (
        <section className="lib-shelf" key={zone} aria-label={zone}>
          <div className="lib-shelf__head">
            <div>
              <p className="lib-shelf__kicker">Folklore resources</p>
              <h3 className="lib-shelf__name">{zone}</h3>
            </div>
            <p className="lib-shelf__count">{items.length} of {total}</p>
          </div>
          <div className="lib-shelf__grid">
            {items.map(item => (
              <BookCard key={item.id} className="lib-shelf-book" badge="Open ↗"
                ariaLabel={`Open ${item.title} — ${item.city}, ${item.region}, ${item.country} · ${item.type} (new tab)`}
                onClick={() => window.open(item.link, '_blank', 'noopener,noreferrer')}
                style={{ '--r': tilt(item.id) } as CSSProperties}
                coverColor={collections[i % collections.length].coverColor}
                coverInk="#f3ead2" kicker={item.type} title={item.title}
                subtitle={[item.city, item.region, item.country].join(' · ')} footer={zone} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
