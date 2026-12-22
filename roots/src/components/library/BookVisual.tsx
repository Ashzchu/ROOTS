/**
 * The physical book of the digital library, built as in the ThreeUI
 * BestsellersBookShowcase reference: a layered 3D construction — soft shadow,
 * back board, a page block with striated top and fore edges, a fan of leaves
 * that opens in detail view, and a front cover carrying the plate and the
 * lettering. The same construction serves the stage (collection books), the
 * shelves (story books) and the reader (one book, opened).
 */

import {
  forwardRef,
  type CSSProperties,
  type MouseEventHandler,
  type ReactNode,
} from 'react';
import type { StoryRecord } from '../../services/folkloreService';
import { categoryById } from '../../map/categories';

// ---------------------------------------------------------------------------
// Seeded variation: every story cover is drawn from its own id, so no two
// covers on the shelves are alike, and the drawing is stable between visits.
// ---------------------------------------------------------------------------

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, amount: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const out = ca.map((v, i) => Math.round(v + (cb[i] - v) * amount));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Category marker geometry, drawn large at the heart of the plate. */
function motifPath(shape: string, cx: number, cy: number, r: number): string {
  switch (shape) {
    case 'diamond':
      return `M ${cx} ${cy - r} L ${cx + r * 0.72} ${cy} L ${cx} ${cy + r} L ${cx - r * 0.72} ${cy} Z`;
    case 'triangle':
      return `M ${cx} ${cy - r * 0.9} L ${cx + r * 0.95} ${cy + r * 0.72} L ${cx - r * 0.95} ${cy + r * 0.72} Z`;
    case 'square':
      return `M ${cx - r * 0.78} ${cy - r * 0.78} L ${cx + r * 0.78} ${cy - r * 0.78} L ${cx + r * 0.78} ${cy + r * 0.78} L ${cx - r * 0.78} ${cy + r * 0.78} Z`;
    case 'hexagon': {
      const pts: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
      }
      return `M ${pts.join(' L ')} Z`;
    }
    case 'star': {
      const pts: string[] = [];
      for (let i = 0; i < 10; i += 1) {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.46;
        pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`);
      }
      return `M ${pts.join(' L ')} Z`;
    }
    default: // circle
      return '';
  }
}

/**
 * A story's printed plate — an engraved ornament in the record's category
 * pigment, drawn from a seed of its id: a ring of beads, radiating ticks and
 * flanking sprigs all vary from book to book.
 */
export function CoverPlate({ story }: { story: StoryRecord }) {
  const cat = categoryById[story.category];
  const rand = mulberry32(hashSeed(story.id));
  const gid = `plate-${story.id.replace(/[^a-z0-9]/g, '')}`;
  const cx = 100;
  const cy = 210;
  const r = 33;

  const deep = mixHex(cat.color, '#241c12', 0.5);
  const plate = mixHex(cat.color, '#f3ead2', 0.84);
  const tint = mixHex(cat.color, '#f3ead2', 0.45);
  const ink = cat.ink;
  const gold = '#a97e42';

  const beadCount = 16 + Math.floor(rand() * 8);
  const beads = Array.from({ length: beadCount }, (_, i) => {
    const a = (2 * Math.PI * i) / beadCount + rand() * 0.06;
    const rr = 52 + rand() * 5;
    return { x: cx + rr * Math.cos(a), y: cy + rr * Math.sin(a) * 1.22, r: 1.5 + rand() * 1.2 };
  });

  const rays = Array.from({ length: 9 }, () => {
    const a = rand() * Math.PI * 2;
    const inner = 64 + rand() * 5;
    const outer = inner + 6 + rand() * 8;
    return {
      x1: cx + inner * Math.cos(a),
      y1: cy + inner * Math.sin(a) * 1.22,
      x2: cx + outer * Math.cos(a),
      y2: cy + outer * Math.sin(a) * 1.22,
    };
  });

  const sprigSide = (side: 1 | -1) => {
    const leaves = [];
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i += 1) {
      const t = i / Math.max(1, n - 1);
      const lx = cx + side * (66 + rand() * 5);
      const ly = cy - 24 + t * 56;
      leaves.push(
        <ellipse
          key={i}
          cx={lx}
          cy={ly}
          rx={7}
          ry={3.1}
          fill={tint}
          stroke={ink}
          strokeWidth={0.9}
          transform={`rotate(${side * (-42 + rand() * 18)} ${lx} ${ly})`}
        />,
      );
    }
    return (
      <g>
        <path
          d={`M ${cx + side * 66} ${cy - 32} C ${cx + side * 71} ${cy} ${cx + side * 64} ${cy + 18} ${cx + side * 66} ${cy + 40}`}
          fill="none"
          stroke={ink}
          strokeWidth={1}
        />
        {leaves}
      </g>
    );
  };

  return (
    <svg className="lib-cover-plate" viewBox="0 0 200 298" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={plate} />
          <stop offset="100%" stopColor={mixHex(plate, cat.color, 0.18)} />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="200" height="298" fill={deep} />
      <rect x="8" y="8" width="184" height="282" fill={`url(#${gid})`} stroke={ink} strokeWidth="1.4" />
      <rect x="14" y="14" width="172" height="270" fill="none" stroke={gold} strokeWidth="0.8" />

      {/* corner ornaments */}
      {[
        { x: 24, y: 24, sx: 1, sy: 1 },
        { x: 176, y: 24, sx: -1, sy: 1 },
        { x: 24, y: 274, sx: 1, sy: -1 },
        { x: 176, y: 274, sx: -1, sy: -1 },
      ].map((c, i) => (
        <g key={i} stroke={ink} fill="none" strokeWidth="1.1">
          <path d={`M ${c.x + c.sx * 12} ${c.y} L ${c.x + c.sx * 12} ${c.y + c.sy * 5} Q ${c.x + c.sx * 12} ${c.y + c.sy * 12} ${c.x + c.sx * 5} ${c.y + c.sy * 12} L ${c.x} ${c.y + c.sy * 12}`} />
          <circle cx={c.x + c.sx * 12} cy={c.y + c.sy * 12} r="1.5" fill={gold} stroke="none" />
        </g>
      ))}

      {/* the category motif, seated low so the lettering clears it */}
      {cat.shape === 'circle' ? (
        <g>
          <circle cx={cx} cy={cy} r={r} fill={tint} stroke={ink} strokeWidth="1.6" />
          <circle cx={cx} cy={cy} r={r * 0.52} fill="none" stroke={ink} strokeWidth="1.1" />
          <circle cx={cx} cy={cy} r="3" fill={gold} />
        </g>
      ) : (
        <path d={motifPath(cat.shape, cx, cy, r)} fill={tint} stroke={ink} strokeWidth="1.6" />
      )}
      <circle cx={cx} cy={cy} r="2.2" fill={ink} />

      {beads.map((b, i) => (
        <circle key={i} cx={b.x} cy={b.y} r={b.r} fill="none" stroke={ink} strokeWidth="0.8" opacity="0.65" />
      ))}
      {rays.map((p, i) => (
        <line key={i} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={ink} strokeWidth="1.1" />
      ))}
      {sprigSide(1)}
      {sprigSide(-1)}

      {/* footing ornament under the motif */}
      <g stroke={ink} strokeWidth="1">
        <line x1="58" y1="246" x2="88" y2="246" />
        <line x1="112" y1="246" x2="142" y2="246" />
      </g>
      <path d="M 100 240 L 105 246 L 100 252 L 95 246 Z" fill={gold} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The book itself.
// ---------------------------------------------------------------------------

export interface BookVisualProps {
  coverColor: string;
  coverInk: string;
  kicker: string;
  title: string;
  subtitle: string;
  footer: string;
  /** Painted plate image (collection covers). */
  coverImage?: string;
  /** Drawn plate (story covers). */
  plate?: ReactNode;
  /** Leaves fanned and cover lifted, as in the reference detail view. */
  opened?: boolean;
  saved?: boolean;
}

export function BookVisual({
  coverColor,
  coverInk,
  kicker,
  title,
  subtitle,
  footer,
  coverImage,
  plate,
  opened = false,
  saved = false,
}: BookVisualProps) {
  return (
    <span className={`lib-book${opened ? ' lib-book--opened' : ''}`} aria-hidden="true">
      <span className="lib-book-shadow" />
      <span className="lib-book-back" />
      <span className="lib-page-block" />
      <span className="lib-page-fan">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span
        className="lib-front-cover"
        style={
          {
            '--cover-color': coverColor,
            '--cover-ink': coverInk,
            backgroundImage: coverImage ? `url(${coverImage})` : undefined,
          } as CSSProperties
        }
      >
        {plate}
        <span className="lib-cover-motion" />
        {saved && (
          <span className="lib-saved-mark">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6.8 4.2h10.4v15.6L12 16.6l-5.2 3.2V4.2Z" />
            </svg>
          </span>
        )}
        <span className="lib-cover-copy">
          <span className="lib-cover-kicker">{kicker}</span>
          <span className="lib-cover-title">{title}</span>
          <span className="lib-cover-subtitle">{subtitle}</span>
          <span />
          <span className="lib-cover-footer">{footer}</span>
        </span>
      </span>
    </span>
  );
}

export interface BookCardProps extends BookVisualProps {
  /** Torn-paper sticker shown on hover/focus. */
  badge: string;
  ariaLabel: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  className?: string;
  /** Stage slot identifier (`data-book`), as in the reference. */
  dataBook?: string;
  selected?: boolean;
  tabIndex?: number;
  style?: CSSProperties;
}

/** A book as a button: the whole 3D construction is the control. */
export const BookCard = forwardRef<HTMLButtonElement, BookCardProps>(function BookCard(
  { badge, ariaLabel, onClick, className = '', dataBook, selected, tabIndex, style, ...visual },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={`lib-book-card ${className}${selected ? ' selected' : ''}`}
      data-book={dataBook}
      aria-label={ariaLabel}
      aria-pressed={selected || undefined}
      tabIndex={tabIndex}
      onClick={onClick}
      style={style}
    >
      <BookVisual {...visual} />
      <span className="lib-open-badge">{badge}</span>
    </button>
  );
});
