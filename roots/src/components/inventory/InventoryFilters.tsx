import type { InventoryLocationFilter, InventoryOption } from '../../inventory/inventory';
import './InventoryFilters.css';

interface InventoryFiltersProps {
  filter: InventoryLocationFilter;
  countries: InventoryOption[];
  states: InventoryOption[];
  districts: InventoryOption[];
  villages: InventoryOption[];
  /** Changing a level clears everything below it — handled by the page. */
  onCountryChange: (value: string) => void;
  onStateChange: (value: string) => void;
  onDistrictChange: (value: string) => void;
  onVillageChange: (value: string) => void;
  onClear: () => void;
}

/**
 * Country → state/province → district → village filters for one shelf.
 *
 * Native `<select>`s, each labelled, each offering only the values that
 * actually exist under the levels above it, with contribution counts.
 * Every control changes the result set immediately; "Clear location
 * filters" only appears when a filter is set, so there is never a dead
 * control on the shelf.
 */
export default function InventoryFilters({
  filter,
  countries,
  states,
  districts,
  villages,
  onCountryChange,
  onStateChange,
  onDistrictChange,
  onVillageChange,
  onClear,
}: InventoryFiltersProps) {
  const hasAny = Boolean(filter.country || filter.state || filter.district || filter.village);

  return (
    <form
      className="inventory-filters"
      aria-label="Filter by country and location"
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="inventory-filter">
        <label htmlFor="inventory-country">Country</label>
        <select
          id="inventory-country"
          value={filter.country ?? ''}
          onChange={(e) => onCountryChange(e.target.value)}
        >
          <option value="">All countries</option>
          {countries.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label} ({o.count})
            </option>
          ))}
        </select>
      </div>

      <div className="inventory-filter">
        <label htmlFor="inventory-state">State or province</label>
        <select
          id="inventory-state"
          value={filter.state ?? ''}
          disabled={!filter.country}
          onChange={(e) => onStateChange(e.target.value)}
        >
          <option value="">
            {filter.country ? 'All states & provinces' : 'Choose a country first'}
          </option>
          {states.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label} ({o.count})
            </option>
          ))}
        </select>
      </div>

      <div className="inventory-filter">
        <label htmlFor="inventory-district">District</label>
        <select
          id="inventory-district"
          value={filter.district ?? ''}
          disabled={!filter.state}
          onChange={(e) => onDistrictChange(e.target.value)}
        >
          <option value="">{filter.state ? 'All districts' : 'Choose a state first'}</option>
          {districts.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label} ({o.count})
            </option>
          ))}
        </select>
      </div>

      <div className="inventory-filter">
        <label htmlFor="inventory-village">Village</label>
        <select
          id="inventory-village"
          value={filter.village ?? ''}
          disabled={!filter.district}
          onChange={(e) => onVillageChange(e.target.value)}
        >
          <option value="">{filter.district ? 'All villages' : 'Choose a district first'}</option>
          {villages.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label} ({o.count})
            </option>
          ))}
        </select>
      </div>

      {hasAny && (
        <button type="button" className="inventory-filters__clear" onClick={onClear}>
          Clear location filters
        </button>
      )}
    </form>
  );
}
