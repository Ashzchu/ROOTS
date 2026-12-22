/**
 * /libraries — the ROOTS digital library reading room.
 *
 * The hall is adapted from the ThreeUI "BestsellersBookShowcase" reference
 * (canonically "Field Manuals — Tools for Thought"): a dark earth-toned stage,
 * a giant italic word drifting against the pointer, physical books layered in
 * 3D, and a detail view in which the chosen book settles to the left with its
 * cover lifted and leaves fanned while its contents open beside it. The
 * reference's three AI field manuals become the seven ROOTS collections;
 * beneath the stage, every one of the 41 tellings is shelved as its own book.
 * Opening any book brings up the in-page reader — no navigation, no reload.
 *
 * Motion, focus and layering follow the reference: parallax is pointer-driven
 * and stills under reduced motion, the detail panel is inert until open,
 * Escape closes menu then detail, focus lands on the close control and
 * returns to the book that was opened. Overlays (menu, reader, toast) are
 * portalled to the body so no ancestor transform can trap `position: fixed`.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { getStory, storyCountries, useFolkloreVersion, type StoryRecord } from '../services/folkloreService';
import { categoryById } from '../map/categories';
import {
  collectionCountryCount,
  collectionOfStory,
  collectionStories,
  collections,
  loadReadingList,
  storeReadingList,
  type LibraryCollection,
} from '../library/collections';
import { BookCard, CoverPlate } from '../components/library/BookVisual';
import Reader from '../components/library/Reader';
import ResourceShelves from '../components/library/ResourceShelves';
import './Libraries.css';

const BACK_ROW = new Set(['traditional-stories', 'folklore-archives', 'regional-festivals']);

const BLOSSOMS = [
  { x: '4%', size: '30px', r: '18deg', duration: '10s', delay: '-4s' },
  { x: '16%', size: '19px', r: '74deg', duration: '8.5s', delay: '-1s' },
  { x: '31%', size: '25px', r: '-20deg', duration: '11s', delay: '-7s' },
  { x: '44%', size: '17px', r: '48deg', duration: '9.5s', delay: '-5s' },
  { x: '58%', size: '28px', r: '12deg', duration: '12s', delay: '-8s' },
  { x: '69%', size: '20px', r: '92deg', duration: '9s', delay: '-3s' },
  { x: '79%', size: '32px', r: '32deg', duration: '11.5s', delay: '-6s' },
  { x: '89%', size: '22px', r: '-14deg', duration: '10.5s', delay: '-9s' },
  { x: '96%', size: '16px', r: '56deg', duration: '8s', delay: '-2s' },
];

/** Small deterministic tilt, so shelf books lean like books on a shelf. */
function shelfTilt(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return `${((h % 9) - 4) * 0.45}deg`;
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function Libraries() {
  const catalogueVersion = useFolkloreVersion();
  const [mode, setMode] = useState<'gallery' | 'detail'>('gallery');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [readerId, setReaderId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => loadReadingList());
  const [toastMessage, setToastMessage] = useState('');
  const [toastShow, setToastShow] = useState(false);

  const stageRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const detailTimer = useRef(0);
  const toastTimer = useRef(0);
  const readerInvoker = useRef<HTMLElement | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;

  const selected: LibraryCollection | undefined = collections.find((c) => c.id === selectedId);
  const selectedStories = useMemo(
    () => (selected ? collectionStories(selected) : []),
    [selected, catalogueVersion],
  );
  const featured: StoryRecord | undefined = selected
    ? getStory(selected.featuredId) ?? selectedStories[0]
    : undefined;
  const readerStory = readerId ? getStory(readerId) : undefined;

  const showToast = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToastMessage(message);
    setToastShow(true);
    toastTimer.current = window.setTimeout(() => setToastShow(false), 1800);
  }, []);

  const toggleSave = useCallback(
    (story: StoryRecord) => {
      setSavedIds((prev) => {
        const has = prev.includes(story.id);
        const next = has ? prev.filter((id) => id !== story.id) : [...prev, story.id];
        storeReadingList(next);
        showToast(has ? 'Removed from your reading list.' : 'Saved to your reading list.');
        return next;
      });
    },
    [showToast],
  );

  const selectCollection = useCallback((id: string, invoker?: HTMLElement | null) => {
    window.clearTimeout(detailTimer.current);
    if (invoker) readerInvoker.current = invoker;
    setSelectedId(id);
    setMode('detail');
    detailTimer.current = window.setTimeout(
      () => closeRef.current?.focus({ preventScroll: true }),
      reducedMotion() ? 0 : 700,
    );
  }, []);

  const closeDetail = useCallback(() => {
    if (modeRef.current !== 'detail') return;
    setMode('gallery');
    const back = selectedRef.current;
    window.clearTimeout(detailTimer.current);
    detailTimer.current = window.setTimeout(
      () => {
        setSelectedId((current) => (current === back ? null : current));
        if (back) cardRefs.current.get(back)?.focus({ preventScroll: true });
      },
      reducedMotion() ? 0 : 700,
    );
  }, []);

  const openReader = useCallback((storyId: string, invoker?: HTMLElement | null) => {
    readerInvoker.current = invoker ?? (document.activeElement as HTMLElement | null);
    setReaderId(storyId);
  }, []);

  const closeReader = useCallback(() => {
    setReaderId(null);
    const target = readerInvoker.current;
    window.requestAnimationFrame(() => target?.focus({ preventScroll: true }));
  }, []);

  /* The detail panel is inert until the detail view opens (reference). */
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (mode === 'detail') panel.removeAttribute('inert');
    else panel.setAttribute('inert', '');
  }, [mode]);

  /* The menu layer is inert while closed. */
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    if (menuOpen) menu.removeAttribute('inert');
    else menu.setAttribute('inert', '');
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  /* Escape: close the menu first, then the detail view (reference). */
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || readerId) return;
      if (menuOpen) setMenuOpen(false);
      else closeDetail();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen, readerId, closeDetail]);

  /* Pointer parallax and detail orbiting, as in the reference. */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let pointerClientX = -10000;
    let pointerClientY = -10000;

    function updateParallax() {
      frame = 0;
      if (motion.matches) return;

      if (modeRef.current === 'detail' && selectedRef.current) {
        const card = cardRefs.current.get(selectedRef.current);
        if (!card) return;
        const bounds = card.getBoundingClientRect();
        const bookCenterX = bounds.left + bounds.width / 2;
        const bookCenterY = bounds.top + bounds.height / 2;
        const inViewport =
          pointerClientX >= 0 &&
          pointerClientX <= window.innerWidth &&
          pointerClientY >= 0 &&
          pointerClientY <= window.innerHeight;
        const horizontalReach =
          pointerClientX < bookCenterX
            ? Math.max(bookCenterX, 1)
            : Math.max(window.innerWidth - bookCenterX, 1);
        const verticalReach =
          pointerClientY < bookCenterY
            ? Math.max(bookCenterY, 1)
            : Math.max(window.innerHeight - bookCenterY, 1);
        const viewportX = inViewport
          ? Math.max(-1, Math.min(1, (pointerClientX - bookCenterX) / horizontalReach))
          : -5 / 16;
        const viewportY = inViewport
          ? Math.max(-1, Math.min(1, (pointerClientY - bookCenterY) / verticalReach))
          : 0;
        card.style.setProperty('--detail-yaw', `${viewportX * 16}deg`);
        card.style.setProperty('--detail-pitch', `${viewportY * -10}deg`);
        return;
      }

      if (modeRef.current !== 'gallery') return;
      stage?.style.setProperty('--mx', `${pointerX * 11}px`);
      stage?.style.setProperty('--my', `${pointerY * 8}px`);
      cardRefs.current.forEach((card, id) => {
        const depth = id === 'folklore-archives' ? 1 : BACK_ROW.has(id) ? 0.8 : 0.58;
        card.style.setProperty('--local-x', `${pointerX * 15 * depth}px`);
        card.style.setProperty('--local-y', `${pointerY * 9 * depth}px`);
      });
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(updateParallax);
    }

    function onMove(event: PointerEvent) {
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
      pointerClientX = event.clientX;
      pointerClientY = event.clientY;
      schedule();
    }

    function onLeave() {
      pointerX = 0;
      pointerY = 0;
      pointerClientX = -10000;
      pointerClientY = -10000;
      schedule();
    }

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => () => window.clearTimeout(detailTimer.current), []);

  function backToGallery() {
    closeDetail();
    stageRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function menuSelect(id: string) {
    setMenuOpen(false);
    if (mode === 'detail') {
      setSelectedId(id);
      window.setTimeout(
        () => closeRef.current?.focus({ preventScroll: true }),
        reducedMotion() ? 0 : 350,
      );
    } else {
      selectCollection(id);
    }
  }

  return (
    <div className="libraries-page">
      <section
        ref={stageRef}
        className="lib-stage"
        data-mode={mode}
        data-menu={menuOpen ? 'open' : 'closed'}
        aria-label="ROOTS digital library reading room"
      >
        <header className="lib-topbar">
          <button type="button" className="lib-brand" onClick={backToGallery}>
            Reading Room
          </button>
          <div className="lib-nav-actions">
            <button
              ref={menuButtonRef}
              type="button"
              className="lib-icon-button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="lib-menu-glyph" aria-hidden="true" />
            </button>
            <a className="lib-ticket-button" href="#lib-shelves">
              The Shelves
            </a>
          </div>
        </header>

        <h1 className="lib-hero-word">Libraries</h1>
        <p className="sr-only">
          The ROOTS digital library: seven collections of folklore, traditional
          stories, historical accounts, regional festivals, oral histories,
          traditional arts and crafts, and Indigenous knowledge. Open a
          collection book to browse it, or open any book on the shelves below
          to read it here.
        </p>

        <section className="lib-gallery" aria-label="The collections">
          {collections.map((collection) => (
            <BookCard
              key={collection.id}
              ref={(el) => {
                if (el) cardRefs.current.set(collection.id, el);
                else cardRefs.current.delete(collection.id);
              }}
              className="lib-stage-book"
              dataBook={collection.id}
              badge="Open"
              ariaLabel={`Open the ${collection.name} collection`}
              selected={mode === 'detail' && selectedId === collection.id}
              tabIndex={mode === 'detail' ? -1 : 0}
              onClick={(event) => selectCollection(collection.id, event.currentTarget)}
              coverColor={collection.coverColor}
              coverInk={collection.coverInk}
              coverImage={collection.cover}
              kicker={`Collection ${collection.numeral}`}
              title={collection.name}
              subtitle={collection.subtitle}
              footer={collection.footer}
            />
          ))}
        </section>

        <section
          ref={panelRef}
          className="lib-detail-panel"
          aria-live="polite"
          aria-hidden={mode !== 'detail'}
          aria-label={selected ? `${selected.name} collection` : undefined}
        >
          {selected && featured && (
            <>
              <h2 className="lib-detail-title">{selected.name}</h2>
              <div
                className="lib-detail-scroll"
                tabIndex={0}
                aria-label={`${selected.name} contents`}
              >
                <p className="lib-detail-description">{selected.description}</p>

                <div className="lib-doc-section">
                  <p className="lib-doc-label" id="lib-keeping-label">
                    How these accounts are kept
                  </p>
                  <p className="lib-doc-review">{selected.keeping}</p>
                </div>

                <div className="lib-doc-section">
                  <p className="lib-doc-label" id="lib-contents-label">
                    In this collection
                  </p>
                  <ol className="lib-doc-steps">
                    {selectedStories.map((story) => (
                      <li key={story.id}>
                        <button
                          type="button"
                          className="lib-doc-book"
                          aria-label={`Read ${story.title} — ${story.village}`}
                          onClick={(event) => openReader(story.id, event.currentTarget)}
                        >
                          <span className="lib-doc-step-copy">
                            <strong>{story.title}</strong>
                            <span>
                              {story.village} · {story.district} · {story.language}
                            </span>
                          </span>
                          <span className="lib-doc-open" aria-hidden="true">
                            Read →
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="lib-doc-section">
                  <p className="lib-doc-label" id="lib-featured-label">
                    Featured telling
                  </p>
                  <div className="lib-prompt-block">
                    <p className="lib-featured-text">“{featured.summary}”</p>
                    <p className="lib-featured-meta">
                      {featured.title} — {featured.village}, {featured.country}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lib-bottom-dock">
                <div
                  className="lib-meta-row"
                  aria-label={`${selectedStories.length} entries from ${collectionCountryCount(selected)} countries`}
                >
                  <div className="lib-stars" aria-hidden="true">
                    <span>✦</span>
                    <span>✦</span>
                    <span>✦</span>
                    <span>✦</span>
                    <span className="dim">◇</span>
                  </div>
                  <span className="lib-meta-divider" aria-hidden="true" />
                  <span className="lib-review-source">{selectedStories.length} entries</span>
                  <span className="lib-year">{collectionCountryCount(selected)} countries</span>
                </div>
                <hr className="lib-detail-rule" />
                <div className="lib-action-rail" aria-label={`${selected.name} actions`}>
                  <Link className="lib-pill lib-pill--language" to="/explore">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.7" />
                      <path
                        d="M3 12h18M12 3c2.2 2.4 3.3 5.4 3.3 9S14.2 18.6 12 21c-2.2-2.4-3.3-5.4-3.3-9S9.8 5.4 12 3Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                      />
                    </svg>
                    Open in the Atlas
                  </Link>
                  <button
                    type="button"
                    className="lib-pill"
                    onClick={(event) => openReader(featured.id, event.currentTarget)}
                  >
                    Begin Reading
                  </button>
                  <Link className="lib-pill" to={`/story/${featured.id}`}>
                    Full Entry
                  </Link>
                  <button
                    type="button"
                    className="lib-pill lib-pill--icon-only"
                    aria-label={
                      savedIds.includes(featured.id)
                        ? `Remove ${featured.title} from your reading list`
                        : `Save ${featured.title} to your reading list`
                    }
                    aria-pressed={savedIds.includes(featured.id)}
                    onClick={() => toggleSave(featured)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6.8 4.2h10.4v15.6L12 16.6l-5.2 3.2V4.2Z" />
                    </svg>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        <button
          ref={closeRef}
          type="button"
          className="lib-close-button"
          aria-label="Close collection view"
          tabIndex={mode === 'detail' ? 0 : -1}
          onClick={closeDetail}
        >
          ×
        </button>

        <div className="lib-blossom-field" aria-hidden="true">
          {BLOSSOMS.map((b) => (
            <span
              key={b.x}
              className="lib-blossom"
              style={
                {
                  '--blossom-x': b.x,
                  '--blossom-size': b.size,
                  '--blossom-r': b.r,
                  '--blossom-duration': b.duration,
                  '--blossom-delay': b.delay,
                } as CSSProperties
              }
            >
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          ))}
        </div>
      </section>

      {/* ---- the shelves: every telling, shelved in its collection ---- */}
      <section className="lib-shelves" id="lib-shelves" aria-labelledby="lib-shelves-title">
        <div className="lib-shelves__inner">
          <header className="lib-shelves__head">
            <p className="lib-shelves__label">The Shelves</p>
            <h2 id="lib-shelves-title" className="lib-shelves__title">
              Browse every <em>shelf</em>
            </h2>
            <p className="lib-shelves__lede">
              Every telling in the inventory, bound as its own book and shelved
              in one of the seven collections. Open any book to read it here —
              its versions, its keeping note, and the traditions related to it
              travel with it.
            </p>
            <p className="lib-shelves__stats" aria-label="Library totals">
              <span>
                <strong>{collections.reduce((n, c) => n + collectionStories(c).length, 0)}</strong>{' '}
                tellings
              </span>
              <span>
                <strong>{collections.length}</strong> collections
              </span>
              <span>
                <strong>{storyCountries.length}</strong> countries
              </span>
              <span>
                <strong>{savedIds.length}</strong> in your reading list
              </span>
            </p>
          </header>

          <ResourceShelves tilt={shelfTilt} />

          {collections.map((collection) => {
            const storiesIn = collectionStories(collection);
            return (
              <section
                key={collection.id}
                className="lib-shelf"
                id={`shelf-${collection.id}`}
                aria-labelledby={`shelf-${collection.id}-title`}
              >
                <div className="lib-shelf__head">
                  <div>
                    <p className="lib-shelf__kicker">Collection {collection.numeral}</p>
                    <h3 id={`shelf-${collection.id}-title`} className="lib-shelf__name">
                      {collection.name}
                    </h3>
                    <p className="lib-shelf__sub">
                      {collection.subtitle} — {collection.footer}
                    </p>
                  </div>
                  <p className="lib-shelf__count">
                    {storiesIn.length} {storiesIn.length === 1 ? 'telling' : 'tellings'}
                  </p>
                </div>
                <p className="lib-shelf__desc">{collection.description}</p>
                <div className="lib-shelf__grid">
                  {storiesIn.map((story) => {
                    const cat = categoryById[story.category];
                    return (
                      <BookCard
                        key={story.id}
                        className="lib-shelf-book"
                        badge="Read"
                        ariaLabel={`Read ${story.title} — ${story.village}, ${story.country}`}
                        onClick={(event) => openReader(story.id, event.currentTarget)}
                        style={{ '--r': shelfTilt(story.id) } as CSSProperties}
                        saved={savedIds.includes(story.id)}
                        coverColor={collection.coverColor}
                        coverInk={cat.ink}
                        kicker={`Collection ${collection.numeral}`}
                        title={story.title}
                        subtitle={story.village}
                        footer={story.language}
                        plate={<CoverPlate story={story} />}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      {/* ---- collections menu (portalled, as in the reference frame) ---- */}
      {createPortal(
        <div ref={menuRef} className={`lib-menu-layer${menuOpen ? ' open' : ''}`}>
          <button
            type="button"
            className="lib-menu-close"
            aria-label="Close menu"
            onClick={() => {
              setMenuOpen(false);
              window.setTimeout(
                () => menuButtonRef.current?.focus({ preventScroll: true }),
                60,
              );
            }}
          >
            ×
          </button>
          <nav aria-label="Library collections">
            <p className="lib-menu-caption">The Collections</p>
            <ul className="lib-menu-list">
              {collections.map((collection) => (
                <li key={collection.id}>
                  <button
                    type="button"
                    className="lib-menu-link"
                    onClick={() => menuSelect(collection.id)}
                  >
                    {collection.name}
                  </button>
                </li>
              ))}
              <li>
                <a className="lib-menu-link" href="#lib-shelves" onClick={() => setMenuOpen(false)}>
                  The Shelves
                </a>
              </li>
            </ul>
            <p className="lib-menu-note">
              Every book opens. Every telling keeps its tellers’ names where
              permission was given — and keeps them withheld where it was not.
            </p>
          </nav>
        </div>,
        document.body,
      )}

      {/* ---- toast (portalled) ---- */}
      {createPortal(
        <div className="lib-toast" data-show={toastShow || undefined} role="status" aria-live="polite">
          {toastMessage}
        </div>,
        document.body,
      )}

      {/* ---- the reader (portalled by the component itself) ---- */}
      {readerStory && (
        <Reader
          key={readerStory.id}
          story={readerStory}
          collection={collectionOfStory(readerStory.id)}
          saved={savedIds.includes(readerStory.id)}
          onToggleSave={toggleSave}
          onClose={closeReader}
          onOpenStory={(id) => setReaderId(id)}
        />
      )}
    </div>
  );
}
