/**
 * The in-page reading interface. Opening any book on the shelves or the stage
 * brings the reader up over the library hall: the book stands opened at the
 * left — cover lifted, leaves fanned, as in the reference detail view — and
 * the telling is read page by page at the right, without leaving the page.
 *
 * The reader is honest about what a record is: attribution follows the same
 * permission the atlas enforces (withheld names are never resolved), versions
 * are listed as versions, and the closing page carries the keeping note.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { StoryRecord } from '../../services/folkloreService';
import { categoryById } from '../../map/categories';
import { namedContributors, relatedStories, withheldNotice } from '../../explore/relations';
import type { LibraryCollection } from '../../library/collections';
import { BookVisual, CoverPlate } from './BookVisual';

interface ReaderPage {
  label: string;
  content: ReactNode;
}

interface ReaderProps {
  story: StoryRecord;
  collection?: LibraryCollection;
  saved: boolean;
  onToggleSave: (story: StoryRecord) => void;
  onClose: () => void;
  onOpenStory: (storyId: string) => void;
}

export default function Reader({
  story,
  collection,
  saved,
  onToggleSave,
  onClose,
  onOpenStory,
}: ReaderProps) {
  const [page, setPage] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const cat = categoryById[story.category];
  const named = namedContributors(story);
  const notice = withheldNotice(story);
  const related = relatedStories(story);

  const pages = useMemo<ReaderPage[]>(() => {
    const out: ReaderPage[] = [
      {
        label: 'About this telling',
        content: (
          <>
            <p className="lib-reader__lead">{story.summary}</p>
            {story.entry.slice(0, 1).map((para) => (
              <p key={para.slice(0, 32)} className="lib-reader__para">
                {para}
              </p>
            ))}
          </>
        ),
      },
    ];

    story.entry.slice(1).forEach((para) => {
      out.push({
        label: 'The account continues',
        content: (
          <p className="lib-reader__para lib-reader__para--first">{para}</p>
        ),
      });
    });

    out.push({
      label: 'Versions of this telling',
      content: (
        <>
          <p className="lib-reader__para lib-reader__para--first">
            This is the telling shelved here, kept with its contributors. The
            same story is also held in other tellings:
          </p>
          <ul className="lib-reader__versions">
            {story.versions.map((v) => (
              <li key={v.label}>
                <strong>{v.label}</strong>
                <span className="lib-reader__version-meta">
                  {v.place} · {v.language}
                </span>
                <span>{v.note}</span>
              </li>
            ))}
          </ul>
          {story.versions.length === 0 && (
            <p className="lib-reader__para">No other tellings are recorded yet.</p>
          )}
        </>
      ),
    });

    out.push({
      label: 'Keeping this record',
      content: (
        <>
          <dl className="lib-reader__meta">
            <div>
              <dt>Language</dt>
              <dd>{story.language}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>
                <Link to={`/inventory/${story.category}`}>{cat.label}</Link>
              </dd>
            </div>
            <div>
              <dt>Place</dt>
              <dd>
                {story.village} · {story.district} · {story.state}, {story.country}
              </dd>
            </div>
            <div>
              <dt>Coordinates</dt>
              <dd>
                {story.lat.toFixed(4)}, {story.lng.toFixed(4)}
              </dd>
            </div>
          </dl>

          <h3 className="lib-reader__subhead">Attribution</h3>
          {named.length > 0 ? (
            <ul className="lib-reader__credits">
              {named.map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong>
                  <span>
                    {c.credit} — {c.place}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lib-reader__para lib-reader__para--first">{notice}</p>
          )}

          {related.length > 0 && (
            <>
              <h3 className="lib-reader__subhead">Related traditions</h3>
              <div className="lib-reader__related">
                {related.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="lib-reader__chip"
                    onClick={() => onOpenStory(r.id)}
                  >
                    {r.title}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      ),
    });

    return out;
  }, [story.id]);

  const pageCount = pages.length;
  const current = pages[Math.min(page, pageCount - 1)];

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [page]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight') {
        setPage((p) => Math.min(pageCount - 1, p + 1));
      } else if (event.key === 'ArrowLeft') {
        setPage((p) => Math.max(0, p - 1));
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pageCount]);

  const coverColor = collection?.coverColor ?? cat.color;

  return createPortal(
    <div
      className="lib-reader"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="lib-reader__sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lib-reader-title"
      >
        <button
          ref={closeRef}
          type="button"
          className="lib-reader__close"
          aria-label="Close reader"
          onClick={onClose}
        >
          ×
        </button>

        <div className="lib-reader__book" aria-hidden="true">
          <div className="lib-reader__book-frame">
            <BookVisual
              opened
              saved={saved}
              coverColor={coverColor}
              coverInk={cat.ink}
              kicker={collection ? `Collection ${collection.numeral}` : 'ROOTS Library'}
              title={story.title}
              subtitle={story.village}
              footer={story.language}
              plate={<CoverPlate story={story} />}
            />
          </div>
        </div>

        <div className="lib-reader__main">
          <header className="lib-reader__head">
            <p className="lib-reader__kicker">
              {collection ? `${collection.name} · ` : ''}
              {cat.label} · {story.language}
            </p>
            <h2 id="lib-reader-title" className="lib-reader__title">
              {story.title}
            </h2>
            <p className="lib-reader__place">
              {story.village} · {story.district} · {story.state}, {story.country}
            </p>
          </header>

          <div className="lib-reader__scroll" ref={scrollRef} tabIndex={0} aria-label={current.label}>
            <p className="lib-reader__pagelabel" aria-live="polite">
              {current.label}
            </p>
            <div className="lib-reader__page" key={page}>
              {current.content}
            </div>
          </div>

          <footer className="lib-reader__foot">
            <div className="lib-reader__pager" aria-label="Reading pages">
              <button
                type="button"
                className="lib-reader__pagebtn"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
              >
                ← Prev
              </button>
              <span className="lib-reader__indicator" aria-live="polite">
                Page {page + 1} of {pageCount}
              </span>
              <button
                type="button"
                className="lib-reader__pagebtn"
                onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                disabled={page >= pageCount - 1}
              >
                Next →
              </button>
            </div>

            <div className="lib-reader__actions">
              <button
                type="button"
                className="lib-reader__action"
                aria-pressed={saved}
                onClick={() => onToggleSave(story)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6.8 4.2h10.4v15.6L12 16.6l-5.2 3.2V4.2Z" />
                </svg>
                {saved ? 'In your reading list' : 'Save to reading list'}
              </button>
              <Link className="lib-reader__action lib-reader__action--solid" to={`/story/${story.id}`}>
                Full entry
              </Link>
              <Link
                className="lib-reader__action"
                to={`/corroborate?accounts=${[story.id, ...related.map((r) => r.id)].join(',')}`}
              >
                Compare accounts
              </Link>
            </div>
          </footer>
        </div>
      </div>
    </div>,
    document.body,
  );
}
