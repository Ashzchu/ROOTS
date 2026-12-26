import { categories } from '../../map/categories';
import type { CategoryId } from '../../map/categories';
import { markerSvg } from '../../map/markerSvg';
import './AtlasFilters.css';

interface AtlasFiltersProps {
  active: Set<CategoryId>;
  counts: Record<CategoryId, number>;
  onToggle: (id: CategoryId) => void;
  onOnly: (id: CategoryId) => void;
  onAll: () => void;
}

/**
 * Category filters for the atlas. Each chip carries the same marker shape the
 * map uses, so the legend and the filter are the same vocabulary.
 */
export default function AtlasFilters({
  active,
  counts,
  onToggle,
  onOnly,
  onAll,
}: AtlasFiltersProps) {
  const allOn = active.size === categories.length;

  return (
    <div className="filters" role="group" aria-label="Filter by cultural category">
      <div className="filters__head">
        <p className="section-label filters__label">Featured categories</p>
        <button
          type="button"
          className="filters__all"
          onClick={onAll}
          disabled={allOn}
        >
          {allOn ? 'All shown' : 'Show all'}
        </button>
      </div>

      <ul className="filters__list">
        {categories.map((cat) => {
          const isOn = active.has(cat.id);
          return (
            <li key={cat.id}>
              <button
                type="button"
                className="filter"
                data-on={isOn}
                aria-pressed={isOn}
                onClick={() => onToggle(cat.id)}
                onDoubleClick={() => onOnly(cat.id)}
                title={cat.blurb}
              >
                <span
                  className="filter__glyph"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: markerSvg(cat, 18) }}
                />
                <span className="filter__label">{cat.label}</span>
                <span className="filter__count" aria-hidden="true">
                  {counts[cat.id] ?? 0}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
