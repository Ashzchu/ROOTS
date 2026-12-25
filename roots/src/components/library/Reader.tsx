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

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { placeLabel, type StoryRecord } from '../../services/folkloreService';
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
  const scrollRef = useRef<HTMLDivElement | null>(null);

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
            {story.entry.slice(0, 1).map((para, idx) => (
              <p key={`${idx}-${para.slice(0, 24)}`} className="lib-reader__para">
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

    if (story.versions.length) out.push({
      label: 'Versions of this telling',
      content: (
        <>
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
                <Link to={`/libraries?category=${story.category}#lib-shelves`} onClick={onClose}>{cat.label}</Link>
              </dd>
            </div>
            <div>
              <dt>Place</dt>
              <dd>
                {placeLabel(story)}
              </dd>
            </div>
            <div>
              <dt>{story.library ? 'Type' : 'Coordinates'}</dt>
              <dd>
                {story.library?.type ?? (story.locationPrecision === 'unmapped' ? 'Unmapped' : `${story.lat.toFixed(4)}, ${story.lng.toFixed(4)}`)}
              </dd>
            </div>
          </dl>

          <h3 className="lib-reader__subhead">Attribution</h3>
          {story.sourceUrl && (
            <a className="lib-source" href={story.sourceUrl} target="_blank" rel="noopener noreferrer">View source ↗</a>
          )}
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
  }, [story]);

  const pageCount = pages.length;
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [turn, setTurn] = useState<{ step: number; progress: number; finish?: boolean }>();
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const turning = turn?.finish !== undefined;

  const finishTurn = useCallback((step: number, commit = true) => {
    if (turning || !pages[page + step]) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (commit) setPage(page + step);
      setTurn(undefined);
      return;
    }
    setTurn(previous => ({ step, progress: previous?.progress ?? 0, finish: commit }));
  }, [page, pages, turning]);

  useEffect(() => {
    const active = turnRef.current;
    if (!active || active.finish === undefined) return;
    const frame = requestAnimationFrame(() => {
      setTurn(prev => (prev ? { ...prev, progress: prev.finish ? 1 : 0 } : undefined));
    });
    const timer = window.setTimeout(() => {
      const current = turnRef.current;
      if (current?.finish) setPage(page + current.step);
      setTurn(undefined);
    }, 360);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [turning, page]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || turning ||
        (event.target as Element).closest('a,button,input,select')) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = start.x - event.clientX;
    const dy = start.y - event.clientY;
    if (!turn && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
      drag.current = null;
      return;
    }
    const step = Math.sign(dx);
    if (Math.abs(dx) < 6 || !pages[page + step]) {
      setTurn(undefined);
      return;
    }
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const width = scrollRef.current?.clientWidth || 400;
      setTurn({ step, progress: Math.min(0.95, Math.abs(dx) / width) });
    }
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    const dx = start.x - event.clientX;
    const dy = start.y - event.clientY;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) && pages[page + Math.sign(dx)]) {
      finishTurn(Math.sign(dx));
    } else if (turn) {
      finishTurn(turn.step, false);
    } else if (Math.abs(dx) < 5 && Math.abs(dy) < 5 && scrollRef.current) {
      const rect = scrollRef.current.getBoundingClientRect();
      const fraction = (start.x - rect.left) / rect.width;
      if (fraction > 0.8) finishTurn(1);
      if (fraction < 0.2) finishTurn(-1);
    }
  }

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const previous = document.body.style.overflow;
    const root = document.getElementById('root');
    if (root) root.inert = true;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      if (root) root.inert = false;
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
        finishTurn(1);
      } else if (event.key === 'ArrowLeft') {
        finishTurn(-1);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, finishTurn]);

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
        data-library={story.library ? true : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lib-reader-title"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => { drag.current = null; if (!turning) setTurn(undefined); }}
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
              kicker={story.library?.zone ?? (collection ? `Collection ${collection.numeral}` : 'ROOTS Library')}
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
              {story.library ? `${story.library.zone} · ` : collection ? `${collection.name} · ` : ''}
              {cat.label} · {story.language}
            </p>
            <h2 id="lib-reader-title" className="lib-reader__title">
              {story.title}
            </h2>
            <p className="lib-reader__place">
              {placeLabel(story)}
            </p>
          </header>

          <div className="lib-leaves">
            {[page, ...(turn ? [page + turn.step] : [])].map(index => {
              const leaf = pages[index];
              const top = turn && (turn.step > 0 ? index === page : index !== page);
              const angle = top ? -96 * (turn.step > 0 ? turn.progress : 1 - turn.progress) : 0;
              return (
                <div key={index} ref={node => {
                  if (node) node.inert = index !== page;
                  if (node && index === page) scrollRef.current = node;
                }}
                  className="lib-reader__scroll" aria-label={leaf.label}
                  tabIndex={index === page ? 0 : -1}
                  data-fold={top || undefined} data-settling={turning || undefined}
                  style={top ? { transform: `rotateY(${angle}deg)` } : undefined}>
                  <p className="lib-reader__pagelabel">{leaf.label}</p>
                  <div className="lib-reader__page">{leaf.content}</div>
                </div>
              );
            })}
          </div>

          <footer className="lib-reader__foot">
            <div className="lib-reader__pager">
              <span className="lib-reader__indicator" aria-live="polite">Page {page + 1} of {pageCount}</span>
              <span className="lib-turn-hint">Swipe or drag {page === 0 ? 'left' : page === pageCount - 1 ? 'right' : '↔'}</span>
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
            </div>
          </footer>
        </div>
      </div>
    </div>,
    document.body,
  );
}
