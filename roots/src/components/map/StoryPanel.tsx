import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { StoryRecord } from '../../services/folkloreService';
import { categoryById } from '../../map/categories';
import { markerSvg } from '../../map/markerSvg';
import './StoryPanel.css';

interface StoryPanelProps {
  story: StoryRecord;
  onClose: () => void;
  onOpenEntry: (story: StoryRecord) => void;
}

/**
 * In-page information panel for a selected pin.
 * Slides in from the right on desktop, from the bottom on narrow screens.
 */
export default function StoryPanel({ story, onClose, onOpenEntry }: StoryPanelProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const cat = categoryById[story.category];

  // Move focus to the panel's close button when it opens, and restore on close.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <aside
      className="story-panel"
      aria-labelledby="story-panel-title"
      role="dialog"
      aria-modal="false"
    >
      <header className="story-panel__head">
        <span className="story-panel__category">
          <span
            className="story-panel__glyph"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: markerSvg(cat, 20) }}
          />
          {cat.label}
        </span>

        <button
          ref={closeRef}
          type="button"
          className="story-panel__close"
          onClick={onClose}
          aria-label="Close story panel"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>

      <h2 id="story-panel-title" className="story-panel__title">
        {story.title}
      </h2>

      <p className="story-panel__place">
        {[...new Set([story.village, story.district, story.state, story.country].filter(Boolean))].join(' · ')}
        {story.locationPrecision === 'district' && ` · Approximate district location (${story.mapLabel || story.district})`}
        {story.locationPrecision === 'nearby' && ` · Approximate location near ${story.mapLabel}`}
        {story.locationPrecision === 'city' && ` · City location (${story.mapLabel})`}
      </p>

      <p className="story-panel__summary">{story.summary}</p>

      <dl className="story-panel__meta">
        <div>
          <dt>Language</dt>
          <dd>{story.language}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{cat.label}</dd>
        </div>
        <div>
          <dt>{story.attribution === 'withheld' ? 'Attribution' : 'Contributor'}</dt>
          <dd>
            {story.attribution === 'withheld'
              ? 'Withheld at the contributors’ request'
              : story.contributor || 'Anonymous'}
          </dd>
        </div>
      </dl>

      <div className="story-panel__actions">
        <button
          type="button"
          className="btn btn--primary btn--md"
          onClick={() => onOpenEntry(story)}
        >
          Open the folklore entry
        </button>
        <Link to="/contribute" className="story-panel__link">
          Add your own account
        </Link>
      </div>
    </aside>
  );
}
