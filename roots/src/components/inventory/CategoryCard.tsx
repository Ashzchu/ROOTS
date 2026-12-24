import { Link } from 'react-router-dom';
import { INVENTORY_META, type CategorySummary } from '../../inventory/inventory';
import CategoryArt, { BotanicalCorner } from './CategoryArt';
import './CategoryCard.css';

interface CategoryCardProps {
  summary: CategorySummary;
  /** 'full' on the inventory page, 'compact' in the homepage section. */
  variant?: 'full' | 'compact';
  /** Where the card leads. Defaults to that category's inventory shelf. */
  to?: string;
}

/**
 * One shelf of the Cultural Inventory.
 *
 * The whole card is a single router link — there is no decorative button
 * anywhere on it. The link carries the category in the URL so a shelf can
 * be shared, refreshed and arrived at from the homepage alike.
 */
export default function CategoryCard({ summary, variant = 'full', to }: CategoryCardProps) {
  const { category, contributions, countries, places } = summary;
  const meta = INVENTORY_META[category.id];
  const href = to ?? `/libraries?category=${category.id}#lib-shelves`;

  return (
    <Link
      to={href}
      className={`category-card category-card--${variant}`}
      style={
        {
          '--cat': category.color,
          '--cat-ink': category.ink,
        } as React.CSSProperties
      }
      aria-label={`Browse ${category.label}: ${contributions} contributions from ${countries} countries`}
    >
      <span className="category-card__art" aria-hidden="true">
        <BotanicalCorner className="botanical-corner--tl" />
        <BotanicalCorner className="botanical-corner--tr" />
        <BotanicalCorner className="botanical-corner--bl" />
        <BotanicalCorner className="botanical-corner--br" />
        <CategoryArt categoryId={category.id} />
      </span>

      <span className="category-card__body">
        <span className="category-card__head">
          <span className="category-card__index" aria-hidden="true">
            {meta.index}
          </span>
          <span className="category-card__shelf">{meta.shelf}</span>
        </span>

        <span className="category-card__title">{category.label}</span>

        <span className="category-card__blurb">
          {variant === 'full' ? meta.longBlurb : category.blurb}
        </span>

        <span className="category-card__counts">
          <span>
            <strong>{contributions}</strong> contributions
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong>{countries}</strong> {countries === 1 ? 'country' : 'countries'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong>{places}</strong> {places === 1 ? 'place' : 'places'}
          </span>
        </span>

        <span className="category-card__cta" aria-hidden="true">
          Browse the shelf
          <svg viewBox="0 0 16 16" fill="none">
            <path
              d="M2.5 8h11M9 3.5 13.5 8 9 12.5"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </span>
    </Link>
  );
}
