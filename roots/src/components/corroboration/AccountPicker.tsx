import { useMemo, useState } from 'react';
import { categories } from '../../map/categories';
import {
  categoryLabel,
  relatedSuggestions,
  type AccountOption,
} from '../../corroboration/accounts';
import { markerSvg } from '../../map/markerSvg';
import { categoryById } from '../../map/categories';
import './AccountPicker.css';

export const MAX_SELECTED = 6;

interface AccountPickerProps {
  options: AccountOption[];
  selected: string[];
  onToggle: (refId: string) => void;
  onClear: () => void;
  onAddCustom: (option: AccountOption) => void;
}

/**
 * Choose the accounts to compare.
 *
 * Archive records list first, each expandable to its versions (separate
 * tellings, selected separately). Community submissions and pasted
 * accounts follow. "Suggest related accounts" is a keyword-overlap
 * retrieval step — labelled as such, it proposes candidates only.
 */
export default function AccountPicker({
  options,
  selected,
  onToggle,
  onClear,
  onAddCustom,
}: AccountPickerProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [customTitle, setCustomTitle] = useState('');
  const [customText, setCustomText] = useState('');
  const [customLanguage, setCustomLanguage] = useState('');
  const [customSource, setCustomSource] = useState('');
  const [customError, setCustomError] = useState('');

  const atMax = selected.length >= MAX_SELECTED;

  const primaries = useMemo(
    () => options.filter((o) => o.kind === 'archive'),
    [options],
  );
  const versionsByRecord = useMemo(() => {
    const map = new Map<string, AccountOption[]>();
    options
      .filter((o) => o.kind === 'version')
      .forEach((o) => {
        const key = o.recordId ?? o.refId;
        map.set(key, [...(map.get(key) ?? []), o]);
      });
    return map;
  }, [options]);
  const submissions = useMemo(
    () => options.filter((o) => o.kind === 'submission'),
    [options],
  );
  const customs = useMemo(() => options.filter((o) => o.kind === 'custom'), [options]);

  const matches = (o: AccountOption) => {
    if (categoryFilter && o.category !== categoryFilter) return false;
    if (!query.trim()) return true;
    const haystack = `${o.title} ${o.placeLabel} ${o.language} ${o.originLabel}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  };

  const visiblePrimaries = primaries.filter(matches);
  const visibleSubmissions = submissions.filter(matches);
  const visibleCustoms = customs.filter(matches);

  const focus = options.find((o) => o.refId === selected[0]);
  const suggestions = useMemo(
    () => (focus ? relatedSuggestions(focus, options) : []),
    [focus, options],
  );
  const [showSuggestions, setShowSuggestions] = useState(false);

  const toggleExpanded = (recordId: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(recordId)) next.delete(recordId);
      else next.add(recordId);
      return next;
    });

  const addCustom = () => {
    const text = customText.trim();
    if (text.length < 20) {
      setCustomError('Paste at least a sentence or two of the account (20+ characters).');
      return;
    }
    setCustomError('');
    const refId = `custom:${Date.now().toString(36)}`;
    onAddCustom({
      refId,
      kind: 'custom',
      recordId: refId,
      title: customTitle.trim() || 'Pasted account',
      category: categoryFilter || '',
      language: customLanguage.trim() || 'Unspecified',
      text,
      source: customSource.trim(),
      creditDisplay: 'Pasted account',
      contributorIds: [],
      placeLabel: 'No place given',
      originLabel: 'Pasted by you, for this comparison only',
    });
    setCustomTitle('');
    setCustomText('');
    setCustomLanguage('');
    setCustomSource('');
  };

  const row = (o: AccountOption) => {
    const isSelected = selected.includes(o.refId);
    const disabled = atMax && !isSelected;
    const cat = o.category in categoryById ? categoryById[o.category as keyof typeof categoryById] : null;
    return (
        <label className="account-row__main">
          <input
            type="checkbox"
            className="account-row__check"
            checked={isSelected}
            disabled={disabled}
            onChange={() => onToggle(o.refId)}
            aria-label={`Compare “${o.title}”`}
          />
          <span className="account-row__text">
            <span className="account-row__title">
              {cat && (
                <span
                  className="account-row__glyph"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: markerSvg(cat, 16) }}
                />
              )}
              {o.title}
            </span>
            <span className="account-row__meta">
              {o.originLabel} · {o.placeLabel} · {o.language}
              {o.category ? ` · ${categoryLabel(o.category)}` : ''}
            </span>
            <span className="account-row__credit">{o.creditDisplay}</span>
          </span>
        </label>
    );
  };

  return (
    <section className="account-picker" aria-labelledby="account-picker-title">
      <div className="account-picker__head">
        <div>
          <h2 id="account-picker-title" className="account-picker__title">
            Choose accounts to compare
          </h2>
          <p className="account-picker__lede">
            Pick up to {MAX_SELECTED} accounts — archive records, their alternative
            tellings, community submissions, or accounts you paste in. Originals are
            never altered by a comparison.
          </p>
        </div>
        <p className="account-picker__count" role="status" aria-live="polite">
          <strong>{selected.length}</strong> of {MAX_SELECTED} selected
          {selected.length > 0 && (
            <button type="button" className="account-picker__clear" onClick={onClear}>
              Clear selection
            </button>
          )}
        </p>
      </div>

      <div className="account-picker__controls">
        <div className="account-picker__field">
          <label htmlFor="account-search">Search accounts</label>
          <input
            id="account-search"
            type="search"
            value={query}
            placeholder="Title, place or language…"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="account-picker__field">
          <label htmlFor="account-category">Category</label>
          <select
            id="account-category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        {focus && (
          <button
            type="button"
            className="btn btn--secondary btn--md account-picker__suggest-btn"
            onClick={() => setShowSuggestions((s) => !s)}
            aria-expanded={showSuggestions}
          >
            {showSuggestions
              ? 'Hide keyword suggestions'
              : `Suggest accounts related to “${focus.title}”`}
          </button>
        )}
      </div>

      {showSuggestions && focus && (
        <div className="account-picker__suggestions" aria-label="Keyword-overlap suggestions">
          <p className="account-picker__suggestions-note">
            Suggested by <strong>keyword overlap</strong> with “{focus.title}” — a simple
            retrieval step, not an AI judgement. Read the suggestions before adding them;
            related wording is a reason to compare, not evidence of agreement.
          </p>
          {suggestions.length === 0 ? (
            <p className="account-picker__empty">No other account shares much wording with this one.</p>
          ) : (
            <ul className="account-picker__suggestion-list">
              {suggestions.map((s) => {
                const isSelected = selected.includes(s.account.refId);
                return (
                  <li key={s.account.refId} className="account-picker__suggestion">
                    <span className="account-picker__suggestion-text">
                      <strong>{s.account.title}</strong>
                      <span>
                        {s.score}% keyword overlap · shared: {s.sharedTerms.join(', ')}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="account-picker__suggestion-add"
                      disabled={isSelected || atMax}
                      onClick={() => onToggle(s.account.refId)}
                    >
                      {isSelected ? 'Added' : atMax ? 'Selection full' : 'Add to comparison'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {visiblePrimaries.length === 0 && visibleSubmissions.length === 0 && visibleCustoms.length === 0 ? (
        <p className="account-picker__empty">
          No accounts match that search. Try a different title, place or category.
        </p>
      ) : (
        <div className="account-picker__groups">
          {visiblePrimaries.length > 0 && (
            <div>
              <h3 className="account-picker__group-title">Archive records</h3>
              <ul className="account-picker__list">
                {visiblePrimaries.map((o) => {
                  const versions = versionsByRecord.get(o.recordId ?? o.refId) ?? [];
                  const recordKey = o.recordId ?? o.refId;
                  const isOpen = expanded.has(recordKey);
                  return (
                    <li key={o.refId} className="account-row">
                      <div className="account-row__with-expand">
                        {row(o)}
                        {versions.length > 0 && (
                          <button
                            type="button"
                            className="account-row__expand"
                            aria-expanded={isOpen}
                            aria-label={`${isOpen ? 'Hide' : 'Show'} ${versions.length} other tellings of “${o.title}”`}
                            onClick={() => toggleExpanded(recordKey)}
                          >
                            {versions.length} more {versions.length === 1 ? 'telling' : 'tellings'}
                            <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
                              <path
                                d={isOpen ? 'M2.5 8 6 4.5 9.5 8' : 'M2.5 4 6 7.5 9.5 4'}
                                stroke="currentColor"
                                strokeWidth="1.3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                        )}
                      </div>
                      {isOpen && versions.length > 0 && (
                        <ul className="account-picker__versions">
                          {versions.filter(matches).map((v) => (
                            <li key={v.refId} className="account-row account-row--version">
                              {row(v)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {visibleSubmissions.length > 0 && (
            <div>
              <h3 className="account-picker__group-title">
                Community submissions <span>(received unverified, pending review)</span>
              </h3>
              <ul className="account-picker__list">
                {visibleSubmissions.map((o) => (
                  <li key={o.refId} className="account-row">
                    {row(o)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {visibleCustoms.length > 0 && (
            <div>
              <h3 className="account-picker__group-title">Pasted by you</h3>
              <ul className="account-picker__list">
                {visibleCustoms.map((o) => (
                  <li key={o.refId} className="account-row">
                    {row(o)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="account-picker__custom">
        <h3 className="account-picker__group-title">Or paste an account</h3>
        <p className="account-picker__custom-note">
          Paste the words of an account you have — as in the classic example: the same
          flood, told three ways. Pasted accounts are used for this comparison and kept
          with its stored result; they are never published.
        </p>
        <div className="account-picker__field">
          <label htmlFor="custom-account-title">Title (optional)</label>
          <input
            id="custom-account-title"
            type="text"
            value={customTitle}
            placeholder="e.g. Account B — sheltered by the tree"
            onChange={(e) => setCustomTitle(e.target.value)}
          />
        </div>
        <div className="account-picker__field">
          <label htmlFor="custom-account-language">Language (optional)</label>
          <input
            id="custom-account-language"
            type="text"
            value={customLanguage}
            placeholder="e.g. English"
            onChange={(e) => setCustomLanguage(e.target.value)}
          />
        </div>
        <div className="account-picker__field">
          <label htmlFor="custom-account-source">Source (optional)</label>
          <input
            id="custom-account-source"
            type="text"
            value={customSource}
            placeholder="e.g. Told by a village elder, 2023 — distinct sources count separately"
            onChange={(e) => setCustomSource(e.target.value)}
          />
        </div>
        <div className="account-picker__field">
          <label htmlFor="custom-account-text">Account text</label>
          <textarea
            id="custom-account-text"
            rows={4}
            value={customText}
            placeholder="Villagers sheltered around a sacred tree when the river overflowed…"
            aria-describedby={customError ? 'custom-account-error' : undefined}
            aria-invalid={Boolean(customError)}
            onChange={(e) => setCustomText(e.target.value)}
          />
        </div>
        {customError && (
          <p className="account-picker__error" id="custom-account-error" role="alert">
            {customError}
          </p>
        )}
        <button
          type="button"
          className="btn btn--secondary btn--md"
          disabled={atMax}
          onClick={addCustom}
        >
          {atMax ? 'Selection is full — clear a place first' : 'Add pasted account'}
        </button>
      </div>
    </section>
  );
}
