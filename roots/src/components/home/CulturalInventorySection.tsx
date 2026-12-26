import { Link } from 'react-router-dom';
import { categorySummaries, inventoryTotals } from '../../inventory/inventory';
import { useInventoryVersion } from '../../services/folkloreService';
import CategoryCard from '../inventory/CategoryCard';
import './CulturalInventorySection.css';

/**
 * The Cultural Inventory as a homepage section.
 *
 * The same six shelf cards the inventory page uses, in compact dress:
 * picking one goes straight to that shelf's browser. Counts are computed
 * from the archive records, so the section can never promise a shelf the
 * database does not hold.
 */
export default function CulturalInventorySection() {
  const { loading } = useInventoryVersion();
  const totals = inventoryTotals();
  return (
    <section className="page inventory-section" aria-labelledby="inventory-section-title">
      <header className="inventory-section__head">
        <p className="section-label">Library</p>
        <h2 id="inventory-section-title" className="inventory-section__title">
          Six shelves, <em>kept by hand</em>
        </h2>
        <p className="inventory-section__lede">
          Folklore, festivals, traditions, arts and crafts, cuisine and oral histories —{' '}
          {loading
            ? `${totals.contributions} featured contributions from ${totals.countries} countries while the full Library loads.`
            : `${totals.contributions} total Library contributions from ${totals.countries} countries, shelved by the people who carry them.`}{' '}
          Choose a shelf to read what it holds, or browse the full Library by country and place.
        </p>
      </header>

      <ul className="inventory-section__shelves">
        {categorySummaries().map((summary) => (
          <li key={summary.category.id}>
            <CategoryCard summary={summary} variant="compact" />
          </li>
        ))}
      </ul>

      <p className="inventory-section__more">
        <Link to="/libraries#lib-shelves" className="inventory-section__more-link">
          Browse every contribution in the Library
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M2.5 8h11M9 3.5 13.5 8 9 12.5"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
      </p>
    </section>
  );
}
